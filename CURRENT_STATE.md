# وضعیت فعلی پروژه — باشگاه نورونی‌ها

**نسخه ۱٫۸٫۴** · `CACHE_NAME = neuron-club-v52` · **۴۳۴ تست سبز / ۳۲ ناموفق** (بدهی تست‌های قدیمی؛ موتور سالم است).
**۶ تسک ارزیابی**: Corsi (staircase + ITI) · Flanker سه‌شرطی ۴۰/۴۰/۲۰ · N-Back ۱-Back انطباقی با Lure · Go/No-Go با پنجرهٔ جدا از نمایش · Task Switching · Tower of London با BFS.
**گزارش**: ماژول خالص `debrief.js` (باید در `BUNDLE_ORDER` باشد) + اورلی پایان تسک + تاریخچه در `state.assessmentHistory` + گزارش بالینی و کارت‌های بوم‌شناختی در صفحهٔ نتیجه.
**UI**: CSS در چهار ماژول (`base/ui/games/assessment`؛ `style.css` فقط مانیفست) · خانه با کارت‌های ارزیابی/هدف/تمرین · تب «تمرین‌ها» با گرید بازی‌ها · `state.debugMode` برای اجرای مستقیم هر تسک.
**قواعد تازه**: `state` در زمان لود آماده نیست ⟹ گتر تنبل (`isChild()`) روی CFG **و** آبجکت `game`؛ پایان زودهنگام فقط با `extra.endAfterThis` قبل از `recordTrial`؛ `setTimeout` فقط یک مورد (استراحت)؛ فونت Estedad با `@font-face`.
