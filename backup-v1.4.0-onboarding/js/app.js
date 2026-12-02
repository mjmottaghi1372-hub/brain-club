// =====================================================
// APP - راه‌اندازی اولیه
// =====================================================

window.isInAssessment = false;
window.isInDailyWorkout = false;
window.forceAssessmentLevel1 = false;

// ---------- v1.2.1: بارگذاری تنبل CSS بازی‌ها/صفحات ثانویه ----------
// استایل صفحهٔ اول درون index.html تزریق شده؛ بقیه بعد از load می‌آید.
let __extraCssPromise = null;

function loadExtraCss() {
    if (__extraCssPromise) return __extraCssPromise;

    __extraCssPromise = new Promise((resolve) => {
        if (typeof document === 'undefined' || !document.head) return resolve(false);
        if (document.getElementById('extra-css')) return resolve(true);

        const link = document.createElement('link');
        link.id = 'extra-css';
        link.rel = 'stylesheet';
        link.href = 'dist/extra.min.css';
        link.onload = () => resolve(true);
        link.onerror = () => {
            // اگر min نبود، نسخهٔ اصلی را امتحان کن
            const fallback = document.createElement('link');
            fallback.rel = 'stylesheet';
            fallback.href = 'css/style.css';
            fallback.onload = () => resolve(true);
            fallback.onerror = () => resolve(false);
            document.head.appendChild(fallback);
        };
        document.head.appendChild(link);
    });

    return __extraCssPromise;
}

function scheduleExtraCss() {
    // v1.2.1: بار اولیه باید تمیز بماند؛ CSS ثانویه فقط در صورت نیاز لود می‌شود
    // (startGame / صفحه‌های ثانویه). اینجا فقط پس از load و با تأخیر، پیش‌بارگذاری آرام.
    const run = () => {
        if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(() => loadExtraCss(), { timeout: 4000 });
        } else {
            setTimeout(loadExtraCss, 2500);
        }
    };
    if (typeof document !== 'undefined' && document.readyState === 'complete') {
        setTimeout(run, 2500);
    } else if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('load', () => setTimeout(run, 2500));
    }
}

// v1.2.1: هیچ بارگذاری پس‌زمینه‌ای در مسیر اولیه اجرا نمی‌شود.
// CSS ثانویه و تیوتوریال فقط با «تعامل کاربر» یا شروع بازی لود می‌شوند
// تا پنجرهٔ TBT صفحهٔ اول تمیز بماند.
let __lazyBootDone = false;

function bootLazyAssets() {
    if (__lazyBootDone) return;
    __lazyBootDone = true;
    if (typeof loadExtraCss === 'function') loadExtraCss();
    if (typeof loadTutorialScript === 'function') loadTutorialScript();
}

if (typeof window !== 'undefined' && window.addEventListener) {
    for (const evt of ['pointerdown', 'keydown', 'touchstart']) {
        window.addEventListener(evt, bootLazyAssets, { once: true, passive: true });
    }
}

async function initApp() {
    try {
        await initState();
    } catch (e) {
        console.error('initState failed:', e);
    }

    // v1.1: تم بر اساس گروه سنی
    if (typeof applyTheme === 'function') applyTheme((state && (state.themeOverride || state.ageGroup)) || 'child');

    try {
        history.replaceState({ page: 'profiles' }, '');
        window.addEventListener('popstate', handlePopState);

        if (appDB.isFirstRun) {
            showProfileSelect();
            showAddProfileModal(true);
        } else {
            showProfileSelect();
        }

        // v1.2.1.1: اگر کاربر قبل از لود موتور روی «افزودن عضو» زده بود
        if (window.__pendingProfileModal) {
            const pending = window.__pendingProfileModal;
            window.__pendingProfileModal = null;
            showAddProfileModal(pending === true ? null : pending);
        }

        // از این پس انیمیشن ورود صفحه‌ها فعال می‌شود
        // (رندر اولیه بدون انیمیشن تا LCP عقب نیفتد)
        if (typeof installInteractionFeedback === 'function') installInteractionFeedback();
        document.documentElement.classList.add('app-ready');
        window.__engineReady = true;
   } catch (e) {
        console.error('initApp failed:', e);
        // fallback ساده بدون وابستگی به showModal (چون ممکنه هنوز لود نشده باشه)
        document.body.innerHTML = '<div style="padding:40px; text-align:center; font-family:Tahoma; direction:rtl;"><h2>خطا در بارگذاری</h2><p>لطفاً صفحه رو رفرش کن.</p><button onclick="location.reload()" style="padding:12px 24px; font-size:16px; border-radius:10px; background:#0984e3; color:#fff; border:none; cursor:pointer;">رفرش</button></div>';
    }
}

initApp();