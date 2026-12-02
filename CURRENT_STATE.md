# وضعیت فعلی پروژه — باشگاه نورونی‌ها

**نسخه ۱٫۴٫۲** · **۴۶۸ تست سبز** · موتور ارزیابی مستقل از `GameController` (بدون DDA، بدون جان، بدون آستانه یا امتیاز) ساخته شد؛ قرارداد آن `buildRound` + `renderRound` + `recordTrial(rtMs, correct, errorType)` است.
چهار بازی ارزیابی علمی: **Corsi** و **Day-Night Stroop** برای کودک · **SRT** و **N-Back (2-back)** برای بزرگسال؛ N-Back با ۶ دور تمرین و ۲۴ دور آزمون برای تخمین پایای d′.
دادهٔ خام هر کوشش (`rtMs` با دقت ۰٫۰۱ms، `correct`، `errorType`، محرک) در `state.assessmentData.rawTrials` و نمرات استاندارد (d′، میانهٔ RT، span) در `state.assessmentData.scores` ذخیره می‌شود؛ کوشش‌های تمرینی **هرگز** ثبت نمی‌شوند (فیلتر در `emitTrial`).
سبد ارزیابی: `child: [corsi, day-night-stroop]` · `teen: [corsi, srt]` · `adult: [srt, n-back]`؛ جریان `ثبت پروفایل → ارزیابی → هدف‌گذاری → منو` و ارزیابی نیمه‌کاره با `assessmentStatus = 'in_progress'` ذخیره و از همان مرحله ادامه می‌یابد.
