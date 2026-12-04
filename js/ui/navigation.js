// =====================================================
// NAVIGATION - منوی چندصفحه‌ای + مدیریت پروفایل‌ها
// =====================================================

let isNavigatingBack = false;

function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
    updateMascotVisibility();
    refreshIcons();
    // v1.3.4: هماهنگی ناوبری دائمی
    if (typeof updateNavActive === 'function') updateNavActive(id);
    if (typeof updateNavVisibility === 'function') updateNavVisibility(id);
    if (typeof syncParticles === 'function') syncParticles(id);
}

function handlePopState() {
    const activeScreen = document.querySelector('.screen.active')?.id || '';
    if (activeScreen === 'screen-profile-select') {
        history.pushState({ page: 'profiles' }, '');
        return;
    }
    if (activeScreen === 'screen-menu') {
        history.pushState({ page: 'menu' }, '');
        return;
    }
    if (gameActive) {
        history.pushState({ page: 'game' }, '');
        requestExit();
    } else {
        isNavigatingBack = true;
        goToMenu();
        isNavigatingBack = false;
        history.pushState({ page: 'menu' }, '');
    }
}

// ==========================================
// سیستم پروفایل‌ها (خانوادگی)
// ==========================================
function showProfileSelect() {
    history.pushState({ page: 'profiles' }, '');
    showScreen('screen-profile-select');
    renderProfiles();
}

function renderProfiles() {
    const grid = document.getElementById('profiles-grid');
    if (!grid) return;

    // v1.2.1.1: کارت‌ها در HTML استاتیک هستند؛ اینجا فقط «وصله» می‌شوند.
    // هیچ DOMی نابود/بازسازی نمی‌شود (LCP پایدار، TBT کمتر).
    const baseCards = Array.from(grid.querySelectorAll('.profile-card'));

    FAMILY_ROLES.forEach((role, i) => {
        const card = baseCards[i];
        if (!card) return;
        const p = appDB.profiles[role.id];

        if (p) {
            card.className = 'profile-card' + (p.profileId === appDB.activeProfileId ? ' active-profile' : '');
            card.innerHTML = `
                <div class="profile-avatar">${Avatar.html(p.avatar)}</div>
                <div class="profile-name">${p.profileName}</div>
                <div class="profile-role-label">${role.label}</div>
                <div class="profile-score">⭐ ${toFa(p.totalScore)}</div>
            `;
            card.onclick = () => {
                playSound('click');
                switchProfile(p.profileId);
                goToMenu();
            };
        } else {
            card.className = 'profile-card empty-role';
            // اگر محتوای قبلی همان «نقش خالی» بود، دوباره نساز
            if (card.dataset.state !== 'empty' || card.dataset.role !== role.id) {
                card.innerHTML = `
                    <div class="profile-avatar-empty">+</div>
                    <div class="profile-name-empty">${role.label}</div>
                    <div class="profile-role-label">هنوز ساخته نشده</div>
                `;
                card.dataset.state = 'empty';
                card.dataset.role = role.id;
            }
            card.onclick = () => {
                playSound('click');
                showAddProfileModal(role.id);
            };
        }
    });

    // اعضای مهمان (فراتر از ۴ کارت پایه) فقط اگر وجود داشته باشند اضافه می‌شوند
    const existingGuests = Array.from(grid.querySelectorAll('.profile-card.guest-card'));
    existingGuests.forEach((el) => el.remove());

    const customProfiles = Object.values(appDB.profiles).filter(p => !FAMILY_ROLES.some(r => r.id === p.profileId));
    customProfiles.forEach(p => {
        const card = document.createElement('button');
        card.className = 'profile-card guest-card' + (p.profileId === appDB.activeProfileId ? ' active-profile' : '');
        card.innerHTML = `
            <div class="profile-avatar">${Avatar.html(p.avatar)}</div>
            <div class="profile-name">${p.profileName}</div>
            <div class="profile-role-label">عضو مهمان</div>
            <div class="profile-score">⭐ ${toFa(p.totalScore)}</div>
        `;
        card.onclick = () => {
            playSound('click');
            switchProfile(p.profileId);
            goToMenu();
        };
        grid.appendChild(card);
    });

    if (typeof refreshIcons === 'function') refreshIcons();
}


function showAddProfileModal(roleId = null) {
    const role = roleId ? FAMILY_ROLES.find(r => r.id === roleId) : null;
    
    const modalTitle = role ? `ساخت پروفایل ${role.label}` : 'افزودن عضو جدید';
    const avatars = ['🦁', '🐼', '🦊', '🐯', '🐸', '🚀', '🦄', '🐶', '🐱', '🧸', '👩', '👨', '👵', '👴'];
    let selectedAvatar = role ? role.defaultAvatar : '👤';

    // v1.4.1: سن پیش‌فرض هوشمند بر اساس نقش؛ گروه سنی از سن محاسبه می‌شود
    const DEFAULT_AGE_BY_ROLE = { child1: 9, child2: 7, mom: 34, dad: 37 };
    const defaultAge = (role && DEFAULT_AGE_BY_ROLE[role.id]) ? DEFAULT_AGE_BY_ROLE[role.id] : 25;

    const ageHint = (v) => {
        const g = ageGroupFromAge(v);
        if (!g) return 'یک سن بین ۳ تا ۱۱۰ وارد کن';
        const label = g === 'child' ? 'کودک' : g === 'teen' ? 'نوجوان' : 'بزرگسال';
        return 'گروه سنی: ' + label + ' — سطوح بازی‌ها بر همین اساس تنظیم می‌شود';
    };

    const modalText = `
        <p style="margin-top:0; font-weight:700; color:#0984e3;">اسم ${role ? role.label : 'عضو جدید'} چیه؟</p>
        <input type="text" id="new-profile-name" placeholder="اسم رو وارد کن..." style="width:100%; padding:12px; font-size:16px; border:2px solid #b2bec3; border-radius:8px; margin-bottom:15px; text-align:center; font-family:inherit;">
        
        <div style="font-size:14px; font-weight:700; margin-bottom:5px; color:#636e72; text-align:right;">سن دقیق:</div>
        <input type="number" id="new-profile-age" inputmode="numeric" min="3" max="110" value="${defaultAge}"
               placeholder="مثلاً ۱۰"
               style="width:100%; padding:12px; font-size:16px; border:2px solid #b2bec3; border-radius:8px; margin-bottom:6px; text-align:center; font-family:inherit; box-sizing:border-box;">
        <div id="age-group-hint" style="font-size:12px; color:#0984e3; font-weight:700; margin-bottom:15px; text-align:right; min-height:18px;">${ageHint(defaultAge)}</div>

        <div style="font-size:14px; font-weight:700; margin-bottom:10px; color:#636e72; text-align:right;">یک آواتار انتخاب کن:</div>
        <div id="avatar-selector" style="display:flex; flex-wrap:wrap; gap:8px; justify-content:center;">
            ${avatars.map((a) => `
                <button onclick="window._selectAvatar('${a}', this)" data-avatar="${a}" style="background:${a===selectedAvatar?'#e3f2fd':'#fff'}; border:2px solid ${a===selectedAvatar?'#0984e3':'#dfe6e9'}; border-radius:12px; cursor:pointer; padding:4px; width:50px; height:50px; display:flex; justify-content:center; align-items:center; transition:0.15s;" class="avatar-opt">
                    ${Avatar.html(a)}
                </button>
            `).join('')}
        </div>
    `;

    window._selectAvatar = (avatar, btn) => {
        selectedAvatar = avatar;
        document.querySelectorAll('.avatar-opt').forEach(b => {
            b.style.background = '#fff';
            b.style.borderColor = '#dfe6e9';
        });
        btn.style.background = '#e3f2fd';
        btn.style.borderColor = '#0984e3';
        playSound('click');
    };

    showModal(modalTitle, modalText, [
        { 
            text: 'ثبت و شروع بازی', 
            class: 'primary', 
            action: () => {
                const nameInput = document.getElementById('new-profile-name').value.trim();
                const ageField = document.getElementById('new-profile-age');
                const ageValue = ageField ? ageField.value : '';
                if (!nameInput) {
                    const nameField = document.getElementById('new-profile-name');
                    if (nameField) {
                        nameField.style.borderColor = '#d63031';
                        nameField.focus();
                        nameField.placeholder = '⚠️ اسم رو وارد کن!';
                    }
                    return;
                }

                // v1.4.1: سن اعتبارسنجی و گروه سنی خودکار تعیین می‌شود
                const ageNum = parseInt(ageValue, 10);
                if (!isFinite(ageNum) || ageNum < 3 || ageNum > 110) {
                    if (ageField) {
                        ageField.style.borderColor = '#d63031';
                        ageField.focus();
                    }
                    const hintEl = document.getElementById('age-group-hint');
                    if (hintEl) { hintEl.innerText = '⚠️ یک سن بین ۳ تا ۱۱۰ وارد کن'; hintEl.style.color = '#d63031'; }
                    return;
                }

                const newId = role ? role.id : 'custom_' + Date.now();
                const newProfile = createDefaultState(newId, nameInput, selectedAvatar, ageNum);

                appDB.profiles[newId] = newProfile;
                appDB.activeProfileId = newId;
                // v1.4.5: زیر ۷ سال → حالت کودک (بدون خواندن) به‌صورت خودکار
                if (ageNum < 7) newProfile.readFreeMode = true;

                state = newProfile;
                // تم از ageGroup می‌آید؛ زیر ۷ سال همیشه child است
                applyTheme(newProfile.ageGroup);

                saveDatabase(appDB);
                closeModal();
                playSound('win');

                // v1.4.5: ثبت‌نام دیگر کاربر را مجبور به ارزیابی نمی‌کند
                goToMenu();
            } 
        },
        { text: 'انصراف', class: 'secondary', action: closeModal }
    ]);
    
    // به‌روزرسانی زندهٔ برچسب گروه سنی
    setTimeout(() => {
        const input = document.getElementById('new-profile-name');
        if (input) input.focus();

        const ageEl = document.getElementById('new-profile-age');
        const hintEl = document.getElementById('age-group-hint');
        if (ageEl && hintEl) {
            const sync = () => {
                const raw = ageEl.value;
                const g = ageGroupFromAge(raw);
                hintEl.innerText = ageHint(raw);
                hintEl.style.color = g ? '#0984e3' : '#d63031';
                ageEl.style.borderColor = g ? '#b2bec3' : '#d63031';
            };
            ageEl.addEventListener('input', sync);
            sync();
        }
    }, 100);
}

// ==========================================
// جدول رده‌بندی خانوادگی (چند بعدی)
// ==========================================
let currentFamilyTab = 'fair';

function showFamilyLeaderboard() {
    if (typeof loadExtraCss === 'function') loadExtraCss();
    history.pushState({ page: 'family' }, '');
    showScreen('screen-family');
    renderFamilyChallenge();
    renderFamilyLeaderboard('fair');
    
    document.querySelectorAll('.family-tabs .domain-tab').forEach(b => b.classList.remove('active'));
    const firstTab = document.querySelector('.family-tabs .domain-tab');
    if (firstTab) firstTab.classList.add('active');
}

function switchFamilyTab(tabType, btnElement) {
    playSound('click');
    currentFamilyTab = tabType;
    document.querySelectorAll('.family-tabs .domain-tab').forEach(b => b.classList.remove('active'));
    if (btnElement) btnElement.classList.add('active');
    renderFamilyLeaderboard(tabType);
}

function renderFamilyChallenge() {
    const box = document.getElementById('family-challenge-box');
    if (!box) return;

    const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
    let totalGamesThisWeek = 0;
    
    getAllProfiles().forEach(p => {
        if (p.gameHistory) {
            totalGamesThisWeek += p.gameHistory.filter(h => h.date > oneWeekAgo).length;
        }
    });

    const target = 15;
    const progress = Math.min(totalGamesThisWeek, target);
    const percent = Math.round((progress / target) * 100);

    box.innerHTML = `
        <div style="font-size:16px; margin-bottom:5px;">🎯 چالش مشترک خانواده</div>
        <div style="font-size:13px; color:#636e72; margin-bottom:10px;">هدف: انجام ۱۵ بازی در این هفته با هم!</div>
        <div style="background:#dfe6e9; height:12px; border-radius:6px; overflow:hidden; margin-bottom:5px;">
            <div style="background:#f39c12; height:100%; width:${percent}%; transition:width 1s;"></div>
        </div>
        <div style="font-size:12px; font-weight:700; color:#d63031;"><span class="num-isolate">${toFa(progress)}</span> از <span class="num-isolate">${toFa(target)}</span> انجام شده</div>
    `;
}

function renderFamilyLeaderboard(tabType) {
    const container = document.getElementById('family-leaderboard');
    if (!container) return;
    container.innerHTML = '';
    
    const today = new Date().toISOString().slice(0, 10);
    const DAILY_CAP = 500; 
    let profiles = getAllProfiles();

    if (tabType === 'fair') {
        profiles = profiles.map(p => {
            let rawScore = p.totalScore;
            let todayScore = p.dailyScoreDate === today ? (p.dailyScore || 0) : 0;
            let cappedTodayScore = Math.min(todayScore, DAILY_CAP);
            let effectiveScore = rawScore - todayScore + cappedTodayScore;

            let multiplier = 1.0;
            if (p.ageGroup === 'adult') multiplier = 0.6;
            else if (p.ageGroup === 'teen') multiplier = 0.8;

            let finalScore = Math.round(effectiveScore * multiplier);
            return { ...p, sortValue: finalScore, displayValue: toFa(finalScore), badge: p.ageGroup === 'adult' ? '(ضریب ۰.۶)' : (p.ageGroup === 'teen' ? '(ضریب ۰.۸)' : '') };
        }).sort((a, b) => b.sortValue - a.sortValue);
    } 
    else if (tabType === 'streak') {
        profiles = profiles.map(p => {
            return { ...p, sortValue: p.streak || 0, displayValue: toFa(p.streak || 0), badge: 'روز' };
        }).sort((a, b) => b.sortValue - a.sortValue);
    } 
    else if (tabType === 'badges') {
        profiles = profiles.map(p => {
            let badgeCount = 0;
            for (let k of GAME_KEYS) {
                const maxLvl = getMaxLevelForGame(k, p.ageGroup || 'child');
                for (let lvl = 1; lvl <= maxLvl; lvl++) {
                    if (p.games && p.games[k] && p.games[k].badges && p.games[k].badges[lvl]) badgeCount++;
                }
            }
            return { ...p, sortValue: badgeCount, displayValue: toFa(badgeCount), badge: 'نشان' };
        }).sort((a, b) => b.sortValue - a.sortValue);
    }

    profiles.forEach((p, index) => {
        const rank = index + 1;
        let rankIcon = toFa(rank);
        if (rank === 1) rankIcon = '👑';
        else if (rank === 2) rankIcon = '🥈';
        else if (rank === 3) rankIcon = '🥉';
        
        const row = document.createElement('div');
        row.className = `leaderboard-row rank-${rank}`;
        
        if (p.profileId === appDB.activeProfileId) {
            row.style.border = '2px solid #00b894';
        }

        let ageBadge = p.badge ? `<span style="font-size:10px; background:#dfe6e9; padding:2px 6px; border-radius:5px; margin-right:5px;">${p.badge}</span>` : '';

        row.innerHTML = `
            <div class="rank-badge">${rankIcon}</div>
            <div class="leaderboard-avatar">${Avatar.html(p.avatar)}</div>
            <div class="leaderboard-name">
                ${p.profileName} ${p.profileId === appDB.activeProfileId ? '(شما)' : ''}
                ${ageBadge}
            </div>
            <div class="leaderboard-score">${p.displayValue}</div>
        `;
        container.appendChild(row);
    });
    
    refreshIcons();
}

// ==========================================
// منوی اصلی
// ==========================================
function goToMenu() {
    if (window.isInAssessment) {
        abortAssessment();
    }

    window.isInDailyWorkout = false; 
    window.isInAssessment = false; 
    window.forceAssessmentLevel1 = false;
    
    closeModal();
    updateStreak();
    if (!isNavigatingBack) history.pushState({ page: 'menu' }, '');
    
    clearAllGameTimers();
    gameActive = false;
    gameInProgress = false;
    isPaused = false;
    
    document.getElementById('pause-overlay').style.display = 'none';
    document.getElementById('interference-overlay').style.display = 'none';
    
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    
    showScreen('screen-menu');
    updateMenuDisplay();
}

function abortAssessment() {
    if (state._savedLevelsForAssessment) {
        for (const key in state._savedLevelsForAssessment) {
            if (state.games[key]) {
                state.games[key].level = state._savedLevelsForAssessment[key];
            }
        }
        state._savedLevelsForAssessment = null;
    }

    // v1.4.2: خروج = «ناتمام»، نه صفر کردن پیشرفت.
    // ایندکس و نمرهٔ دامنه‌های قبلی حفظ می‌شوند تا بار بعد ادامه دهد.
    if (!state.assessmentCompleted) {
        state.assessmentStatus = 'in_progress';
        state.assessmentProgress = Object.assign({}, state.assessmentProgress, {
            pausedAt: Date.now(),
            pausedAtIndex: state.currentAssessmentIndex
        });
    }

    if (typeof AssessmentEngine !== 'undefined') {
        try { AssessmentEngine.abort(); } catch (e) {}
    }
    window.__assessmentEngine = null;
    saveState();
}

function updateMenuDisplay() {
    const nameEl = document.getElementById('menu-profile-name');
    const avatarEl = document.getElementById('menu-profile-avatar');
    if (nameEl) nameEl.innerText = state.profileName;
    if (avatarEl) {
        const svg = (typeof Avatar !== 'undefined') ? Avatar.get(state.avatar) : null;
        if (svg) avatarEl.innerHTML = svg;
        else avatarEl.innerText = state.avatar;
    }

    const scoreEl = document.getElementById('menu-total-score');
    if (scoreEl) scoreEl.innerText = toFa(state.totalScore);

    const streakVal = document.getElementById('streak-value');
    if (streakVal) streakVal.innerText = toFa(state.streak || 0);

    const readfreeBtn = document.getElementById('readfree-btn');
    if (readfreeBtn) readfreeBtn.classList.toggle('active', state.readFreeMode);

    if (typeof renderGoalChip === 'function') renderGoalChip();
    if (typeof renderAssessmentResume === 'function') renderAssessmentResume();
    if (typeof renderHomeDashboard === 'function') renderHomeDashboard();
    renderDailyWorkoutCard();
    refreshIcons();

    setTimeout(() => {
        if (pendingStreakMessage) {
            showMascotMessage(pendingStreakMessage, 4000);
            pendingStreakMessage = null;
        } else {
            const missingRoles = FAMILY_ROLES.filter(r => !appDB.profiles[r.id]);
            
            if (missingRoles.length > 0) {
                const roleToPrompt = missingRoles[Math.floor(Math.random() * missingRoles.length)];
                showMascotMessage(
                    `نقش ${roleToPrompt.label} هنوز خالیه! بیا پروفایلش رو بسازیم. (اینجا کلیک کن) 👨‍👩‍👧‍👦`, 
                    8000, 
                    () => {
                        playSound('click');
                        showAddProfileModal(roleToPrompt.id);
                    }
                );
            } else {
                showMascotMessage('همه اعضای خانواده آماده‌ان! یه بازی انتخاب کن یا با دکمه + بقیه رو اضافه کن! 🎮', 4000);
            }
        }
    }, 500);
}

function getSelectedDomainTab(availableDomains) {
    if (state.selectedDomain && availableDomains.includes(state.selectedDomain)) {
        return state.selectedDomain;
    }
    return availableDomains[0];
}


// ---------- v1.3.3: افکت Tilt (حداکثر ۵ درجه) ----------
let _tiltRaf = null;


function attachCardTilt(container) {
    if (!container) return;
    // روی دستگاه‌های لمسی، pointerType === 'touch' نادیده گرفته می‌شود
    if (container.__tiltBound) return;
    container.__tiltBound = true;

    const MAX_DEG = 5;

    function reset(card) {
        if (!card) return;
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
    }

    container.addEventListener('pointermove', (ev) => {
        if (ev.pointerType === 'touch') return;
        const card = ev.target && ev.target.closest ? ev.target.closest('.game-card-lumo') : null;
        if (!card) return;
        if (_tiltRaf) cancelAnimationFrame(_tiltRaf);
        _tiltRaf = requestAnimationFrame(() => {
            const r = card.getBoundingClientRect();
            if (!r.width || !r.height) return;
            const px = (ev.clientX - r.left) / r.width - 0.5;
            const py = (ev.clientY - r.top) / r.height - 0.5;
            card.style.setProperty('--tilt-y', (px * MAX_DEG * 2).toFixed(2) + 'deg');
            card.style.setProperty('--tilt-x', (-py * MAX_DEG * 2).toFixed(2) + 'deg');
        });
    }, { passive: true });

    container.addEventListener('pointerleave', (ev) => {
        const card = ev.target && ev.target.closest ? ev.target.closest('.game-card-lumo') : null;
        reset(card);
    }, { passive: true });
}

// ---------- v1.3.3: چرخش تم (کودک → نوجوان → بزرگسال) ----------
function cycleTheme() {
    const order = ['child', 'teen', 'adult'];
    const current = (state && state.themeOverride) || (state && state.ageGroup) || 'child';
    const next = order[(order.indexOf(current) + 1) % order.length];
    if (state) {
        state.themeOverride = next;
        saveState();
    }
    applyTheme(next);
    playSound('click');
    const names = { child: 'کودک', teen: 'نوجوان', adult: 'بزرگسال' };
    showMascotMessage('تم ' + names[next] + ' فعال شد 🎨', 2200);
}


// صفحهٔ تمرین‌ها (v1.7.2)

// ===== حالت دیباگ (v1.8.4) =====
function toggleDebugMode() {
    state.debugMode = !state.debugMode;
    if (typeof saveState === 'function') saveState();
    showTrainPage();
}

function startDebugTask(key) {
    if (!ASSESSMENT_META[key]) return;
    window.__debugTask = true;
    window.isInAssessment = true;
    state.currentAssessmentQueue = [key];
    state.currentAssessmentIndex = 0;
    state.assessmentStatus = 'in_progress';
    startAssessmentGame(key);
}

function renderDebugBar() {
    const host = document.getElementById('screen-train');
    if (!host) return;
    let bar = document.getElementById('debug-bar');
    const on = !!state.debugMode;
    const tasks = ['corsi', 'flanker', 'n-back', 'srt', 'task-switching', 'tower-london'];
    let html = '<div style="display:flex;justify-content:flex-end;margin-bottom:8px;">' +
        '<button type="button" onclick="toggleDebugMode()" style="font-size:11px;font-weight:800;padding:6px 12px;border-radius:999px;border:1px solid ' + (on ? '#d63031' : '#ccc') + ';background:' + (on ? '#ffecec' : 'transparent') + ';color:' + (on ? '#d63031' : '#666') + ';cursor:pointer;">' +
        (on ? '● حالت دیباگ روشن' : '⚙ حالت دیباگ') + '</button></div>';
    if (on) {
        html += '<div id="debug-tasks" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">';
        tasks.forEach(function (k) {
            html += '<button type="button" onclick="startDebugTask(\'' + k + '\')" style="font-size:11px;padding:6px 10px;border-radius:8px;border:1px solid #ddd;background:#fff;cursor:pointer;">' +
                (ASSESSMENT_META[k].name || k) + '</button>';
        });
        html += '</div>';
    }
    if (!bar) { bar = document.createElement('div'); bar.id = 'debug-bar'; host.insertBefore(bar, host.firstChild); }
    bar.innerHTML = html;
}

function showTrainPage() {
    history.pushState({ page: 'train' }, '');
    showScreen('screen-train');
    renderLumosityGrid();
    renderDebugBar();
    renderDebugNavItem();
    refreshIcons();
}

// v1.8.4: در حالت دیباگ، میان‌بر تاور لندن در نوار پایین
function renderDebugNavItem() {
    const nav = document.getElementById('app-nav');
    if (!nav) return;
    const existing = document.getElementById('nav-debug-tower');
    if (!state.debugMode) { if (existing) existing.remove(); return; }
    if (existing) return;
    const btn = document.createElement('button');
    btn.id = 'nav-debug-tower';
    btn.className = 'app-nav-item';
    btn.setAttribute('aria-label', 'دیباگ: حل مسئله');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="M8 6h8"/><path d="M8 12h8"/></svg><span>تاور</span>';
    btn.onclick = function () { startDebugTask('tower-london'); };
    nav.appendChild(btn);
}

function renderLumosityGrid() {
    const container = document.getElementById('train-games-grid');
    if (!container) return;
    container.innerHTML = '';

    const domainOrder = ['working_memory', 'attention', 'processing_speed', 'flexibility', 'problem_solving'];
    const ageGroup = state.ageGroup || 'child';

    const availableDomains = domainOrder.filter(domainKey => {
        let games = GAME_KEYS.filter(k => GAME_META[k].domain === domainKey);
        if (state.readFreeMode) games = games.filter(k => !GAME_META[k].needsText);
        return games.length > 0;
    });
    if (availableDomains.length === 0) return;

    const selected = getSelectedDomainTab(availableDomains);

    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'domain-tabs';
    availableDomains.forEach(domainKey => {
        const domain = DOMAINS[domainKey];
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'domain-tab' + (domainKey === selected ? ' active' : '');
        tab.style.setProperty('--domain-color', domain.color);
        tab.innerHTML = `<i data-lucide="${domain.icon}"></i><span>${domain.name}</span>`;
        tab.onclick = () => {
            if (state.selectedDomain === domainKey) return;
            playSound('click');
            state.selectedDomain = domainKey;
            saveState();
            renderLumosityGrid();
        };
        tabsContainer.appendChild(tab);
    });
    container.appendChild(tabsContainer);

    const domain = DOMAINS[selected];
    let gamesInDomain = GAME_KEYS.filter(k => GAME_META[k].domain === selected);
    if (state.readFreeMode) gamesInDomain = gamesInDomain.filter(k => !GAME_META[k].needsText);

    const section = document.createElement('div');
    section.className = 'domain-section';
    section.style.animation = 'screenFadeIn 0.3s ease-out';

    let gameIndex = 0;
    gamesInDomain.forEach(key => {
        const meta = GAME_META[key];
        const maxLvl = getMaxLevelForGame(key, ageGroup);
        const lvl = Math.min(getLevel(key), maxLvl);
        const best = getBest(key);
        const maxCfg = GAME_CONFIGS[key][maxLvl];
        const isMaxed = lvl === maxLvl && maxCfg && best >= maxCfg.threshold;

        let recordHtml;
        if (meta.timeBased) {
            const bestTime = state.games[key].bestTime;
            recordHtml = bestTime
                ? `<span class="lumo-badge">⏱️ ${toFa(bestTime)}s</span>`
                : `<span class="lumo-badge">⏱️ —</span>`;
        } else {
            recordHtml = `<span class="lumo-badge">🏆 ${toFa(best)}</span>`;
        }

        const card = document.createElement('button');
        card.className = 'game-card-lumo';
        card.setAttribute('data-game', key);
        card.style.setProperty('--domain-color', domain.color);
        card.style.setProperty('--domain-bg', domain.bgColor);
        card.style.setProperty('--i', String(gameIndex));
        card.style.setProperty('--lvl-pct', Math.round((lvl / maxLvl) * 100) + '%');
        card.innerHTML = `
            <div class="gcard-main">
                <div class="lumo-card-img">
                    <i data-lucide="${meta.icon}"></i>
                </div>
                <div class="lumo-card-info">
                    <div class="lumo-card-title">${meta.name}</div>
                    <div class="lumo-card-desc">${meta.desc}</div>
                </div>
            </div>
            <div class="gcard-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${maxLvl}" aria-valuenow="${lvl}"
                 aria-label="سطح ${toFa(lvl)} از ${toFa(maxLvl)}">
                <div class="gcard-progress-fill"></div>
            </div>
            <div class="lumo-card-badges">
                <span class="lumo-badge ${isMaxed ? 'maxed' : ''}">
                    ${isMaxed ? '⭐ استاد' : 'سطح ' + toFa(lvl) + ' از ' + toFa(maxLvl)}
                </span>
                ${recordHtml}
            </div>
        `;
        card.onclick = () => { playSound('click'); startGame(key); };
        section.appendChild(card);
        gameIndex++;
    });
    container.appendChild(section);
    refreshIcons();
    attachCardTilt(section);
}

function showStreakInfo() {
    const streak = state.streak || 0;
    let msg = '';
    
    if (streak >= 7) {
        msg = `🔥 عالیه! <span class="num-isolate">${toFa(streak)}</span> روز پیاپی داری بازی می‌کنی!`;
    } else if (streak >= 3) {
        msg = `🔥 خوب داری پیش می‌ری! <span class="num-isolate">${toFa(streak)}</span> روز پیاپی.`;
    } else if (streak >= 1) {
        msg = `🔥 امروز <span class="num-isolate">${toFa(streak)}</span> روزه که پیاپی اومدی!`;
    } else if (state.lastPlayDate) {
        msg = 'نگران نباش! هر روز یه شروع جدیدِ. بیا امروز از نو شروع کنیم! 💪';
    } else {
        msg = 'هنوز سابقه‌ای نداری. اولین بازی امروز رو شروع کن!';
    }
    
    showModal('🔥 روزهای پیاپی', msg + '<br><br>هر روز بازی کنی، روزهای پیاپی‌ت بیشتر می‌شه!',
        [{ text: 'فهمیدم', class: 'primary', action: closeModal }]);
}

function showAlbum() {
    if (typeof loadExtraCss === 'function') loadExtraCss();
    history.pushState({ page: 'album' }, '');
    showScreen('screen-album');

    const grid = document.getElementById('album-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const ageGroup = state.ageGroup || 'child';
    let earnedCount = 0, total = 0, cellIndex = 0;

    GAME_KEYS.forEach((key) => {
        const meta = GAME_META[key];
        const domain = DOMAINS[meta.domain];
        const maxLvl = getMaxLevelForGame(key, ageGroup);
        total += maxLvl;

        const header = document.createElement('div');
        header.className = 'album-group-title';
        header.innerHTML = `<i data-lucide="${meta.icon}" style="color:${domain.color};"></i><span>${meta.name}</span>`;
        grid.appendChild(header);

        for (let lvl = 1; lvl <= maxLvl; lvl++) {
            const earned = hasBadge(key, lvl);
            if (earned) earnedCount++;
            const cell = document.createElement('div');
            cell.className = 'album-cell';
            cell.style.animationDelay = (cellIndex * 25) + 'ms';
            cellIndex++;
            cell.innerHTML = `
                <div class="album-badge ${earned ? 'earned' : 'locked'}" ${earned ? 'title="کسب شده"' : 'aria-label="قفل"'}>
                    ${earned ? LEVEL_MEDALS[lvl] : '🔒'}
                </div>
                <div class="album-label">سطح ${toFa(lvl)}</div>
            `;
            grid.appendChild(cell);
        }
    });

    const countEl = document.getElementById('album-count');
    if (countEl) countEl.innerText = `${toFa(earnedCount)} از ${toFa(total)}`;

    const bar = document.getElementById('album-bar');
    if (bar) {
        const pct = total > 0 ? Math.round((earnedCount / total) * 100) : 0;
        bar.style.width = '0%';
        setTimeout(() => { bar.style.width = pct + '%'; }, 80);
    }

    refreshIcons();
}





function renderDailyWorkoutCard() {
    // v1.7.3: کارت تمرین داخل کارت خانه رندر می‌شود
    const card = document.getElementById('home-workout-card');
    const preview = document.getElementById('dw-games-preview');
    const desc = document.getElementById('dw-desc');
    const btn = document.getElementById('dw-start-btn');
    if (!card) return;

    const today = new Date().toISOString().slice(0, 10);
    let dw = state.dailyWorkout;

    if (!dw || dw.date !== today) {
        const selected = generateSmartWorkout();
        state.dailyWorkout = { date: today, games: selected, completed: [] };
        saveState();
        dw = state.dailyWorkout;
    }

    card.style.display = 'block';
    preview.innerHTML = '';
    
    const allCompleted = dw.completed.length === dw.games.length;
    
    if (allCompleted) {
        card.classList.add('finished');
        desc.innerText = 'آفرین! تمرین امروز رو با موفقیت تموم کردی. 🎉';
        btn.innerText = 'تمرین امروز انجام شد ✓';
        btn.disabled = true;
    } else {
        card.classList.remove('finished');
        if (state.assessmentCompleted) {
            desc.innerText = 'این ۳ بازی بر اساس ارزیابی اولیه انتخاب شدن تا روی نقاط ضعفت کار کنیم! 🧠';
        } else {
            desc.innerText = '۳ بازی آماده‌ست تا مغزت رو تقویت کنی!';
        }
        btn.innerHTML = 'شروع تمرین <i data-lucide="rocket" style="width:18px;height:18px;margin-right:6px;"></i>';
        btn.disabled = false;
    }

    dw.games.forEach((gameKey, index) => {
        const meta = GAME_META[gameKey];
        const isCompleted = dw.completed.includes(index);
        
        const div = document.createElement('div');
        div.className = `dw-game-icon ${isCompleted ? 'completed' : ''}`;
        div.innerHTML = `<i data-lucide="${meta.icon}"></i>`;
        preview.appendChild(div);
    });
    if (typeof refreshIcons === 'function') refreshIcons();   // v1.8.2
}

function generateSmartWorkout() {
    let selected = [];
    let usedDomains = new Set();

    let validGames = GAME_KEYS.filter(key => {
        if (state.readFreeMode && GAME_META[key].needsText) return false;
        return true;
    });

    let domainPriorities = {};
    if (state.assessmentCompleted && state.cognitiveProfile) {
        for (let d in state.cognitiveProfile) {
            let score = state.cognitiveProfile[d] !== null ? state.cognitiveProfile[d] : 50;
            domainPriorities[d] = 100 - score; 
        }
    }

    // v1.7.4: هدف کاربر بالاترین وزن را دارد
    const targetGoals = (state && Array.isArray(state.userGoals)) ? state.userGoals : [];

    let candidates = validGames.map(key => {
        const lvl = getLevel(key);
        const domain = GAME_META[key].domain;
        let basePriority = (4 - lvl) * 10;
        let assessmentPriority = 0;
        if (state.assessmentCompleted && domainPriorities[domain] !== undefined) {
            assessmentPriority = domainPriorities[domain] * 0.8;
        }
        // v1.7.4: اگر دامنهٔ بازی همان هدف کاربر باشد، ۵۰ امتیاز اضافه
        const goalBonus = (targetGoals.indexOf(domain) !== -1) ? 50 : 0;   // v1.8.6
        let totalPriority = basePriority + assessmentPriority + goalBonus + Math.random() * 5;
        return { key, domain, priority: totalPriority };
    });

    candidates.sort((a, b) => b.priority - a.priority);

    for (let c of candidates) {
        if (selected.length >= 3) break;
        if (!usedDomains.has(c.domain)) {
            selected.push(c.key);
            usedDomains.add(c.domain);
        }
    }
    
    if (selected.length < 3) {
        for (let c of candidates) {
            if (selected.length >= 3) break;
            if (!selected.includes(c.key)) selected.push(c.key);
        }
    }

    return selected;
}

function startDailyWorkout() {
    playSound('click');
    const dw = state.dailyWorkout;
    if (!dw || dw.completed.length >= dw.games.length) return;

    const nextIndex = dw.games.findIndex((_, i) => !dw.completed.includes(i));
    if (nextIndex === -1) return;

    window.isInDailyWorkout = true;
    window.isInAssessment = false;
    startGame(dw.games[nextIndex]);
}


// صفحهٔ تنظیمات (v1.4.6)
function showSettings() {
    if (typeof loadExtraCss === 'function') loadExtraCss();
    history.pushState({ page: 'settings' }, '');
    showScreen('screen-settings');
    if (typeof refreshIcons === 'function') refreshIcons();
}

function showStats() {
    if (typeof loadExtraCss === 'function') loadExtraCss();
    history.pushState({ page: 'stats' }, '');
    showScreen('screen-stats');
    renderStatsPage();
}

function _donutSvg(percent, size, stroke) {
    const s = size || 84;
    const sw = stroke || 8;
    const r = (s - sw) / 2;
    const c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, percent));
    const off = c - (pct / 100) * c;
    return `<svg viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" role="img" aria-label="${toFa(Math.round(pct))} درصد">
        <circle class="track" cx="${s / 2}" cy="${s / 2}" r="${r}"></circle>
        <circle class="bar" cx="${s / 2}" cy="${s / 2}" r="${r}"
            stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"></circle>
    </svg>`;
}

function _radarSvg(items) {
    // items: [{ value, label }] یا [number]
    const values = (items || []).map((it) => {
        if (it && typeof it === 'object') return { value: Number(it.value) || 0, label: it.label || '' };
        return { value: Number(it) || 0, label: '' };
    });
    const size = 240;
    const cx = size / 2, cy = size / 2;
    const R = 84;
    const n = values.length;
    const pt = (i, k) => {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2;
        return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k];
    };

    let grid = '';
    for (let ring = 1; ring <= 4; ring++) {
        const k = ring / 4;
        const pts = [];
        for (let i = 0; i < n; i++) pts.push(pt(i, k).map((v) => v.toFixed(1)).join(','));
        grid += `<polygon class="grid-line" points="${pts.join(' ')}"></polygon>`;
    }
    let axes = '';
    for (let i = 0; i < n; i++) {
        const [x, y] = pt(i, 1);
        axes += `<line class="axis" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"></line>`;
    }
    const shapePts = values.map((v, i) => {
        const k = Math.max(0.04, Math.min(1, v.value / 100));
        return pt(i, k).map((x) => x.toFixed(1)).join(',');
    });
    let dots = '', labels = '';
    values.forEach((v, i) => {
        const k = Math.max(0.04, Math.min(1, v.value / 100));
        const [x, y] = pt(i, k);
        dots += `<circle class="dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"></circle>`;
        const [lx, ly] = pt(i, 1.26);
        labels += `<text class="lbl" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${v.label}</text>`;
    });

    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="نیم‌رخ شناختی پنج دامنه">
        ${grid}${axes}
        <polygon class="shape" points="${shapePts.join(' ')}"></polygon>
        ${dots}${labels}
    </svg>`;
}

function _domainPercents(ageGroup) {
    const out = [];
    // v1.5.8: اگر ارزیابی علمی انجام شده، اولویت با cognitiveProfile است
    const useProfile = !!(state.assessmentCompleted && state.cognitiveProfile
        && typeof state.cognitiveProfile === 'object');

    for (const domainKey in DOMAINS) {
        const games = GAME_KEYS.filter((k) => GAME_META[k].domain === domainKey);
        let totalLvl = 0, maxLvlSum = 0;
        games.forEach((k) => {
            const maxLvl = getMaxLevelForGame(k, ageGroup);
            maxLvlSum += (maxLvl - 1);
            totalLvl += Math.max(0, Math.min(getLevel(k), maxLvl) - 1);
        });
        const fallback = maxLvlSum > 0 ? Math.round((totalLvl / maxLvlSum) * 100) : 0;

        let percent = fallback;
        let fromAssessment = false;
        if (useProfile) {
            const v = state.cognitiveProfile[domainKey];
            if (typeof v === 'number' && isFinite(v) && v > 0) {
                percent = Math.round(v);
                fromAssessment = true;
            }
        }

        out.push({ key: domainKey, domain: DOMAINS[domainKey], percent, fromAssessment });
    }
    return out;
}

function _overallAccuracy() {
    const log = state.sessionLog || [];
    if (!log.length) return null;
    let correct = 0, rounds = 0;
    log.slice(-30).forEach((s) => {
        correct += s.correctCount || 0;
        rounds += s.roundCount || 0;
    });
    if (!rounds) return null;
    return Math.round((correct / rounds) * 100);
}

function renderScoreTrend() {
    const box = document.getElementById('stats-trend');
    if (!box) return;

    const log = (state.sessionLog || []).slice(-12);
    if (log.length < 2) {
        box.innerHTML = '<div class="empty">به‌اندازهٔ کافی جلسه ثبت نشده است. چند بازی انجام بده!</div>';
        return;
    }

    const scores = log.map((s) => Math.max(0, s.score || 0));
    const maxS = Math.max(...scores, 1);
    const minS = Math.min(...scores, 0);
    const W = 320, H = 90, pad = 6;
    const span = Math.max(1, maxS - minS);

    const pts = scores.map((v, i) => {
        const x = pad + (i / (scores.length - 1)) * (W - pad * 2);
        const y = H - pad - ((v - minS) / span) * (H - pad * 2);
        return [x, y];
    });

    const line = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = line + ` L${(W - pad).toFixed(1)} ${H - pad} L${pad} ${H - pad} Z`;
    const dots = pts.map((p) => `<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.5"></circle>`).join('');

    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="روند امتیاز ۱۲ جلسهٔ آخر">
        <path class="area" d="${area}"></path>
        <path class="line" d="${line}"></path>
        ${dots}
    </svg>`;
}

function renderStatsPage() {
    // v1.4.7: دکمهٔ ارزیابی علمی در بالای صفحهٔ سنجش شناختی
    renderStatsAssessmentCta();
    const ageGroup = state.ageGroup || 'child';

    let totalLevels = 0, maxPossibleLevels = 0;
    for (const key of GAME_KEYS) {
        const maxLvl = getMaxLevelForGame(key, ageGroup);
        totalLevels += Math.min(getLevel(key), maxLvl);
        maxPossibleLevels += maxLvl;
    }

    const badgeCount = countBadges();
    const maxPossibleBadges = getTotalBadgeCount(ageGroup);

    const levelPart = maxPossibleLevels > 0 ? (totalLevels / maxPossibleLevels) * 800 : 0;
    const badgePart = maxPossibleBadges > 0 ? (badgeCount / maxPossibleBadges) * 200 : 0;
    const newBPI = Math.round(levelPart + badgePart);

    const bpiEl = document.getElementById('stats-bpi');
    if (bpiEl) bpiEl.innerText = toFa(newBPI);
    const bpiDesc = document.getElementById('stats-bpi-desc');
    if (bpiDesc) bpiDesc.innerText = 'سطح تسلط فعلی شما در تمام مهارت‌ها (از ۱۰۰۰)';

    const ringBox = document.getElementById('stats-donut');
    if (ringBox) ringBox.innerHTML = _donutSvg((newBPI / 1000) * 100, 84);

    const streakEl = document.getElementById('stats-streak');
    if (streakEl) streakEl.innerText = toFa(state.streak || 0);
    const badgesEl = document.getElementById('stats-badges');
    if (badgesEl) badgesEl.innerText = toFa(badgeCount);

    const accEl = document.getElementById('stats-accuracy');
    if (accEl) {
        const acc = _overallAccuracy();
        accEl.innerText = acc === null ? '—' : toFa(acc) + '٪';
    }

    // رادار
    const domains = _domainPercents(ageGroup);
    const radarBox = document.getElementById('stats-radar');
    if (radarBox) {
        radarBox.innerHTML = _radarSvg(domains.map((d) => ({ value: d.percent, label: d.domain.name })));
    }

    // لیست دامنه‌ها
    const domainContainer = document.getElementById('stats-domains');
    if (domainContainer) {
        domainContainer.innerHTML = '';
        domains.forEach(({ domain, percent, fromAssessment }) => {
            const row = document.createElement('div');
            row.className = 'an-domain-row';
            const badge = fromAssessment
                ? '<span style="font-size:9px;font-weight:800;padding:1px 6px;border-radius:8px;background:rgba(0,0,0,.06);margin-inline-start:6px;">از ارزیابی</span>'
                : '';
            row.innerHTML = `
                <div class="an-domain-name">
                    <i data-lucide="${domain.icon}" style="color:${domain.color};"></i>
                    <span>${domain.name}</span>${badge}
                </div>
                <div class="an-domain-pct"><span class="num-isolate">${toFa(percent)}</span>٪</div>
                <div class="an-domain-bar">
                    <div class="an-domain-fill" style="background:${domain.color}; width:0%;" data-target="${percent}%"></div>
                </div>
            `;
            domainContainer.appendChild(row);
        });

        setTimeout(() => {
            domainContainer.querySelectorAll('.an-domain-fill').forEach((bar) => {
                bar.style.width = bar.dataset.target;
            });
        }, 80);
    }

    renderActivityChart();
    renderScoreTrend();
    refreshIcons();
}


// دکمهٔ ورود به ارزیابی / مشاهدهٔ پروفایل شناختی (v1.4.7)
function renderStatsAssessmentCta() {
    const box = document.getElementById('stats-assessment-cta');
    if (!box) return;

    const done = !!state.assessmentCompleted;
    const label = done ? 'مشاهده پروفایل شناختی' : 'شروع ارزیابی علمی';
    const handler = done ? 'showAssessmentResult()' : 'startAssessment()';

    box.innerHTML = '<button class="asm-start-btn" type="button" onclick="' + handler + '">' + label + '</button>';
}

function renderActivityChart() {
    const container = document.getElementById('stats-activity');
    if (!container) return;
    container.innerHTML = '';

    const days = [];
    const dayNames = ['یک', 'دو', 'سه', 'چهار', 'پنج', 'جمعه', 'شنبه'];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        days.push({ dateStr: d.toISOString().slice(0, 10), label: dayNames[d.getDay()], count: 0 });
    }

    (state.gameHistory || []).forEach((entry) => {
        if (!entry.date) return;
        let ds;
        try { ds = new Date(entry.date).toISOString().slice(0, 10); } catch (e) { return; }
        const match = days.find((d) => d.dateStr === ds);
        if (match) match.count++;
    });

    const maxCount = Math.max(...days.map((d) => d.count), 1);

    days.forEach((day) => {
        const h = (day.count / maxCount) * 100;
        const el = document.createElement('div');
        el.className = 'activity-day';
        el.innerHTML = `
            <div class="activity-count">${day.count > 0 ? toFa(day.count) : ''}</div>
            <div class="activity-bar-wrap">
                <div class="activity-bar" style="height:0%;" data-target="${h}%"></div>
            </div>
            <div class="activity-label">${day.label}</div>
        `;
        container.appendChild(el);
    });

    setTimeout(() => {
        container.querySelectorAll('.activity-bar').forEach((bar) => {
            bar.style.height = bar.dataset.target;
        });
    }, 80);
}



// ==========================================
// GOAL SETTING (v1.4.1) — انتخاب هدف پس از ارزیابی
// ==========================================

// نگاشت دامنه → آیکون و رنگ از DOMAINS خوانده می‌شود


// بنر ارزیابی نیمه‌کاره (v1.4.4)
function renderAssessmentResume() {
    const box = document.getElementById('dash-resume');
    if (!box) return;

    const pending = state.assessmentStatus === 'in_progress' && !state.assessmentCompleted;
    if (!pending) { box.hidden = true; return; }

    const total = (state.currentAssessmentQueue || []).length;
    const done = state.currentAssessmentIndex || 0;
    const left = Math.max(0, total - done);
    const msg = document.getElementById('dash-resume-msg');
    if (msg) {
        msg.innerText = left > 0
            ? toFa(left) + ' مرحله باقی مانده — از همان‌جا ادامه بده'
            : 'برای دیدن نتیجه، ارزیابی را کامل کن';
    }
    box.hidden = false;
}

// نشانگر هدف فعال در بالای داشبورد (v1.4.1)
function renderGoalChip() {
    const box = document.getElementById('dash-goal');
    if (!box) return;

    const g = (typeof goalLabel === 'function') ? goalLabel() : null;

    // حالت بدون هدف: دعوت ملایم (جلوگیری از بن‌بست اگر کاربر ارزیابی را رد کند)
    if (!g) {
        box.hidden = false;
        box.classList.add('is-empty');
        box.style.removeProperty('--goal-color');
        box.innerHTML =
            '<span class="dash-goal-icon" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/></svg>' +
            '</span>' +
            '<span class="dash-goal-body">' +
                '<span class="dash-goal-kicker">هنوز هدفی انتخاب نکردی</span>' +
                '<span class="dash-goal-msg">هدف خودت رو انتخاب کن تا تمرین‌ها شخصی‌سازی بشن</span>' +
            '</span>' +
            '<button class="dash-goal-cta" type="button" onclick="showGoalSetting()">انتخاب</button>';
        return;
    }

    box.classList.remove('is-empty');

    box.hidden = false;
    box.style.setProperty('--goal-color', g.color);
    box.innerHTML = 
        '<span class="dash-goal-icon" aria-hidden="true"><i data-lucide="' + g.icon + '"></i></span>' +
        '<span class="dash-goal-body">' +
            '<span class="dash-goal-kicker">هدف من</span>' +
            '<span class="dash-goal-msg">' + g.message + '</span>' +
        '</span>' +
        '<button class="dash-goal-edit" type="button" onclick="showGoalSetting()" aria-label="تغییر هدف">' +
            '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>' +
        '</button>';

    if (typeof refreshIcons === 'function') refreshIcons(box);
}

function renderGoalOptions() {
    const box = document.getElementById('goal-options');
    if (!box) return;

    const ageGroup = (state && state.ageGroup) || 'child';
    box.innerHTML = '';

    Object.keys(DOMAINS).forEach((domainKey, i) => {
        const domain = DOMAINS[domainKey];
        const message = (typeof getGoalMessage === 'function') ? getGoalMessage(domainKey, ageGroup) : 
            ((GOAL_MESSAGES[domainKey] || {})[ageGroup === 'child' ? 'child' : 'adult'] || '');
        const selected = (Array.isArray(state.userGoals) ? state.userGoals : []).indexOf(domainKey) !== -1;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'goal-card' + (selected ? ' is-selected' : '');
        card.setAttribute('role', 'radio');
        card.setAttribute('aria-checked', selected ? 'true' : 'false');
        card.setAttribute('data-domain', domainKey);
        card.style.setProperty('--domain-color', domain.color);
        card.style.setProperty('--i', String(i));
        card.onclick = function () { chooseGoal(domainKey); };

        card.innerHTML = 
            '<span class="goal-card-icon" aria-hidden="true">' +
                '<i data-lucide="' + domain.icon + '"></i>' +
            '</span>' +
            '<span class="goal-card-body">' +
                '<span class="goal-card-domain">' + domain.name + '</span>' +
                '<span class="goal-card-msg">' + message + '</span>' +
            '</span>' +
            '<span class="goal-card-check" aria-hidden="true">' +
                '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>' +
            '</span>';

        box.appendChild(card);
    });

    if (typeof refreshIcons === 'function') refreshIcons(box);
}

// ورود به صفحهٔ هدف‌گذاری
function showGoalSetting() {
    // v1.5.6: هدف‌گذاری فقط پس از ارزیابی علمی
    if (!state.assessmentCompleted) {
        showModal('🧠 نیاز به ارزیابی',
            'برای انتخاب هدف و شخصی‌سازی تمرین‌ها، ابتدا باید ارزیابی علمی شناختی را انجام دهید.',
            [{ text: 'باشه', class: 'primary', action: closeModal }]);
        return;
    }
    if (typeof loadExtraCss === 'function') loadExtraCss();
    history.pushState({ page: 'goal' }, '');
    showScreen('screen-goal-setting');
    renderGoalOptions();
}

// از صفحهٔ نتیجهٔ ارزیابی (یا هر جای دیگر) به هدف‌گذاری برو
function goToGoalSetting() {
    // اگر کاربر قبلاً هدفی انتخاب کرده، مستقیم به منو
    if (Array.isArray(state.userGoals) && state.userGoals.length) { goToMenu(); return; }
    playSound('click');
    showGoalSetting();
}

// انتخاب هدف: ذخیره + بازگشت به منو
function chooseGoal(domainKey) {
    if (!DOMAINS[domainKey]) return;
    if (!Array.isArray(state.userGoals)) state.userGoals = [];

    // v1.8.6: toggle چندگانه
    const at = state.userGoals.indexOf(domainKey);
    if (at === -1) state.userGoals.push(domainKey);
    else state.userGoals.splice(at, 1);

    state.userGoalAt = Date.now();
    saveState();
    playSound(at === -1 ? 'win' : 'click');
    if (typeof haptic === 'function') haptic('level');

    document.querySelectorAll('.goal-card').forEach(function (c) {
        const on = state.userGoals.indexOf(c.getAttribute('data-domain')) !== -1;
        c.classList.toggle('is-selected', on);
        c.setAttribute('aria-checked', on ? 'true' : 'false');
    });

    // دکمهٔ ادامه (یک‌بار ساخته می‌شود)
    let bar = document.getElementById('goal-continue-bar');
    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'goal-continue-bar';
        bar.style.cssText = 'margin:16px auto 0;text-align:center;';
        bar.innerHTML = '<button type="button" class="domain-tab" style="font-size:14px;padding:10px 26px;" onclick="goToMenu()">ادامه</button>';
        const host = document.getElementById('screen-goal-setting') || document.body;
        host.appendChild(bar);
    }
}

// برچسب کوتاه هدف برای هدر داشبورد
function goalLabel() {
    const g = (state && Array.isArray(state.userGoals)) ? state.userGoals[0] : null;
    if (!g || !DOMAINS[g]) return null;
    const d = DOMAINS[g];
    const ageGroup = state.ageGroup || 'child';
    const msg = (typeof getGoalMessage === 'function') ? getGoalMessage(g, ageGroup) : '';
    const extra = (state.userGoals.length > 1) ? (' +' + toFa(state.userGoals.length - 1)) : '';
    return { key: g, name: d.name + extra, icon: d.icon, color: d.color, message: msg };
}

function startAssessment() {
    if (state.assessmentCompleted) { showAssessmentResult(); return; }

    // v1.5.6: توضیح پیش از شروع ارزیابی
    showModal('🧠 ارزیابی علمی شناختی',
        'ارزیابی علمی شناختی شامل ۵ آزمون است (حافظه، توجه، سرعت، بازداری). این آزمون‌ها استاندارد هستند و حدود ۱۵ دقیقه طول می‌کنند.<br><br>' +
        'برای بهترین نتیجه: در محیطی آرام و بدون مزاحمت باشید، با دقت گوش کنید و پاسخ دهید.',
        [
            { text: 'شروع', class: 'primary', action: () => { closeModal(); _startAssessmentFlow(); } },
            { text: 'انصراف', class: 'secondary', action: closeModal }
        ]);
}

function _startAssessmentFlow() {
    // v1.4.2: اگر ارزیابی نیمه‌کاره مانده، از همان ایندکس ادامه بده
    const resuming = state.assessmentStatus === 'in_progress'
        && Array.isArray(state.currentAssessmentQueue)
        && state.currentAssessmentQueue.length > 0
        && state.currentAssessmentIndex < state.currentAssessmentQueue.length;

    playSound('click');
    window.isInAssessment = true;
    window.isInDailyWorkout = false;
    window.forceAssessmentLevel1 = false;
    state.assessmentStatus = 'in_progress';

    if (!resuming) {
        const battery = (typeof getAssessmentBattery === 'function')
            ? getAssessmentBattery(state.ageGroup) : [];
        if (!battery.length) { showAssessmentResult(); return; }

        state.currentAssessmentQueue = battery.slice();
        state.currentAssessmentIndex = 0;
        state.assessmentDomains = battery.map(function (k) {
            return ASSESSMENT_META[k] ? ASSESSMENT_META[k].domain : null;
        });
        state.cognitiveProfile = {
            working_memory: null, attention: null,
            processing_speed: null, flexibility: null,
            problem_solving: null
        };
        state.assessmentData = { rawTrials: [], scores: {} };
        state._savedLevelsForAssessment = null;   // دیگر سطح بازی‌ها دست‌کاری نمی‌شود
        state.assessmentProgress = { startedAt: Date.now(), pausedAt: null, pausedAtIndex: 0 };
    }

    saveState();
    startAssessmentGame(state.currentAssessmentQueue[state.currentAssessmentIndex]);
}

// ==========================================
// ASSESSMENT FLOW (v1.4.2)
// ==========================================

// اجرای یک بازی ارزیابی از روی رجیستری موتور
function startAssessmentGame(key) {
    // v1.4.2: CSS صفحه‌های ارزیابی تنبل است (خارج از مسیر رندر اولیه)
    if (typeof loadExtraCss === 'function') loadExtraCss();

    const meta = ASSESSMENT_META[key];
    if (!meta) { completeAssessmentStep(true); return; }

    const boot = () => {
        const engineApi = (typeof AssessmentEngine !== 'undefined') ? AssessmentEngine : null;
        const game = engineApi && engineApi.registry.get(key);
        if (!game) {
            console.error('assessment game missing:', key);
            completeAssessmentStep(true);
            return;
        }
        showScreen('screen-assessment');
        setAssessmentHeader(key);
        runAssessmentSession(game, key);
    };

    if (typeof AssessmentEngine !== 'undefined' && AssessmentEngine.registry.has(key)) {
        boot();
        return;
    }

    loadAssessmentScript(key).then(boot).catch((e) => {
        console.error('assessment load failed:', key, e);
        completeAssessmentStep(true);
    });
}

function setAssessmentHeader(key) {
    const meta = ASSESSMENT_META[key];
    const idx = state.currentAssessmentIndex;
    const total = state.currentAssessmentQueue.length;
    const t = document.getElementById('asm-title');
    if (t && meta) t.innerText = meta.name;
    const pr = document.getElementById('asm-progress');
    if (pr) {
        // v1.8.7: شمارندهٔ تسک + ترایال در نوار بالای صفحه (بدون تداخل با innerHTML بازی)
        const e = window.__assessmentEngine;
        const ti = (e && e.state) ? e.state.trialIndex : 0;
        const tt = (e && e.state) ? ((e.state.phase === 'practice') ? e.state.practiceTotal : e.state.testTotal) : 0;
        pr.innerText = 'تسک ' + toFa(idx + 1) + ' از ' + toFa(total) + (tt ? (' · ترایال ' + toFa(Math.min(ti, tt)) + ' از ' + toFa(tt)) : '');
    }
}

function runAssessmentSession(game, key) {
    const box = document.getElementById('asm-instructions');
    const stage = document.getElementById('asm-stage');
    const fb = document.getElementById('asm-feedback');
    if (stage) {
        // v1.8.6: شمارندهٔ ترایال بالای صحنه
    }
    if (fb) { fb.innerText = ''; fb.className = 'asm-feedback'; }
    if (box) {
        box.hidden = false;
        box.innerHTML = '<div class="asm-instr-card">' +
            (typeof game.instructionsHtml === 'function' ? game.instructionsHtml() : '') +
            '<button class="asm-start-btn" type="button" onclick="window.__asmStartPractice()">شروع تمرین</button>' +
            '</div>';
    }

    const engineApi = AssessmentEngine.create({
        game: game,
        deps: {
            onTrial: function (trial, isPractice) {
                // v1.8.6: به‌روزرسانی شمارندهٔ ترایال
                // v1.8.7: شمارنده در #asm-progress (پایدار در برابر innerHTML مرحله)
                const prEl = document.getElementById('asm-progress');
                if (prEl && engineApi && engineApi.state) {
                    const idxH = state.currentAssessmentIndex;
                    const totH = (state.currentAssessmentQueue || []).length;
                    const cur = engineApi.state.trialIndex;
                    const tot = (engineApi.state.phase === 'practice') ? engineApi.state.practiceTotal : engineApi.state.testTotal;
                    prEl.innerText = 'تسک ' + toFa(idxH + 1) + ' از ' + toFa(totH) + (tot ? (' · ترایال ' + toFa(Math.min(cur, tot)) + ' از ' + toFa(tot)) : '');
                }
                if (!isPractice || !fb) return;   // بازخورد فقط در تمرین
                if (game.ownFeedback) return;     // v1.4.4: بازی خودش بازخورد می‌دهد
                fb.innerText = trial.correct ? '✅ درست' : '❌ دوباره دقت کن';
                fb.className = 'asm-feedback ' + (trial.correct ? 'ok' : 'bad');
                // پیام UI با تایمر مستقل (نه clock) — دام ۱ در PROJECT_MEMORY
                setTimeout(function () {
                    if (fb) { fb.innerText = ''; fb.className = 'asm-feedback'; }
                }, 900);
            },
            onPhase: function (phase, meta) { renderAssessmentPhase(phase, game, box, meta); },
            onEnd: function (res) {
                // v1.6.6: خروج کاربر → بازگشت به منو بدون پرش از تسک
                if (res.reason === 'aborted') {
                    window.isInAssessment = false;
                    state.assessmentStatus = 'in_progress';
                    saveState();
                    goToMenu();
                    return;
                }
                // v1.5.2: گزارش پایان تسک + ذخیره در تاریخچه
                const taskKey = res.key || key;
                // v1.5.4: اگر کاربر در تمرین خارج شده، آزمونی ثبت نشده است
                const testTrials = (res.trials || []).filter(function (t) { return !t.isPractice; });
                if (testTrials.length === 0) {
                    console.warn('[Debrief] no test trials — user aborted in practice');
                    finishAssessmentGame(key, res.scores);
                    return;
                }
                let summary = null;
                try {
                    summary = (window.Debrief && res.trials)
                        ? window.Debrief.computeSummary(taskKey, res.trials) : null;
                    if (summary) {
                        if (!Array.isArray(state.assessmentHistory)) state.assessmentHistory = [];
                        state.assessmentHistory.push({
                            taskKey: taskKey,
                            date: new Date().toISOString(),
                            summary: summary
                        });
                        if (typeof saveDatabase === 'function') saveDatabase(state);
                    }
                } catch (e) {
                    console.warn('[Debrief] computeSummary failed for', taskKey, e);
                    summary = null;
                }

                if (summary) {
                    showDebriefOverlay(taskKey, summary, function () {
                        finishAssessmentGame(key, res.scores);
                    });
                } else {
                    console.warn('[Debrief] summary is null for', taskKey, res.trials);
                    finishAssessmentGame(key, res.scores);
                }
            }
        }
    });

    window.__assessmentEngine = engineApi;
    engineApi.start();
}

function renderAssessmentPhase(phase, game, box, meta) {
    // v1.5.4: فاز instructions — کارت توضیح باید همیشه دیده شود
    if (phase === 'instructions') {
        if (box) {
            box.hidden = false;
            if (game && typeof game.instructionsHtml === 'function') {
                box.innerHTML = '<div class="asm-instr-card">' +
                    game.instructionsHtml() +
                    '<button class="asm-start-btn" type="button" onclick="window.__asmStartPractice()">شروع تمرین</button>' +
                    '</div>';
                console.log('[renderAssessmentPhase] instructions shown, box.hidden=', box.hidden);
            }
        }
        return;
    }
    if (phase === 'practice-retry') {
        // v1.5.0/v1.5.4: دقت تمرین کافی نبود → موتور خودش دور تازه را می‌سازد
        if (box) box.hidden = true;
        const fb = document.getElementById('asm-feedback');
        if (fb) {
            const pct = (meta && typeof meta.accuracy === 'number')
                ? toFa(Math.round(meta.accuracy * 100)) + '٪' : '';
            fb.innerText = 'دقت تمرین ' + pct + ' بود — دوباره با دقت انجام بده';
            fb.className = 'asm-feedback bad';
        }
        return;
    }
    if (phase === 'practiceAborted') {
        // v1.5.0: تلاش‌های تمرین تمام شد → انتخاب کاربر
        if (!box) return;
        box.hidden = false;
        box.innerHTML = '<div class="asm-instr-card" id="asm-practice-abort">' +
            '<h2>تمرین کافی نبود</h2>' +
            '<p>دقت شما در تمرین به حد قبولی نرسید. می‌توانید با آگاهی ادامه دهید یا از ارزیابی خارج شوید.</p>' +
            '<button class="asm-start-btn" type="button" onclick="window.__asmContinueAfterPractice()">ادامه به آزمون</button>' +
            '</div>';
        return;
    }
    if (phase === 'ready') {
        if (!box) return;
        box.hidden = false;
        box.innerHTML = '<div class="asm-instr-card">' +
            '<h2>تمرین تمام شد</h2>' +
            '<p>حالا آزمون اصلی شروع می‌شود. این بار بازخوردی نمایش داده نمی‌شود.</p>' +
            '<button class="asm-start-btn" type="button" onclick="window.__asmStartTest()">شروع آزمون</button>' +
            '</div>';
        return;
    }
    if (phase === 'practice' || phase === 'test') {
        // v1.5.5: کارت «تمرین کافی نبود» هرگز نباید مخفی شود
        if (box && !box.querySelector('#asm-practice-abort')) box.hidden = true;
    }
}

// v1.5.0: تصمیم کاربر پس از شکست تمرین
window.__asmContinueAfterPractice = function () {
    const e = window.__assessmentEngine;
    if (!e) return;
    const box = document.getElementById('asm-instructions');
    if (box) box.hidden = true;
    playSound('click');
    e.beginTest();
};

// v1.5.0/v1.5.4: تلاش مجدد تمرین
window.__asmRetryPractice = function () {
    const e = window.__assessmentEngine;
    if (!e) return;
    const box = document.getElementById('asm-instructions');
    if (box) box.hidden = true;
    playSound('click');
    e.beginPractice();
};

window.__asmQuitAfterPractice = function () {
    const e = window.__assessmentEngine;
    if (!e) return;
    e.end('aborted');
};

window.__asmStartPractice = function () {
    const e = window.__assessmentEngine;
    if (!e) return;
    const box = document.getElementById('asm-instructions');
    if (box) box.hidden = true;
    playSound('click');
    e.beginPractice();
};

window.__asmStartTest = function () {
    const e = window.__assessmentEngine;
    if (!e) return;
    const box = document.getElementById('asm-instructions');
    if (box) box.hidden = true;
    playSound('click');
    e.beginTest();
};

// پایان یک بازی ارزیابی → دامنه و مرحلهٔ بعد
function finishAssessmentGame(key, scores) {
    // v1.8.4: در حالت دیباگ، صف ارزیابی را دنبال نکن
    if (window.__debugTask) {
        window.__debugTask = false;
        window.isInAssessment = false;
        if (typeof clock !== 'undefined') clock.clearAll();
        window.__assessmentEngine = null;
        showTrainPage();
        return;
    }
    const meta = ASSESSMENT_META[key];
    if (meta) state.cognitiveProfile[meta.domain] = scoreToPercent(key, scores);
    state.currentAssessmentIndex++;
    saveState();
    completeAssessmentStep(false);
}

function completeAssessmentStep(failed) {
    window.__assessmentEngine = null;
    if (typeof clock !== 'undefined') clock.clearAll();

    if (!failed && state.currentAssessmentIndex < state.currentAssessmentQueue.length) {
        startAssessmentGame(state.currentAssessmentQueue[state.currentAssessmentIndex]);
        return;
    }

    // v1.6.1: ارزیابی ناتمام نباید پروفایل شناختی نشان دهد
    if (failed && state.currentAssessmentIndex < state.currentAssessmentQueue.length) {
        window.isInAssessment = false;
        state.assessmentStatus = 'in_progress';
        saveState();
        showModal('ارزیابی ناقص',
            'شما ارزیابی را کامل نکردید. برای مشاهده پروفایل شناختی، باید همهٔ آزمون‌ها را کامل کنید.',
            [{ text: 'باشه', class: 'primary', action: goToMenu }]);
        return;
    }

    window.isInAssessment = false;
    state.assessmentCompleted = true;
    state.assessmentStatus = 'completed';
    state.assessmentProgress = null;
    saveState();
    showAssessmentResult();
}

// نگاشت نمرهٔ خام هر بازی → درصد ۰..۱۰۰ برای رادار
function scoreToPercent(key, sc) {
    if (!sc) return 0;
    const clamp = function (v) { return Math.max(0, Math.min(100, v)); };

    if (key === 'corsi') {
        return clamp(((sc.corsi_span_max || 0) / 9) * 100);
    }
    if (key === 'srt') {
        // v1.6.8: دقت واقعی (Go Hits + No-Go CR) وزن اصلی را دارد
        const rt = sc.srt_median_rt || 900;
        const speed = clamp(((1200 - rt) / 900) * 100);
        const acc = (typeof sc.srt_accuracy === 'number') ? sc.srt_accuracy : null;
        if (acc === null) return speed;
        const fa = sc.srt_false_alarm_rate || 0;
        return clamp(acc * 100 * 0.8 + speed * 0.2 - fa * 20);
    }
    if (key === 'tower-london') {
        // v1.8.5: ۸۰٪ دقت حل + ۲۰٪ نرخ بهینگی
        const valid = (typeof sc.tl_valid_trials === 'number') ? sc.tl_valid_trials : 0;
        const acc = (typeof sc.tl_accuracy === 'number') ? sc.tl_accuracy : 0;
        if (valid === 0 || acc <= 0) return 0;
        const opt = (typeof sc.tl_optimal_rate === 'number') ? sc.tl_optimal_rate : 0;
        return clamp(acc * 100 * 0.8 + opt * 100 * 0.2);
    }
    if (key === 'task-switching') {
        // v1.6.2: دقت بالا + هزینهٔ تغییر کم = امتیاز بالا
        const acc = (typeof sc.ts_accuracy === 'number') ? sc.ts_accuracy : 0;
        const cost = (typeof sc.ts_switch_cost === 'number') ? Math.max(0, sc.ts_switch_cost) : 400;
        return clamp(acc * 100 * 0.75 + Math.max(0, (400 - cost) / 400) * 25);
    }
    if (key === 'n-back') {
        // v1.5.7: d′ منفی/صفر ⟹ درصد پایین (بدون پاداش برای «کاری نکردن»)
        const dp = (typeof sc.nback_dprime === 'number') ? sc.nback_dprime : 0;
        return clamp((Math.max(0, dp) / 4) * 100);
    }
    if (key === 'classic-stroop' || key === 'flanker') {
        const acc = (sc.st_accuracy !== undefined ? sc.st_accuracy : sc.fl_accuracy) || 0;
        const rt = (sc.st_median_rt !== undefined ? sc.st_median_rt : sc.fl_median_rt) || 900;
        const speed = Math.max(0, (1400 - rt) / 1400) * 20;
        return clamp(acc * 100 * 0.8 + speed);
    }
    return 0;
}

// v1.5.2: نمایش گزارش پایان تسک (debrief)
function showDebriefOverlay(taskKey, summary, onContinue) {
    const titles = { 'corsi': 'حافظهٔ کاری فضایی', 'flanker': 'توجه انتخابی', 'n-back': 'حافظهٔ کاری', 'srt': 'کنترل بازداری', 'task-switching': 'انعطاف‌پذیری', 'tower-london': 'حل مسئله' };
    function pct(x) { return (x == null) ? '—' : Math.round(x * 100) + '٪'; }
    function ms(x) { return (x == null) ? '—' : Math.round(x) + 'ms'; }
    function row(label, value, hint) {
        return '<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.15)">' +
            '<span>' + label + '</span><span style="font-weight:700">' + value + '</span></div>' +
            (hint ? '<div style="font-size:0.85em;opacity:0.7;padding:2px 0 10px">' + hint + '</div>' : '');
    }

    let body = '';
    if (taskKey === 'corsi') {
        body += row('بالاترین span', summary.spanFinal == null ? '—' : summary.spanFinal);
        body += row('دقت', pct(summary.accuracy));
    } else if (taskKey === 'flanker') {
        body += row('دقت', pct(summary.accuracy));
        body += row('سرعت هم‌خوان', ms(summary.rtCongruent));
        body += row('سرعت ناهم‌خوان', ms(summary.rtIncongruent));
        body += row('اثر تداخل', ms(summary.flankerEffect), 'عدد کمتر = کنترل توجه بهتر');
    } else if (taskKey === 'n-back') {
        body += row('دقت', pct(summary.accuracy));
        body += row('هدف درست', summary.targetHits);
        body += row('هدف از دست رفته', summary.targetMisses);
        body += row('خطای Lure', summary.lureErrors, 'Lure = محرک فریبنده');
    } else if (taskKey === 'srt') {
        body += row('دقت Go', pct(summary.accuracyGo));
        body += row('دقت No-Go', pct(summary.accuracyNoGo));
        body += row('سرعت Go', ms(summary.rtGo));
        body += row('پاسخ زودهنگام', summary.prematureCount);
    } else if (taskKey === 'task-switching') {
        body += row('دقت', pct(summary.accuracy));
        body += row('سرعت سوییچ', ms(summary.rtSwitch));
        body += row('سرعت تکرار', ms(summary.rtRepeat));
        body += row('هزینهٔ سوییچ', ms(summary.switchCost), 'عدد کمتر = انعطاف بهتر');
    } else if (taskKey === 'tower-london') {
        body += row('دقت', pct(summary.accuracy));
        body += row('حل‌شده', summary.solvedCount);
        body += row('بهینه', summary.optimalCount);
        body += row('حرکات اضافی', ms(summary.extraMovesAvg), 'عدد کمتر = برنامه‌ریزی بهتر');
    }

    // v1.5.3: overlay مستقل از صحنهٔ ارزیابی (حتی بعد از پایان زودهنگام دیده می‌شود)
    const overlay = document.createElement('div');
    overlay.id = 'asm-debrief-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;' +
        'background:rgba(0,0,0,0.7);padding:20px;';

    const card = document.createElement('div');
    card.className = 'asm-instr-card';
    card.style.cssText = 'max-width:420px;width:100%;max-height:85vh;overflow:auto;background:#fff;color:#222;' +
        'border-radius:16px;padding:24px;text-align:right;';
    card.innerHTML = '<h2 style="margin:0 0 8px">نتیجهٔ آزمون — ' + (titles[taskKey] || taskKey) + '</h2>' +
        '<div style="margin:12px 0">' + body + '</div>' +
        '<button class="asm-start-btn" type="button" id="asm-debrief-continue">ادامه</button>';

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    const btn = document.getElementById('asm-debrief-continue');
    console.log('[Debrief] showing for', taskKey, summary);
    if (btn) {
        btn.addEventListener('click', function () {
            if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            onContinue();
        }, { once: true });
    }
}

function showAssessmentResult() {
    if (state._savedLevelsForAssessment) {
        for (const key in state._savedLevelsForAssessment) {
            if (state.games[key]) {
                state.games[key].level = state._savedLevelsForAssessment[key];
            }
        }
        state._savedLevelsForAssessment = null;
    }
    window.isInAssessment = false;
    window.forceAssessmentLevel1 = false;
    state.currentAssessmentIndex = 0;
    saveState();

    history.pushState({ page: 'assessment' }, '');
    showScreen('screen-assessment-result');

    const container = document.getElementById('assessment-profile-bars');
    container.innerHTML = '';

    const profile = state.cognitiveProfile || {};
    const testedDomains = state.assessmentDomains || Object.keys(DOMAINS);

    const header = document.createElement('p');
    header.style.cssText = 'text-align:center; color:#636e72; font-size:13px; margin-bottom:15px;';
    header.innerText = `این ارزیابی بر اساس ${toFa(testedDomains.length)} دامنه انجام شده است.`;
    container.appendChild(header);

    testedDomains.forEach(domainKey => {
        const domain = DOMAINS[domainKey];
        if (!domain) return;
        let percent = profile[domainKey] || 0;

        const row = document.createElement('div');
        row.className = 'domain-row';
        row.innerHTML = `
            <div class="domain-name" style="color:${domain.color};">
                <i data-lucide="${domain.icon}"></i>
                <span>${domain.name}</span>
            </div>
            <div class="domain-bar-bg">
                <div class="domain-bar-fill" style="background:${domain.color}; width:0%;" data-target="${percent}%"></div>
            </div>
            <div style="font-size:13px; color:${domain.color}; min-width:40px; text-align:left; font-weight:800;">
                ${toFa(Math.round(percent))}٪
            </div>
        `;
        container.appendChild(row);
    });

    // v1.7.0: گزارش بالینی متنی
    const report = document.createElement('div');
    report.className = 'asm-report-box';

    function verdictOf(p) {
        if (p > 80) return { text: 'عملکرد عالی — در محدودهٔ بالای نرمال', tone: '#00875f' };
        if (p >= 50) return { text: 'عملکرد متوسط — در محدودهٔ طبیعی', tone: '#b35309' };
        return { text: 'نیاز به تمرین — در محدودهٔ پایین نرمال', tone: '#c0392b' };
    }

    let rh = '<div class="asm-report-title">تحلیل عملکرد</div>';
    testedDomains.forEach(function (domainKey) {
        const domain = DOMAINS[domainKey];
        if (!domain) return;
        const p = Math.round(profile[domainKey] || 0);
        const verd = verdictOf(p);
        rh += '<div class="asm-report-row">' +
            '<div class="asm-report-head">' +
                '<span class="asm-report-name"><i data-lucide="' + domain.icon + '" style="color:' + domain.color + '"></i> ' + domain.name + '</span>' +
                '<span class="asm-report-pct" style="color:' + verd.tone + '">' + toFa(p) + '٪</span>' +
            '</div>' +
            '<div class="asm-report-text">' + verd.text + '</div>' +
        '</div>';
    });

    // پاراگراف عددی هر تسک
    const histR = Array.isArray(state.assessmentHistory) ? state.assessmentHistory.slice(-6) : [];
    const sentences = histR.map(function (en) {
        const s = en.summary || {};
        const n = function (x, u) {
            if (x === null || x === undefined) return '—';
            return Math.round(u === 'pct' ? x * 100 : x) + (u === 'pct' ? '٪' : '');
        };
        if (en.taskKey === 'corsi') return 'حافظهٔ کاری فضایی: به سطح ' + n(s.spanFinal) + ' رسیدید که نشان‌دهندهٔ نگه‌داری توالی فضایی است.';
        if (en.taskKey === 'flanker') return 'توجه انتخابی: دقت ' + n(s.accuracy, 'pct') + ' و اثر تداخل ' + n(s.flankerEffect) + ' میلی‌ثانیه — هرچه کمتر، کنترل توجه بهتر.';
        if (en.taskKey === 'n-back') return 'حافظهٔ کاری: ' + n(s.targetHits) + ' هدف درست، ' + n(s.targetMisses) + ' هدف از دست رفته و ' + n(s.lureErrors) + ' خطای فریب.';
        if (en.taskKey === 'srt') return 'سرعت پردازش: دقت Go ' + n(s.accuracyGo, 'pct') + ' و دقت No-Go ' + n(s.accuracyNoGo, 'pct') + ' با میانگین واکنش ' + n(s.rtGo) + ' میلی‌ثانیه.';
        if (en.taskKey === 'task-switching') return 'انعطاف‌پذیری: هزینهٔ تغییر ' + n(s.switchCost) + ' میلی‌ثانیه — فاصلهٔ زمان پاسخ در شرایط تغییر قاعده.';
        if (en.taskKey === 'tower-london') return 'حل مسئله: ' + n(s.optimalCount) + ' از ' + n(s.totalTrials) + ' مورد بهینه و میانگین ' + n(s.extraMovesAvg) + ' حرکت اضافی.';
        return '';
    }).filter(Boolean);

    // v1.7.1: تحلیل بوم‌شناختی — معنای نتایج در زندگی روزمره
    const ECO = {
        working_memory: {
            high: 'شما به‌راحتی می‌توانید چند بخش از یک دستورالعمل را همزمان در ذهن نگه دارید. مثلاً وقتی کسی آدرس می‌دهد و شما باید شماره تلفن را هم به خاطر بسپارید، معمولاً گیج نمی‌شوید.',
            mid: 'در کارهای روزمره عملکرد طبیعی دارید. ممکن است هنگام انجام دو کار همزمان (مثل گوش دادن به پادکست و نوشتن ایمیل) کمی کندتر شوید.',
            low: 'ممکن است گاهی وسط یک مکالمه طولانی، موضوع را فراموش کنید یا برای پیدا کردن کلیدهایتان وقت بگذارید. استفاده از لیست کارها می‌تواند کمک‌کننده باشد.'
        },
        attention: {
            high: 'شما به‌خوبی می‌توانید روی یک موضوع تمرکز کنید. مثلاً در یک کافه شلوغ، می‌توانید روی مطالعه خود تمرکز کنید و صدای پس‌زمینه مزاحمتان نشود.',
            mid: 'معمولاً می‌توانید تمرکز خود را حفظ کنید، اما در محیط‌های پر سر و صدا یا با نوتیفیکیشن‌های زیاد، کمی راحت‌تر حواستان پرت می‌شود.',
            low: 'ممکن است در محیط‌های شلوغ یا هنگام مطالعه، حواس‌تان به‌راحتی پرت شود. استفاده از هدفون یا کار در محیط آرام می‌تواند کمک کند.'
        },
        processing_speed: {
            high: 'شما معمولاً به‌سرعت واکنش نشان می‌دهید. مثلاً در رانندگی یا وقتی کسی ناگهان عبور می‌کند، سریع تصمیم می‌گیرید.',
            mid: 'سرعت پردازش شما در محدوده طبیعی است و برای اکثر کارهای روزمره کافی است.',
            low: 'ممکن است برای واکنش به موقعیت‌های سریع کمی به زمان بیشتری نیاز داشته باشید. این طبیعی است و با تمرین قابل بهبود است.'
        },
        flexibility: {
            high: 'شما به‌راحتی بین کارهای مختلف جابه‌جا می‌شوید. مثلاً اگر وسط یک کار مهم، تلفن زنگ بزند، بعد از مکالمه سریعاً به کار برمی‌گردید.',
            mid: 'می‌توانید با تغییرات کنار بیایید، اما هنگام تغییر ناگهانی یک برنامه (مثل تغییر مسیر در رانندگی) کمی زمان برای تطبیق نیاز دارید.',
            low: 'ممکن است ترجیح دهید کارها طبق روال همیشگی پیش بروند. تغییرات ناگهانی یا قطع شدن وسط یک کار، کمی چالش‌برانگیز است.'
        },
        problem_solving: {
            high: 'معمولاً قبل از اقدام، مراحل حل مسئله را در ذهن برنامه‌ریزی می‌کنید. مثلاً اگر وسیله‌ای خراب شود، اول ابزار لازم را آماده می‌کنید.',
            mid: 'مسائل روزمره را به‌خوبی حل می‌کنید، اما در مسائل پیچیده یا چندمرحله‌ای (مثل برنامه‌ریزی سفر) نیاز به زمان بیشتر دارید.',
            low: 'ممکن است گاهی سریع وارد عمل شوید و بعداً متوجه شوید راه بهتری بود. یادداشت کردن مراحل و کمی مکث قبل از تصمیم‌گیری می‌تواند مفید باشد.'
        }
    };

    rh += '<div class="asm-report-sub">این نتایج در زندگی روزمره چه معنایی دارد؟</div>' +
          '<div class="asm-eco-grid">';
    testedDomains.forEach(function (dk) {
        const dm = DOMAINS[dk];
        const e = ECO[dk];
        if (!dm || !e) return;
        const p = Math.round(profile[dk] || 0);
        const txt = (p > 75) ? e.high : (p >= 50 ? e.mid : e.low);
        rh += '<div class="asm-eco-card">' +
            '<div class="asm-eco-head">' +
                '<span class="asm-eco-name"><i data-lucide="' + dm.icon + '" style="color:' + dm.color + '"></i> ' + dm.name + '</span>' +
                '<span class="asm-eco-pct" style="color:' + dm.color + '">' + toFa(p) + '٪</span>' +
            '</div>' +
            '<div class="asm-eco-text">' + txt + '</div>' +
        '</div>';
    });
    rh += '</div>';

    if (sentences.length) {
        rh += '<div class="asm-report-sub">جزئیات آزمون‌ها</div>';
        sentences.forEach(function (line) {
            rh += '<div class="asm-report-text" style="margin-bottom:6px">• ' + line + '</div>';
        });
    }

    report.innerHTML = rh;
    container.appendChild(report);

    // v1.8.7: هشدار علمی
    const disc = document.createElement('div');
    disc.innerHTML = '<div style="margin-top:24px; padding:16px; background:#f8f9fa; border-radius:12px; font-size:12px; color:#666; line-height:1.8; text-align:right; border-right:4px solid #0984e3;">' +
        '<strong>توجه:</strong> این ارزیابی یک ابزار غربالگری اولیه برای سنجش عملکرد شناختی است و جایگزین تشخیص بالینی نیست. نمرات شما نشان‌دهنده عملکرد نسبی شما در این لحظه است.' +
        '</div>';
    container.appendChild(disc);

    setTimeout(() => {
        document.querySelectorAll('.domain-bar-fill').forEach(bar => {
            bar.style.width = bar.dataset.target;
        });
    }, 100);

    refreshIcons();
}

function handleReadFreeClick() {
    if (!state.readFreeMode) {
        showModal(
            '👶 حالت کودک (بدون خواندن)',
            'در این حالت، بازی‌هایی که نیاز به خواندن کلمه یا عدد دارن مخفی می‌شن.<br><br>مناسب برای کودکانی که هنوز سواد خواندن ندارن. فقط بازی‌های تصویری نمایش داده می‌شن.',
            [
                { text: 'فعال کن', class: 'primary', action: () => { applyReadFree(true); closeModal(); } },
                { text: 'انصراف', class: 'secondary', action: closeModal }
            ]
        );
    } else {
        applyReadFree(false);
    }
}

function applyReadFree(enable) {
    state.readFreeMode = enable;
    saveState();
    updateMenuDisplay();
    playSound('click');
    showMascotMessage(enable ? 'حالت کودک فعال شد 👶🏻' : 'حالت عادی فعال شد 📖', 2500);
    
    if (enable && state.selectedDomain) {
        const domain = state.selectedDomain;
        const hasVisual = GAME_KEYS.some(k => GAME_META[k].domain === domain && !GAME_META[k].needsText);
        if (!hasVisual) state.selectedDomain = null;
    }
}

// ==========================================
// سیستم پشتیبان‌گیری و بازیابی (Backup/Restore)
// ==========================================
function exportData() {
    playSound('click');
    try {
        const dataStr = JSON.stringify(appDB, null, 2);
        const blob = new Blob([dataStr], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `neuron-club-backup-${new Date().toISOString().slice(0,10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showMascotMessage('فایل پشتیبان با موفقیت ذخیره شد! 📁', 3000);
    } catch (e) {
        showModal('❌ خطا', 'خطا در ساخت فایل پشتیبان.', [
            { text: 'باشه', class: 'primary', action: closeModal }
        ]);
    }
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const parsed = JSON.parse(e.target.result);
            if (parsed && parsed.version === 3 && parsed.profiles) {
                appDB = parsed;
                saveDatabase(appDB);
                showModal('✅ بازیابی موفق', 'پشتیبان با موفقیت بازیابی شد! صفحه رفرش می‌شود.', [
                    { text: 'باشه', class: 'primary', action: () => location.reload() }
                ]);
            } else {
                showModal('❌ فایل نامعتبر', 'فایل انتخاب‌شده یک پشتیبان معتبر باشگاه نورونی‌ها نیست.', [
                    { text: 'باشه', class: 'primary', action: closeModal }
                ]);
            }
        } catch(err) {
            showModal('❌ خطا', 'خطا در خواندن فایل. مطمئن شوید فایل JSON معتبر است.', [
                { text: 'باشه', class: 'primary', action: closeModal }
            ]);
        }
    };
    reader.readAsText(file);
}