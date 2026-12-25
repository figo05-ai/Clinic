# خطة التنفيذ والمشي — منصة إدارة المستشفيات

**المرجع الوظيفي:** `Functional_Requirements_v0.3.docx`
**تحليل القالب:** `Template_vs_UI_Requirements.md`
**القالب المستخدم:** Clinic – BootstrapMade (HTML/CSS/JS)
**الهدف:** تقسيم الشغل لمراحل واضحة، كل مرحلة لها مخرجات ومعايير قبول، نمشي عليها واحدة واحدة.

---

## 0. طريقة الشغل (Loop ثابت لكل مرحلة)

1. **فهم وتخطيط:** تحديد الشاشات والـ Flows المطلوبة في المرحلة + Wireframes سريعة.
2. **موافقة:** تراجع الـ Wireframes/الـ Flows وتوافق عليها.
3. **تنفيذ UI:** بناء الشاشات على هوية القالب + الـ Components المشتركة.
4. **تفاعل:** ربط الحالات (Loading / Empty / Error / Success / Statuses) ببيانات تجريبية.
5. **مراجعة:** فتح الشاشات في المتصفح (Desktop + Mobile) ومراجعة اللغة الإنجليزية LTR وAccessibility وتصحيح الملاحظات.
6. **قبول:** اعتماد المرحلة قبل الانتقال لللي بعدها.

> **قاعدة:** مفيش مرحلة تبدأ قبل قبول اللي قبلها. أي إضافة جديدة تتحول لـ Backlog ولا تكسر خطة المرحلة الحالية.

---

## Gate 0 — قرارات ما قبل البدء (لازم تتقفل الأول)

**قرارات معتمدة (Gate 0 مقفول على القرارات الأربعة الأساسية):**
- [x] **نطاق النسخة الأولى:** **M + S + T** (كل المتطلبات داخلة في التصميم والتنفيذ: Must + Should + Stretch).
- [x] **التقنية:** HTML/CSS/JS على القالب كـ **Prototype تفاعلي**.
- [x] **البراند:** **منصة موحّدة** تضم كل المستشفيات (اسم/لوجو واحد)، وحساب المريض غير تابع لمستشفى.
- [x] **الصفحات والعناصر غير المطلوبة:** **تُشال من النطاق.** يفضل بس الصفحات/الشاشات اللي المتطلبات محتاجاها فعليًا.
- [x] **اللغة والاتجاه:** **إنجليزي بالكامل (LTR)** — نكمل بنفس خطوط القالب (Roboto / Montserrat / Lato) وبدون RTL.
- [x] **الهوية البصرية والأنيميشن:** **نفس ألوان القالب وهويته وأنيميشن القالب** كما هي، وتُستخدم نفس الروح في الداشبوردات.
- [x] **التقنية والبراند:** HTML/CSS/JS Prototype تفاعلي + منصة موحّدة تضم كل المستشفيات (اسم/لوجو واحد)، وحساب المريض غير تابع لمستشفى.

**تفاصيل قرار الشيل (يُنفذ في Phase 1):**
- **تُشال الصفحات التسويقية المستقلة:** About / Testimonials / Gallery / FAQ / Terms / Privacy / Contact / Starter Page / Services & Service Details كصفحات مستقلة / Departments & Department Details كصفحات مستقلة.
- **تُحتفظ البيانات المطلوبة:** الأقسام/العيادات/التخصصات/الخدمات تظهر كأجزاء من صفحة المستشفى ونتائج البحث والإدارة، مش كصفحات تسويقية.
- **تُشال العناصر الوهمية من القالب:** Ratings/Reviews والنجوم، Testimonials، Years Experience/Patients Treated، مؤشرات حالة الدكتور (`available/busy/offline`)، Social links، Emergency hotline.
- **تُحتفظ:** 404 وصفحة 403/صلاحيات كصفحات نظام أساسية.

**قرارات تصميمية افتراضية (تتأكد عند بدء Phase 1):**
- اللغة: **إنجليزي بالكامل LTR**، بنفس الخطوط والألوان والهوية والأنيميشن الحالية للقالب.
- الداشبوردات الداخلية: **نفس ألوان وهوية القالب** لكن أهدى وأكثف معلوماتيًا (بدون AOS على الجداول).
- قرارات FR التفصيلية (هل الأدمن يعدل بيانات المستشفى؟ اسم المريض في قائمة الأدمن؟ قيم النطاق؟ فصيلة الصفائح؟) تُحسم قبل بناء الشاشة المعنية مباشرة.

**مخرج Gate 0:** مكتمل ✅ — نبدأ Phase 1.

---

## نظرة عامة على المراحل

| المرحلة | الاسم | المخرج الرئيسي | تعتمد على |
|---|---|---|---|
| Phase 1 | الأساس والـ Design System | هوية إنجليزية LTR + مكتبة Components + Shell لكل دور | Gate 0 |
| Phase 2 | الواجهة العامة + Auth | صفحات الزائر (بحث/مستشفيات/دكاترة) + Login/Register | Phase 1 |
| Phase 3 | المريض + الحجز | حجز Slots + حجوزاتي + السجل الطبي + الشات بوت | Phase 2 |
| Phase 4 | الاستقبال | لوحة اليوم + حجز أوفلاين + طلبات الموارد كاملة + إشعارات | Phase 1 |
| Phase 5 | التمريض + الأدمن | رفع المستندات + داشبورد/إعدادات/موارد/إدارة/سجلات | Phase 1 |
| Phase 6 | QA وتسليم | مراجعة شاملة A11y/Responsive/LTR + توثيق | كل المراحل |

> **ملاحظة تنفيذية:** لو هنبني Backend حقيقي، إعدادات الأدمن (جداول/حصص/موارد) لازم تكون جاهزة قبل تفعيل حجز المريض وطلبات الموارد؛ لكن في التصميم والـ Prototype يمشي الترتيب اللي تحت عادي.

---

## Phase 1 — الأساس والـ Design System

**الهدف:** تجهيز الأرضية اللي كل الشاشات هتتبني عليها، بنفس هوية القالب الإنجليزية (LTR) وألوانه وخطوطه وأنيميشن الواجهة العامة.

### المهام
- [x] الإبقاء على اللغة الإنجليزية (LTR) وخطوط القالب (Roboto / Montserrat / Lato) كما هي.
- [x] إزالة الصفحات التسويقية غير المطلوبة (About / Testimonials / Gallery / FAQ / Terms / Privacy / Contact / Starter / Services & Service Details / Departments & Department Details) وتنظيف الروابط منها.
- [x] إزالة العناصر الوهمية (Ratings/Reviews، Testimonials، Years Experience، Patients Treated، مؤشرات حالة الدكتور، Social links، Emergency hotline).
- [x] تنظيف الـ Header/Footer من الروابط والصفحات المحذوفة، وتحديث الـ Nav لصفحات المنصة الجديدة.
- [x] مراجعة الـ Dropdowns والـ Swiper والـ AOS على الصفحات الباقية.
- [x] تثبيت الـ Design Tokens: ألوان، Status colors (Success/Warning/Emergency/Neutral)، Spacing، Radius، Shadows.
- [x] بناء مكتبة Components مشتركة (صفحة Design System):
  - [x] Buttons (primary/secondary/danger/ghost/disabled/loading)
  - [x] Inputs & Selects & Textarea & Checkbox/Radio & Form validation messages
  - [x] Search bar + Filters
  - [x] Cards (doctor/hospital/resource/stat)
  - [x] Tabs & Accordion
  - [x] Badges / Status Chips لكل الحالات
  - [x] Modal / Confirm Dialog
  - [x] Toast + Banner / Inline Alert
  - [x] Table (مع Sorting/Filters/Pagination/Empty/Loading)
  - [x] Countdown Timer
  - [x] File Upload + Preview + Validation
  - [x] Document/Prescription Viewer
  - [x] Timeline
  - [x] Progress / Occupancy bars
  - [x] Sidebar + Topbar للـ App Shell (Hospital context + User menu + Logout + Notifications)
  - [x] Skeleton / Empty / Error / 403 / Session expired
- [x] تحويلات A11y الأساسية: labels، focus-visible، contrast، keyboard، reduced-motion.
- [x] هيكل Shell لكل دور: Patient / Reception / Nurse / Admin.

### المخرجات
- صفحة/ملفات Design System إنجليزية LTR بنفس هوية القالب.
- Header/Footer/Sidebar/Topbar موحّدين.
- CSS/JS مشترك للـ Components.

### معايير القبول
- كل Component يظهر صح على Desktop وMobile وبدون Overflow أفقي.
- التزام كامل بهوية القالب (نفس الألوان والخطوط) مع لغة إنجليزية LTR.
- Labels/Focus/Keyboard شغالين.
- مراجعة بصرية وموافقتك على الهوية النهائية.

---

### حالة Phase 1: مكتملة ✅

- **الملفات الجديدة:** `design-system.html`, `app-shell.html`, `403.html`, `assets/css/app.css`, `assets/js/app.js`
- **الملفات المحدّثة:** `index.html`, `404.html`
- **الأرشيف:** الصفحات التسويقية القديمة اتنقلت لـ `_archive/pages/` (مع `_archive/README.md`) بدل الحذف النهائي لعدم وجود Git.
- **الـ Design System يشمل:** Colors, Typography, Buttons, Forms, Badges & Statuses, Cards & Stats, Tabs & Accordion, Alerts, Modal, Toasts, Countdown, File Upload, Data Table, Timeline, Progress, Skeleton, Empty state, Session-expired state, Document viewer.
- **App Shell:** Sidebar + Topbar + Notifications + User menu + Mobile drawer + Role switcher (Patient / Reception / Nurse / Admin).
- **الخطوة التالية:** اعتماد Phase 1 ثم بدء Phase 2.

---

## Phase 2 — الواجهة العامة (Visitor) + الحسابات

**الهدف:** كل ما يشوفه الزائر قبل الدخول + تسجيل الدخول/إنشاء الحساب.

### 2A — الواجهة العامة
- [x] Home/Entry: بحث بالتخصص/المنطقة + GPS أو اختيار منطقة يدوي + مدخل الشات بوت.
- [x] صفحة نتائج البحث: فلاتر (تخصص/اسم/منطقة) + المسافة + الترتيب + Empty state.
- [x] صفحة تفاصيل مستشفى: بيانات، عنوان، موقع، تليفون، تخصصات، خدمات، أقسام/عيادات، دكاترة.
- [x] صفحة تفاصيل دكتور: تخصص، عيادة، مستشفى، جدول العمل (أيام/ساعات/مدة الكشف)، السعر للعرض، المواعيد المتاحة للعرض فقط.
- [x] زر الحجز للزائر → يطلب تسجيل الدخول.
- [x] مقارنة المستشفيات [T].
- [x] إعادة استخدام أجزاء من القالب (Hero / Departments / Services) كأقسام تعريفية داخل الصفحة الرئيسية وصفحة المستشفى بدل الصفحات المستقلة.

### 2B — الحسابات
- [x] Login.
- [x] Register (موبايل **أو** رقم قومي + كلمة سر) مع رسائل التفرد.
- [x] رسائل القفل المؤقت بعد المحاولات الفاشلة.
- [x] Session expired → إعادة توجيه برسالة.
- [x] صفحة 403.
- [x] نسيت كلمة السر [T].

### معايير القبول
- المستخدم يقدر يبحث ويتنقل بين مستشفى/دكتور من غير Login.
- Booking CTA معطل مع سبب واضح للزائر.
- كل حالات البحث (نتيجة/فارغ/خطأ) موجودة.

### حالة Phase 2: مكتملة ✅

- **صفحات جديدة:** `search.html`, `hospital.html`, `doctor.html`, `compare.html`, `login.html`, `register.html`, `forgot-password.html`.
- **ملفات جديدة:** `assets/js/data.js` (بيانات تجريبية للمستشفيات/الدكاترة/الجداول والأسعار والمسافات), `assets/js/public.js` (البحث/الفلاتر/التفاصيل/المقارنة/الـ Auth pages), `assets/js/auth.js` (Login/Register/Logout/Lockout/Session).
- **تحديثات:** `index.html` (بحث حقيقي يحوّل لـ `search.html`، روابط المستشفيات والدكاترة، Auth nav, Chat launcher), `assets/css/app.css` (ستايل الصفحات العامة والـ Auth), `assets/js/app.js` (Welcome toast).
- **الـ Auth:** Demo accounts موجودة في صفحة Login (Patient/Reception/Nurse/Admin). القفل المؤقت بعد 5 محاولات فاشلة لمدة 60 ثانية. الجلسة 30 دقيقة خمول. التسجيل يقبل موبايل أو رقم قومي مع التحقق من التفرد.
- **ملاحظة:** حماية صفحات البوابات بـ `requireAuth` هتتفعل مع بناء بوابات Phase 3+. لعرض رسالة الجلسة المنتهية: افتح `login.html?expired=1`.

---
## Phase 3 — المريض + الحجز + الشات بوت

**الهدف:** رحلة المريض كاملة من الحجز للسجل الطبي والمساعد الذكي.

### 3A — الحجز والحجوزات
- [x] اختيار دكتور/مستشفى → عرض الأيام والـ Slots الأونلاين فقط.
- [x] شاشة تأكيد الحجز: رقم الحجز + التفاصيل.
- [x] حالة تعارض الـ Slot (اتحجز في نفس اللحظة).
- [x] حجوزاتي: قادمة/سابقة + Statuses.
- [x] إلغاء الحجز متاح فقط قبل `T_cancel` + تعطيل مع سبب واضح بعدها.
- [x] حالة تعليق الحجز الأونلاين: بانر بالسبب + عدد الـ No-Show + Booking disabled.

### 3B — الملف الشخصي
- [x] تعديل البيانات الشخصية.
- [x] تغيير كلمة السر.
- [x] ملاحظة/حالة التحقق عند تعديل الموبايل/الرقم القومي (حسب قرار Gate 0).

### 3C — السجل الطبي
- [x] Timeline زيارات من كل المستشفيات.
- [x] تفاصيل الزيارة: روشتة، تحاليل، أشعة، مرفقات.
- [x] Viewer للملفات/الصور.
- [x] عرض الشرح المحفوظ [T].

### 3D — الشات بوت وشرح التقارير
- [x] واجهة محادثة (فقاعات + مؤشر كتابة).
- [x] كروت نتائج للمستشفيات/الدكاترة/المواعيد + تنبيه أن التوفر غير مضمون.
- [x] رسالة رفض التشخيص/العلاج الثابتة.
- [x] اختلاف تجربة الزائر عن المسجل (الصلاحيات).
- [x] للمريض المسجل: رفع صورة تقرير داخل نفس الشات.
- [x] حالات OCR: جاري القراءة / فشل → اطلب صورة أوضح / نجاح → شرح.
- [x] الشرح بالعامية + تنبيه ثابت "للتوعية وليس تشخيصًا".
- [x] حفظ الشرح مع السجل [T].

### معايير القبول
- حجز كامل ينتج Booking Number.
- الإلغاء بيتعطل بعد `T_cancel` برسالة واضحة.
- السجل الطبي وViewer شغالين على الموبايل.
- كل حالات الشات بوت (زائر/مسجل/رفض/فشل OCR/نجاح) متغطية.

### حالة Phase 3: مكتملة ✅

- **صفحات جديدة:** `patient-dashboard.html`, `patient-bookings.html`, `patient-record.html`, `patient-profile.html`, `book.html`, `assistant.html`.
- **ملفات جديدة:** `assets/js/patient.js` (حجوزات/إلغاء/No-Show/سجل طبي/بروفايل + Seed لبيانات تجريبية), `assets/js/assistant.js` (بحث بالعامية والإنجليزية + رفض التشخيص + شرح التقارير بالـ OCR المحاكى).
- **تحديثات:** `auth.js` (تحديث البروفايل/كلمة السر + `requireRole` + حساب مريض موقوف تجريبي), `data.js` (إعدادات `T_close/T_cancel/grace` لكل مستشفى + استبعاد الـ Slots المحجوزة/الأوفلاين من الأونلاين), `public.js` (Doctor page → حجز حقيقي + `book.html`), `index.html` وباقي الصفحات (Patient Portal + Chat launcher → `assistant.html`), `app.css`.
- **Demo accounts:** المريض Sara (`01000000001 / Patient@123`) ومريض موقوف Mariam (`01000000002 / Patient@123`, 3 No-Show → Online Booking Paused).
- **ملاحظة لغة:** الشرح والـ Chat UI بالإنجليزية المبسطة حسب قرار اللغة، مع دعم كلمات مفتاحية عربية في البحث (مثل "قلب"، "زمالك"، "أطفال").
- **شرح التقارير:** نجاح الشرح يحفظ تلقائيًا في السجل الطبي [T]، وفشل القراءة (اسم ملف فيه "blur" أو صورة أصغر من 15KB) يطلب صورة أوضح بدون تخمين.

---
## Phase 4 — الاستقبال (Reception)

**الهدف:** أكبر وأخطر جزء: إدارة المواعيد والمرضى وطلبات الموارد بين المستشفيات.

### 4A — اليوم والمواعيد والمرضى
- [x] لوحة مواعيد اليوم: `BOOKED / CONFIRMED / NO_SHOW / CANCELLED` + فلترة بالدكتور/الحالة.
- [x] إجراءات: تأكيد الحضور (`CONFIRMED` → زيارة) / إلغاء.
- [x] البحث عن حجز (رقم الحجز / اسم المريض / الموبايل).
- [x] إلغاء أي حجز في المستشفى (أونلاين/أوفلاين) بدون `T_cancel` مع Confirm Dialog.
- [x] إنشاء حجز أوفلاين: Offline Slots فقط + مريض بحساب أو بدون + ربط تلقائي.
- [x] تسجيل مريض جديد (اسم/موبايل/رقم قومي اختياري) + مؤشر الربط بالحساب.
- [x] ملف المريض المختصر: بيانات شخصية + قائمة زيارات (بدون محتوى طبي).
- [x] قائمة الموقوفين (≥1 No-Show في مستشفاه) + إعادة تفعيل مع تأكيد + تصفير العدّاد مع الاحتفاظ بالتاريخ.

### 4B — طلبات الموارد (دورة الحياة كاملة)
- [x] Wizard إنشاء طلب: نوع المورد/التصنيف/الكمية/الاستعجال/الوصف + مرفقات اختيارية + Validation النوع والحجم.
- [x] إعداد الإرسال: النطاق (مسافة/منطقة) + الترتيب (الأقرب/الأكثر توفرًا) + N.
- [x] معاينة المؤهلين: **العدد فقط** في النطاق بدون أسماء/عناوين/تواصل.
- [x] تفاصيل الطلب (المستشفى الطالبة):
  - [x] الحالة الكلية + Countdown الصلاحية + درجة الاستعجال.
  - [x] الموجات المرسلة + زر موجة إضافية (في `PENDING` فقط).
  - [x] نسخ المستشفيات مجهولة الهوية قبل القبول المبدئي.
  - [x] عند `OFFERED`: كشف هوية المستشفى (اسم/عنوان/تواصل/موقع) + Countdown مهلة التأكيد + **تأكيد الطلب / رفض العرض**.
  - [x] إلغاء الطلب في `PENDING` و`AWAITING_CONFIRMATION`.
  - [x] إعادة الإرسال في `REJECTED/EXPIRED`: نفس البيانات والمرفق + تعديل فلاتر الإرسال + ربط بالطلب القديم + استبعاد الرافضين.
  - [x] قواعد المرفق: إظهار/حذف يدوي/انتهاء صلاحية.
  - [x] Timeline سجل الطلب.
- [x] تفاصيل الطلب (المستشفى المستقبلة) / Inbox:
  - [x] عرض الطلب + هوية المستشفى الطالبة من أول لحظة + المرفق.
  - [x] قسم الطلبات المنافسة مرتبة بالاستعجال ثم وقت الإنشاء.
  - [x] أزرار **قبول مبدئي** و**رفض** مع سبب اختياري.
  - [x] حالة فشل القبول (الكمية لم تكفِ) → رسالة واضحة + النسخة `UNAVAILABLE` بسبب واضح.
  - [x] عرض حالة النسخة والحالة الكلية.
- [x] مركز الإشعارات (Bell + قائمة + عداد غير مقروء):
  - [x] وصول طلب جديد / قبول مبدئي / تأكيد / رفض أو إغلاق / اقتراب انتهاء مهلة التأكيد / انتهاء أو إلغاء الطلب.
  - [x] تمييز Emergency عن Normal (لون + أيقونة + نص، مش لون لوحده).
- [x] سجل الطلب المحفوظ بعد انتهاء الطلب (بدون مرفقات).

### معايير القبول
- سيناريو كامل ناجح من الإنشاء → قبول مبدئي → كشف الهوية → تأكيد → CONFIRMED.
- سيناريو رفض/انتهاء مهلة/رفض عرض → رجوع PENDING أو EXPIRED.
- سيناريو عدم كفاية الكمية → UNAVAILABLE برسالة واضحة.
- Emergency يبان أوضح من Normal في الكروت والإشعارات.
- مفيش أي شاشة تعرض اسم/عنوان مستشفى قبل القبول المبدئي.

### حالة Phase 4: مكتملة ✅

- **صفحات جديدة (10):** `reception-dashboard.html`, `reception-search.html`, `reception-offline-booking.html`, `reception-patients.html`, `reception-suspended.html`, `reception-requests.html`, `reception-request-new.html`, `reception-request-detail.html`, `reception-inbox.html`, `reception-notifications.html`.
- **ملف جديد:** `assets/js/reception.js` (لوحة اليوم، البحث، الحجز الأوفلاين، المرضى، الموقوفين وإعادة التفعيل، دورة حياة طلبات الموارد كاملة، الإشعارات).
- **تحديثات:** `auth.js` (حسابات استقبال لكل مستشفى + تحويل Reception → `reception-dashboard.html`), `patient.js` (دعم تصفير عدّاد No-Show مع حفظ التاريخ + دمج الزيارات المُنشأة من الاستقبال + دمج Seed بدون فقدان بيانات), `data.js` (`T_close/T_cancel/grace` + استبعاد المحجوز), `index.html` وباقي الصفحات (روابط بوابة الاستقبال).
- **Demo accounts (Reception):** Mona Hassan `reception@nilecare.test`, Huda Samir `reception@alshifa.test`, Rami Nabil `reception@citygeneral.test` — كلمة السر `Staff@123`.
- **Seed:** حجوزات اليوم لكل مستشفى بحالات BOOKED/CONFIRMED/NO_SHOW/CANCELLED، 9 مرضى، 8 طلبات موارد بحالات PENDING/AWAITING_CONFIRMATION/CONFIRMED/REJECTED/EXPIRED/CANCELLED مع إشعارات.
- **قواعد المرفقات:** تظهر للمستقبِل فقط أثناء active copy؛ تُحذف عند الرفض/UNAVAILABLE/CLOSED/التأكيد؛ في غير الناجح تفضل عند الطالبة مع حذف يدوي/تلقائي بعد 7 أيام.
- **NOTES:** الإشعارات داخل النظام تُنشأ تلقائيًا لكل الأحداث (طلب جديد/قبول مبدئي/تأكيد/رفض أو إغلاق/اقتراب انتهاء مهلة/انتهاء أو إلغاء) مع تمييز Emergency. العدّاد والموارد مستخدمة كبيانات محاكاة (Phase 5 ستدير مخزون الموارد من شاشة الأدمن).

---
## Phase 5 — التمريض + الأدمن

**الهدف:** إغلاق دورة النظام: رفع المستندات الطبية + إدارة المستشفى والموارد والسجلات.

### 5A — التمريض (Nurse)
- [x] قائمة/بحث زيارات مستشفاه.
- [x] تفاصيل الزيارة + عرض المحتوى الطبي لزيارات مستشفاه فقط.
- [x] رفع روشتة/تقرير/نتيجة تحليل/تقرير أشعة (كصورة) وربطها بالمريض والزيارة.
- [x] Validation النوع والحجم + رسائل النجاح/الفشل + قائمة المستندات.

### 5B — الأدمن: الأساسيات
- [x] Dashboard إحصائيات: حجوزات اليوم، الحضور، No-Show، حالة الموارد [S].
- [x] كل المواعيد والزيارات (التاريخ/الدكتور/الحالة) بدون محتوى طبي.
- [x] إدارة الأقسام/العيادات/التخصصات.
- [x] إدارة الدكاترة (إضافة/تعديل/إيقاف/ربط).
- [x] جدول كل دكتور: أيام/ساعات/مدة الكشف/السعر للعرض.
- [x] تقسيم الحصص لكل دكتور/يوم (Online/Offline) + الإجمالي تلقائي.
- [x] إعدادات المستشفى: `T_close`, `T_cancel`, فترة السماح.
- [x] إدارة حسابات الموظفين (Reception/Nurse) إنشاء/تعديل/إيقاف.

### 5C — الأدمن: الموارد والسجلات
- [x] الموارد: أسرة بأنواعها + دم بالفصائل + صفائح + إدخال/تحديث الكميات.
- [x] عرض لكل مورد: الإجمالي / المحجوز مؤقتًا / المتاح / آخر تحديث.
- [x] علامة "غير مؤكد / قديم" + ظهورها في الداشبورد [S].
- [x] نسب الإشغال + تاريخ التغيرات [S].
- [x] إحصائيات وقائمة No-Show [T].
- [x] Audit Log مع فلترة (مين/إمتى/إيه) [S].
- [x] سجل طلبات الموارد الصادرة والواردة [T].

### معايير القبول
- الأدمن يقدر يجهز مستشفى كامل (أقسام/دكاترة/جداول/حصص/موارد) من الواجهة.
- التمريض يرفع مستند ويرتبط بزيارة صحيحة.
- مفيش محتوى طبي أو مرفق طلب ظاهر للأدمن.
- جداول الأدمن فيها Sorting/Filters/Pagination/Empty/Loading.

### حالة Phase 5: مكتملة ✅

- **صفحات جديدة:** Nurse: `nurse-dashboard.html`, `nurse-visit.html` · Admin (10): `admin-dashboard.html`, `admin-appointments.html`, `admin-departments.html`, `admin-doctors.html`, `admin-resources.html`, `admin-staff.html`, `admin-settings.html`, `admin-noshow.html`, `admin-audit.html`, `admin-requests.html`.
- **ملفات جديدة:** `assets/js/nurse.js`, `assets/js/admin.js`, `assets/js/resources.js` (مخزون الأسرة/الدم/الصفائح + Stale + Occupancy + History), `assets/js/audit.js` (Audit Log).
- **تحديثات:** `data.js` (دمج إعدادات الأدمن والدكاترة المحفوظين + استبعاد الدكاترة الموقوفين من البحث), `auth.js` (منع دخول الحسابات الموقوفة + `listStaff/createStaff/updateStaff` + توجيه Nurse/Admin للبوابات الحقيقية), `reception.js` (استخدام مخزون Resources + Audit logs للملفات والمرفقات), `patient.js` (دمج التعديلات من التمريض + Audit عند عرض السجل), `public.js`/`assistant.js` (استبعاد الدكاترة غير النشطين), وربط `nurse-dashboard.html`/`admin-dashboard.html` في كل الصفحات.
- **Nurse:** يشوف زيارات مستشفاه فقط، يفتح تفاصيل الزيارة (روشتات/تحاليل/أشعة/مرفقات)، ويرفع مستند جديد (Prescription / Lab image / Radiology image / Attachment) بفحص النوع والحجم، ويظهر فورًا في سجل المريض.
- **Admin:** Dashboard بإحصائيات + تنبيه الموارد القديمة؛ Appointments & Visits بدون محتوى طبي؛ Departments/Clinics/Specialties CRUD؛ Doctors + Schedule + Quotas يومية Online/Offline؛ Resources بإجمالي/محجوز/متاح/Utilisation/Last updated/Stale + Change history؛ Staff accounts (Reception/Nurse) إنشاء/تعديل/إيقاف؛ Hospital Settings (T_close/T_cancel/Grace) + قيم النظام للقراءة فقط؛ No-Show overview [T]؛ Audit Log بفلاتر [S]؛ Request Log [T].
- **Seed:** إعدادات افتراضية للموارد مع 3 عناصر Stale للتنبيه، Audit seed events، وربط كل بيانات الاستقبال/المريض تلقائيًا.

---
## Phase 6 — QA وتسليم

- [x] مراجعة كل شاشة على Desktop/Mobile وبدون Overflow أفقي.
- [x] مراجعة اللغة الإنجليزية واتساق LTR في كل الشاشات (نصوص/تواريخ/أرقام/جداول/نماذج).
- [x] مراجعة Accessibility: Keyboard + Focus + Labels + Contrast + Reduced Motion.
- [x] مراجعة كل الحالات: Loading / Empty / Error / 403 / Session expired / Disabled / Success.
- [x] مراجعة الصلاحيات: كل دور يشوف اللي ليه بس.
- [x] مراجعة الانيميشن: AOS في الواجهة العامة فقط + خفيف في الداشبورد + احترام reduced-motion.
- [x] إزالة أي Lorem Ipsum / محتوى إنجليزي / بيانات وهمية مضللة.
- [x] توثيق: Sitemap، خريطة الشاشات، قائمة Components، ملاحظات تسليم للمطور.
- [x] جلسة اعتماد نهائية.

---

## عناصر S/T — داخلة في النطاق (قرار: M + S + T)

### عناصر S/T ظاهرة في الواجهة (موزعة على المراحل فوق)
- [x] مقارنة المستشفيات (FR-HOS-07 — T) — Phase 2
- [x] استعادة كلمة السر (FR-AUTH-08 — T) — Phase 2
- [x] إحصائيات وقائمة No-Show للأدمن (FR-NSH-04 — T) — Phase 5
- [x] سجل طلبات الموارد للأدمن (FR-ADM-05 — T) — Phase 5
- [x] حفظ شرح التقارير في السجل (FR-AIR-08 — T) — Phase 3
- [x] شرح التقارير بالـ AI كامل (FR-AIR-01..06 — S) — Phase 3
- [x] إدارة الـ No-Show: العدّاد/التعليق/إعادة التفعيل (FR-NSH-01..03 — S) — Phase 4
- [x] تعديل بيانات المريض وكلمة السر (FR-AUTH-07 — S) — Phase 3
- [x] الداشبورد الإحصائي للأدمن (FR-ADM-01 — S) — Phase 5
- [x] فلترة Audit Log (FR-ADM-04 — S) — Phase 5
- [x] علامة "قديم/غير مؤكد" ونِسب الإشغال وتاريخ التغير (FR-RES-05/06 — S) — Phase 5
- [x] Validation نوع/حجم الملفات (FR-EHR-08 / FR-REQ-30 — S) — Phase 4 و5
- [x] سجل الطلب المحفوظ بعد انتهاء الطلب (FR-REQ-25 — S) — Phase 4
- [x] تفضيلات الاحتفاظ بالمرفقات (FR-REQ-29 — S) — Phase 4

### عناصر S/T غير واجهة (Backend / AI — تُسلم للمطور)
- [x] اختبارات عزل المستشفيات الآلية (FR-TEN-05 — S)
- [x] أوزان الترتيب القابلة للتعديل (FR-REC-05 — S)
- [x] حساب المسافة الفعلية بالطرق (FR-REC-08 — T)
- [x] تسجيل محادثات البوت بعد حذف البيانات الحساسة (FR-BOT-08 — S)
- [x] حماية Prompt Injection (FR-BOT-09 — S)
- [x] مجموعة تقييم ~50 سؤال (FR-BOT-10 — S)
- [x] تبديل مزود الموديل (FR-AIR-06 — S)
- [x] مقارنة 2–3 موديلات على 20–30 تقرير (FR-AIR-07 — T)

---

## Definition of Done لأي شاشة

- [x] مربوطة بمتطلب FR واضح.
- [x] English (LTR) + Responsive (Desktop/Mobile).
- [x] كل الحالات: Loading / Empty / Error / Success / Disabled.
- [x] الصلاحيات والخصوصية مطبقة (خصوصًا هوية المستشفيات والمرفقات والمحتوى الطبي).
- [x] Status Badges موحّدة ومطابقة لقاموس الحالات.
- [x] Labels + Focus + Contrast + Keyboard.
- [x] مفيش نصوص إنجليزية أو Lorem Ipsum.
- [x] متراجعة في المتصفح ومعتمدة منك.

---

## أول خطوة عملية

1. **اقفل Gate 0** (أهم 4 قرارات: النطاق، التقنية، البراند، اللغة/الخط).
2. **ابدأ Phase 1:** الإبقاء على الإنجليزية LTR وخطوط القالب + شيل الصفحات والعناصر الزيادة + بناء الـ Design System والـ Shell.
3. بعد قبول Phase 1 → Phase 2 → 3 → 4 → 5 → 6 بالترتيب.

### حالة Phase 6: مكتملة ✅

- تم عمل فحص شامل: 40 صفحة HTML، 11 ملف JS، 0 روابط/أصول مفقودة، 0 أخطاء Syntax، 0 Console errors.
- اتأكدنا من عدم وجود Overflow أفقي على عرض موبايل (~643px) في الصفحات العامة وصفحات Auth وبوابات الاستقبال/التمريض/الأدمن.
- تم توحيد `<h1>` في الصفحات العامة (اللوجو بقى `<span>` بدل `<h1>`).
- تم إنشاء ملف التسليم `Prototype_Handoff.md` يشمل: طريقة التشغيل، حسابات الديمو، خريطة الصفحات، سيناريوهات الاختبار، مفاتيح التخزين، القيود المعروفة، وخطة التحويل للـ Backend.
- **المشروع (الـ Prototype) مكتمل للمراحل 1–6.**

---

### Sprint Remediation (Sprints 1–5 + 5.1) — ✅

- التفاصيل الكاملة والاختبارات في `SRS_Gap_Remediation_Plan.md` و`Prototype_Handoff.md`.
- **Sprint 5 (Seed + Tests):**
  - `assets/js/seed.js` + `_dev/seed.html`: أمر واحد `ClinicSeed.run()` يمسح ويعيد زرع كل بيانات `clinic_*` (11 مستخدم، 18 حجز، 3 زيارات، 11 طلب، 9 إشعارات، 4 Audit، 57 خلية موارد)، مع حسابات Nurse/Admin لكل المستشفيات الثلاثة وعدم تماثل مخزون Al Shifa ICU = 0 وسيناريوهات `REQ-20009/REQ-20010/REQ-20011`.
  - 4 صور تقارير محاكاة في `assets/img/simulated-reports/`.
  - `tools/test-runner.js`: 17 اختبار آلي وقت إغلاق Sprint 5، واتوسع لـ **20 اختبار** في Sprint 5.1 — **20/20 ناجح**.
  - صفحات التطوير (`design-system.html`, `app-shell.html`, `bot-eval.html`, `seed.html`, `_archive/`) اتنقلت إلى `_dev/` واتشالت روابطها العامة.
- **Sprint 5.1 (إغلاق جزئيات SRS المتبقية في الفرونت):**
  - **FR-REQ-22:** `clinic_system_settings_v1.requestValidity` (Emergency/Normal) مع استخدامها في إنشاء/إعادة إرسال الطلب وعرضها في الواجهة وإعدادات الأدمن.
  - **FR-SEED-04:** سيناريو `REQ-20011` — قبول 3 وحدات A- عند Al Shifa والمتاح 2 فقط يفشل ويحوّل النسخة `UNAVAILABLE` والطلب `REJECTED`.
  - **FR-BOT-09:** `assets/js/prompt-guard.js` + رد blocked قبل الأدوات + تحييد نص التقارير + 8 حالات اختبار (8/8) في `_dev/bot-eval.html`.
  - **FR-ADM-03:** Audit لـ `UPDATE_PATIENT_PROFILE`, `CHANGE_PATIENT_PASSWORD`, `RESET_PATIENT_PASSWORD`, `VIEW_VISIT_SUMMARY`, `VIEW_RECORD_DOCUMENT`, `SAVE_PATIENT_EXPLANATION` مع تحميل `audit.js` في كل الصفحات المعنية.
- **Sprint 5.2 (Patient Notifications):** صفحة `patient-notifications.html` + `assets/js/patient-notifications.js` واستبدال جرس المريض التجريبي بجرس فعلي بعدّاد Unread، مع إشعارات من الحجوزات/الزيارات/NO_SHOW/الشرح المحفوظ، فلاتر، Mark read / Mark all، وروابط مباشرة. `tools/test-runner.js` بقى **21/21 ناجح**.
- **Sprint 5.3 (Arabic RTL localization):** تحويل كامل واجهة البروتوتايب (39 صفحة + JS) للعربية RTL مع `assets/css/rtl.css`، ترجمة بيانات المستشفيات/التخصصات/المناطق/الدكاترة، الرسائل والحالات والتوستات والتواريخ والأوقات، وتعريب شاشات الاستقبال/التمريض/الإدارة/المريض. الاختبارات: **21/21** + فحص Static يضمن `lang="ar" dir="rtl"` وربط RTL لكل صفحة.
- **Sprint 5.4 (Bilingual Arabic/English):** نسخة عربية RTL افتراضية في الجذر + نسخة إنجليزية LTR كاملة في `en/` + زر تبديل عائم `English / العربية` (`assets/js/lang-switch.js`) يحافظ على نفس الصفحة والـ query/hash؛ صفحات `_dev/` تبقى أدوات تطوير غير ضمن النسخة الثنائية.
- **Sprint 6 (Backend):** خارج النطاق بقرار المستخدم — التسليم النهائي Frontend Prototype.
- حالة QA النهائية والقيود المعروفة محدثة في `Prototype_Handoff.md`.
