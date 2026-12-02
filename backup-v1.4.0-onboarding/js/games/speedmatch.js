// =====================================================
// GAME: SPEED MATCH  (گام ۷.۱ — روی GameController)
//   - نُوبک دیداری ۱/۲/۳ به عقب (Kirchner 1958؛ Jaeggi 2008)
//   - Lure در L5-6: آیتم n−1 تکرار می‌شود تا پاسخ «تطابق» وسوسه شود
// زمان هر آیتم، Pause و DDA در کنترلر است.
// =====================================================

const SM_SHAPES = ['square', 'circle', 'triangle', 'star', 'diamond', 'hexagon'];
const SM_COLORS = ['#e74c3c', '#3498db', '#27ae60', '#e67e22', '#9b59b6', '#f1c40f'];

let speedMatchSession = null;

function smRandomItem(cfg) {
    return {
        shape: SM_SHAPES[Math.floor(Math.random() * cfg.shapes)],
        color: SM_COLORS[Math.floor(Math.random() * cfg.colors)]
    };
}

function generateSMSequence(cfg) {
    const seq = [];
    const offset = cfg.rule === '1back' ? 1 : 2;

    for (let i = 0; i < cfg.itemsCount; i++) {
        if (i < offset) { seq.push(smRandomItem(cfg)); continue; }

        const target = seq[i - offset];
        const isMatch = Math.random() < 0.5;

        if (isMatch) {
            seq.push({ shape: target.shape, color: target.color });
            continue;
        }

        // Lure: آیتم برابر n−1 (نه n) → شبیه «قبلی» است ولی تطابق نیست
        if (cfg.lure && Math.random() < 0.35) {
            const lure = seq[i - 1];
            if (lure && (lure.shape !== target.shape || lure.color !== target.color)) {
                seq.push({ shape: lure.shape, color: lure.color });
                continue;
            }
        }

        let item;
        do { item = smRandomItem(cfg); }
        while (item.shape === target.shape && item.color === target.color);
        seq.push(item);
    }
    return seq;
}

function startSpeedMatch() {
    const key = currentGame;
    const prefix = GAME_META[key].prefix;
    const session = { key, prefix, cfg: null, seq: null, offset: 1, ctl: null };

    function bindButtons() {
        const yes = document.querySelector('.sm-btn-yes');
        const no = document.querySelector('.sm-btn-no');
        if (yes) yes.onclick = () => { if (session.ctl) session.ctl.submit(true); };
        if (no) no.onclick = () => { if (session.ctl) session.ctl.submit(false); };
    }

    const game = {
        key,

        roundTimeMs: (cfg) => cfg.timePerItem,

        buildRound(cfg, info) {
            session.cfg = cfg;
            if (!session.seq) {
                session.seq = generateSMSequence(cfg);
                session.offset = cfg.rule === '1back' ? 1 : 2;
            }
            const i = info.roundIndex;
            const item = session.seq[i];
            const target = session.seq[i - session.offset];
            const isMatch = !!target && item.shape === target.shape && item.color === target.color;

            const round = { index: i, item, target, isMatch, skip: i < session.offset, cfg };
            if (round.skip) round.skipMs = Math.round(cfg.timePerItem / 1.5);
            return round;
        },

        renderRound(round) {
            const display = document.getElementById(prefix + '-display');
            const fb = document.getElementById(prefix + '-feedback');
            const instr = document.getElementById(prefix + '-instruction');
            const yes = document.querySelector('.sm-btn-yes');
            const no = document.querySelector('.sm-btn-no');

            fb.innerText = '';
            fb.style.color = '';
            display.style.borderColor = '#dfe6e9';
            display.innerHTML = getSMSVG(round.item.shape, round.item.color);

            if (round.skip) {
                instr.innerText = round.index === 0 ? 'شکل اول را به خاطر بسپار...' : 'شکل دوم را هم به خاطر بسپار...';
                if (yes) yes.disabled = true;
                if (no) no.disabled = true;
                return;
            }

            instr.innerHTML = round.cfg.rule === '2back'
                ? 'آیا این شکل با شکل <strong style="color:#d63031; font-size:18px;">دو مرحله قبل</strong> یکسان است؟<br><span style="font-size:12px; color:#636e72;">(به شکل بلافاصله قبل کاری نداشته باش!)</span>'
                : 'آیا این شکل با شکل <strong>بلافاصله قبل</strong> یکسان است؟';

            if (yes) yes.disabled = false;
            if (no) no.disabled = false;
            bindButtons();
            clock.bar(prefix + '-timer-bar', round.cfg.timePerItem);
        },

        validateRound(round, answer) {
            const correct = (!!answer) === round.isMatch;
            const fb = document.getElementById(prefix + '-feedback');
            const display = document.getElementById(prefix + '-display');
            fb.style.color = correct ? '#27ae60' : '#d63031';
            fb.innerText = correct ? '✅ آفرین!' : '❌ اشتباه بود!';
            display.style.borderColor = correct ? '#00b894' : '#d63031';
            clock.after(() => { display.style.borderColor = '#dfe6e9'; }, 500);
            return { correct, score: correct ? 10 : -5 };
        },

        onTimeout() {
            const fb = document.getElementById(prefix + '-feedback');
            const display = document.getElementById(prefix + '-display');
            fb.style.color = '#d63031';
            fb.innerText = '⏰ زمان تموم شد!';
            display.style.borderColor = '#d63031';
        },

        cleanup() {}
    };

    const ctl = GameController.create({
        game,
        advanceMs: 600,
        deps: {
            rounds: (k, level) => (GAME_CONFIGS[k] && GAME_CONFIGS[k][level] && GAME_CONFIGS[k][level].itemsCount) || 1,
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : 'تمرین سرعت و تطابق عالی بود!', res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    speedMatchSession = session;

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

function getSMSVG(shape, color) {
    const size = 100;
    let content = '';
    if (shape === 'square') content = `<rect x="20" y="20" width="60" height="60" fill="${color}"/>`;
    else if (shape === 'circle') content = `<circle cx="50" cy="50" r="35" fill="${color}"/>`;
    else if (shape === 'triangle') content = `<polygon points="50,15 85,85 15,85" fill="${color}"/>`;
    else if (shape === 'diamond') content = `<polygon points="50,10 90,50 50,90 10,50" fill="${color}"/>`;
    else if (shape === 'star') content = `<polygon points="50,5 61,38 95,38 67,59 78,92 50,71 22,92 33,59 5,38 39,38" fill="${color}"/>`;
    else if (shape === 'hexagon') content = `<polygon points="25,10 75,10 100,50 75,90 25,90 0,50" fill="${color}" transform="translate(0,0) scale(0.9) translate(5,5)"/>`;
    return `<svg viewBox="0 0 ${size} ${size}" class="sm-shape-svg">${content}</svg>`;
}

// ============ Hooks ============
GAME_STARTERS.speedmatch = startSpeedMatch;
GAME_PAUSE_HOOKS.speedmatch = () => { if (speedMatchSession && speedMatchSession.ctl) speedMatchSession.ctl.pause(); };
GAME_RESUME_HOOKS.speedmatch = () => { if (speedMatchSession && speedMatchSession.ctl) speedMatchSession.ctl.resume(); };
GAME_HINT_RESUME_HOOKS.speedmatch = () => {
    if (!speedMatchSession || !speedMatchSession.ctl) return;
    speedMatchSession.ctl.resume();
    speedMatchSession.ctl.hint();
};
GAME_CLEANUP_HOOKS.speedmatch = () => {
    if (speedMatchSession && speedMatchSession.ctl) speedMatchSession.ctl.destroy();
    speedMatchSession = null;
};
