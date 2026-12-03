(function () {
  'use strict';
  const KEY = 'flanker';
  const CFG = { practiceRounds: 4, testRounds: 40, responseWindowMs: 1500, practicePassRatio: 0.75, practiceMaxRetries: 2,
    blockSize: 20, restMs: 20000 };
  let engineRef = null, timer = null, locked = false, currentRound = null;
  let deck = [], deckIdx = 0, deckPhase = null, deckEngine = null;

  // v1.4.8: فلش‌های SVG به‌جای ایموجی — ظاهر یکسان در همهٔ دستگاه‌ها
  function arrowSvg(dir) {
    const paths = (dir === 'right')
      ? '<path d="M5 12h13"/><path d="M12 5l7 7-7 7"/>'
      : '<path d="M19 12H6"/><path d="M12 5l-7 7 7 7"/>';
    return '<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" ' +
      'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true">' + paths + '</svg>';
  }

  // v1.4.8: دستهٔ متوازن — دقیقاً نصف هم‌خوان و نصف ناهم‌خوان، سپس درهم‌ریزی
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function buildDeck(total, congruentCount) {
    const d = [];
    for (let i = 0; i < total; i++) d.push(i < congruentCount);
    return shuffle(d);
  }

  const game = {
    key: KEY, domain: 'attention', name: 'توجه انتخابی (فلنکر)',
    practiceRounds: CFG.practiceRounds, testRounds: CFG.testRounds,
    practicePassRatio: CFG.practicePassRatio, practiceMaxRetries: CFG.practiceMaxRetries,
    blockSize: CFG.blockSize, restMs: CFG.restMs,
    instructionsHtml() {
      return '<h2>توجه انتخابی</h2><p>به فلشِ وسط نگاه کنید و جهت آن را انتخاب کنید.</p><p>ابتدا ۴ دور تمرین، سپس ۴۰ دور آزمون در ۲ بلوک.</p><p class="asm-hint">⏱ زمان تقریبی: ۴ تا ۶ دقیقه</p>';
    },
    buildRound(cfg, engine) {
      const eng = engine || engineRef;
      const phase = (eng && eng.state) ? eng.state.phase : 'test';
      // v1.4.8: دسته در شروع نشست یا تغییر فاز بازسازی می‌شود
      if (deckEngine !== eng || deckPhase !== phase || deckIdx >= deck.length) {
        deckEngine = eng;
        deckPhase = phase;
        deckIdx = 0;
        const total = (phase === 'practice') ? CFG.practiceRounds : CFG.testRounds;
        deck = buildDeck(total, total / 2);
      }
      const isCongruent = deck[deckIdx++];
      const direction = Math.random() > 0.5 ? 'left' : 'right';
      const flankerDir = isCongruent ? direction : (direction === 'left' ? 'right' : 'left');
      return { direction, flankerDir, isCongruent };
    },
    renderRound(round, engine) {
      engineRef = engine;
      currentRound = round;
      locked = false;
      const stage = document.getElementById('asm-stage');
      if (!stage) return;
      const center = arrowSvg(round.direction);
      const flanker = arrowSvg(round.flankerDir);
      const row = flanker + flanker + center + flanker + flanker;
      // v1.4.8: شروع محرک دقیقاً قبل از تزریق فلش‌ها در DOM
      engine.markStimulusOnset();
      stage.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;gap:10px;margin:30px 0;color:var(--color-text)">' + row + '</div>' +
        '<div style="display:flex;align-items:center;justify-content:center;gap:12px">' +
        '<button class="asm-btn" onclick="window._flankerAns(\'left\')">چپ</button>' +
        '<button class="asm-btn" onclick="window._flankerAns(\'right\')">راست</button>' +
        '</div>';
      timer = clock.after(() => { if(!locked) window._flankerAns(null); }, CFG.responseWindowMs);
    },
    cleanup() { if (timer) clock.cancel(timer); }
  };

  window._flankerAns = function(ansDir) {
    if (!engineRef || locked) return;
    locked = true;
    if (timer) { clock.cancel(timer); timer = null; }
    const rt = engineRef.now() - engineRef.stimulusOnsetAt;
    const isCorrect = (ansDir === currentRound.direction);
    engineRef.recordTrial(rt, isCorrect, isCorrect ? null : 'wrong_button', { isCongruent: currentRound.isCongruent });
    playSound(isCorrect ? 'win' : 'wrong');
  };

  if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);
})();
