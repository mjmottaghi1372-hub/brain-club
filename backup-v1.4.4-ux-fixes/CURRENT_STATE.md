# وضعیت فعلی پروژه — باشگاه نورونی‌ها

**نسخه ۱٫۴٫۳** · **۴۸۳ تست سبز** · موتور ارزیابی مستقل از `GameController` (بدون DDA/جان) با **۶ بازی**: Corsi، Day-Night Stroop، Flanker، SRT، N-Back (۲-back) و Classic Stroop.
سبد ارزیابی: `child: [corsi, day-night-stroop, flanker]` · `teen: [corsi, srt, flanker]` · `adult: [srt, n-back, classic-stroop]`؛ جریان `ثبت پروفایل → ارزیابی → هدف‌گذاری → منو`.
دادهٔ خام هر کوشش (`rtMs` با دقت ۰٫۰۱ms، `correct`، `errorType`، `isCongruent`، محرک) در `state.assessmentData.rawTrials` و نمرات در `scores` ذخیره می‌شود؛ کوشش‌های تمرینی (۴+۴ برای دو بازی جدید) هرگز ثبت نمی‌شوند.
نمرات استروپ و فلنکر شامل دقت، میانهٔ RT، RT هم‌خوان/ناهم‌خوان و **اثر تداخل** (`incongruent − congruent`) است؛ کش سرویس‌ورکر `neuron-club-v18` با ۶ فایل ارزیابی در `dist/assessment/`.
اجرای گروهی تست: `node test/run.js --group assessment` · بیلد: `npm run build` (۵۴۵٫۹KB → ۳۲۶٫۸KB، ۴۰٪ صرفه‌جویی).
