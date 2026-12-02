// =====================================================
// GAME: SCATTERMEM (گام ۷.۳ — روی GameController)
//   Object-Location Binding (Postma et al. 2008)
//   - L3+: سوال مکانی («کدام سمت راست بود؟»)
//   - L4+: نمایش ترتیبی + سوال زمانی («کدام آخر ظاهر شد؟»)
// =====================================================

const SCATTER_EMOJIS = ['🍎', '🍌', '🍕', '🍩', '🍭', '🧸', '🚗', '✈️', '⚽', '🎈', '🐱', '🐶'];
const SCATTER_NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

let scattermemSession = null;

function startScattermem() {
    const key = currentGame;
    const prefix = GAME_META[key].prefix;
    const session = { key, prefix, cfg: null, lvl: 1, ctl: null, targets: [], questions: [], qIndex: 0, done: false };

    function el(name) { return document.getElementById(prefix + '-' + name); }
    function shuffle(a) { return a.slice().sort(() => Math.random() - 0.5); }

    function buildQuestions(cfg, lvl, items) {
        const vals = items.map((i) => i.val);
        const pool = [...SCATTER_EMOJIS, ...SCATTER_NUMBERS].filter((v) => !vals.includes(v));
        const qs = [];

        // Q1: کدام در صفحه بود؟
        if (vals.length && pool.length >= 3) {
            const answer = vals[Math.floor(Math.random() * vals.length)];
            qs.push({
                text: 'کدام یک از این‌ها در صفحه بود؟',
                options: shuffle([answer, ...shuffle(pool).slice(0, 3)]),
                answer
            });
        }

        // Q2: کدام در صفحه نبود؟
        if (cfg.questions >= 2 && vals.length >= 3 && pool.length) {
            const answer = pool[Math.floor(Math.random() * pool.length)];
            qs.push({
                text: 'کدام یک از این‌ها در صفحه نبود؟',
                options: shuffle([answer, ...shuffle(vals).slice(0, 3)]),
                answer
            });
        }

        // Q3 (L3+): سوال مکانی
        if (cfg.questions >= 3 && lvl >= 3 && items.length >= 4) {
            const rightmost = items.reduce((a, b) => (parseFloat(b.left) > parseFloat(a.left) ? b : a));
            const others = items.filter((i) => i !== rightmost).map((i) => i.val);
            qs.push({
                text: 'کدام یک از این‌ها سمت <strong>راست</strong> صفحه بود؟',
                options: shuffle([rightmost.val, ...shuffle(others).slice(0, 3)]),
                answer: rightmost.val
            });
        }

        // Q4 (L4+): سوال زمانی — ترتیب ظهور
        if (cfg.questions >= 4 && lvl >= 4 && items.length >= 4) {
            const last = items[items.length - 1];
            const others = items.filter((i) => i !== last).map((i) => i.val);
            qs.push({
                text: 'کدام یک <strong>آخر از همه</strong> ظاهر شد؟',
                options: shuffle([last.val, ...shuffle(others).slice(0, 3)]),
                answer: last.val
            });
        }

        return qs.slice(0, cfg.questions);
    }

    function buildItems(cfg) {
        const emojis = shuffle(SCATTER_EMOJIS);
        const nums = shuffle(SCATTER_NUMBERS);
        const items = [];
        for (let i = 0; i < cfg.itemsCount; i++) {
            if (i % 2 === 0 && nums.length > 0) items.push({ type: 'num', val: nums.pop() });
            else if (emojis.length > 0) items.push({ type: 'emoji', val: emojis.pop() });
        }

        const cols = Math.ceil(Math.sqrt(cfg.itemsCount + 2));
        const rows = Math.ceil((cfg.itemsCount + 2) / cols);
        const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i));

        items.forEach((item, idx) => {
            const cell = cells[idx];
            const col = cell % cols;
            const row = Math.floor(cell / cols);
            const cellW = 80 / cols, cellH = 80 / rows;
            const top = 8 + (row * cellH) + (Math.random() * cellH * 0.5);
            const left = 8 + (col * cellW) + (Math.random() * cellW * 0.5);
            item.top = Math.min(85, top) + '%';
            item.left = Math.min(78, left) + '%';
        });
        return items;
    }

    function ask() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        if (session.qIndex >= session.questions.length) {
            session.done = true;
            session.ctl.end(false);
            return;
        }

        const q = session.questions[session.qIndex];
        el('status').innerText = `سوال ${toFa(session.qIndex + 1)} از ${toFa(session.questions.length)}`;
        el('q-text').innerHTML = q.text;

        const container = el('q-options');
        container.innerHTML = '';
        let answered = false;

        q.options.forEach((opt) => {
            const btn = document.createElement('button');
            btn.className = 'q-option';
            btn.innerText = opt;
            btn.onclick = () => {
                if (answered) return;
                answered = true;
                const ok = opt === q.answer;
                session.ctl.reportTrial(ok, ok ? session.cfg.points / session.questions.length : 0);
                btn.classList.add(ok ? 'correct' : 'wrong');
                const fb = el('feedback');
                fb.style.color = ok ? '#27ae60' : '#d63031';
                fb.innerText = ok ? '✅ درست بود!' : '❌ اشتباه بود.';
                clock.after(() => {
                    if (!session.ctl) return;
                    fb.innerText = '';
                    session.qIndex++;
                    ask();
                }, 1200);
            };
            container.appendChild(btn);
        });
    }

    function showItems() {
        if (!session.ctl || session.ctl.status !== 'running') return;
        const area = el('area');
        area.innerHTML = '';
        el('question-area').style.display = 'none';
        el('instruction').innerText = 'خوب نگاه کن... 👀';
        el('status').innerText = 'نمایش...';
        speak('خوب به این تصاویر نگاه کن.');

        const stagger = session.lvl >= 4 ? 150 : 0;
        session.targets.forEach((item, i) => {
            const draw = () => {
                if (!session.ctl || session.ctl.status !== 'running') return;
                const node = document.createElement('div');
                node.className = 'scatter-item';
                node.innerText = item.val;
                node.style.top = item.top;
                node.style.left = item.left;
                if (area) area.appendChild(node);
            };
            if (stagger === 0) draw();
            else clock.after(draw, i * stagger);
        });

        const hideMs = Math.max(session.cfg.showMs, session.targets.length * stagger + 1200);
        clock.after(() => {
            if (!session.ctl || session.ctl.status !== 'running') return;
            if (area) area.innerHTML = '<div style="display:flex; justify-content:center; align-items:center; height:100%; font-size:24px; color:#b2bec3; font-weight:700;">پنهان شد! 🙈</div>';
            el('instruction').innerText = 'حالا به سوالات جواب بده:';
            el('question-area').style.display = 'block';
            session.qIndex = 0;
            ask();
        }, hideMs);
    }

    const game = {
        key,
        roundTimeMs: () => 0,
        buildRound(cfg, info) {
            session.cfg = cfg;
            session.lvl = info.level;
            session.done = false;
            session.targets = buildItems(cfg);
            session.questions = buildQuestions(cfg, info.level, session.targets);
            return { phase: 'show' };
        },
        renderRound() {
            const startBtn = el('start-btn');
            if (startBtn) startBtn.style.display = 'none';
            el('feedback').innerText = '';
            clock.after(() => showItems(), 300);
        },
        validateRound() { return { correct: false }; },
        onTimeout() {},
        cleanup() {}
    };

    const ctl = GameController.create({
        game,
        advanceMs: 0,
        deps: {
            rounds: () => 1,
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : 'حافظه فضایی و اتصال ویژگی‌ها رو تمرین کردی!', res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    scattermemSession = session;

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

// پل دکمه شروع در HTML (حالا خودکار شروع می‌شود)
function runScatterGame() {
    if (scattermemSession && scattermemSession.ctl && scattermemSession.ctl.status === 'running') return;
}

// ============ Hooks ============
GAME_STARTERS.scattermem = startScattermem;
GAME_PAUSE_HOOKS.scattermem = () => { if (scattermemSession && scattermemSession.ctl) scattermemSession.ctl.pause(); };
GAME_RESUME_HOOKS.scattermem = () => { if (scattermemSession && scattermemSession.ctl) scattermemSession.ctl.resume(); };
GAME_HINT_RESUME_HOOKS.scattermem = () => {
    if (!scattermemSession || !scattermemSession.ctl) return;
    scattermemSession.ctl.resume();
    scattermemSession.ctl.hint();
};
GAME_CLEANUP_HOOKS.scattermem = () => {
    if (scattermemSession && scattermemSession.ctl) scattermemSession.ctl.destroy();
    scattermemSession = null;
};
