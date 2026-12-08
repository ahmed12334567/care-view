# دليل الملفات والتشغيل

المحتوى الفعلي الكامل موجود في الملفات المذكورة، وتوجد نسخة مجمّعة من المصادر في `care-view-source.md` ضمن حزمة التسليم. ملفات `src/` تُشغّل معًا بواسطة `npm start`، ولا تحتاج تشغيل كل Controller أو Repository كبرنامج مستقل.

رموز الاختبار أدناه: **S** = `npm run check`، **U** = `npm test` دون MySQL، **I** = `RUN_INTEGRATION=1 npm run test:integration` مع قاعدة مهيّأة ينتهي اسمها بـ `_test`، **M** = اختبار يدوي للواجهة المذكورة في `API.md`. طريقة ضبط متغيرات البيئة على PowerShell موضّحة في README.

| المسار | الوظيفة | التشغيل/الاختبار |
|---|---|---|
| `package.json` | التبعيات والأوامر وES Modules | `npm install` ثم U وI |
| `package-lock.json` | تثبيت إصدارات التبعيات الفعلية | `npm ci` |
| `.env.example` | أسماء الإعدادات وقيمها الافتراضية | نسخه إلى `.env` وتعديل القيم، ثم `npm start` |
| `.gitignore` | استبعاد الأسرار والتبعيات من Git | فحص `git status` عند استخدام Git |
| `schema.sql` | جميع الجداول والقيود والمفاتيح والفهارس | `npm run db:init`، ثم I |
| `seed.sql` | مواقع وخدمات أولية توضيحية | `npm run db:init`، ثم M للمواقع والخدمات |
| `scripts/init-db.js` | إنشاء قاعدة MySQL واستيراد schema والبيانات الأولية | `npm run db:init` |
| `scripts/create-admin.js` | إنشاء مسؤول بكلمة مرور bcrypt | `npm run admin:create` ثم login |
| `scripts/check-syntax.js` | فحص صحة جميع ملفات JavaScript | S |
| `scripts/export-source.js` | تصدير محتويات ملفات المشروع إلى ملف مصدر مجمّع | `node scripts/export-source.js` |
| `src/server.js` | فحص MySQL، تشغيل الخادم، والإغلاق المنظم | `npm start` أو `npm run dev` |
| `src/app.js` | Express وHelmet وCORS وJSON والمسارات والأخطاء | U وI؛ `GET /api/health` |
| `src/config/env.js` | تحميل dotenv والتحقق من الإعدادات | S وU؛ التشغيل بإعدادات صحيحة |
| `src/config/db.js` | mysql2 pool ومعاملات وقاعدة التوقيت UTC | I |
| `src/config/storage.js` | حفظ الشهادات والصور في uploads/certificates وحذفها وتوقيع روابطها | U وI وM |
| `src/routes/uploads.js` | تنزيل الشهادات المحلية عبر روابط خاصة تنتهي بعد 300 ثانية | U وI |
| `src/middleware/auth.js` | JWT والجلسات النشطة والتحقق من الدور | U وI |
| `src/middleware/validate.js` | تحويل أخطاء express-validator إلى رد موحد | U وI |
| `src/middleware/errorHandler.js` | معالجة الأخطاء و404 دون كشف تفاصيل داخلية | U |
| `src/middleware/rateLimit.js` | حد محاولات المصادقة داخل نسخة الخادم | M بتكرار طلبات الدخول حتى 429 |
| `src/middleware/upload.js` | Multer وحدود الشهادات وفحص توقيع الملف | I وM لرفع JPEG/PNG/PDF |
| `src/utils/AppError.js` | خطأ تطبيقي يحمل HTTP status | U |
| `src/utils/asyncHandler.js` | تمرير رفض async إلى معالج الأخطاء | U |
| `src/utils/date.js` | تحويل التاريخ إلى DATETIME UTC | I |
| `src/utils/pagination.js` | حدود الصفحات وحساب offset وتغليف القائمة | U وI |
| `src/routes/auth.js` | مسارات التسجيل والدخول والخروج | U وI |
| `src/controllers/auth.js` | استقبال HTTP وإرجاع نتائج المصادقة | U وI |
| `src/services/auth.js` | bcrypt وإنشاء JWT وجلسة وإلغائها | I |
| `src/repositories/auth.js` | استعلامات الجلسات والمستخدم الموثق | I |
| `src/validators/auth.js` | حقول الحساب وكلمة المرور والموقع | U وI |
| `src/routes/users.js` | مسارات الملف الشخصي للمستخدم الحالي | U وI |
| `src/controllers/users.js` | ردود القراءة والتعديل والحذف | I |
| `src/services/users.js` | تحديث الملف والحذف المنطقي وإلغاء الجلسات | I وM لحذف حساب بلا حجوزات نشطة |
| `src/repositories/users.js` | استعلامات المستخدمين المحضرة | I |
| `src/validators/users.js` | منع تعديل الدور وفحص حقول الملف والحذف | I |
| `src/services/locationValidation.js` | التحقق من تسلسل المحافظة والمركز والقرية | I وM لتسجيل موقع غير مترابط |
| `src/routes/locations.js` | مسارات المحافظات والمراكز والقرى | M |
| `src/controllers/locations.js` | ردود قوائم المواقع | M |
| `src/services/locations.js` | تنسيق قراءة المواقع | M |
| `src/repositories/locations.js` | استعلامات تسلسل المواقع | M |
| `src/validators/locations.js` | فحص IDs المطلوبة لفلاتر المواقع | M |
| `src/routes/catalog.js` | قراءة الخدمات وإدارة المسؤول لها | I |
| `src/controllers/catalog.js` | ردود CRUD الخدمات | I |
| `src/services/catalog.js` | إنشاء وتعديل وتعطيل الخدمات | I وM لتعديل/تعطيل خدمة |
| `src/repositories/catalog.js` | SQL الخدمات المحضر | I |
| `src/validators/catalog.js` | فحص السعر والمدة واسم الخدمة | I |
| `src/routes/providers.js` | التسجيل والملف والشهادات والخدمات والتوفر | I وM لرفع شهادة حقيقية |
| `src/controllers/providers.js` | ردود واجهات مقدمي الخدمة | I |
| `src/services/providers.js` | التهيئة والشهادات وحماية الحجوزات عند تعديل الإعدادات | I وM |
| `src/repositories/providers.js` | SQL ملفات مقدمي الخدمة وخدماتهم ومواعيدهم | I |
| `src/validators/providers.js` | فحص السيرة والخدمات والفترات غير المتداخلة | I |
| `src/routes/bookings.js` | إنشاء وسجل وتفاصيل وانتقالات الحجز | I |
| `src/controllers/bookings.js` | ربط طلبات الحجز بمنطقها | I |
| `src/services/bookings.js` | معاملات الحجز والصلاحيات والتوفر وانتقالات الحالة | I، خصوصًا طلبين متزامنين |
| `src/repositories/bookings.js` | أقفال الصفوف وكشف التداخل وسجل الحجوزات | I |
| `src/validators/bookings.js` | وقت UTC والحقول وفلاتر الحالة | I |
| `src/routes/reviews.js` | إضافة تقييم وقراءة تقييمات مقدم الخدمة | I |
| `src/controllers/reviews.js` | ردود واجهات التقييم | I |
| `src/services/reviews.js` | تقييم واحد لصاحب حجز مكتمل | I |
| `src/repositories/reviews.js` | SQL التقييمات ومتوسطها وعددها | I |
| `src/validators/reviews.js` | درجة صحيحة من 1 إلى 5 وتعليق اختياري | I |
| `src/routes/notifications.js` | قراءة ووسم الإشعارات وإنشاؤها إداريًا | I |
| `src/controllers/notifications.js` | ردود واجهات الإشعارات | I |
| `src/services/notifications.js` | ملكية الإشعار ووسم الفرد/الكل | I |
| `src/repositories/notifications.js` | إدخال الإشعارات وقراءتها وتحديثها | I |
| `src/validators/notifications.js` | فحص نصوص الإشعار وفلاتر unreadOnly | I |
| `src/routes/admin.js` | ربط صلاحية admin بالإدارة والإحصاءات | U وI |
| `src/controllers/admin.js` | ردود قوائم الإدارة والتحقق والإحصاءات | I |
| `src/services/admin.js` | تعطيل الحساب والتحقق من الشهادات والإدارة | I |
| `src/repositories/admin.js` | SQL قوائم الإدارة والإحصاءات | I |
| `src/validators/admin.js` | فحص حالات الحساب والتحقق وفلاتر القوائم | I |
| `test/unit.test.js` | اختبارات الأخطاء وasync وتقسيم الصفحات | U |
| `test/http.test.js` | اختبارات HTTP دون قاعدة بيانات | U |
| `test/storage.test.js` | الحفظ والتنزيل والحذف المحلي وحماية روابط الشهادات | U |
| `test/integration/workflows.test.js` | رحلة عمل فعلية ضد MySQL واختبار التزامن والملكية | I |
| `README.md` | متطلبات وإعداد وتشغيل وربط واختبار المشروع | اتباع خطوات التشغيل |
| `docs/API.md` | جميع المسارات والصلاحيات والحقول والأمثلة | M عبر Fetch أو Axios أو curl |
| `docs/FILES.md` | هذا الدليل لكل ملف | مراجعة مقابل محتويات المشروع |

اختبار التخزين المحلي يدويًا: سجّل كمقدم خدمة، وأرسل شهادة JPEG أو PNG أو PDF في `certificates` بحد أقصى 3 ملفات في الطلب و5MB لكل ملف، ثم تأكد من حفظ الملف في `uploads/certificates` وراجع ملف مقدم الخدمة كمستخدمه أو كمسؤول، وافتح رابط التنزيل الموقّع، واحذف شهادة وتأكد من زوال ملفها من القرص. لا تعرض روابط الشهادات ضمن الملف العام لمقدم الخدمة.
