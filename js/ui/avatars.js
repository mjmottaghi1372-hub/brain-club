// ============================================================
//  avatars.js — آواتارهای SVG (بدون ایموجی) — نسخه ۱٫۲٫۱
//  دلیل: ایموجی‌های بزرگ (۶۰px) هزینهٔ سنگین شکل‌دهی متن و
//  رندر روی موبایل دارند. اینجا همان شخصیت‌ها با SVG سبک ساخته می‌شوند.
//  اگر ایموجی ناشناخته بود، به همان ایموجی برمی‌گردیم (سازگاری داده).
// ============================================================
(function () {
    'use strict';

    // پایه: دایرهٔ رنگی + صورت
    function face(bg, extra, opts) {
        const o = opts || {};
        return '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="' + bg + '"/>' +
            (o.ears || '') +
            (o.head || '') +
            extra +
            '<circle cx="18" cy="24" r="2.6" fill="#2d3436"/>' +
            '<circle cx="30" cy="24" r="2.6" fill="#2d3436"/>' +
            (o.mouth || '<path d="M19 31 q5 4.5 10 0" stroke="#2d3436" stroke-width="2" fill="none" stroke-linecap="round"/>') +
            '</svg>';
    }

    const AVATAR_SVGS = {
        // 🦁 شیر
        '🦁': (function () {
            let mane = '';
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                mane += '<circle cx="' + (24 + Math.cos(a) * 17).toFixed(1) + '" cy="' + (24 + Math.sin(a) * 17).toFixed(1) + '" r="6" fill="#e1a325"/>';
            }
            return '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
                '<circle cx="24" cy="24" r="24" fill="#f6b93b"/>' + mane +
                '<circle cx="24" cy="24" r="14" fill="#ffd479"/>' +
                '<circle cx="19" cy="22" r="2.4" fill="#2d3436"/><circle cx="29" cy="22" r="2.4" fill="#2d3436"/>' +
                '<path d="M24 27 l-2.5 2.5 h5 z" fill="#c0392b"/>' +
                '<path d="M20 30 q4 4 8 0" stroke="#2d3436" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
                '</svg>';
        })(),

        // 🐼 پاندا
        '🐼': face('#f5f6fa', '', {
            ears: '<circle cx="11" cy="11" r="7" fill="#2d3436"/><circle cx="37" cy="11" r="7" fill="#2d3436"/>',
            head: '<circle cx="17" cy="24" r="6" fill="#2d3436"/><circle cx="31" cy="24" r="6" fill="#2d3436"/>',
            mouth: '<ellipse cx="24" cy="32" rx="4" ry="3" fill="#2d3436"/>'
        }),

        // 🦊 روباه
        '🦊': face('#e58e26', '', {
            ears: '<path d="M8 12 L15 22 L6 24 Z" fill="#d35400"/><path d="M40 12 L33 22 L42 24 Z" fill="#d35400"/>',
            head: '<path d="M14 30 q10 12 20 0 q-10 6 -20 0" fill="#ffe0c2"/>',
            mouth: '<circle cx="24" cy="33" r="2" fill="#2d3436"/>'
        }),

        // 🐯 ببر
        '🐯': (function () {
            let stripes = '';
            for (let i = 0; i < 3; i++) {
                const y = 14 + i * 7;
                stripes += '<rect x="10" y="' + y + '" width="6" height="2.4" rx="1.2" fill="#2d3436" opacity="0.75"/>';
                stripes += '<rect x="32" y="' + y + '" width="6" height="2.4" rx="1.2" fill="#2d3436" opacity="0.75"/>';
            }
            return '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
                '<circle cx="24" cy="24" r="24" fill="#f0932b"/>' +
                '<circle cx="12" cy="12" r="6" fill="#e17055"/><circle cx="36" cy="12" r="6" fill="#e17055"/>' +
                stripes +
                '<ellipse cx="24" cy="31" rx="9" ry="7" fill="#ffe8c4"/>' +
                '<circle cx="19" cy="23" r="2.6" fill="#2d3436"/><circle cx="29" cy="23" r="2.6" fill="#2d3436"/>' +
                '<path d="M24 28 l-2 2 h4 z" fill="#c0392b"/>' +
                '</svg>';
        })(),

        // 🐸 قورباغه
        '🐸': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#6ab04c"/>' +
            '<circle cx="15" cy="17" r="8" fill="#badc58"/><circle cx="33" cy="17" r="8" fill="#badc58"/>' +
            '<circle cx="15" cy="17" r="3.6" fill="#2d3436"/><circle cx="33" cy="17" r="3.6" fill="#2d3436"/>' +
            '<path d="M14 31 q10 8 20 0" stroke="#2d3436" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
            '</svg>',

        // 🚀 موشک
        '🚀': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#0984e3"/>' +
            '<path d="M24 10 c6 5 8 12 8 18 h-16 c0-6 2-13 8-18 z" fill="#fff"/>' +
            '<circle cx="24" cy="21" r="3.4" fill="#74b9ff"/>' +
            '<path d="M16 28 l-4 8 6-3 M32 28 l4 8 -6-3" fill="#dfe6e9"/>' +
            '<path d="M22 30 h4 l-2 6 z" fill="#ff9f43"/>' +
            '</svg>',

        // 🦄 تک‌شاخ
        '🦄': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#a29bfe"/>' +
            '<path d="M24 4 l3.5 9 h-7 z" fill="#ffeaa7"/>' +
            '<path d="M10 20 q4 -8 12 -8 q9 0 12 9 q-6 -4 -12 -4 q-7 0 -12 3 z" fill="#ff7675"/>' +
            '<circle cx="19" cy="25" r="2.5" fill="#2d3436"/><circle cx="30" cy="25" r="2.5" fill="#2d3436"/>' +
            '<path d="M19 31 q5 4 10 0" stroke="#2d3436" stroke-width="2" fill="none" stroke-linecap="round"/>' +
            '</svg>',

        // 🐶 سگ
        '🐶': face('#b5651d', '', {
            ears: '<ellipse cx="10" cy="26" rx="6" ry="10" fill="#8e4b12"/><ellipse cx="38" cy="26" rx="6" ry="10" fill="#8e4b12"/>',
            head: '<ellipse cx="24" cy="33" rx="6" ry="4.5" fill="#f5d9b8"/>',
            mouth: '<ellipse cx="24" cy="30" rx="2.6" ry="2" fill="#2d3436"/>'
        }),

        // 🐱 گربه
        '🐱': face('#95a5a6', '', {
            ears: '<path d="M9 14 L16 22 L8 23 Z" fill="#7f8c8d"/><path d="M39 14 L32 22 L40 23 Z" fill="#7f8c8d"/>',
            mouth: '<path d="M20 31 q4 3 8 0" stroke="#2d3436" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
                '<path d="M8 26 h6 M8 30 h6 M34 26 h6 M34 30 h6" stroke="#7f8c8d" stroke-width="1.4" stroke-linecap="round"/>'
        }),

        // 🧸 خرس
        '🧸': face('#a0522d', '', {
            ears: '<circle cx="12" cy="12" r="7" fill="#8b4513"/><circle cx="36" cy="12" r="7" fill="#8b4513"/>',
            head: '<ellipse cx="24" cy="32" rx="7" ry="5.5" fill="#e8c39e"/>',
            mouth: '<ellipse cx="24" cy="30" rx="3" ry="2.4" fill="#5d4037"/>'
        }),

        // 👩 مامان
        '👩': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#e84393"/>' +
            '<path d="M11 26 q0 -15 13 -15 q13 0 13 15 q-3 -6 -13 -6 q-10 0 -13 6 z" fill="#6d4c41"/>' +
            '<circle cx="24" cy="26" r="9" fill="#ffe0bd"/>' +
            '<circle cx="20" cy="25" r="2.2" fill="#2d3436"/><circle cx="28" cy="25" r="2.2" fill="#2d3436"/>' +
            '<path d="M21 30 q3 2.5 6 0" stroke="#c0392b" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
            '</svg>',

        // 👨 بابا
        '👨': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#0984e3"/>' +
            '<path d="M13 20 q2 -11 11 -11 q9 0 11 11 q-4 -5 -11 -5 q-7 0 -11 5 z" fill="#5d4037"/>' +
            '<circle cx="24" cy="26" r="9" fill="#f0c9a4"/>' +
            '<circle cx="20" cy="25" r="2.2" fill="#2d3436"/><circle cx="28" cy="25" r="2.2" fill="#2d3436"/>' +
            '<path d="M21 30 q3 2.5 6 0" stroke="#8d5524" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
            '</svg>',

        // 👵 مادربزرگ
        '👵': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#a29bfe"/>' +
            '<circle cx="24" cy="12" r="5.5" fill="#dfe6e9"/>' +
            '<path d="M14 22 q2 -8 10 -8 q8 0 10 8 q-4 -4 -10 -4 q-6 0 -10 4 z" fill="#dfe6e9"/>' +
            '<circle cx="24" cy="27" r="8.5" fill="#ffe0bd"/>' +
            '<circle cx="20" cy="26" r="2" fill="#2d3436"/><circle cx="28" cy="26" r="2" fill="#2d3436"/>' +
            '<path d="M22 31 q2 1.8 4 0" stroke="#c0392b" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
            '<circle cx="20" cy="26" r="4" fill="none" stroke="#636e72" stroke-width="1.2"/>' +
            '<circle cx="28" cy="26" r="4" fill="none" stroke="#636e72" stroke-width="1.2"/>' +
            '</svg>',

        // 👴 پدربزرگ
        '👴': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#00b894"/>' +
            '<path d="M14 23 q1 -7 10 -7 q9 0 10 7 q-4 -3 -10 -3 q-6 0 -10 3 z" fill="#dfe6e9"/>' +
            '<circle cx="24" cy="27" r="8.5" fill="#f0c9a4"/>' +
            '<circle cx="20" cy="26" r="2" fill="#2d3436"/><circle cx="28" cy="26" r="2" fill="#2d3436"/>' +
            '<path d="M22 31 q2 1.8 4 0" stroke="#8d5524" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
            '<circle cx="20" cy="26" r="4" fill="none" stroke="#636e72" stroke-width="1.2"/>' +
            '<circle cx="28" cy="26" r="4" fill="none" stroke="#636e72" stroke-width="1.2"/>' +
            '<path d="M18 34 q6 4 12 0" stroke="#dfe6e9" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
            '</svg>',

        // 👤 پیش‌فرض
        '👤': '<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true" focusable="false">' +
            '<circle cx="24" cy="24" r="24" fill="#b2bec3"/>' +
            '<circle cx="24" cy="19" r="8" fill="#fff"/>' +
            '<path d="M10 44 q0 -11 14 -11 q14 0 14 11 z" fill="#fff"/>' +
            '</svg>'
    };

    // نگاشت ایموجی → SVG (اگر نبود null)
    function avatarSvg(emoji) {
        if (!emoji) return AVATAR_SVGS['👤'];
        if (typeof emoji === 'string' && emoji.slice(0, 4) === '<svg') return emoji;
        return AVATAR_SVGS[emoji] || null;
    }

    // HTML آماده برای درج در DOM؛ اگر SVG نبود، همان ایموجی
    function avatarHtml(emoji, fallbackClass) {
        const svg = avatarSvg(emoji);
        if (svg) return svg;
        const cls = fallbackClass || 'avatar-emoji';
        return '<span class="' + cls + '">' + String(emoji || '👤') + '</span>';
    }

    function hasAvatar(emoji) { return !!AVATAR_SVGS[emoji]; }
    function avatarList() { return Object.keys(AVATAR_SVGS); }

    const Avatar = {
        svgs: AVATAR_SVGS,
        get: avatarSvg,
        html: avatarHtml,
        has: hasAvatar,
        list: avatarList
    };

    if (typeof globalThis !== 'undefined') globalThis.Avatar = Avatar;
    if (typeof module !== 'undefined' && module.exports) module.exports = Avatar;
})();
