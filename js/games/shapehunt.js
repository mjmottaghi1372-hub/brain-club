// =====================================================
// GAME: SHAPEHUNT  (گام ۷.۱ — روی GameController)
//   - L1-2: Feature Search (Treisman & Gelade 1980)
//   - L3-6: Conjunction Search (Wolfe 1994)
// زمان و Pause و DDA و پایان جلسه همه در کنترلر است؛
// اینجا فقط چیدمان گرید و کلیک‌ها می‌ماند.
// =====================================================

let shapehuntSession = null;

function startShapehunt() {
    const key = currentGame;
    const prefix = GAME_META[key].prefix;
    const session = { key, prefix, cfg: null, hits: 0, targetCount: 0, ctl: null };

    function clickShape(item, btn) {
        if (!session.ctl || session.ctl.status !== 'running' || item.done) return;
        item.done = true;
        btn.disabled = true;
        const fb = document.getElementById(prefix + '-feedback');

        if (item.isTarget) {
            session.hits++;
            session.ctl.reportTrial(true, session.cfg.pointsPerHit);
            btn.classList.add('correct');
            fb.style.color = '#27ae60';
            fb.innerText = `🎯 آفرین! ${toFa(session.hits)} پیدا شد.`;
            clock.after(() => btn.classList.add('vanish'), 300);
            if (session.hits === session.targetCount) {
                clock.after(() => { if (session.ctl) session.ctl.end(false); }, 700);
            }
        } else {
            session.ctl.reportTrial(false, 0);
            btn.classList.add('wrong');
            fb.style.color = '#d63031';
            fb.innerText = '❌ اشتباه بود!';
            clock.after(() => btn.classList.add('vanish'), 300);
        }
    }

    const game = {
        key,

        roundTimeMs: (cfg) => cfg.timeSec * 1000,
        hintRestartsRound: false,

        buildRound(cfg) {
            session.cfg = cfg;
            session.hits = 0;
            session.targetCount = cfg.targetCount;

            const arr = [];
            for (let i = 0; i < cfg.targetCount; i++) arr.push({ isTarget: true, obj: cfg.target, done: false });
            while (arr.length < cfg.totalItems) {
                const d = cfg.distractors[Math.floor(Math.random() * cfg.distractors.length)];
                arr.push({ isTarget: false, obj: d, done: false });
            }
            arr.sort(() => Math.random() - 0.5);
            return { items: arr, cfg };
        },

        renderRound(round) {
            const grid = document.getElementById(prefix + '-grid');
            grid.innerHTML = '';
            grid.classList.toggle('dense', round.cfg.totalItems > 40);

            const hint = round.cfg.searchType === 'conjunction'
                ? '<br><span style="color:#d63031; font-size:13px;">⚠️ شکل‌های مشابه زیادن! فقط شکل کاملاً یکسان رو بزن.</span>'
                : '';
            document.getElementById(prefix + '-instruction').innerHTML =
                `فقط روی این شکل کلیک کن: <span class="target-display-box">${getShapeSVG(round.cfg.target)}</span>${hint}`;
            document.getElementById(prefix + '-feedback').innerText = '';

            round.items.forEach(item => {
                const btn = document.createElement('button');
                btn.className = 'shape-btn';
                btn.innerHTML = getShapeSVG(item.obj);
                btn.onclick = () => clickShape(item, btn);
                grid.appendChild(btn);
            });

            clock.bar(prefix + '-timer-bar', round.cfg.timeSec * 1000);
        },

        onTimeout() {
            const fb = document.getElementById(prefix + '-feedback');
            fb.style.color = '#0984e3';
            fb.innerText = '⏰ زمان تمام شد!';
        },

        // کلیک‌ها از طریق reportTrial می‌روند؛ این فقط قرارداد کنترلر است
        validateRound() {
            return { correct: false };
        },

        cleanup() {}
    };

    const ctl = GameController.create({
        game,
        advanceMs: 0,
        deps: {
            rounds: () => 1,                       // یک جلسهٔ جست‌وجو
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : 'چشم‌های تیزی داری!', res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    shapehuntSession = session;

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

// ============ Hooks ============
GAME_STARTERS.shapehunt = startShapehunt;
GAME_PAUSE_HOOKS.shapehunt = () => { if (shapehuntSession && shapehuntSession.ctl) shapehuntSession.ctl.pause(); };
GAME_RESUME_HOOKS.shapehunt = () => { if (shapehuntSession && shapehuntSession.ctl) shapehuntSession.ctl.resume(); };
GAME_HINT_RESUME_HOOKS.shapehunt = () => {
    if (!shapehuntSession || !shapehuntSession.ctl) return;
    shapehuntSession.ctl.resume();
    shapehuntSession.ctl.hint();
};
GAME_CLEANUP_HOOKS.shapehunt = () => {
    if (shapehuntSession && shapehuntSession.ctl) shapehuntSession.ctl.destroy();
    shapehuntSession = null;
};
