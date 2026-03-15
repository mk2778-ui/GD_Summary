document.addEventListener('DOMContentLoaded', () => {
    // ==== Elements ====
    const form = document.getElementById('brainstorm-form');
    const addGroupBtn = document.getElementById('add-group-btn');
    const groupsContainer = document.getElementById('groups-container');
    const generateAiBtn = document.getElementById('generate-ai-btn');
    const summaryContent = document.getElementById('summary-content');
    const loadingState = document.getElementById('loading-state');
    const copyBtn = document.getElementById('copy-btn');
    const toast = document.getElementById('toast');
    
    // ==== Participants ====
    const addParticipantBtn = document.getElementById('add-participant-btn');
    const participantsContainer = document.getElementById('participants-container');
    
    // ==== API Key Logic ====
    const apiKeyInput = document.getElementById('api-key');
    const saveApiKeyBtn = document.getElementById('save-api-key-btn');
    
    // Clean up old revoked key
    localStorage.removeItem('gemini_api_key');

    // Load from local storage on init
    const savedApiKey = localStorage.getItem('gemini_api_key_v2');
    if (savedApiKey) {
        apiKeyInput.value = savedApiKey;
    }

    saveApiKeyBtn.addEventListener('click', () => {
        const key = apiKeyInput.value.trim();
        if (key) {
            localStorage.setItem('gemini_api_key_v2', key);
            saveApiKeyBtn.textContent = '저장 완료 (保存完了)';
            saveApiKeyBtn.style.background = 'rgba(16, 185, 129, 0.2)';
            saveApiKeyBtn.style.borderColor = 'rgba(16, 185, 129, 0.5)';
            setTimeout(() => {
                saveApiKeyBtn.textContent = '저장 (保存)';
                saveApiKeyBtn.style.background = '';
                saveApiKeyBtn.style.borderColor = '';
            }, 2000);
        } else {
            alert('API 키를 입력해주세요. (APIキーを入力してください。)');
        }
    });

    addParticipantBtn.addEventListener('click', () => {
        const participantEl = document.createElement('div');
        participantEl.className = 'participant-item';
        participantEl.innerHTML = `
            <input type="text" class="participant-name" placeholder="참가자 이름...">
            <button type="button" class="remove-participant-btn"><i class="ri-close-line"></i></button>
        `;
        
        participantEl.querySelector('.remove-participant-btn').addEventListener('click', () => {
            participantEl.remove();
        });
        
        participantsContainer.appendChild(participantEl);
    });

    // Initial participant remove button
    document.querySelectorAll('.remove-participant-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.target.closest('.participant-item').remove();
        });
    });

    // ==== Auto Time Allocation ====
    const autoAllocateBtn = document.getElementById('auto-allocate-btn');
    const durationInput = document.getElementById('duration');
    const timePrereq = document.getElementById('time-prereq');
    const timeDiverge = document.getElementById('time-diverge');
    const timeConverge = document.getElementById('time-converge');

    autoAllocateBtn.addEventListener('click', () => {
        const totalMinutes = parseInt(durationInput.value, 10);
        if (isNaN(totalMinutes) || totalMinutes <= 0) {
            alert('올바른 총 시간을 입력해주세요.');
            return;
        }

        // Distribution logic: 
        // ~15% for Prerequisite
        // ~50% for Divergence
        // ~35% for Convergence
        let prereq = Math.round(totalMinutes * 0.15);
        let diverge = Math.round(totalMinutes * 0.50);
        let converge = totalMinutes - prereq - diverge; // Remainder ensures it adds up to 100%

        // Animate the values rolling up
        animateValue(timePrereq, parseInt(timePrereq.value)||0, prereq, 500);
        animateValue(timeDiverge, parseInt(timeDiverge.value)||0, diverge, 500);
        animateValue(timeConverge, parseInt(timeConverge.value)||0, converge, 500);
    });

    function animateValue(obj, start, end, duration) {
        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            obj.value = Math.floor(progress * (end - start) + start);
            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        };
        window.requestAnimationFrame(step);
    }
    
    // ==== Phase Timer ====
    const startTimerBtn = document.getElementById('start-timer-btn');
    const activeTimerDisplay = document.getElementById('active-timer-display');
    const currentPhaseText = document.getElementById('current-phase-text');
    const timeRemainingText = document.getElementById('time-remaining-text');
    
    let timerInterval = null;

    startTimerBtn.addEventListener('click', () => {
        // Retrieve times from inputs
        const phases = [
            { name: "전제 확인 (前提確認 / Prerequisite)", minutes: parseInt(timePrereq.value, 10) || 0 },
            { name: "발산 - 브레인스토밍 (発散 - ブレスト)", minutes: parseInt(timeDiverge.value, 10) || 0 },
            { name: "수렴 - 그룹핑 (収束 - グルーピング)", minutes: parseInt(timeConverge.value, 10) || 0 }
        ].filter(p => p.minutes > 0);

        if (phases.length === 0) {
            alert('타임 스케줄에 최소 1분 이상의 시간이 배정되어야 합니다.');
            return;
        }

        // UI switch
        startTimerBtn.style.display = 'none';
        activeTimerDisplay.classList.remove('hidden');

        let currentPhaseIndex = 0;
        let timeRemainingSeconds = phases[currentPhaseIndex].minutes * 60;

        function updateTimerDisplay() {
            const m = Math.floor(timeRemainingSeconds / 60);
            const s = timeRemainingSeconds % 60;
            const timeString = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
            
            // Format: "지금은 전제 확인 (前提確認 / Prerequisite) 시간이고 15:14:00 남았습니다" -> Wait, 15:14:00 ? Let's make it typical MM:SS or HH:MM:SS.
            const mmss = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
            
            // Replicating exactly the text structure requested: "지금은 {phase} 시간이고 {time} 남았습니다"
            currentPhaseText.innerHTML = `지금은 <strong>${phases[currentPhaseIndex].name}</strong> 시간이고`;
            timeRemainingText.textContent = mmss;
        }

        updateTimerDisplay(); // Initial draw

        if (timerInterval) clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            timeRemainingSeconds--;

            if (timeRemainingSeconds < 0) {
                // Move to next phase
                currentPhaseIndex++;
                if (currentPhaseIndex < phases.length) {
                    timeRemainingSeconds = phases[currentPhaseIndex].minutes * 60;
                    playChime(); // Optional feedback
                } else {
                    // All phases done
                    clearInterval(timerInterval);
                    currentPhaseText.innerHTML = `<strong>모든 스케줄이 종료되었습니다.</strong>`;
                    timeRemainingText.textContent = "00:00";
                    setTimeout(() => {
                        activeTimerDisplay.classList.add('hidden');
                        startTimerBtn.style.display = 'flex';
                        startTimerBtn.innerHTML = '<i class="ri-restart-line"></i> 타이머 다시 시작 (タイマー再起動)';
                    }, 5000);
                    return;
                }
            }

            updateTimerDisplay();
        }, 1000);
    });

    function playChime() {
        try {
            // A simple beep using Web Audio API
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gainNode = ctx.createGain();
            osc.connect(gainNode);
            gainNode.connect(ctx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
            osc.start();
            gainNode.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 1);
            osc.stop(ctx.currentTime + 1);
        } catch(e) { }
    }
    
    // ==== Add Group ====
    let groupCount = 2; // Initial A and B
    
    addGroupBtn.addEventListener('click', () => {
        groupCount++;
        const char = String.fromCharCode(64 + groupCount); // A=65, B=66...
        
        const groupEl = document.createElement('div');
        groupEl.className = 'group-item';
        groupEl.innerHTML = `
            <div class="group-header">
                <input type="text" class="group-title" value="그룹 ${char}" placeholder="그룹 이름">
                <button type="button" class="remove-group-btn"><i class="ri-close-line"></i></button>
            </div>
            <textarea class="group-content" rows="3" placeholder="이 그룹에 해당하는 내용이나 분류된 아이디어를 입력하세요..."></textarea>
        `;
        
        // Remove functionality
        groupEl.querySelector('.remove-group-btn').addEventListener('click', () => {
            groupEl.remove();
        });
        
        groupsContainer.appendChild(groupEl);
        
        // Scroll to the new group
        groupEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    
    // Add remove functionality for initial groups
    document.querySelectorAll('.remove-group-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.target.closest('.group-item').remove();
        });
    });

    // ==== Collect Data ====
    function getFormData() {
        // Collect groups
        const groups = [];
        document.querySelectorAll('.group-item').forEach(item => {
            const title = item.querySelector('.group-title').value || 'Uncategorized';
            const content = item.querySelector('.group-content').value || '';
            if (title || content) groups.push({ title, content });
        });

        // Collect participants
        const participants = [];
        document.querySelectorAll('.participant-name').forEach(input => {
            if (input.value.trim()) participants.push(input.value.trim());
        });

        return {
            topic: document.getElementById('topic').value || '없음',
            date: document.getElementById('date').value || '미정',
            duration: document.getElementById('duration').value || '0',
            participants: participants.join(', ') || '없음',
            schedule: {
                prereq: document.getElementById('time-prereq').value || '0',
                diverge: document.getElementById('time-diverge').value || '0',
                converge: document.getElementById('time-converge').value || '0',
            },
            prerequisites: {
                goal: document.getElementById('goal').value || '',
                target: document.getElementById('target').value || '',
                budget: document.getElementById('budget').value || '',
                definition: document.getElementById('definition').value || '',
            },
            divergence: document.getElementById('divergence').value || '',
            groups: groups,
            conclusion: document.getElementById('conclusion').value || ''
        };
    }

    // ==== AI Summary Simulation ====
    generateAiBtn.addEventListener('click', async () => {
        const data = getFormData();
        
        const currentApiKey = localStorage.getItem('gemini_api_key_v2') || document.getElementById('api-key').value.trim();

        if (!currentApiKey) {
            alert('API 키가 설정되지 않았습니다. 상단 설정에서 API 키를 직접 입력하고 저장해주세요.\n(APIキーが設定されていません。上部の設定でAPIキーを入力して保存してください。)');
            document.getElementById('api-key').focus();
            return;
        }

        // UI State update
        generateAiBtn.disabled = true;
        generateAiBtn.innerHTML = '<span class="btn-content"><i class="ri-loader-4-line ri-spin"></i> 요약 생성 중...</span>';
        
        summaryContent.style.display = 'none';
        loadingState.style.display = 'flex';
        copyBtn.disabled = true;

        // Call actual Gemini API
        const markdownResponse = await generateSummaryWithAI(data, currentApiKey);
        
        // Apply typewriter effect
        loadingState.style.display = 'none';
        summaryContent.style.display = 'block';
        
        const wrapperDiv = document.createElement('div');
        wrapperDiv.className = 'markdown-body typing-cursor';
        summaryContent.innerHTML = '';
        summaryContent.appendChild(wrapperDiv);

        typeWriterEffect(markdownResponse, wrapperDiv, () => {
            wrapperDiv.classList.remove('typing-cursor');
            wrapperDiv.innerHTML = marked.parse(markdownResponse); // Convert final to HTML with marked.js
            
            generateAiBtn.disabled = false;
            generateAiBtn.innerHTML = '<span class="btn-content"><i class="ri-magic-line"></i> 자동 요약 (自動要約)</span>';
            copyBtn.disabled = false;
            
            // Store raw markdown for copying
            copyBtn.setAttribute('data-clipboard-text', markdownResponse);
        });
    });

    // ==== Gemini API Integration ====
    const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

    async function generateSummaryWithAI(data, apiKey) {
        const prompt = `
당신은 전문적인 회의 퍼실리테이터이자 요약 전문가입니다.
다음은 아이디어 브레인스토밍 회의의 내용입니다. 입력된 언어(한국어 또는 일본어)에 관계없이 이 내용을 바탕으로 회의 요약 리포트를 작성해 주세요. 

[회의 정보]
- 주제: ${data.topic}
- 일시: ${data.date} (${data.duration}분)
- 참가자: ${data.participants}

[전제 및 정의]
- 목표: ${data.prerequisites.goal}
- 타겟: ${data.prerequisites.target}
- 예산: ${data.prerequisites.budget}
- 정의: ${data.prerequisites.definition}

[발산 - 브레인스토밍]
${data.divergence}

[수렴 - 핵심 결과 및 그룹핑]
${data.groups.map(g => `- 그룹 [${g.title}]: ${g.content}`).join('\n')}

[결론 및 합의 사항]
${data.conclusion}

[요청 사항]
1. 위 내용을 바탕으로 체계적이고 깔끔한 마크다운(Markdown) 포맷의 회의 요약 리포트를 작성해 주세요.
2. 주요 쟁점, 확정된 사항, 향후 액션 아이템(인사이트 및 다음 단계)을 포함해 주세요.
3. 가장 중요한 조건: 전체 요약 리포트를 먼저 일본어(Japanese)로 전체 작성하여 보여주고, 그 아래에 뚜렷한 구분선(---)을 넣은 뒤 동일한 내용의 한국어(Korean) 번역본을 이어서 제공해 주세요. 하나의 마크다운 응답 안에 두 언어가 위아래로 연달아 나와야 합니다.
`;

        const requestBody = {
            contents: [{
                parts: [{
                    text: prompt
                }]
            }]
        };

        try {
            const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                throw new Error(`API 요청 실패: ${response.status}`);
            }

            const result = await response.json();
            return result.candidates[0].content.parts[0].text;
        } catch (error) {
            console.error('Gemini API Error:', error);
            return '요약 생성 중 오류가 발생했습니다. 나중에 다시 시도해 주세요.\\n\\nError: ' + error.message;
        }
    }

    // Typewriter emulation for that "ChatGPT style" response
    function typeWriterEffect(text, element, callback) {
        let i = 0;
        const speed = 10; // ms per char
        
        function type() {
            if (i < text.length) {
                // Just append raw text first, it looks messy with markdown raw syntax at first
                // but simulates realistic stream
                let char = text.charAt(i);
                
                // Keep scroll at bottom
                element.innerText += char;
                summaryContent.scrollTop = summaryContent.scrollHeight;
                
                i++;
                setTimeout(type, speed);
            } else {
                if (callback) callback();
            }
        }
        type();
    }

    // ==== Copy to Clipboard ====
    copyBtn.addEventListener('click', () => {
        const textToCopy = copyBtn.getAttribute('data-clipboard-text');
        if (!textToCopy) return;

        navigator.clipboard.writeText(textToCopy).then(() => {
            showToast();
        }).catch(err => {
            console.error('Failed to copy: ', err);
        });
    });

    function showToast() {
        toast.classList.add('show');
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
});
