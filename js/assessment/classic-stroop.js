(function () {
  'use strict';
  const KEY = 'classic-stroop';
  const CFG = { practiceRounds: 4, testRounds: 16, responseWindowMs: 2000 };
  const COLORS = [
    { name: 'قرمز', id: 'red', hex: '#e74c3c' },
    { name: 'آبی', id: 'blue', hex: '#3498db' },
    { name: 'سبز', id: 'green', hex: '#27ae60' },
    { name: 'زرد', id: 'yellow', hex: '#f1c40f' }
  ];
  let engineRef = null, timer = null, locked = false, currentRound = null;

  const game = {
    key: KEY, domain: 'attention', name: 'استروپ کلاسیک',
    practiceRounds: CFG.practiceRounds, testRounds: CFG.testRounds,
    instructionsHtml() {
      return '<h2>استروپ کلاسیک</h2><p>رنگِ جوهرِ کلمه را انتخاب کنید، نه معنی کلمه را!</p><p>ابتدا ۴ دور تمرین، سپس ۱۶ دور آزمون.</p>';
    },
    buildRound() {
      const isCongruent = Math.random() > 0.5;
      const wordObj = COLORS[Math.floor(Math.random() * COLORS.length)];
      let inkObj = wordObj;
      if (!isCongruent) {
        do { inkObj = COLORS[Math.floor(Math.random() * COLORS.length)]; } while (inkObj.id === wordObj.id);
      }
      return { word: wordObj.name, ink: inkObj, isCongruent };
    },
    renderRound(round, engine) {
      engineRef = engine;
      currentRound = round;
      locked = false;
      const stage = document.getElementById('asm-stage');
      if (!stage) return;
      engine.markStimulusOnset();
      const btns = COLORS.map(c => `<button class="asm-btn" style="background:${c.hex};color:white;margin:5px" onclick="window._stroopAns('${c.id}')">${c.name}</button>`).join('');
      stage.innerHTML = `<div class="asm-word" style="color:${round.ink.hex};font-size:3rem;font-weight:bold;text-align:center;margin:20px">${round.word}</div><div class="asm-controls" style="text-align:center">${btns}</div>`;
      timer = clock.after(() => { if(!locked) window._stroopAns(null); }, CFG.responseWindowMs);
    },
    cleanup() { if (timer) clock.cancel(timer); }
  };

  window._stroopAns = function(ansId) {
    if (!engineRef || locked) return;
    locked = true;
    if (timer) { clock.cancel(timer); timer = null; }
    const rt = engineRef.now() - engineRef.stimulusOnsetAt;
    const isCorrect = (ansId === currentRound.ink.id);
    engineRef.recordTrial(rt, isCorrect, isCorrect ? null : 'wrong_button', { isCongruent: currentRound.isCongruent });
    playSound(isCorrect ? 'win' : 'wrong');
  };

  if (typeof AssessmentEngine !== 'undefined') AssessmentEngine.register(game);
})();
