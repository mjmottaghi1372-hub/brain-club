// =====================================================
// TOWER OF LONDON — حل مسئله / برنامه‌ریزی (v1.6.3)
// مرجع: Shallice (1982); Krikorian et al. (1994)
//   ۳ میله با ظرفیت ۳/۲/۱ · ۳ حلقه با اندازهٔ متفاوت
//   قانون: حلقهٔ بزرگ‌تر هرگز روی کوچک‌تر
//   معیار: حرکات اضافی، زمان حل، موفقیت بهینه
// =====================================================
(function () {
  'use strict';
  const KEY = 'tower-london';

  function isChild() {
    return (typeof state !== 'undefined' && state && state.ageGroup === 'child');
  }

  const CAP = [3, 2, 1];                 // ظرفیت میله‌ها
  const COLORS = { 1: '#27ae60', 2: '#3498db', 3: '#e74c3c' };  // ۱=کوچک … ۳=بزرگ

  const START = [[3, 2, 1], [], []];     // همه روی میلهٔ چپ (پایین→بالا)

  // ---------- BFS: حداقل حرکات از شروع ----------
  function keyOf(pegs) { return pegs.map(function (p) { return p.join(''); }).join('|'); }

  function legalMoves(pegs) {
    const out = [];
    for (let s = 0; s < 3; s++) {
      if (!pegs[s].length) continue;
      const disc = pegs[s][pegs[s].length - 1];
      for (let d = 0; d < 3; d++) {
        if (d === s) continue;
        if (pegs[d].length >= CAP[d]) continue;
        const top = pegs[d][pegs[d].length - 1];
        if (top !== undefined && top < disc) continue;   // بزرگ روی کوچک ممنوع
        out.push({ from: s, to: d, disc: disc });
      }
    }
    return out;
  }

  function applyMove(pegs, m) {
    const n = pegs.map(function (p) { return p.slice(); });
    n[m.from].pop();
    n[m.to].push(m.disc);
    return n;
  }

  const DIST = {};      // key → حداقل حرکات از START
  const BY_DIST = {};   // distance → [pegs...]
  (function bfs() {
    const q = [{ pegs: START.map(function (p) { return p.slice(); }), d: 0 }];
    DIST[keyOf(START)] = 0;
    while (q.length) {
      const cur = q.shift();
      if (!BY_DIST[cur.d]) BY_DIST[cur.d] = [];
      BY_DIST[cur.d].push(cur.pegs);
      legalMoves(cur.pegs).forEach(function (m) {
        const nx = applyMove(cur.pegs, m);
        const k = keyOf(nx);
        if (DIST[k] === undefined) { DIST[k] = cur.d + 1; q.push({ pegs: nx, d: cur.d + 1 }); }
      });
    }
  })();

  // ۸ سطح از آسان به سخت (بر اساس فاصلهٔ BFS)
  const LEVEL_DISTANCES = [2, 3, 3, 4, 4, 5, 5, 6];
  const LEVELS = LEVEL_DISTANCES.map(function (d) {
    const pool = BY_DIST[d] || BY_DIST[d - 1] || BY_DIST[2] || [START];
    return pool[0].map(function (p) { return p.slice(); });
  });

  const CFG = {
    practiceRounds: 2,
    maxConsecutiveFail: 2,   // v1.6.4
    timeLimitMs: 60000,
    practiceLimitMs: 75000,
    get testRounds() { return isChild() ? 6 : 8; }
  };

  let engineRef = null, timer = null, locked = false;
  let pegs = null, goal = null, selected = -1, moves = 0, minMoves = 0, startedAt = 0, finished = false;
  let consecFail = 0;   // v1.6.4: شکست‌های متوالی در فاز آزمون

  function renderStage() {
    const stage = document.getElementById('asm-stage');
    if (!stage) return;
    const pegHtml = pegs.map(function (stack, i) {
      const discs = stack.map(function (size) {
        const w = 34 + size * 14;
        const sel = (selected === i && size === stack[stack.length - 1]) ? ' outline:3px solid #111;' : '';
        return '<div style="width:' + w + 'px;height:18px;border-radius:9px;background:' + COLORS[size] +
          ';margin:3px auto 0;box-shadow:inset 0 -2px 0 rgba(0,0,0,.18);' + sel + '"></div>';
      }).join('');
      return '<div onclick="window._tlTap(' + i + ')" style="cursor:pointer;flex:1;display:flex;flex-direction:column;' +
        'justify-content:flex-end;align-items:center;height:150px;border-bottom:5px solid #8a6a4f;' +
        'border-radius:0 0 6px 6px;background:rgba(0,0,0,.03);">' +
        '<div style="flex:1"></div>' + discs + '</div>';
    }).join('');

    stage.innerHTML =
      '<div style="text-align:center;margin:0 0 8px;font-size:13px;font-weight:700;">' +
        'حداقل حرکات: ' + toFa(minMoves) + ' · حرکات تو: ' + toFa(moves) +
      '</div>' +
      '<div style="display:flex;gap:10px;align-items:flex-end;margin:6px 0 10px;">' + pegHtml + '</div>' +
      '<div style="text-align:center;"><button class="asm-btn" type="button" onclick="window._tlSkip()">رد کردن</button></div>';
  }

  function finishRound(solved) {
    if (finished || !engineRef) return;
    finished = true;
    locked = true;
    if (timer) { clock.cancel(timer); timer = null; }

    const rt = Math.max(0, engineRef.now() - startedAt);
    const optimal = solved && moves <= minMoves;
    // v1.6.5: تصمیم توقف قبل از ثبت، تا next() بداند پایان دهد
    const phaseNow = (engineRef.state && engineRef.state.phase) ? engineRef.state.phase : 'test';
    let endAfterThis = false;
    if (phaseNow === 'test') {
      if (!solved) {
        consecFail++;
        if (consecFail >= CFG.maxConsecutiveFail) { endAfterThis = true; consecFail = 0; }
      } else { consecFail = 0; }
    }
    engineRef.recordTrial(rt, !!optimal, solved ? (optimal ? null : 'excess_moves') : 'timeout', {
      solved: !!solved,
      moves: moves,
      minMoves: minMoves,
      optimal: !!optimal,
      extraMoves: Math.max(0, moves - minMoves),
      endAfterThis: endAfterThis
    });
    playSound(optimal ? 'win' : 'wrong');

  }

  const game = {
    key: KEY,
    domain: 'problem_solving',
    name: 'حل مسئله',

    get practiceRounds() { return CFG.practiceRounds; },
    get testRounds() { return CFG.testRounds; },

    instructionsHtml: function () {
      return '<h2>حل مسئله (برج لندن)</h2>' +
        '<p>سه میله با ظرفیت ۳، ۲ و ۱ می‌بینی و سه حلقه با اندازه‌های مختلف.</p>' +
        '<p>ابتدا روی یک میله بزن تا بالاترین حلقه‌اش انتخاب شود، سپس روی میلهٔ مقصد بزن.</p>' +
        '<p><strong>قانون:</strong> حلقهٔ بزرگ‌تر هرگز روی کوچک‌تر قرار نمی‌گیرد.</p>' +
        '<p>هدف: رسیدن به چیدمان خواسته‌شده با <em>کمترین</em> حرکت.</p>' +
        '<p class="asm-hint">ابتدا ۲ دور تمرین، سپس ۶ تا ۸ دور آزمون.</p>' +
        '<p class="asm-hint">⏱ زمان تقریبی: ۵ تا ۸ دقیقه</p>';
    },

    buildRound: function (cfg, engine) {
      engineRef = engine;
      const phase = (engine && engine.state) ? engine.state.phase : 'test';
      const ti = (engine && engine.state) ? engine.state.trialIndex : 0;

      const idx = (phase === 'practice') ? Math.min(ti, 1) : Math.min(ti, LEVELS.length - 1);
      goal = LEVELS[idx].map(function (p) { return p.slice(); });
      pegs = START.map(function (p) { return p.slice(); });
      minMoves = DIST[keyOf(goal)] || 0;
      selected = -1;
      moves = 0;
      if (engineRef !== engine) consecFail = 0;
      finished = false;
      locked = false;

      return { goal: goal.map(function (p) { return p.slice(); }), minMoves: minMoves, level: idx, phase: phase };
    },

    renderRound: function (round, engine) {
      engineRef = engine;
      if (timer) { clock.cancel(timer); timer = null; }
      const isPractice = (engine && engine.state && engine.state.phase === 'practice');
      startedAt = engine.now();
      engine.markStimulusOnset();
      renderStage();
      timer = clock.after(function () { finishRound(false); }, isPractice ? CFG.practiceLimitMs : CFG.timeLimitMs);
    },

    cleanup: function () { if (timer) { clock.cancel(timer); timer = null; } }
  };

  window._tlTap = function (pegIdx) {
    if (locked || !engineRef) return;
    if (selected === -1) {
      if (pegs[pegIdx] && pegs[pegIdx].length) selected = pegIdx;
      renderStage();
      return;
    }
    if (selected === pegIdx) { selected = -1; renderStage(); return; }

    const m = { from: selected, to: pegIdx, disc: pegs[selected][pegs[selected].length - 1] };
    const okCap = pegs[pegIdx].length < CAP[pegIdx];
    const top = pegs[pegIdx][pegs[pegIdx].length - 1];
    const okOrder = (top === undefined || top > m.disc);

    if (okCap && okOrder) {
      applyMove(pegs, m).forEach(function (p, i) { pegs[i] = p; });
      moves++;
    }
    selected = -1;
    renderStage();

    if (keyOf(pegs) === keyOf(goal)) finishRound(true);
  };

  window._tlSkip = function () { if (!locked) finishRound(false); };

  if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);
})();
