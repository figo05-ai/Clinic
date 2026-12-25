# تحليل القالب مقابل متطلبات الواجهة

**المرجع الوظيفي:** `Functional_Requirements_v0.3.docx` (Draft v0.3)
**القالب المرجعي:** Clinic – BootstrapMade (Bootstrap 5.3.7) الموجود في جذر المشروع
**الهدف من الملف:** حصر كل المتشابهات (اللي نقدر نعيد استخدامه من القالب) وكل الاختلافات/النواقص (اللي لازم يتصمم ويتعمل من جديد) قبل بدء التصميم والتنفيذ.

> **تحديث القرارات (Gate 0):** اللغة المعتمدة هي **الإنجليزية (LTR)** بنفس خطوط القالب وهويته وأنيميشن القالب كما هي؛ لذلك كل بنود "النواقص الخاصة بالعربية/RTL" في هذا الملف **لم تعد مطلوبة**. كذلك تقرر **إزالة الصفحات التسويقية والعناصر غير المطلوبة** من النطاق، واستخدام منصة موحّدة تضم كل المستشفيات، وتنفيذ Prototype تفاعلي بـ HTML/CSS/JS. راجع `Implementation_Plan.md` للتفاصيل المحدّثة.

---

## 1. الملخص التنفيذي

- القالب قوي كنموذج **واجهة عامة تسويقية (Marketing Site)**: صفحات تعريفية، أقسام، خدمات، دكاترة، معرض صور، FAQ، تواصل، 404، مع هوية بصرية وأنيميشن ممتازين.
- القالب **لا يغطي أي جزء من التطبيق الداخلي** تقريبًا: لا توجد بوابات للمريض، الاستقبال، التمريض، أو الأدمن، ولا شاشة طلبات موارد، ولا إشعارات، ولا Chatbot.
- القالب **غير جاهز للعربية/RTL** نهائيًا: كل الصفحات `lang="en"`، والخطوط لاتينية، وملف `main.css` مبني على خصائص فيزيائية (`left/right`).
- القالب **ثابت (Static)** بالكامل: لا يوجد Backend ولا Auth ولا Session ولا صلاحيات، والفورمات الحالية POST على سكربتات PHP Email Form غير الموجودة.
- **الاستفادة القصوى:** نأخذ من القالب: نظام الألوان، الخطوط (مع إضافة خط عربي)، الكروت، الأزرار، الـ Tabs، الـ Accordion، الـ Lightbox، الـ Steps، والأنيميشن (AOS / counters / hover) في الواجهة العامة، ونبني فوق الأساس ده كل الشاشات والـ Components الناقصة.

---

## 2. ما يوفره القالب حاليًا (Baseline)

### 2.1 الصفحات الموجودة

| الصفحة | الملف | المحتوى الحالي |
|---|---|---|
| الرئيسية | `index.html` | Hero + About + Featured Departments + Featured Services + Find a Doctor + CTA + Footer |
| من نحن | `about.html` | About + إحصائيات + فريق + شهادات |
| الأقسام | `departments.html` | Tabs للتخصصات + كروت أقسام |
| تفاصيل قسم | `department-details.html` | تفاصيل قسم + خدمات + أطباء + إحصائيات |
| الخدمات | `services.html` | كروت خدمات |
| تفاصيل خدمة | `service-details.html` | تفاصيل خدمة + مزايا + خطوات + أسئلة |
| الدكاترة | `doctors.html` | Grid كروت دكاترة (صورة/تخصص/خبرة/تقييم/زر حجز) |
| حجز موعد | `appointment.html` | فورم عام (اسم/إيميل/تليفون/قسم/تاريخ/دكتور/ملاحظات) + Steps شكلية |
| آراء العملاء | `testimonials.html` | تمبلتات آراء + Swiper |
| الأسئلة الشائعة | `faq.html` | Accordion |
| معرض الصور | `gallery.html` | Grid + GLightbox |
| سياسة الخصوصية | `privacy.html` | نص |
| الشروط والأحكام | `terms.html` | نص |
| تواصل معنا | `contact.html` | بيانات تواصل + فورم + Google Map embed |
| 404 | `404.html` | صفحة خطأ |
| صفحة البداية | `starter-page.html` | قالب صفحة فاضي |

### 2.2 الهوية البصرية (Design Tokens)

| العنصر | القيمة في القالب |
|---|---|
| Accent | `#175cdd` |
| Heading | `#112344` |
| Body text | `#3c4049` |
| Background | `#ffffff` |
| Light background | `#f4f8ff` |
| Dark background | `#021418` (Surface: `#11262a`) |
| Contrast | `#ffffff` |
| خط العناوين | Montserrat |
| خط النصوص | Roboto |
| خط الـ Nav | Lato |
| الأيقونات | Bootstrap Icons + Font Awesome |

### 2.3 المكتبات

- Bootstrap 5.3.7 (CSS + Bundle JS، وملفات RTL متاحة داخل الفولدر لكنها غير مستخدمة)
- AOS (Scroll animations)
- PureCounter (عدادات)
- Swiper (فقط في `testimonials.html`)
- GLightbox (في `index.html` و `gallery.html`)
- php-email-form (مجرد validation شكلي في المتصفح)

### 2.4 الأنيميشن والتفاعلات الموجودة

- AOS: `fade-up`, `fade-right`, `fade-left`, `zoom-in` مع `data-aos-delay`.
- عدادات أرقام PureCounter.
- أشكال خلفية عائمة (`float1`, `float2`, `float3`) في الـ Hero.
- Swiper carousel.
- Header ثابت بيتحول لـ `scrolled` ويخفي الـ topbar بعد 100px.
- Preloader وScroll-to-top.
- Hover transitions على الكروت والأزرار والروابط.
- FAQ accordion (Vanilla JS) و Tabs (Bootstrap pills).

### 2.5 المكونات الجاهزة القابلة لإعادة الاستخدام

- Header (topbar + nav + mobile nav) وFooter متعدد الأعمدة.
- Hero مع floating cards و trust badges و CTA.
- كروت: doctor card / department card / service card / specialty card.
- Search bar بسيط (اسم دكتور + تخصص).
- Stat blocks وCounters.
- Tabs / Pills / Accordion / Breadcrumbs / Page Title.
- Lightbox للصور.
- Form controls أساسية + Loading/Error/Sent messages.
- Contact info + Map embed.
- Responsive Grid من Bootstrap.

---

## 3. المتشابهات (ما يمكن إعادة استخدامه)

| المجال | الموجود في القالب | يقابله في المتطلبات | مدى الاستفادة |
|---|---|---|---|
| هوية بصرية | ألوان + خطوط + كروت + أزرار | كل الواجهة | عالية (مع إضافة خط عربي و RTL) |
| واجهة الزائر العامة | Hero / About / Departments / Services / Doctors / FAQ / Contact / 404 | FR-HOS-01, FR-HOS-05, FR-HOS-06 | عالية كأساس، مع تعديل المحتوى |
| صفحة تفاصيل | `department-details.html` و `service-details.html` | تفاصيل مستشفى/دكتور مستقلة (FR-HOS-06) | متوسطة (Layout وليس المحتوى) |
| كروت الدكاترة | صورة/تخصص/خبرة/زر حجز | FR-HOS-05, FR-HOS-06 | متوسطة (نشيل التقييمات والـ status الوهمي) |
| Search Bar | اسم + تخصص | FR-HOS-05, FR-REC-04 | منخفضة (ناقص منطقة/مسافة/GPS/ترتيب) |
| Steps الحجز | 3 خطوات شكلية | FR-APT-02 | منخفضة (شكل فقط؛ السلوك غير موجود) |
| Page Title + Breadcrumbs | موجودين | صفحات التفاصيل | عالية |
| Tabs / Pills | `departments.html` | تبويبات السجل الطبي/الطلبات/الفلاتر | عالية |
| Accordion | `faq.html` | أسئلة مساعدة / تفاصيل قابلة للطي | متوسطة |
| GLightbox | معرض الصور | عرض صور التقارير والمرفقات (FR-EHR-02/06, FR-REQ-02) | متوسطة (يحتاج صلاحيات + حذف + Viewer) |
| Swiper | testimonials | Carousel للكروت/الآراء | منخفضة (اختياري) |
| Counters | إحصائيات | كروت KPI في داشبورد الأدمن | متوسطة (الشكل فقط) |
| AOS / Hover animations | كل الصفحات | الواجهة العامة | عالية للـ Public فقط |
| Floating shapes / Hero | الرئيسية | Landing عام | عالية للـ Public فقط |
| Header / Footer | كل الصفحات | هيكل الواجهة العامة | عالية للـ Public فقط |
| Contact + Map embed | `contact.html` | FR-HOS-01 (الموقع الجغرافي) | متوسطة (يحتاج Map Picker/Coords) |
| Responsive Grid | Bootstrap | كل الصفحات | عالية (مع RTL) |
| Light background sections | `#f4f8ff` | تقسيم الصفحات | عالية |

---

## 4. الاختلافات والنواقص

### 4.1 أساسيات حاكمة (Blockers قبل أي شاشة)

| البند | الوضع في القالب | المطلوب | الفرق |
|---|---|---|---|
| RTL والعربية | `lang="en"` فقط، لا `dir="rtl"`، و CSS كله خصائص فيزيائية (`left/right/margin-left/padding-left`) | عربي RTL بالكامل + logical properties | لازم تحويل جذري لـ `main.css` واستخدام Bootstrap RTL أو إعادة بناء CSS |
| الخط العربي | Roboto/Montserrat/Lato فقط | خط عربي مناسب + line-height مناسب | خط عربي جديد |
| Accessibility | لا يوجد `<label>` في أي فورم، لا `:focus-visible`، لا `prefers-reduced-motion` | WCAG 2.2 AA | ناقص بالكامل |
| App Shell | لا يوجد | Sidebar/Topbar/User menu/Logout لكل دور | ناقص بالكامل |
| Multi-Hospital | القالب لبراند عيادة واحدة "Clinic" | منصة تضم عدة مستشفيات + سياق المستشفى للموظف | يحتاج قرار براند + تصميم سياق المستشفى |
| States | لا يوجد | Loading / Skeleton / Empty / Error / 403 / Session expired | ناقص بالكامل |
| Dynamic Data | HTML ثابت + JS بسيط | تطبيق تفاعلي بـ Auth/صلاحيات/بيانات حقيقية | يحتاج طبقة تطبيق كاملة |
| الفورمات | POST إلى `forms/*.php` reliant على مكتبة PHP Email Form غير الموجودة | API/Backend حقيقي | الفورمات الحالية لا تعمل |

### 4.2 الواجهة العامة والبحث

| المتطلب | الموجود في القالب | الناقص / المختلف |
|---|---|---|
| FR-HOS-01 عرض بيانات المستشفى | Layout عام (Contact/About) | لا توجد صفحة مستشفى مستقلة: العنوان، الموقع الجغرافي، التليفون، التخصصات، الخدمات، العيادات، الدكاترة |
| FR-HOS-05 البحث بالتخصص/الاسم/المنطقة | Search bar (اسم دكتور + تخصص) داخل الرئيسية فقط | لا توجد صفحة نتائج، لا فلترة بالمنطقة، لا بحث باسم المستشفى/العيادة، لا نتائج مرتبة |
| FR-HOS-06 صفحة تفاصيل مستقلة للدكتور | كروت فقط، زر الحجز يذهب لصفحة موعد مباشرة | لا صفحة تفاصيل دكتور: جدول العمل، أيام/ساعات، مدة الكشف، السعر للعرض، المواعيد المتاحة للعرض فقط |
| FR-HOS-06 الزائر يشوف المواعيد للعرض فقط ويحتاج حساب للحجز | لا يوجد مفهوم Slots أصلًا | ناقص بالكامل |
| FR-HOS-07 مقارنة مستشفيات [T] | لا يوجد | ناقص بالكامل |
| FR-REC-01..08 GPS/منطقة يدوية/مسافة/ترتيب | لا يوجد | ناقص بالكامل (Map embed فقط في Contact) |
| FR-BOT-01..10 الشات بوت | لا يوجد | ناقص بالكامل |
| صفحات عامة إضافية | About / Services / Testimonials / Gallery / FAQ / Terms / Privacy | غير مطلوبة في الـ FR (قرار: تفضل كتسويق ولا تتشال) |

### 4.3 المصادقة والحسابات (FR-AUTH)

| المتطلب | الموجود في القالب | الناقص |
|---|---|---|
| FR-AUTH-01 تسجيل برقم موبايل أو رقم قومي + كلمة سر | لا يوجد | صفحات Register + Unique validation + ربط الحساب |
| FR-AUTH-02 تسجيل دخول/خروج + انتهاء الجلسة بالخمول | لا يوجد | Login/Logout + Session expiry UI |
| FR-AUTH-03 قفل مؤقت بعد المحاولات الفاشلة | لا يوجد | رسائل القفل والعدّاد |
| FR-AUTH-04/05/06 RBAC + إدارة موظفين | لا يوجد | Auth guards + شاشة إدارة الموظفين |
| FR-AUTH-07 تعديل بيانات المريض وكلمة السر | لا يوجد | صفحة Profile |
| FR-AUTH-08 استعادة كلمة السر [T] | لا يوجد | Forgot password flow |

### 4.4 المريض (Patient)

| المتطلب | الموجود في القالب | الناقص |
|---|---|---|
| FR-APT-01 عرض الأيام والـ Slots الأونلاين فقط | فورم تاريخ + اختيار دكتور (بدون Slots) | Date picker + Slot chips + Online-only filtering |
| FR-APT-02 حجز Slot + رقم حجز + تفاصيل | فورم عام (اسم/إيميل/تليفون...) بدون Auth | حجز حقيقي + شاشة تأكيد + Booking number |
| FR-APT-03 منع الحجز المزدوج | لا يوجد | تحديث فوري للـ Slots + رسائل التعارض |
| FR-APT-04 الحجوزات القادمة والسابقة | لا يوجد | صفحة "حجوزاتي" مع Statuses |
| FR-APT-05 إلغاء الحجز قبل T_cancel | لا يوجد | زر إلغاء + شرط الوقت + سبب التعطيل |
| FR-NSH-02 عرض سبب تعليق الحجز الأونلاين | لا يوجد | بانر/صفحة تعليق + سبب + عدد الـ NO_SHOW |
| FR-EHR-02/06 السجل الطبي الكامل من كل المستشفيات | لا يوجد (GLightbox للمعرض فقط) | Timeline زيارات + روشتات + تحاليل + أشعة + مرفقات + Viewer |
| FR-EHR-07 صلاحيات المريض | لا يوجد | رؤية كل سجلاته فقط |
| FR-AIR-01..08 شرح التقارير بالـ AI | لا يوجد | Upload داخل الشات + OCR states + Disclaimer |
| FR-AIR-08 حفظ الشرح في السجل [T] | لا يوجد | عرض الشرح المحفوظ في السجل |
| FR-APT-07..11 (الاستقبال) | لا يوجد | مش part واجهة المريض |

### 4.5 الاستقبال (Reception)

| المتطلب | الموجود في القالب | الناقص |
|---|---|---|
| FR-APT-11 لوحة مواعيد اليوم بالحالات | لا يوجد | Today's Board + فلاتر + Actions |
| FR-APT-07 البحث عن حجز (رقم/اسم/موبايل) | لا يوجد | صفحة بحث + نتائج |
| FR-APT-08 تأكيد الحضور وإنشاء Visit | لا يوجد | زر تأكيد الحضور |
| FR-APT-09 حجز أوفلاين + إلغاء أي حجز بدون T_cancel | لا يوجد | Offline booking + Cancel dialog |
| FR-APT-10 No-Show auto + إتاحة الـ Slot أوفلاين | لا يوجد | عرض الحالة + الـ Slots المتأثرة |
| FR-EHR-01/07 تسجيل مريض + عرض محدود | لا يوجد | Patient registration + ملف مختصر (بدون محتوى طبي) |
| FR-NSH-03 قائمة الموقوفين + إعادة التفعيل | لا يوجد | قائمة + تأكيد + تصفير العدّاد مع الاحتفاظ بالتاريخ |
| FR-REQ-01..03 إنشاء طلب مورد + مرفقات | لا يوجد | Wizard + Upload + Validation |
| FR-REQ-04..07 معاينة المؤهلين (عدد فقط) + الترتيب | لا يوجد | Count-only preview + Sort choice |
| FR-REQ-08..11 الموجات + إعادة الإرسال | لا يوجد | Waves UI + Resend + ربط الطلب القديم |
| FR-REQ-12..19 تفاصيل الطلب (مستقبلة/طالبة) | لا يوجد | Inbox + Offer reveal + Hold countdown + Competing requests + Accept/Reject |
| FR-REQ-20..23 حالات الطلب | لا يوجد | Status badges + Transitions + Expiry/Cancel |
| FR-REQ-24 الإشعارات | لا يوجد | Notification center + Toasts + Emergency styling |
| FR-REQ-25 سجل الطلب | لا يوجد | Timeline تاريخ الطلب |
| FR-REQ-26..30 المرفقات (ظهور/حذف/احتفاظ) | لا يوجد | Permission-aware viewer + Delete + Expiry indicators |
| FR-ADM-05 سجل الطلبات [T] | لا يوجد | Admin only |

### 4.6 التمريض (Nurse)

| المتطلب | الموجود في القالب | الناقص |
|---|---|---|
| FR-EHR-03 رفع روشتة/تقرير/نتيجة تحليل وربطها بالمريض والزيارة | لا يوجد | Visits list + Upload + Link |
| FR-EHR-04 التحاليل والأشعة كصور | لا يوجد | Image upload + Viewer |
| FR-EHR-07 رؤية المحتوى الطبي لزيارات مستشفاه فقط | لا يوجد | Role-based visibility |
| FR-EHR-08 فحص نوع وحجم الملف | لا يوجد | Client + Server validation |

### 4.7 الأدمن (Admin)

| المتطلب | الموجود في القالب | الناقص |
|---|---|---|
| FR-ADM-01 Dashboard إحصائيات [S] | عدادات PureCounter فقط | KPI cards + حالة الموارد + No-Show |
| FR-ADM-02 كل المواعيد والزيارات بدون محتوى طبي | لا يوجد | جدول/فلاتر |
| FR-HOS-02 إدارة الأقسام/العيادات/التخصصات | لا يوجد | CRUD screens |
| FR-HOS-03 إدارة الدكاترة وربطهم | لا يوجد | CRUD + Icons/Status |
| FR-HOS-04 جدول الدكتور (أيام/ساعات/مدة/سعر) | لا يوجد | Schedule editor |
| FR-APT-13 تقسيم حصص Online/Offline لكل يوم | لا يوجد | Quota editor + Total auto |
| FR-APT-15/16 إعدادات T_close / T_cancel | لا يوجد | Settings form |
| فترة السماح | لا يوجد | Settings form |
| FR-RES-01..07 الموارد (أسرة/دم/صفائح) | لا يوجد | Inventory screens + Totals + Reserved + Available + Last update |
| FR-RES-05 علامة "غير مؤكد/قديم" | لا يوجد | Stale badge + Dashboard alerts |
| FR-RES-06 نسب الإشغال + تاريخ التغير | لا يوجد | Progress bars + History |
| FR-AUTH-06 إدارة موظفين Reception/Nurse | لا يوجد | Staff CRUD + Suspend |
| FR-NSH-04 No-Show stats + suspended list [T] | لا يوجد | Stats + list |
| FR-ADM-03/04 Audit Log + filters [S] | لا يوجد | Log table + filter |
| FR-ADM-05 سجل الطلبات [T] | لا يوجد | Log table |

### 4.8 المكونات المشتركة الناقصة

| المكوّن | الحالة في القالب | المطلوب |
|---|---|---|
| Data Tables | غير موجودة نهائيًا | جداول لكل شاشات الإدارة مع Sort/Filter/Pagination |
| Modals / Confirm Dialogs | Bootstrap bundle موجود لكن بدون أي usage/styling | تأكيد الحذف/الإلغاء/القبول والرفض |
| Toasts | غير موجود | إشعارات فورية + نجاح/خطأ |
| Dropdowns تفاعلية | Nav dropdowns فقط | قوائم الحساب والإجراءات |
| Drawers / Side panels | غير موجود | تفاصيل سريعة + Offer panel |
| Countdown Timers | غير موجود | مهلة التأكيد + صلاحية الطلب + T_cancel |
| Status Badges | Badges عامة فقط | نظام ألوان موحّد لكل الحالات |
| Stepper/Wizard حقيقي | Steps شكلية | خطوات طلب المورد + الحجز |
| Date Picker + Slot Grid | Input date + Select | اختيار يوم/وقت + Slots أونلاين/أوفلاين |
| File Upload | غير موجود | Upload + Preview + Validation + Delete |
| Document Viewer | GLightbox للصور فقط | Viewer للمرفقات بصلاحيات + حذف + انتهاء |
| Timeline | غير موجود | تاريخ الطلب + تاريخ الزيارات |
| Progress / Occupancy | غير موجود | نسب إشغال الموارد |
| Charts | غير موجود | اختياري للإحصائيات (أو Bars/CSS) |
| Chat UI | غير موجود | فقاعات + Result cards + Upload + Disclaimer |
| Pagination / Filters | غير موجود | لكل القوائم الكبيرة |
| Empty / Loading / Skeleton / Error | غير موجود | لكل الشاشات |
| Notification Bell/Center | غير موجود | مع تمييز Emergency |
| Sidebar Navigation | غير موجود | لكل الدور الداخلي |
| 403 Page | غير موجود (404 فقط) | صلاحيات |
| Skip link / Focus states | غير موجود | Accessibility |

### 4.9 الأنيميشن

| النوع | الموجود | الناقص |
|---|---|---|
| Scroll reveal | AOS على معظم الصفحات | AOS غير مناسب للجداول والداشبورد؛ يحتاج تقييد |
| Numbers | PureCounter | Countdown timer animation + Urgency pulse |
| Carousel | Swiper (Testimonials) | RTL support للـ Swiper |
| Hover | transitions على الكروت والأزرار | States للـ disabled/loading |
| Feedback | لا يوجد | Toast/Modal/Drawer transitions + Skeleton shimmer |
| Accessibility | لا يوجد `prefers-reduced-motion` | إيقاف/تقليل الأنيميشن |
| Header | scrolled topbar hide | — |

### 4.10 حاجات في القالب مش في المتطلبات

| العنصر | المكان | القرار المقترح |
|---|---|---|
| Testimonials + Ratings/Reviews | `testimonials.html`, `doctors.html`, `index.html` | مش مطلوب في الـ FR؛ يُفضّل إزالته أو جعله محتوى اختياري غير مؤثر على الحجز |
| Doctor status indicator (available/busy/offline) | `index.html` | وهمي؛ لازم يتبدل بتوفر حقيقي من الـ Online Slots أو يُزال |
| Sr. experience / ratings / reviews | Cards | غير موجودة في الـ FR |
| About / Gallery / Services / FAQ / Terms / Privacy | صفحات عامة | غير مطلوبة في الـ FR؛ ممكن تفضل كصفحات تعارف |
| Emergency hotline / CTA | الرئيسية | مش مطلوب؛ ممكن يفضل كعنصر عام إذا رغبتم |
| Social links / Topbar email | Header | FR-HOS-01 يذكر التليفون/العنوان/الموقع/التخصصات/الخدمات؛ الإيميل والسوشيال اختياريان |
| Step indicator في Appointment | `appointment.html` | شكلي فقط؛ يتعاد استخدامه في Booking/Request Wizard |
| Preloader | كل الصفحات | اختياري؛ يفضل تقليله/إيقافه للأداء |

### 4.11 ملاحظات تقنية وسلوكية

- كل الصفحات `<html lang="en">` ومحتواها Lorem Ipsum/إنجليزي.
- لا يوجد `dir="rtl"` ولا خط عربي.
- CSS يعتمد على `padding-left`, `margin-right`, `left/right` في أماكن كثيرة (Header, Nav, Floating cards…) → RTL يحتاج مراجعة شاملة.
- ملفات Bootstrap RTL متاحة في `assets/vendor/bootstrap/css/bootstrap.rtl.min.css` و `bootstrap-grid.rtl.min.css` لكنها غير مربوطة في الصفحات.
- الفورمات:
  - `forms/book-appointment.php` و `forms/contact.php` يعتمدان على مكتبة `PHP_Email_Form` غير المتاحة (النسخة المجانية) → أي إرسال بيفشل.
  - `appointment.html` لا يحتوي حقل وقت أصلًا بالرغم من أن PHP handler بيقرأ `$_POST['time']`.
  - لا يوجد Validation للموبايل/الرقم القومي/التفرد.
- لا يوجد أي Table في `main.css` (Search: 0) ولا Modal/Toast/Offcanvas/Progress/Pagination/Skeleton.

---

## 5. مصفوفة تغطية المتطلبات (FR Coverage)

الرموز: ❌ غير موجود | 🟡 جزئي/شكل فقط | ✅ موجود ويحتاج تكييف

| مجموعة المتطلبات | التغطية في القالب | ملاحظات |
|---|---|---|
| FR-AUTH-01..08 | ❌ | لا Login/Register/Profile/Forgot/RBAC |
| FR-TEN-01..05 | ❌ | مش مطبق؛ الواجهة تحتاج إظهار سياق المستشفى |
| FR-HOS-01 | 🟡 | Layout بيانات اتصال/خريطة موجود لكن مش كصفحة مستشفى مستقلة |
| FR-HOS-02..04 | ❌ | Admin CRUD للأقسام/الدكاترة/الجداول |
| FR-HOS-05 | 🟡 | Search bar بسيط بدون منطقة/ترتيب |
| FR-HOS-06 | 🟡 | Layout تفاصيل موجود لقسم/خدمة، لكن لا صفحات مستشفى/دكتور ولا Slots للعرض |
| FR-HOS-07 | ❌ | مقارنة المستشفيات |
| FR-APT-01..05 | 🟡 | فورم حجز شكلي بدون Slots/Auth/إلغاء/حجوزات |
| FR-APT-07..11 | ❌ | كل شاشات الاستقبال |
| FR-APT-13..18 | ❌ | إدارة الحصص وT_close/T_cancel والتحويل التلقائي |
| FR-NSH-01..04 | ❌ | No-Show |
| FR-RES-01..07 | ❌ | إدارة الموارد |
| FR-REQ-01..30 | ❌ | طلبات الموارد بدورة حياتها كاملة |
| FR-EHR-01..08 | ❌ | السجل الطبي (GLightbox فقط كأساس للعرض) |
| FR-REC-01..08 | ❌ | GPS/المنطقة/المسافة/الترتيب |
| FR-BOT-01..10 | ❌ | الشات بوت |
| FR-AIR-01..08 | ❌ | شرح التقارير |
| FR-ADM-01..05 | ❌ | داشبورد الأدمن والـ Audit Log |
| FR-SEED-01..04 | ❌ (غير مطلوب UI) | بيانات محاكاة للـ Backend |
| خارج النطاق | ✅ | القالب لا يحتوي دفع/موبايل أبلكيشن/Walk-in… متوافق |

---

## 6. أولويات العمل المقترحة

### Phase 0 — الأساس (قبل أي شاشة)
1. تحويل الهوية لـ RTL + اختيار خط عربي + توحيد tokens.
2. App Shell للموظفين + Header لحساب المريض.
3. Accessibility basics (labels, focus, reduced motion, contrast).
4. مكتبة Components مشتركة: Status badge, Countdown, Modal, Toast, Table, Upload, Viewer, Empty/Loading states.
5. حسم براند المنصة متعددة المستشفيات.

### Phase 1 — الواجهة العامة + Auth + الحجز
- Search results + filters + GPS/manual area.
- Hospital details + Doctor details + Compare [T].
- Login/Register/Forgot [T].
- Booking flow بالأونلاين Slots + شاشة التأكيد.

### Phase 2 — المريض
- حجوزاتي + الإلغاء + تعليق الحجز.
- السجل الطبي.
- Chatbot + Report explanation.

### Phase 3 — الاستقبال (الأعقد)
- Today's board + Booking search + Offline booking + Patient registration + Suspended list.
- Resource requests: Create → Eligible count → Waves → Offer/Confirm/Reject → Resend → Notifications → History/Attachments.

### Phase 4 — التمريض + الأدمن
- Nurse visits + uploads.
- Admin dashboard/appointments/departments/doctors/schedules/quotas/settings/resources/staff/audit/request log.

### Phase 5 — الصقل
- إعادة استخدام AOS/Swiper في الواجهة العامة فقط.
- مراجعة RTL والـ Accessibility والـ Responsive لكل الشاشات.

---

## 7. قرارات مفتوحة قبل التنفيذ

1. **القالب ده هيبقى أساس الواجهة العامة فقط**، ولا عايزين نفس الشكل في الداشبوردات الداخلية؟
2. **البراند:** منصة واحدة تضم 3 مستشفيات (اسم/لوجو المنصة) ولا كل مستشفى ليه صفحة/لون/لوجو؟
3. هل الصفحات التسويقية الإضافية (About / Testimonials / Gallery / Services / FAQ / Terms / Privacy) تفضل؟ وهل نستخدم بيانات حقيقية أم نصوص ثابتة؟
4. هل نستخدم Bootstrap + Vanilla JS زي القالب، ولا ننتقل لـ Laravel Blade/Livewire أو React؟
5. هل نضيف مكتبة Charts للداشبورد ولا نكتفي بـ CSS bars/counters؟
6. هل نعمل نسخة Dark Mode؟ (القالب فيه dark sections فقط، مفيش theme toggle).
7. هل الأدمن يعدّل بيانات المستشفى الأساسية (الاسم/العنوان/الهاتف/الموقع/الخدمات)؟ الـ FR-HOS-02 يذكر الأقسام/العيادات/التخصصات فقط.
8. هل قائمة مواعيد الأدمن تعرض اسم المريض؟ الـ FR-ADM-02 يذكر التاريخ/الدكتور/الحالة فقط.
9. حسم الـ S/T: المقارنة، استعادة كلمة السر، Audit filters، No-Show stats، Request log، حفظ شرح AI.
10. هل نبدأ التصميم بـ Wireframes لكل الشاشات الناقصة، ولا نبدأ فورًا بـ Design System + Phase 0؟

---

## 8. مراجع سريعة

- `index.html`, `about.html`, `departments.html`, `department-details.html`, `services.html`, `service-details.html`, `doctors.html`, `appointment.html`, `testimonials.html`, `faq.html`, `gallery.html`, `contact.html`, `privacy.html`, `terms.html`, `404.html`, `starter-page.html`
- `assets/css/main.css`
- `assets/js/main.js`
- `assets/vendor/` (Bootstrap 5.3.7, AOS, GLightbox, PureCounter, Swiper, Bootstrap Icons, Font Awesome)
- `Functional_Requirements_v0.3.docx`
