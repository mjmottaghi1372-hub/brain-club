// =====================================================
// GAME: SUITCASE  (گام ۷.۱ — روی GameController)
//   تجسم فضایی / تای ذهنی (Shepard & Feng 1972)
//   - L1-4: یک تا (افقی یا عمودی)
//   - L5-6: تای دوبل (افقی + عمودی = چرخش ۱۸۰°) — doubleFold
// تایمر هر راند، Pause، DDA و پایان جلسه در کنترلر است.
// =====================================================

const SCS_ITEMS = ['🧴', '🥣', '👓', '📼', '📜', '👕', '👟', '☕', '🔑'];

let suitcaseSession = null;

// خانهٔ قرینه بعد از تا کردن
function scsMirrorCell(r, c, rows, cols, dir, doubleFold) {
    if (doubleFold) return { r: rows - 1 - r, c: cols - 1 - c }; // دو تا: افقی + عمودی
    return dir === 'h'
        ? { r: rows - 1 - r, c }
        : { r, c: cols - 1 - c };
}

function generateSuitcaseGrid(cfg, dir) {
    const { cols, rows, maxEmpty } = cfg;
    const grid = Array.from({ length: rows }, () => Array(cols).fill(null));

    const shuffled = [...SCS_ITEMS].sort(() => Math.random() - 0.5);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            grid[r][c] = shuffled[idx % shuffled.length];
            idx++;
        }
    }

    const isH = dir === 'h';
    const activeRows = isH ? rows / 2 : rows;
    const activeCols = isH ? cols : cols / 2;

    let validR, validC;
    do {
        validR = Math.floor(Math.random() * activeRows);
        validC = Math.floor(Math.random() * activeCols);
    } while (grid[validR][validC] === null);

    grid[validR][validC] = null;
    const mr = isH ? rows - 1 - validR : validR;
    const mc = isH ? validC : cols - 1 - validC;
    grid[mr][mc] = null;

    let traps = maxEmpty - 1, attempts = 0;
    while (traps > 0 && attempts < 100) {
        const r = Math.floor(Math.random() * activeRows);
        const c = Math.floor(Math.random() * activeCols);
        if (grid[r][c] !== null) {
            const mR = isH ? rows - 1 - r : r;
            const mC = isH ? c : cols - 1 - c;
            grid[r][c] = null;
            if (grid[mR][mC] === null) {
                grid[mR][mC] = shuffled[Math.floor(Math.random() * shuffled.length)];
            }
            traps--;
        }
        attempts++;
    }
    return grid;
}

function startSuitcase() {
    const key = currentGame;
    const prefix = GAME_META[key].prefix;
    const session = { key, prefix, ctl: null };

    function renderGrid(round) {
        const { cfg, grid, dir, doubleFold } = round;
        const container = document.querySelector('.suitcase-container');
        if (!container) return;

        container.className = 'suitcase-container ' + (dir === 'h' ? 'horizontal' : 'vertical') +
            (doubleFold ? ' double-fold' : '');
        container.innerHTML = `
            <div id="${prefix}-grid-a" class="suitcase-half suitcase-a"></div>
            <div class="suitcase-fold-line"></div>
            <div id="${prefix}-grid-b" class="suitcase-half suitcase-b"></div>
        `;

        const halfA = document.getElementById(prefix + '-grid-a');
        const halfB = document.getElementById(prefix + '-grid-b');
        const halfCols = dir === 'h' ? cfg.cols : cfg.cols / 2;
        halfA.style.gridTemplateColumns = `repeat(${halfCols}, 50px)`;
        halfB.style.gridTemplateColumns = `repeat(${halfCols}, 50px)`;

        for (let r = 0; r < cfg.rows; r++) {
            for (let c = 0; c < cfg.cols; c++) {
                const isHalfA = dir === 'h' ? (r < cfg.rows / 2) : (c >= cfg.cols / 2);
                const targetHalf = isHalfA ? halfA : halfB;

                const cell = document.createElement('div');
                cell.className = 'suitcase-cell';
                cell.dataset.r = r;
                cell.dataset.c = c;

                const item = grid[r][c];
                if (item) {
                    cell.innerText = item;
                    cell.classList.add('occupied');
                } else if (isHalfA && session.ctl) {
                    cell.onclick = () => session.ctl.submit({ r, c });
                }
                targetHalf.appendChild(cell);
            }
        }
    }

    const game = {
        key,

        roundTimeMs: (cfg) => (cfg.timeLimit > 0 ? cfg.timeLimit * 1000 : 0),

        buildRound(cfg, info) {
            const dir = cfg.dir === 'random'
                ? (Math.random() > 0.5 ? 'h' : 'v')
                : cfg.dir;
            const round = {
                index: info.roundIndex,
                total: info.roundCount,
                cfg, dir,
                doubleFold: !!cfg.doubleFold,
                grid: generateSuitcaseGrid(cfg, dir)
            };

            const dirText = doubleFoldText(round);
            const timerText = cfg.timeLimit > 0
                ? `<br><span style="color:#d63031; font-size:13px;">⏱️ زمان: ${toFa(cfg.timeLimit)} ثانیه</span>`
                : '';
            document.getElementById(prefix + '-instruction').innerHTML =
                `راند ${toFa(round.index + 1)} از ${toFa(round.total)} — ${dirText}${timerText}`;
            document.getElementById(prefix + '-feedback').innerText = '';
            return round;
        },

        renderRound(round) {
            renderGrid(round);
            clock.bar(prefix + '-timer-bar', Math.max(0, (round.cfg.timeLimit || 0) * 1000));
        },

        validateRound(round, answer) {
            const { cfg, grid, dir, doubleFold } = round;
            const { r, c } = answer || {};
            const m = scsMirrorCell(r, c, cfg.rows, cfg.cols, dir, doubleFold);
            const occupied = grid[m.r][m.c] !== null;

            const fb = document.getElementById(prefix + '-feedback');
            const halfA = document.getElementById(prefix + '-grid-a');
            const clicked = document.querySelector(`#${prefix}-grid-a .suitcase-cell[data-r="${r}"][data-c="${c}"]`);
            const mirrorCell = document.querySelector(`#${prefix}-grid-b .suitcase-cell[data-r="${m.r}"][data-c="${m.c}"]`);

            if (clicked) clicked.innerText = '📷';
            document.querySelectorAll(`#${prefix}-grid-a .suitcase-cell`).forEach(el => { el.onclick = null; });
            if (halfA) halfA.classList.add('folding');

            if (occupied) {
                if (mirrorCell) {
                    mirrorCell.classList.add('wrong');
                    mirrorCell.style.zIndex = '20';
                    mirrorCell.innerHTML = '💥';
                }
                fb.style.color = '#d63031';
                fb.innerText = '❌ تداخل! دوربین روی وسیله دیگری افتاد.';
            } else {
                if (clicked) clicked.classList.add('correct');
                fb.style.color = '#27ae60';
                fb.innerText = '✅ آفرین! چمدان بسته شد.';
            }
            return { correct: !occupied, score: occupied ? -5 : 10 };
        },

        onTimeout() {
            const fb = document.getElementById(prefix + '-feedback');
            fb.style.color = '#d63031';
            fb.innerText = '⏰ زمان تموم شد!';
        },

        cleanup() {
            const container = document.querySelector('.suitcase-container');
            if (container) container.className = 'suitcase-container';
        }
    };

    function doubleFoldText(round) {
        if (round.doubleFold) return 'چمدان دو بار تا می‌شود (افقی، بعد عمودی)';
        return round.dir === 'h' ? 'چمدان از وسط افقی (بالا روی پایین) تا می‌شود' : 'چمدان از وسط عمودی (راست روی چپ) تا می‌شود';
    }

    const ctl = GameController.create({
        game,
        advanceMs: 1100,
        deps: {
            onScore: (score) => { currentGameScore = score; },
            finish: (res) => {
                currentGameScore = res.score;
                endSingleGame(res.name, res.forceFail ? 'بازی تموم شد!' : 'تجسم فضایی فوق‌العاده‌ای داری!', res.forceFail);
            }
        }
    });
    session.ctl = ctl;
    suitcaseSession = session;

    gameInProgress = true;
    showScreen(GAME_META[key].screen);
    ctl.start();
}

// ============ Hooks ============
GAME_STARTERS.suitcase = startSuitcase;
GAME_PAUSE_HOOKS.suitcase = () => { if (suitcaseSession && suitcaseSession.ctl) suitcaseSession.ctl.pause(); };
GAME_RESUME_HOOKS.suitcase = () => { if (suitcaseSession && suitcaseSession.ctl) suitcaseSession.ctl.resume(); };
GAME_HINT_RESUME_HOOKS.suitcase = () => {
    if (!suitcaseSession || !suitcaseSession.ctl) return;
    suitcaseSession.ctl.resume();
    suitcaseSession.ctl.hint();
};
GAME_CLEANUP_HOOKS.suitcase = () => {
    if (suitcaseSession && suitcaseSession.ctl) suitcaseSession.ctl.destroy();
    suitcaseSession = null;
};
