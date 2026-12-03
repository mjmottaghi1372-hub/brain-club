// =====================================================
// TEST HARNESS — بدون build tool، بدون وابستگی
// فایل‌های پروژه را در یک vm context مشترک بارگذاری می‌کند
// تا همان کد production تست شود (نه یک کپی).
// =====================================================
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

// ترتیب بارگذاری — هم‌ترتیب با index.html
const LOAD_ORDER = ['config.js', 'storage.js', 'state.js', 'core.js'];

// ساختار جدید: js/core (هسته/وضعیت/ذخیره)، js/ui (نما/ناوبری/افکت)، js/games (مینی‌گیم‌ها)
// نام کوتاه (مثل 'clock.js') در همه این پوشه‌ها جست‌وجو می‌شود.
const SEARCH_DIRS = ['', 'js/core', 'js/ui', 'js/games', 'js/assessment', 'js'];

function resolveFile(name) {
    const base = path.basename(name);
    const candidates = [
        name,
        base,
        ...SEARCH_DIRS.slice(1).map(dir => path.join(dir, base))
    ];
    for (const c of candidates) {
        const p = path.join(ROOT, c);
        if (fs.existsSync(p)) return p;
    }
    return null;
}

/**
 * یک context تازه با فایل‌های پایه می‌سازد.
 * @param {object} opts
 * @param {string} opts.ageGroup  گروه سنی پروفایل تست
 * @param {object} opts.levels    { gameKey: level } سطح اولیه
 * @param {object} opts.extraFiles فایل‌های اضافه (مثلاً engine.js)
 */
function createContext(opts = {}) {
    const ageGroup = opts.ageGroup || 'child';
    const levels = opts.levels || {};

    // --- DOM / Browser stubs ---
    const elements = new Map();
    // --- Canvas 2D mock (v1.2) ---
    const makeCanvasCtx = () => {
        const calls = [];
        const rec = (name) => (...args) => { calls.push({ name, args }); };
        const ctx = {
            calls,
            canvas: null,
            globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1,
            font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
            save: rec('save'), restore: rec('restore'),
            beginPath: rec('beginPath'), closePath: rec('closePath'),
            moveTo: rec('moveTo'), lineTo: rec('lineTo'),
            arc: rec('arc'), rect: rec('rect'), roundRect: rec('roundRect'),
            quadraticCurveTo: rec('quadraticCurveTo'), bezierCurveTo: rec('bezierCurveTo'),
            fill: rec('fill'), stroke: rec('stroke'),
            fillRect: rec('fillRect'), strokeRect: rec('strokeRect'), clearRect: rec('clearRect'),
            fillText: rec('fillText'), strokeText: rec('strokeText'),
            setTransform: rec('setTransform'), transform: rec('transform'),
            translate: rec('translate'), rotate: rec('rotate'), scale: rec('scale'),
            setLineDash: rec('setLineDash'),
            createLinearGradient: (...a) => {
                calls.push({ name: 'createLinearGradient', args: a });
                return { addColorStop: (at, color) => calls.push({ name: 'addColorStop', args: [at, color] }) };
            },
            createRadialGradient: (...a) => {
                calls.push({ name: 'createRadialGradient', args: a });
                return { addColorStop: (at, color) => calls.push({ name: 'addColorStop', args: [at, color] }) };
            },
            measureText: (t) => ({ width: String(t).length * 8 }),
            countOf(name) { return calls.filter((c) => c.name === name).length; },
            texts() { return calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]); }
        };
        return ctx;
    };

    const makeCanvasEl = (id) => {
        const el = makeEl(id);
        const ctx = makeCanvasCtx();
        el.tagName = 'CANVAS';
        el.width = 0;
        el.height = 0;
        el.clientWidth = 360;
        el.clientHeight = 400;
        el.getBoundingClientRect = () => ({ width: 360, height: 400, top: 0, left: 0 });
        el.getContext = () => ctx;
        el.__ctx = ctx;
        return el;
    };

    const makeEl = (id) => {
        const el = {
            id,
            tagName: String(id || '').toUpperCase(),
            src: '',
            style: { setProperty() {}, removeProperty() {}, getPropertyValue() { return ''; } },
            classList: {
                _s: new Set(),
                add(...c) { c.forEach((x) => this._s.add(x)); },
                remove(...c) { c.forEach((x) => this._s.delete(x)); },
                toggle(c, on) { if (on === undefined) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } else if (on) this._s.add(c); else this._s.delete(c); },
                contains(c) { return this._s.has(c); }
            },
            innerText: '', textContent: '',
            children: [],
            dataset: {},
            _attrs: {},
            setAttribute(k, v) { this._attrs[k] = v; },
            getAttribute(k) { return this._attrs[k] === undefined ? null : this._attrs[k]; },
            hasAttribute(k) { return this._attrs[k] !== undefined; },
            appendChild(c) {
                this.children.push(c);
                // شبیه‌سازی لود اسکریپت: بلافاصله onload صدا زده می‌شود
                if (c && (c.tagName === 'SCRIPT' || (typeof c.src === 'string' && c.src.indexOf('.js') !== -1))) {
                    setTimeout(() => {
                        try { if (typeof c.onload === 'function') c.onload(); } catch (e) {}
                    }, 0);
                }
                return c;
            },
            removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
            remove() {},
            addEventListener() {}, removeEventListener() {},
            querySelector() { return null; },
            querySelectorAll() { return []; },
            animate() { return { cancel() {}, pause() {}, play() {}, finished: Promise.resolve() }; },
            getBoundingClientRect() { return { width: 0, height: 0, top: 0, left: 0 }; },
            focus() {}, blur() {}, click() {}
        };
        Object.defineProperty(el, 'innerHTML', {
            get() { return el._html || ''; },
            set(v) { el._html = v; if (v === '') el.children.length = 0; }
        });
        return el;
    };
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, makeEl(id));
            return elements.get(id);
        },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        createElement(tag) {
            if (String(tag).toLowerCase() === 'canvas') {
                const c = makeCanvasEl('canvas');
                elements.set('__lastCanvas', c);
                return c;
            }
            return makeEl(tag);
        },
        addEventListener() {},
        body: makeEl('body'),
        documentElement: makeEl('html')
    };

    const window = {
        addEventListener() {},
        removeEventListener() {},
        matchMedia() { return { matches: false, addEventListener() {} }; },
        history: { pushState() {}, back() {}, replaceState() {} },
        location: { href: 'http://localhost/', hash: '' },
        isInAssessment: false,
        isInDailyWorkout: false,
        devicePixelRatio: 2
    };

    const sandbox = {
        console,
        setTimeout, clearTimeout, setInterval, clearInterval,
        Date, Math, JSON, Promise, Map, Set, Array, Object, String, Number, Boolean, Error,
        document, window, navigator: { vibrate() {}, language: 'fa' },
        localStorage: {
            _d: {},
            getItem(k) { return this._d[k] ?? null; },
            setItem(k, v) { this._d[k] = String(v); },
            removeItem(k) { delete this._d[k]; }
        },
        requestAnimationFrame(cb) { return setTimeout(() => cb(Date.now()), 0); },
        cancelAnimationFrame(id) { clearTimeout(id); },
        performance: { now: () => Date.now() },
        lucide: null,
        alert() {}, confirm() { return true; }
    };
    sandbox.globalThis = sandbox;
    sandbox.self = sandbox;

    const ctx = vm.createContext(sandbox);

    // بارگذاری فایل‌ها
    // مسیر با '/' یا 'js/games/x.js' نوشته می‌شود؛ اگر نبود، در ریشه هم جست‌وجو می‌شود
    // (سازگار با ساختار مسطح فعلی و ساختار js/ + css/ آینده)
    const files = [...LOAD_ORDER, ...(opts.extraFiles || [])];
    for (const f of files) {
        const found = resolveFile(f);
        if (!found) throw new Error(`فایل پیدا نشد: ${f} (ریشه: ${ROOT})`);
        const code = fs.readFileSync(found, 'utf8');
        vm.runInContext(code, ctx, { filename: f });
    }

    // --- Seed: پروفایل تست ---
    const profile = vm.runInContext(`createDefaultState('child1', 'تست', '🦁', ${JSON.stringify(ageGroup)})`, ctx);
    for (const key of vm.runInContext('GAME_KEYS', ctx)) {
        if (levels[key] !== undefined) profile.games[key].level = levels[key];
    }
    ctx.__profile = profile;

    // state را مستقیم ست می‌کنیم (بدون IndexedDB)
    vm.runInContext(`
        state = __profile;
        appDB = { version: 3, activeProfileId: 'child1', profiles: { child1: __profile } };
        saveState = function () {};       // بدون debounce/IndexedDB
        saveStateNow = function () {};
        saveDatabase = function () {};
    `, ctx);

    return ctx;
}

// --- اجرای کد داخل context ---
function run(ctx, code) {
    return vm.runInContext(code, ctx);
}

// --- Mini test runner ---
let _pass = 0, _fail = 0, _suite = '';
const _failures = [];

function suite(name, fn) {
    _suite = name;
    console.log(`\n▶ ${name}`);
    fn();
}

function test(name, fn) {
    try {
        fn();
        _pass++;
        console.log(`  ✓ ${name}`);
    } catch (e) {
        _fail++;
        _failures.push({ suite: _suite, name, error: e });
        console.log(`  ✗ ${name}`);
        console.log(`      ${e.message}`);
    }
}

function eq(actual, expected, msg = '') {
    const a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error(`${msg} expected ${b}, got ${a}`);
}

function ok(cond, msg = 'شرط برقرار نیست') {
    if (!cond) throw new Error(msg);
}

function reset() {
    _pass = 0; _fail = 0; _failures.length = 0; _suite = '';
}

function summary() {
    console.log(`\n${'─'.repeat(50)}`);
    console.log(`نتیجه: ${_pass} موفق، ${_fail} ناموفق`);
    if (_fail > 0) {
        console.log('\nناموفق‌ها:');
        _failures.forEach(f => console.log(`  - [${f.suite}] ${f.name}: ${f.error.message}`));
        process.exitCode = 1;
    }
}


// v1.4.5: CSS به چهار ماژول تقسیم شده است — خواندن یکجا
const CSS_MODULE_FILES = ['base.css', 'ui.css', 'games.css', 'assessment.css'];

function readCss() {
    return CSS_MODULE_FILES
        .map(f => fs.readFileSync(path.join(ROOT, 'css', f), 'utf8'))
        .join('\n');
}

function cssSize() {
    return CSS_MODULE_FILES
        .reduce((sum, f) => sum + fs.statSync(path.join(ROOT, 'css', f)).size, 0);
}

module.exports = { createContext, run, suite, test, eq, ok, reset, summary, ROOT, readCss, cssSize };
