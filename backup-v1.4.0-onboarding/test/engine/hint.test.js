// =====================================================
// hint.test.js — گام ۶: Hint modal بعد از ۳ خطای متوالی
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { createContext, run, suite, test, eq, ok } = require('../_harness');

function boot() {
    const ctx = createContext({ extraFiles: ['engine.js'] });
    run(ctx, `
        var TUTORIALS = {};
        var history = window.history;
        var __screen = null;
        var __paused = 0, __hintResumed = 0, __cleaned = 0;
        var showScreen = function (id) { __screen = id; };
        var goToMenu = function () { __screen = 'screen-menu'; gameInProgress = false; gameActive = false; };
        GAME_PAUSE_HOOKS.stroop_junior = function () { __paused++; };
        GAME_HINT_RESUME_HOOKS.stroop_junior = function () { __hintResumed++; };
        GAME_CLEANUP_HOOKS.stroop_junior = function () { __cleaned++; };
        currentGame = 'stroop_junior';
        gameActive = true;
        gameInProgress = true;
        consecutiveErrors = 0;
        setLevel('stroop_junior', 3);
    `);
    return ctx;
}

const modalDisplay = `(document.getElementById('custom-modal').style.display || 'none')`;

// =====================================================
suite('Hint — شمارش خطای متوالی', () => {
    test('۳ خطای متوالی → مودال باز می‌شود', () => {
        const ctx = boot();
        run(ctx, `noteAnswerResult(false)`);
        run(ctx, `noteAnswerResult(false)`);
        eq(run(ctx, modalDisplay), 'none', 'با ۲ خطا هنوز نه');
        run(ctx, `noteAnswerResult(false)`);
        eq(run(ctx, modalDisplay), 'flex');
        eq(run(ctx, `hintModalOpen`), true);
        eq(run(ctx, `gameInProgress`), false, 'بازی تا تصمیم کاربر متوقف است');
        eq(run(ctx, `__paused`), 1, 'هوک pause صدا زده شود');
        eq(run(ctx, `consecutiveErrors`), 0, 'شمارنده بعد از نمایش صفر می‌شود');
    });

    test('پاسخ درست زنجیره را صفر می‌کند', () => {
        const ctx = boot();
        run(ctx, `noteAnswerResult(false); noteAnswerResult(false); noteAnswerResult(true);`);
        eq(run(ctx, `consecutiveErrors`), 0);
        run(ctx, `noteAnswerResult(false); noteAnswerResult(false);`);
        eq(run(ctx, modalDisplay), 'none', 'نباید مودال باز شود');
        run(ctx, `noteAnswerResult(false)`);
        eq(run(ctx, modalDisplay), 'flex');
    });

    test('وقتی بازی در جریان نیست، خطا شمرده نمی‌شود', () => {
        const ctx = boot();
        run(ctx, `gameInProgress = false;`);
        run(ctx, `noteAnswerResult(false); noteAnswerResult(false); noteAnswerResult(false);`);
        eq(run(ctx, modalDisplay), 'none');
        eq(run(ctx, `consecutiveErrors`), 0);
    });
});

// =====================================================
suite('Hint — دکمه‌ها', () => {
    test('«ادامه می‌دم»: بازی و تایمر برمی‌گردند', () => {
        const ctx = boot();
        run(ctx, `noteAnswerResult(false); noteAnswerResult(false); noteAnswerResult(false);`);
        run(ctx, `hintContinue()`);
        eq(run(ctx, modalDisplay), 'none');
        eq(run(ctx, `hintModalOpen`), false);
        eq(run(ctx, `gameInProgress`), true);
        eq(run(ctx, `__hintResumed`), 1, 'GAME_HINT_RESUME_HOOKS صدا زده شود');
    });

    test('«سطح آسون‌تر»: یک سطح پایین + برگشت به منو', () => {
        const ctx = boot();
        run(ctx, `noteAnswerResult(false); noteAnswerResult(false); noteAnswerResult(false);`);
        run(ctx, `hintMakeEasier()`);
        eq(run(ctx, `getLevel('stroop_junior')`), 2, 'سطح ۳ → ۲');
        eq(run(ctx, `gameInProgress`), false);
        eq(run(ctx, `gameActive`), false);
        eq(run(ctx, `__screen`), 'screen-menu');
        eq(run(ctx, `__cleaned`), 1, 'cleanup بازی صدا زده شود');
    });

    test('در پایین‌ترین سطح، «آسون‌تر» از ۱ پایین‌تر نمی‌رود', () => {
        const ctx = boot();
        run(ctx, `setLevel('stroop_junior', 1);`);
        run(ctx, `hintMakeEasier()`);
        eq(run(ctx, `getLevel('stroop_junior')`), 1);
    });
});

// =====================================================
suite('B6 — حذف کامل جان‌ها', () => {
    test('هیچ ارجاعی به registerWrong/initWrongs/renderWrongs در js نیست', () => {
        const root = path.resolve(__dirname, '..', '..');
        const files = [];
        const walk = (dir) => {
            for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
                const p = path.join(dir, e.name);
                if (e.isDirectory()) walk(p);
                else if (e.name.endsWith('.js')) files.push(p);
            }
        };
        walk(path.join(root, 'js'));
        const bad = [];
        for (const f of files) {
            const src = fs.readFileSync(f, 'utf8');
            for (const name of ['registerWrong', 'initWrongs', 'renderWrongs', 'currentWrongCount', 'wrongsLimit']) {
                if (new RegExp('\\b' + name + '\\b').test(src)) bad.push(path.relative(root, f) + ':' + name);
            }
        }
        eq(bad, []);
    });

    test('هیچ id شامل -wrongs در index.html نمانده است', () => {
        const html = fs.readFileSync(path.resolve(__dirname, '..', '..', 'index.html'), 'utf8');
        ok(html.indexOf('-wrongs') === -1, 'باید صفر باشد');
    });

    test('کلاس .wrongs-display از CSS حذف شده است', () => {
        const css = fs.readFileSync(path.resolve(__dirname, '..', '..', 'css', 'style.css'), 'utf8');
        ok(css.indexOf('wrongs-display') === -1, 'باید صفر باشد');
    });
});
