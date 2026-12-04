// =====================================================
// TASK SWITCHING — انعطاف‌پذیری شناختی (v1.6.2)
// مرجع: Monsell (2003); Rogers & Monsell (1995)
//   محرک: کارت با دو ویژگی (شکل + رنگ)
//   سرنخ: «رنگ» یا «شکل» — هر ۳ ترایال عوض می‌شود
//   معیار: هزینهٔ تغییر (Switch Cost) = RT سوییچ − RT تکرار
// =====================================================
(function () {
  'use strict';
  const KEY = 'task-switching';

  // v1.6.2: ارزیابی تنبل (زمان اجرا، نه لود)
  function isChild() {
    return (typeof state !== 'undefined' && state && state.ageGroup === 'child');
  }

  const CFG = {
    practiceRounds: 4,
    responseWindowMs: 2500,   // v1.6.6
    practiceWindowMs: 4000,   // v1.6.6
    switchEvery: 3,            // هر ۳ ترایال سرنخ عوض می‌شود
    get testRounds() { return isChild() ? 24 : 40; }
  };

  let engineRef = null, timer = null, locked = false, currentRound = null;
  let prevCue = null, sinceSwitch = 0;

  const SHAPES = { circle: 'دایره', square: 'مربع' };
  const COLORS = { red: 'قرمز', blue: 'آبی' };

  function cardSvg(shape, color) {
    const fill = (color === 'red') ? '#e74c3c' : '#3498db';
    const body = (shape === 'circle')
      ? '<circle cx="24" cy="24" r="16"/>'
      : '<rect x="8" y="8" width="32" height="32" rx="4"/>';
    return '<svg viewBox="0 0 48 48" width="96" height="96" fill="' + fill + '" aria-hidden="true">' + body + '</svg>';
  }

  function resetSession() {
    prevCue = null;
    sinceSwitch = 0;
  }

  const game = {
    key: KEY,
    domain: 'flexibility',
    name: 'انعطاف‌پذیری',

    get practiceRounds() { return CFG.practiceRounds; },
    get testRounds() { return CFG.testRounds; },

    instructionsHtml: function () {
      return '<h2>انعطاف‌پذیری (تغییر قاعده)</h2>' +
        '<p>بالای صفحه یک <strong>سرنخ</strong> می‌بینی: «رنگ» یا «شکل».</p>' +
        '<p>اگر سرنخ «رنگ» بود، رنگ کارت را انتخاب کن. اگر «شکل» بود، شکل کارت را انتخاب کن.</p>' +
        '<p>قاعده هر ۳ دور عوض می‌شود — حواست به سرنخ باشد.</p>' +
        '<p class="asm-hint">ابتدا ۴ دور تمرین، سپس آزمون اصلی.</p>' +
        '<p class="asm-hint">⏱ زمان تقریبی: ۲ تا ۴ دقیقه</p>';
    },

    buildRound: function (cfg, engine) {
      const eng = engine || engineRef;
      const phase = (eng && eng.state) ? eng.state.phase : 'test';

      // شروع نشست تازه یا تغییر فاز → ریست
      if (engineRef !== eng || (eng && eng.state && eng.state.trialIndex === 0)) {
        if (engineRef !== eng) resetSession();
      }

      // سرنخ: هر switchEvery ترایال عوض می‌شود
      let cue;
      if (prevCue === null) {
        cue = Math.random() > 0.5 ? 'color' : 'shape';
        sinceSwitch = 0;
      } else if (sinceSwitch + 1 >= CFG.switchEvery) {
        cue = (prevCue === 'color') ? 'shape' : 'color';
        sinceSwitch = 0;
      } else {
        cue = prevCue;
        sinceSwitch++;
      }

      const isSwitch = (prevCue !== null && cue !== prevCue);
      prevCue = cue;

      return {
        cue: cue,
        color: Math.random() > 0.5 ? 'red' : 'blue',
        shape: Math.random() > 0.5 ? 'circle' : 'square',
        isSwitch: isSwitch,
        phase: phase
      };
    },

    renderRound: function (round, engine) {
      engineRef = engine;
      currentRound = round;
      locked = false;
      const stage = document.getElementById('asm-stage');
      if (!stage) return;

      const cueLabel = (round.cue === 'color') ? '🎨 رنگ' : '🔷 شکل';
      const isColorCue = (round.cue === 'color');

      const btn = function (val, label) {
        return '<button class="asm-btn" onclick="window._tsAns(\'' + val + '\')">' + label + '</button>';
      };
      const controls = isColorCue
        ? btn('red', COLORS.red) + btn('blue', COLORS.blue)
        : btn('circle', SHAPES.circle) + btn('square', SHAPES.square);

      const isPractice = (engine && engine.state && engine.state.phase === 'practice');

      // شروع محرک دقیقاً قبل از تزریق در DOM
      engine.markStimulusOnset();
      stage.innerHTML =
        '<div style="text-align:center;margin:0 0 14px;font-size:6px;">' +
          '<span style="font-size:15px;font-weight:900;padding:6px 14px;border-radius:999px;background:rgba(0,0,0,.06);">سرنخ: ' + cueLabel + '</span>' +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:center;margin:10px 0 18px;">' + cardSvg(round.shape, round.color) + '</div>' +
        '<div style="display:flex;align-items:center;justify-content:center;gap:12px;">' + controls + '</div>' +
        (isPractice ? '<div class="asm-feedback" id="asm-ts-fb"></div>' : '');

      const windowMs = isPractice ? CFG.practiceWindowMs : CFG.responseWindowMs;
      timer = clock.after(function () { if (!locked) window._tsAns(null); }, windowMs);
    },

    cleanup: function () { if (timer) { clock.cancel(timer); timer = null; } }
  };

  window._tsAns = function (ans) {
    if (!engineRef || locked) return;
    locked = true;
    if (timer) { clock.cancel(timer); timer = null; }

    const rt = Math.max(0, engineRef.now() - engineRef.stimulusOnsetAt);
    const target = (currentRound.cue === 'color') ? currentRound.color : currentRound.shape;
    const isCorrect = (ans !== null && ans === target);
    const errorType = isCorrect ? null : (ans === null ? 'timeout' : 'wrong_button');

    engineRef.recordTrial(rt, isCorrect, errorType, {
      isSwitch: !!currentRound.isSwitch,
      cue: currentRound.cue,
      target: target,
      responded: ans !== null
    });

    playSound(isCorrect ? 'win' : 'wrong');
  };

  if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);
})();
