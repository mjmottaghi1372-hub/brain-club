// =====================================================
// UI-FX v1.3.4 — Toast، ذرات شناور، بازخورد لمسی/صوتی
//   - Toast: اعلان شناور برای سطح/امتیاز
//   - Particles: حداکثر ۲۰ ذره، ۳۰fps، فقط صفحهٔ خانه و نتیجه
//   - Haptics/Sound: ضربهٔ لمسی و صدای کلیک در تعاملات کلیدی
// =====================================================

// ---------- Toast ----------
let _toastTimer = null;

function showToast(message, opts) {
    if (!message) return;
    const o = opts || {};
    let host = document.getElementById('toast-host');
    if (!host) {
        host = document.createElement('div');
        host.id = 'toast-host';
        host.className = 'toast-host';
        host.setAttribute('role', 'status');
        host.setAttribute('aria-live', 'polite');
        host.setAttribute('aria-atomic', 'true');
        document.body.appendChild(host);
    }

    const el = document.createElement('div');
    el.className = 'toast toast-' + (o.tone || 'info');
    el.innerHTML = (o.icon ? '<span class="toast-icon">' + o.icon + '</span>' : '') +
        '<span class="toast-text">' + message + '</span>';
    host.appendChild(el);

    // حداکثر ۳ توست هم‌زمان
    while (host.children.length > 3) host.removeChild(host.firstChild);

    const ttl = o.duration || 2600;
    setTimeout(() => {
        el.classList.add('toast-out');
        setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, ttl);

    if (typeof announce === 'function') announce(String(message).replace(/<[^>]*>/g, ''));
    return el;
}

// ---------- ذرات شناور (Canvas) ----------
const ParticleFX = (function () {
    let canvas = null, ctx = null, rafId = null, running = false;
    let particles = [];
    const MAX = 20;
    const FPS = 30;
    const STEP = 1000 / FPS;
    let lastTs = 0;

    function resize() {
        if (!canvas) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || 380;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        if (ctx && ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        canvas.__w = w;
        canvas.__h = h;
    }

    function seed() {
        particles = [];
        for (let i = 0; i < MAX; i++) {
            particles.push({
                x: Math.random(),
                y: Math.random(),
                r: 1.5 + Math.random() * 2.5,
                vx: (Math.random() - 0.5) * 0.00008,
                vy: -0.00004 - Math.random() * 0.00008,
                a: 0.18 + Math.random() * 0.28
            });
        }
    }

    function frame(ts) {
        if (!running) return;
        if (ts - lastTs < STEP) { rafId = requestAnimationFrame(frame); return; }
        lastTs = ts;

        const w = canvas.__w || 360, h = canvas.__h || 380;
        ctx.clearRect(0, 0, w, h);
        const color = getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim() || '#0984e3';

        for (const p of particles) {
            p.x += p.vx * 60;
            p.y += p.vy * 60;
            if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
            if (p.x < -0.05) p.x = 1.05;
            if (p.x > 1.05) p.x = -0.05;

            ctx.beginPath();
            ctx.globalAlpha = p.a;
            ctx.fillStyle = color;
            ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        rafId = requestAnimationFrame(frame);
    }

    function start(hostEl) {
        if (running) return;
        const host = hostEl || document.getElementById('screen-menu');
        if (!host) return;
        if (!document.getElementById('particle-canvas')) {
            canvas = document.createElement('canvas');
            canvas.id = 'particle-canvas';
            canvas.className = 'particle-canvas';
            canvas.setAttribute('aria-hidden', 'true');
            host.insertBefore(canvas, host.firstChild);
        } else {
            canvas = document.getElementById('particle-canvas');
        }
        ctx = canvas.getContext('2d');
        if (!ctx) return;
        resize();
        seed();
        running = true;
        lastTs = 0;
        rafId = requestAnimationFrame(frame);
    }

    function stop() {
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        if (canvas && ctx && canvas.__w) ctx.clearRect(0, 0, canvas.__w, canvas.__h);
    }

    return { start, stop, resize, get running() { return running; }, get count() { return particles.length; } };
})();

// ---------- هماهنگ‌سازی ذرات با صفحهٔ فعال ----------
function syncParticles(screenId) {
    const id = screenId || (document.querySelector('.screen.active') || {}).id || '';
    const wants = (id === 'screen-menu' || id === 'screen-result');
    if (wants && !document.hidden) ParticleFX.start(document.getElementById(id));
    else ParticleFX.stop();
}

// ---------- ضربهٔ لمسی + صدا روی تعاملات کلیدی ----------
function installInteractionFeedback() {
    if (window.__fxInstalled) return;
    window.__fxInstalled = true;

    const SEL = '.game-card-lumo, .app-nav-item, .dash-btn, .tool-btn, .hd-hero-btn, .modal-btn, .back-btn, .domain-tab, .dw-btn, .as-btn';

    document.addEventListener('pointerdown', (ev) => {
        const el = ev.target && ev.target.closest ? ev.target.closest(SEL) : null;
        if (!el) return;
        el.classList.add('is-pressed');
        if (typeof haptic === 'function') haptic('click');
    }, { passive: true });

    const release = (ev) => {
        document.querySelectorAll('.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
    };
    document.addEventListener('pointerup', release, { passive: true });
    document.addEventListener('pointercancel', release, { passive: true });

    // دسترسی‌پذیری: فعال‌سازی با کیبورد هم بازخورد بدهد
    document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        const el = ev.target && ev.target.closest ? ev.target.closest(SEL) : null;
        if (el && typeof playSound === 'function') playSound('click');
    }, { passive: true });
}

// ---------- اعلان تغییر سطح ----------
let _lastKnownLevel = null;

function notifyLevelChange(level) {
    if (level === null || level === undefined) return;
    if (_lastKnownLevel === null) { _lastKnownLevel = level; return; }
    if (level !== _lastKnownLevel) {
        const up = level > _lastKnownLevel;
        _lastKnownLevel = level;
        showToast(
            up ? 'سطح ' + toFa(level) + ' باز شد!'
               : 'به سطح ' + toFa(level) + ' برگشتیم',
            { tone: up ? 'success' : 'info', icon: up ? '🚀' : '↩️', duration: 2400 }
        );
        if (typeof haptic === 'function') haptic(up ? 'level' : 'click');
    }
}
