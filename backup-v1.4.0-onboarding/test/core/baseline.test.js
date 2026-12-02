// =====================================================
// BASELINE TESTS — قفل رفتار فعلی قبل از هر تغییر
// گام ۱ از ROADMAP.md
//
// هدف: هر تستی که اینجا سبز است، بعد از مهاجرت باید سبز بماند.
// اگر تستی سبز است ولی رفتارش باگ است، با «// BUG Bx» علامت خورده
// و در گام ۵ عمداً قرمز می‌شود (آن‌وقت تست را عوض می‌کنیم).
// =====================================================
'use strict';

const { createContext, run, suite, test, eq, ok, summary } = require('../_harness');

// =====================================================
// ۱) سطح و سقف سنی
// =====================================================
suite('۱) getMaxLevelForGame / AGE_LEVEL_CONFIG', () => {
    const ctx = createContext({ ageGroup: 'child' });

    test('کودک → سقف ۴', () => {
        eq(run(ctx, `getMaxLevelForGame('stroop_senior','child')`), 4);
    });
    test('نوجوان → سقف ۵', () => {
        eq(run(ctx, `getMaxLevelForGame('stroop_senior','teen')`), 5);
    });
    test('بزرگسال → سقف ۶', () => {
        eq(run(ctx, `getMaxLevelForGame('stroop_senior','adult')`), 6);
    });
    test('سقف هیچ‌وقت از تعداد سطح‌های تعریف‌شده بیشتر نیست', () => {
        const keys = run(ctx, 'GAME_KEYS');
        for (const k of keys) {
            const defined = run(ctx, `Math.max(...Object.keys(GAME_CONFIGS['${k}']).map(Number))`);
            const cap = run(ctx, `getMaxLevelForGame('${k}','adult')`);
            ok(cap <= defined, `${k}: cap ${cap} > defined ${defined}`);
        }
    });
    test('تعداد کل نشان‌ها = مجموع سقف همه بازی‌ها', () => {
        const keys = run(ctx, 'GAME_KEYS');
        let expected = 0;
        for (const k of keys) expected += run(ctx, `getMaxLevelForGame('${k}','child')`);
        eq(run(ctx, `getTotalBadgeCount('child')`), expected);
    });
});

// =====================================================
// ۲) Staircase — warmup
// =====================================================
suite('۲) DDA — warmup (اولین N ترایال هیچ تغییری نمی‌دهد)', () => {
    const ctx = createContext({ ageGroup: 'child', levels: { stroop_junior: 2 } });

    test('initAdaptiveState: سطح شروع = سطح unlocked', () => {
        const a = run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        eq(a.baseLevel, 2);
        eq(a.currentLevel, 2);
        eq(a.peakLevel, 2);
        eq(a.minLevel, 1);
        eq(a.maxLevel, 4, 'maxRise=2 → 2+2=4');
        eq(a.active, true);
    });

    test('۳ جواب درست پشت‌سرهم در warmup → هیچ ارتقایی', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 3; i++) {
            const r = run(ctx, `reportAdaptiveTrial(true)`);
            eq(r.changed, false, `trial ${i + 1}`);
        }
        eq(run(ctx, 'gameAdaptive.currentLevel'), 2);
    });

    test('warmup = 3 برای همه گروه‌ها', () => {
        for (const g of ['child', 'teen', 'adult']) {
            eq(run(ctx, `getAdaptiveRules('${g}').warmup`), 3, g);
        }
    });
});

// =====================================================
// ۳) Staircase — rise
// =====================================================
suite('۳) DDA — rise (riseAfter درست پشت‌سرهم)', () => {
    const ctx = createContext({ ageGroup: 'child', levels: { stroop_junior: 2 } });

    test('ترایال ۴–۶ درست → ارتقا در ترایال ۶', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        run(ctx, `reportAdaptiveTrial(true)`); // 1 warmup
        run(ctx, `reportAdaptiveTrial(true)`); // 2 warmup
        run(ctx, `reportAdaptiveTrial(true)`); // 3 warmup
        eq(run(ctx, `reportAdaptiveTrial(true)`).changed, false, 'trial 4');
        eq(run(ctx, `reportAdaptiveTrial(true)`).changed, false, 'trial 5');
        const r = run(ctx, `reportAdaptiveTrial(true)`); // 6
        eq(r.changed, true);
        eq(r.direction, 'up');
        eq(r.newLevel, 3);
        eq(run(ctx, 'gameAdaptive.rises'), 1);
    });

    test('پاسخ غلط streak درست را صفر می‌کند', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 2)`);
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`); // warmup
        run(ctx, `reportAdaptiveTrial(true)`);
        run(ctx, `reportAdaptiveTrial(true)`);
        run(ctx, `reportAdaptiveTrial(false)`); // streak صفر
        eq(run(ctx, 'gameAdaptive.correctStreak'), 0);
        eq(run(ctx, 'gameAdaptive.currentLevel'), 2);
    });

    test('ارتقا از maxLevel عبور نمی‌کند', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 4)`); // child → max 4
        run(ctx, 'gameAdaptive.maxLevel = 4');
        for (let i = 0; i < 12; i++) run(ctx, `reportAdaptiveTrial(true)`);
        eq(run(ctx, 'gameAdaptive.currentLevel'), 4);
    });

    test('maxLevel = min(سقف سنی, baseLevel + maxRise)', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        eq(run(ctx, 'gameAdaptive.maxLevel'), 4, 'min(4, 1+2) = 4 — سقف سنی زودتر می‌رسد');
        run(ctx, `setLevel('stroop_junior', 1)`);
        run(ctx, `initAdaptiveState('stroop_senior', 1)`);
        eq(run(ctx, 'gameAdaptive.maxLevel'), 3, 'min(4, 1+2) = 3');
    });

    test('⚠️ BUG: rises فقط وقتی peak جدید باشد ++ می‌شود → سقف maxRise عملاً بی‌اثر', () => {
        // state.js:243-247 — rises داخل بلوک peak است، پس بعد از fall دوباره بالا رفتن
        // counted نمی‌شود. نتیجه: child با maxRise=2 می‌تواند ۳ بار صعود کند
        // (۱→۲→۳) و سقف maxLevel جلسه (baseLevel+maxRise) هم فقط تا وقتی
        // currentLevel < maxLevel باشد جلویش را می‌گیرد.
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`);   // warmup
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`);   // → 2 (rise 1)
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(false)`);  // → 1
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`);   // → 2 (peak جدید نیست)
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`);   // → 3 (rise 2)
        eq(run(ctx, 'gameAdaptive.currentLevel'), 3);
        eq(run(ctx, 'gameAdaptive.peakLevel'), 3);
        eq(run(ctx, 'gameAdaptive.rises'), 2);
        eq(run(ctx, 'gameAdaptive.maxLevel'), 3, 'min(سقف سنی ۴, ۱+۲) = ۳');
    });
});

// =====================================================
// ۴) Staircase — fall
// =====================================================
suite('۴) DDA — fall', () => {
    const ctx = createContext({ ageGroup: 'child', levels: { stroop_junior: 3 } });

    test('fallAfter غلط پشت‌سرهم → یک پله پایین', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(false)`); // warmup
        run(ctx, `reportAdaptiveTrial(false)`);
        run(ctx, `reportAdaptiveTrial(false)`);
        const r = run(ctx, `reportAdaptiveTrial(false)`);
        eq(r.changed, true);
        eq(r.direction, 'down');
        eq(r.newLevel, 2);
    });

    test('کودک: fallAfter = 3 | بزرگسال: fallAfter = 2', () => {
        eq(run(ctx, `getAdaptiveRules('child').fallAfter`), 3);
        eq(run(ctx, `getAdaptiveRules('adult').fallAfter`), 2);
    });

    test('پایین‌تر از minLevel نمی‌رود', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        // falls را صفر می‌کنیم تا سقف maxFall جلوی آزمون minLevel را نگیرد
        for (let i = 0; i < 40; i++) {
            run(ctx, 'gameAdaptive.falls = 0');
            run(ctx, `reportAdaptiveTrial(false)`);
        }
        eq(run(ctx, 'gameAdaptive.currentLevel'), 1);
    });

    test('B4: maxFall — حداکثر یک سطح افت در کل جلسه', () => {
        eq(run(ctx, `getAdaptiveRules('child').maxFall`), 1, 'config می‌گوید ۱');
        run(ctx, `setLevel('stroop_junior', 3)`);
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(false)`); // warmup
        for (let i = 0; i < 6; i++) run(ctx, `reportAdaptiveTrial(false)`); // دو پله تلاش، فقط یکی مجاز
        eq(run(ctx, 'gameAdaptive.currentLevel'), 2, 'فقط یک پله پایین');
        eq(run(ctx, 'gameAdaptive.falls'), 1);
    });

    test('B4: cooldown — بعد از تغییر سطح، تغییر فوری ممکن نیست', () => {
        run(ctx, `setLevel('stroop_junior', 1)`);
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);   // base=1 → maxLevel=3
        run(ctx, `gameAdaptive.rules = { riseAfter: 1, fallAfter: 1, warmup: 0, cooldown: 3, maxRise: 5, maxFall: 5 }`);
        eq(run(ctx, `reportAdaptiveTrial(true)`).changed, true, 'trial 1 → rise');
        eq(run(ctx, `reportAdaptiveTrial(true)`).changed, false, 'trial 2 → داخل cooldown');
        eq(run(ctx, `reportAdaptiveTrial(true)`).changed, false, 'trial 3 → داخل cooldown');
        eq(run(ctx, `reportAdaptiveTrial(true)`).changed, true, 'trial 4 → cooldown گذشت');
        eq(run(ctx, 'gameAdaptive.currentLevel'), 3);
    });
});

// =====================================================
// ۵) peak / finalize
// =====================================================
suite('۵) peakLevel و finalizeAdaptiveSession', () => {
    const ctx = createContext({ ageGroup: 'child', levels: { stroop_junior: 2 } });

    test('peak فقط بالا می‌رود و بعد از fall برنمی‌گردد', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`);
        for (let i = 0; i < 3; i++) run(ctx, `reportAdaptiveTrial(true)`); // → 3
        eq(run(ctx, 'gameAdaptive.peakLevel'), 3);
        for (let i = 0; i < 6; i++) run(ctx, `reportAdaptiveTrial(false)`);
        eq(run(ctx, 'gameAdaptive.currentLevel'), 2, 'B4: maxFall=1 → فقط یک پله افت');
        eq(run(ctx, 'gameAdaptive.peakLevel'), 3, 'peak پایین نمی‌آید');
    });

    test('pass → setLevel به peak', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 6; i++) run(ctx, `reportAdaptiveTrial(true)`); // peak 3
        const r = run(ctx, `finalizeAdaptiveSession(true)`);
        eq(r.unlocked, true);
        eq(r.unlockedLevel, 3);
        eq(run(ctx, `getLevel('stroop_junior')`), 3);
        eq(run(ctx, 'gameAdaptive.active'), false, 'active باید false شود');
    });

    test('fail → سطح unlocked دست نمی‌خورد', () => {
        run(ctx, `setLevel('stroop_junior', 2)`);
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 6; i++) run(ctx, `reportAdaptiveTrial(true)`); // peak 3
        const r = run(ctx, `finalizeAdaptiveSession(false)`);
        eq(r.unlocked, false);
        eq(run(ctx, `getLevel('stroop_junior')`), 2, 'سطح قبلی حفظ می‌شود');
    });

    test('⚠️ M7: هیچ مسیر تنزیل دائمی وجود ندارد', () => {
        // رفتار فعلی: شکست هرگز سطح را پایین نمی‌آورد
        run(ctx, `setLevel('stroop_junior', 2)`);
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        for (let i = 0; i < 20; i++) run(ctx, `reportAdaptiveTrial(false)`);
        run(ctx, `finalizeAdaptiveSession(false)`);
        eq(run(ctx, `getLevel('stroop_junior')`), 2);
    });

    test('finalize بدون جلسه فعال → پیش‌فرض امن', () => {
        run(ctx, 'resetAdaptive()');
        const r = run(ctx, `finalizeAdaptiveSession(true)`);
        eq(r.unlocked, false);
        eq(r.gameKey, null);
    });
});

// =====================================================
// ۶) getAdaptiveConfig
// =====================================================
suite('۶) getAdaptiveConfig', () => {
    const ctx = createContext({ ageGroup: 'child', levels: { stroop_junior: 2 } });

    test('در جلسه فعال → سطح لحظه‌ای', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        run(ctx, 'gameAdaptive.currentLevel = 3');
        eq(run(ctx, `getAdaptiveConfig('stroop_junior').rounds`),
           run(ctx, `GAME_CONFIGS.stroop_junior[3].rounds`));
    });

    test('بیرون از جلسه → سطح persistent', () => {
        run(ctx, 'resetAdaptive()');
        eq(run(ctx, `getAdaptiveConfig('stroop_junior').rounds`),
           run(ctx, `GAME_CONFIGS.stroop_junior[2].rounds`));
    });

    test('سطح persistent بالاتر از سقف سنی → کلیپ می‌شود', () => {
        run(ctx, `setLevel('stroop_junior', 6)`); // child سقف ۴
        eq(run(ctx, `getAdaptiveConfig('stroop_junior').rounds`),
           run(ctx, `GAME_CONFIGS.stroop_junior[4].rounds`));
    });

    test('بازی ناشناخته → null', () => {
        eq(run(ctx, `getAdaptiveConfig('nope')`), null);
    });
});

// =====================================================
// ۷) ضریب امتیاز
// =====================================================
suite('۷) getAdaptiveScoreMultiplier', () => {
    const ctx = createContext({ ageGroup: 'child' });

    test('L1=1.0x, L3=1.4x, L6=2.0x', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 1)`);
        eq(run(ctx, 'getAdaptiveScoreMultiplier()'), 1);
        run(ctx, 'gameAdaptive.currentLevel = 3');
        ok(Math.abs(run(ctx, 'getAdaptiveScoreMultiplier()') - 1.4) < 1e-9);
        run(ctx, 'gameAdaptive.currentLevel = 6');
        ok(Math.abs(run(ctx, 'getAdaptiveScoreMultiplier()') - 2) < 1e-9);
    });
});

// =====================================================
// ۸) B7 — threshold با سطح جاری (رفع‌شده در گام ۵)
// =====================================================
suite('۸) B7 — threshold با سطح جاری جلسه', () => {
    const ctx = createContext({ ageGroup: 'child', levels: { stroop_junior: 2 } });

    test('بیرون جلسه → threshold سطح شروع', () => {
        run(ctx, 'resetAdaptive()');
        eq(run(ctx, `getSessionThreshold('stroop_junior', 2)`), 130);
    });

    test('داخل جلسه → threshold سطح لحظه‌ای (هم‌سطح با multiplier)', () => {
        run(ctx, `initAdaptiveState('stroop_junior', 16)`);
        eq(run(ctx, `getSessionThreshold('stroop_junior', 2)`), 130, 'سطح ۲');
        run(ctx, 'gameAdaptive.currentLevel = 4');
        eq(run(ctx, `getSessionThreshold('stroop_junior', 2)`), run(ctx, `GAME_CONFIGS.stroop_junior[4].threshold`));
        eq(run(ctx, `getCurrentAdaptiveLevel()`), 4, 'multiplier هم روی همان سطح است');
    });

    test('threshold با سطح جاری بالا می‌رود، نه با سطح شروع', () => {
        run(ctx, `setLevel('stroop_junior', 1)`);
        run(ctx, `initAdaptiveState('stroop_junior', 16)`);
        const t1 = run(ctx, `getSessionThreshold('stroop_junior', 1)`);
        run(ctx, 'gameAdaptive.currentLevel = 3');
        const t3 = run(ctx, `getSessionThreshold('stroop_junior', 1)`);
        ok(t3 > t1, `threshold باید با سطح جاری بالا برود (${t1} → ${t3})`);
        eq(t3, run(ctx, `GAME_CONFIGS.stroop_junior[3].threshold`));
    });

    test('threshold سطح ۲ = config[2].threshold', () => {
        eq(run(ctx, `GAME_CONFIGS.stroop_junior[2].threshold`), 130);
    });
    test('threshold سطح ۴ دو برابر سطح ۱ است ولی سختی بیشتر', () => {
        const l1 = run(ctx, `GAME_CONFIGS.stroop_junior[1].threshold`);
        const l4 = run(ctx, `GAME_CONFIGS.stroop_junior[4].threshold`);
        ok(l4 > l1, 'threshold باید با سطح بالا برود');
    });
    test('در بازی سخت‌تر، رسیدن به threshold سخت‌تر است (نه آسان‌تر)', () => {
        // rounds کمتر + زمان کمتر = امتیاز بالقوه کمتر، ولی threshold بالاتر
        const l1 = run(ctx, `GAME_CONFIGS.stroop_junior[1]`);
        const l4 = run(ctx, `GAME_CONFIGS.stroop_junior[4]`);
        ok(l4.threshold / l4.rounds > l1.threshold / l1.rounds,
            'امتیاز لازم به ازای هر راند در سطح ۴ بیشتر است');
    });
});

// =====================================================
// ۹) یکپارچگی config — هر بازی ۶ سطح کامل
// =====================================================
suite('۹) یکپارچگی GAME_CONFIGS', () => {
    const ctx = createContext({});
    const keys = run(ctx, 'GAME_KEYS');

    test('۱۳ بازی تعریف شده', () => eq(keys.length, 13));

    test('هر بازی دقیقاً سطح ۱–۶ دارد', () => {
        for (const k of keys) {
            const lv = run(ctx, `Object.keys(GAME_CONFIGS['${k}']).map(Number).sort()`);
            eq(lv, [1, 2, 3, 4, 5, 6], k);
        }
    });

    test('هر سطح threshold و maxWrong دارد', () => {
        for (const k of keys) {
            for (let l = 1; l <= 6; l++) {
                const c = run(ctx, `GAME_CONFIGS['${k}'][${l}]`);
                ok(typeof c.threshold === 'number', `${k} L${l} threshold`);
                ok(typeof c.maxWrong === 'number', `${k} L${l} maxWrong`);
            }
        }
    });

    test('threshold با سطح نزولی نیست', () => {
        // ShapeHunt استثناست: L3 از feature به conjunction می‌رود و threshold
        // عددی پایین می‌آید (۲۰) ولی سختی واقعی بالاتر است. این را جدا تست می‌کنیم.
        const exempt = new Set(['shapehunt']);
        for (const k of keys) {
            if (exempt.has(k)) continue;
            let prev = -1;
            for (let l = 1; l <= 6; l++) {
                const t = run(ctx, `GAME_CONFIGS['${k}'][${l}].threshold`);
                ok(t >= prev, `${k}: L${l} threshold ${t} < L${l - 1} ${prev}`);
                prev = t;
            }
        }
    });

    test('⚠️ ShapeHunt: threshold L3 (۲۰) < L2 (۳۰) — نقص داده config', () => {
        eq(run(ctx, `GAME_CONFIGS.shapehunt[2].threshold`), 30);
        eq(run(ctx, `GAME_CONFIGS.shapehunt[3].threshold`), 20);
        eq(run(ctx, `GAME_CONFIGS.shapehunt[3].searchType`), 'conjunction');
    });

    test('DDA_ENABLED_GAMES شامل دو Stroop و بازی‌های مهاجرت‌شده است', () => {
        const set = run(ctx, '[...DDA_ENABLED_GAMES]');
        ok(set.includes('stroop_junior'), 'stroop_junior');
        ok(set.includes('stroop_senior'), 'stroop_senior');
        ok(set.length <= 13, 'بیشتر از تعداد بازی‌ها نشود');
    });

    test('همه بازی‌ها GAME_META با دامنه معتبر دارند', () => {
        const domains = run(ctx, 'Object.keys(DOMAINS)');
        for (const k of keys) {
            const meta = run(ctx, `GAME_META['${k}']`);
            ok(meta, `${k} بدون meta`);
            ok(domains.includes(meta.domain), `${k}: دامنه نامعتبر ${meta.domain}`);
        }
    });
});

// =====================================================
// ۱۰) ابزارهای پایه
// =====================================================
suite('۱۰) toFa / fromFa', () => {
    const ctx = createContext({});
    test('تبدیل رفت و برگشت', () => {
        eq(run(ctx, `toFa('1405')`), '۱۴۰۵');
        eq(run(ctx, `fromFa('۱۴۰۵')`), '1405');
    });
    test('رشته بدون رقم دست نمی‌خورد', () => {
        eq(run(ctx, `toFa('سلام')`), 'سلام');
    });
});

summary();
