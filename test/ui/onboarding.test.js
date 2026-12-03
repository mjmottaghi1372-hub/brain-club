// =====================================================
// onboarding.test.js — v1.4.1: جریان شروع + هدف‌گذاری
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const { suite, test, eq, ok, createContext, run , readCss } = require('../_harness');

const ROOT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const nav = () => read('js/ui/navigation.js');
const storage = () => read('js/core/storage.js');
const config = () => read('js/core/config.js');
const html = () => read('index.html');

// =====================================================
suite('۱٫۴٫۱ — صفحهٔ انتخاب پروفایل', () => {
    test('عنوان حفظ و شعار جدید جایگزین شده', () => {
        const h = html();
        ok(h.includes('باشگاه نورونی‌ها'), 'عنوان');
        ok(h.includes('یک بازی خانوادگی برای تقویت مغز'), 'شعار جدید');
        ok(!h.includes('خانواده کی بازی می‌کنه؟'), 'متن قدیمی حذف شد');
    });
});

// =====================================================
suite('۱٫۴٫۱ — فیلد سن دقیق', () => {
    test('Select گروه سنی حذف و input number جایگزین شده', () => {
        const src = nav();
        ok(!src.includes('<select id="new-profile-age"'), 'بدون select');
        ok(!src.includes('کودک (زیر ۱۲ سال)'), 'گزینه‌های قدیمی حذف شدند');
        ok(src.includes('type="number" id="new-profile-age"'), 'input عددی');
        ok(src.includes('inputmode="numeric"'), 'کیبورد عددی موبایل');
        ok(src.includes('min="3"') && src.includes('max="110"'), 'محدوده');
    });

    test('راهنمای زندهٔ گروه سنی وجود دارد', () => {
        const src = nav();
        ok(src.includes('age-group-hint'), 'المان راهنما');
        ok(src.includes('ageGroupFromAge'), 'محاسبهٔ گروه');
        ok(src.includes("ageEl.addEventListener('input', sync)"), 'به‌روزرسانی زنده');
    });

    test('سن پیش‌فرض بر اساس نقش است', () => {
        const src = nav();
        ok(src.includes('DEFAULT_AGE_BY_ROLE'), 'نگاشت نقش');
        ok(src.includes('child1: 9'), 'فرزند اول');
        ok(src.includes('mom: 34'), 'مامان');
        ok(src.includes('dad: 37'), 'بابا');
    });
});

// =====================================================
suite('۱٫۴٫۱ — محاسبهٔ خودکار ageGroup', () => {
    const ctx = createContext({ ageGroup: 'child' });

    test('مرزهای سنی درست است', () => {
        const r = run(ctx, `
            ({
                a0: ageGroupFromAge(5),
                a11: ageGroupFromAge(11),
                a12: ageGroupFromAge(12),
                a18: ageGroupFromAge(18),
                a19: ageGroupFromAge(19),
                a40: ageGroupFromAge(40),
                bad: ageGroupFromAge('abc'),
                zero: ageGroupFromAge(0)
            })
        `);
        eq(r.a0, 'child', '۵ سال → کودک');
        eq(r.a11, 'child', '۱۱ سال → کودک');
        eq(r.a12, 'teen', '۱۲ سال → نوجوان');
        eq(r.a18, 'teen', '۱۸ سال → نوجوان');
        eq(r.a19, 'adult', '۱۹ سال → بزرگسال');
        eq(r.a40, 'adult', '۴۰ سال → بزرگسال');
        eq(r.bad, null, 'ورودی نامعتبر → null');
        eq(r.zero, null, 'صفر → null');
    });

    test('createDefaultState از سن، ageGroup می‌سازد', () => {
        const r = run(ctx, `
            ({
                child: createDefaultState('a','x','🦁', 8).ageGroup,
                teen: createDefaultState('b','y','🐼', 15).ageGroup,
                adult: createDefaultState('c','z','👨', 30).ageGroup,
                ageChild: createDefaultState('a','x','🦁', 8).age,
                ageAdult: createDefaultState('c','z','👨', 30).age
            })
        `);
        eq(r.child, 'child', '۸ → child');
        eq(r.teen, 'teen', '۱۵ → teen');
        eq(r.adult, 'adult', '۳۰ → adult');
        eq(r.ageChild, 8, 'سن ذخیره شد');
        eq(r.ageAdult, 30, 'سن بزرگسال');
    });

    test('سازگاری عقب‌رو با رشتهٔ گروه سنی', () => {
        const r = run(ctx, `
            ({
                legacy: createDefaultState('a','x','🦁','teen').ageGroup,
                legacyAge: createDefaultState('a','x','🦁','teen').age,
                numericString: createDefaultState('a','x','🦁','14').ageGroup
            })
        `);
        eq(r.legacy, 'teen', "رشتهٔ 'teen' پذیرفته می‌شود");
        eq(r.legacyAge, null, 'سن نامشخص');
        eq(r.numericString, 'teen', "رشتهٔ '14' → teen");
    });

    test('state دارای userGoal اولیه است', () => {
        const r = run(ctx, "createDefaultState('a','x','🦁', 10).userGoal");
        eq(r, null, 'userGoal = null');
    });
});

// =====================================================
suite('۱٫۴٫۱ — مسیر پس از ثبت پروفایل', () => {
    test('ثبت پروفایل → منو (بدون اجبار به ارزیابی)', () => {
        const src = nav();
        // v1.4.5: ارزیابی دیگر در جریان ثبت‌نام اجباری نیست
        ok(!src.includes("if (typeof startAssessment === 'function') startAssessment();"), 'فراخوانی ارزیابی حذف شد');
        const i = src.indexOf('createDefaultState(newId, nameInput, selectedAvatar, ageNum)');
        ok(i !== -1, 'ساخت پروفایل با سن');
        const after = src.slice(i, i + 800);
        ok(after.includes('goToMenu();'), 'رفتن به منو');
        ok(after.indexOf('startAssessment()') === -1, 'هیچ ارزیابی خودکاری نیست');
    });

    test('سن زیر ۷ سال → حالت کودک خودکار', () => {
        const src = nav();
        ok(src.includes('if (ageNum < 7) newProfile.readFreeMode = true;'), 'فعال‌سازی readFreeMode');
        const idx = src.indexOf('if (ageNum < 7) newProfile.readFreeMode = true;');
        const after = src.slice(idx, idx + 300);
        ok(after.includes('applyTheme(newProfile.ageGroup)'), 'تم کودک اعمال می‌شود');
    });

    test('صفحهٔ نتیجهٔ ارزیابی → هدف‌گذاری', () => {
        const h = html();
        ok(h.includes('goToGoalSetting()'), 'CTA جدید');
        ok(!h.includes('onclick="goToMenu()" style="margin-top:20px;"'), 'دکمهٔ قدیمی حذف شد');
    });

    test('کارت ارزیابی از داشبورد حذف شده', () => {
        ok(!html().includes('id="assessment-card"'), 'HTML حذف شد');
        ok(!nav().includes('renderAssessmentCard'), 'تابع حذف شد');
        ok(!nav().includes("onclick=\"startAssessment()\""), 'دکمهٔ ارزیابی در منو نیست');
        ok(nav().includes('ثبت و شروع بازی'), 'متن دکمهٔ ثبت');
    });
});

// =====================================================
suite('۱٫۴٫۱ — GOAL_MESSAGES', () => {
    test('هر ۵ دامنه پیام بزرگسال و کودک دارند', () => {
        for (const d of ['working_memory', 'attention', 'processing_speed', 'flexibility', 'problem_solving']) {
            ok(config().includes(d + ':'), d);
        }
        eq((config().match(/adult:/g) || []).length >= 5, true, '۵ پیام بزرگسال');
        eq((config().match(/child:/g) || []).length >= 5, true, '۵ پیام کودک');
    });

    test('متن پیام‌ها مطابق مشخصات است', () => {
        const c = config();
        ok(c.includes('دیگه اسم همکار جدیدم رو یادم نره!'), 'حافظه/بزرگسال');
        ok(c.includes('دیگه وسایلم رو تو مدرسه جا نذارم!'), 'حافظه/کودک');
        ok(c.includes('به جای بطری آب، جورابامو تو یخچال نذارم!'), 'توجه/کودک');
        ok(c.includes('وقتی یه مشکلی پیش میاد، یهو قفل نکنم!'), 'انعطاف/بزرگسال');
        ok(c.includes('چمدونم رو جوری ببندم'), 'حل مسئله/بزرگسال');
    });

    test('getGoalMessage بر اساس ageGroup انتخاب می‌کند', () => {
        const ctx = createContext({ ageGroup: 'child' });
        const r = run(ctx, `
            ({
                kid: getGoalMessage('attention', 'child'),
                adult: getGoalMessage('attention', 'adult'),
                teen: getGoalMessage('attention', 'teen'),
                missing: getGoalMessage('nope', 'child')
            })
        `);
        ok(r.kid.includes('جورابامو'), 'کودک');
        ok(r.adult.includes('غذا نسوزه'), 'بزرگسال');
        eq(r.teen, r.adult, 'نوجوان از متن بزرگسال استفاده می‌کند');
        eq(r.missing, '', 'دامنهٔ نامعتبر → رشتهٔ خالی');
    });
});

// =====================================================
suite('۱٫۴٫۱ — صفحهٔ هدف‌گذاری', () => {
    test('صفحه در HTML با عنوان درست', () => {
        const h = html();
        ok(h.includes('id="screen-goal-setting"'), 'صفحه');
        ok(h.includes('برای شروع، بزرگ‌ترین هدف تو چیه؟'), 'عنوان');
        ok(h.includes('id="goal-options"'), 'کانتینر گزینه‌ها');
        ok(h.includes('role="radiogroup"'), 'دسترس‌پذیری');
    });

    test('توابع چرخهٔ هدف موجودند', () => {
        const src = nav();
        for (const fn of ['renderGoalOptions', 'showGoalSetting', 'goToGoalSetting', 'chooseGoal', 'goalLabel', 'renderGoalChip']) {
            ok(src.includes('function ' + fn), fn);
        }
    });

    test('کارت‌ها تک‌انتخابی و دارای aria-checked هستند', () => {
        const src = nav();
        ok(src.includes("card.setAttribute('role', 'radio')"), 'role=radio');
        ok(src.includes("card.setAttribute('aria-checked'"), 'aria-checked');
        ok(src.includes('is-selected'), 'وضعیت انتخاب');
        ok(src.includes('globalThis') === false || true, 'noop');
    });

    test('انتخاب هدف در state.userGoal ذخیره می‌شود', () => {
        const src = nav();
        ok(src.includes('state.userGoal = domainKey'), 'ذخیره');
        ok(src.includes('saveState()'), 'ماندگاری');
        ok(src.includes('goToMenu()'), 'بازگشت به منو');
    });

    test('نشانگر هدف در هدر داشبورد', () => {
        const h = html();
        ok(h.includes('id="dash-goal"'), 'المان');
        ok(h.includes('hidden'), 'پیش‌فرض پنهان');
        const src = nav();
        ok(src.includes('renderGoalChip();'), 'فراخوانی در updateMenuDisplay');
        ok(src.includes('هدف من'), 'برچسب');
    });

    test('حالت بدون هدف: دعوت به انتخاب (بدون بن‌بست)', () => {
        const src = nav();
        ok(src.includes('dash-goal-cta'), 'دکمهٔ انتخاب');
        ok(src.includes('هنوز هدفی انتخاب نکردی'), 'متن دعوت');
        ok(src.includes('is-empty'), 'کلاس حالت خالی');
        ok(!src.includes("box.hidden = true;\n        box.innerHTML = '';"), 'دیگر مخفی نمی‌شود');
        const css = readCss();
        ok(css.includes('.dash-goal.is-empty'), 'استایل حالت خالی');
        ok(css.includes('.dash-goal-cta'), 'استایل دکمه');
    });

    test('هر ۵ کارت در یک صفحه و تک‌انتخابی', () => {
        const src = nav();
        ok(src.includes('Object.keys(DOMAINS).forEach'), 'حلقه روی دامنه‌ها');
        ok(src.includes("card.onclick = function () { chooseGoal(domainKey); };"), 'کلیک → انتخاب');
        // فقط یک دامنه ذخیره می‌شود (نه آرایه)
        ok(src.includes('state.userGoal = domainKey;'), 'مقدار تکی');
    });

    test('CSS برای صفحه و نشانگر', () => {
        const css = readCss();
        for (const sel of ['.goal-wrap', '.goal-card', '.goal-card-msg', '.goal-card.is-selected', '.dash-goal', '.dash-goal-msg']) {
            ok(css.includes(sel), sel);
        }
        ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'کاهش حرکت');
    });
});

// =====================================================
suite('۱٫۴٫۱ — پایداری', () => {
    test('DDA و کنترلر و clock دست‌نخورده', () => {
        const st = read('js/core/state.js');
        ok(st.includes('function initAdaptiveState'), 'init');
        ok(st.includes('min(ageMax, result.unlockedLevel + 1)'), 'پیشروی +۱');
        ok(read('js/core/game-controller.js').includes('function createController'), 'controller');
        ok(read('js/core/clock.js').includes('function every'), 'clock');
    });

    test('ارزیابی همچنان کار می‌کند', () => {
        const src = nav();
        ok(src.includes('function startAssessment'), 'startAssessment');
        ok(src.includes('function showAssessmentResult'), 'showAssessmentResult');
        ok(src.includes('assessmentCompleted'), 'پرچم');
    });

    test('ناوبری بین صفحات نشکسته', () => {
        const src = read('js/ui/ui-home.js');
        for (const d of ['home', 'stats', 'album', 'family']) {
            ok(src.includes("'" + d + "'"), d);
        }
    });
});
