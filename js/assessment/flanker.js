(function () {
  'use strict';
  const KEY = 'flanker';
  const CFG = { practiceRounds: 4, testRounds: 16, responseWindowMs: 2000 };
  let engineRef = null, timer = null, locked = false, currentRound = null;

  const game = {
    key: KEY, domain: 'attention', name: 'توجه انتخابی (فلنکر)',
    practiceRounds: CFG.practiceRounds, testRounds: CFG.testRounds,
    instructionsHtml() {
      return '<h2>توجه انتخابی</h2><p>به فلشِ وسط نگاه کنید و جهت آن را انتخاب کنید.</p><p>ابتدا ۴ دور تمرین، سپس ۱۶ دور آزمون.</p>';
    },
    buildRound() {
      const isCongruent = Math.random() > 0.5;
      const direction = Math.random() > 0.5 ? 'left' : 'right';
      let flankerDir = direction;
      if (!isCongruent) flankerDir = (direction === 'left') ? 'right' : 'left';
      return { direction, flankerDir, isCongruent };
    },
    renderRound(round, engine) {
      engineRef = engine;
      currentRound = round;
      locked = false;
      const stage = document.getElementById('asm-stage');
      if (!stage) return;
      engine.markStimulusOnset();
      const center = round.direction === 'left' ? '⬅️' : '➡️';
      const flanker = round.flankerDir === 'left' ? '⬅️' : '➡️';
      const row = `${flanker} ${flanker} ${center} ${flanker} ${flanker}`;
      stage.innerHTML = `<div style="font-size:3rem;text-align:center;margin:30px;letter-spacing:10px">${row}</div><div style="text-align:center"><button class="asm-btn" style="margin:10px;font-size:1.5rem" onclick="window._flankerAns('left')">چپ</button><button class="asm-btn" style="margin:10px;font-size:1.5rem" onclick="window._flankerAns('right')">راست</button></div>`;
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
