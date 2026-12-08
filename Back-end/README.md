# Care View Backend

Backend فعلي باستخدام JavaScript ES Modules وNode.js وExpress وMySQL/mysql2. جميع الواجهات REST؛ المصادقة باستخدام Bearer JWT، مع جلسات قابلة للإلغاء عند تسجيل الخروج.

## التشغيل

المتطلبات: Node.js 20 أو أحدث، وMySQL 8.0.16 أو أحدث. شغّل الأوامر التالية داخل مجلد المشروع:

```powershell
npm install
Copy-Item .env.example .env
```

عدّل `.env`: بيانات اتصال MySQL، و`JWT_SECRET` عشوائي بطول 32 حرفًا على الأقل، و`CORS_ORIGINS` بعناوين الـ Frontend المسموح بها مفصولة بفاصلة. لا تُدرج `.env` في Git. لتوليد مفتاح عشوائي:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

إنشاء قاعدة البيانات والجداول وإدخال البيانات التجريبية، ثم تشغيل الخادم:

```powershell
npm run db:init
npm start
```

يحتاج مستخدم قاعدة البيانات إلى صلاحية إنشاء القاعدة عند تنفيذ `db:init`. يحتوي `schema.sql` على جميع الجداول والعلاقات والفهارس؛ ويضيف `seed.sql` خدمات ومواقع أولية توضيحية. لتشغيل مراقبة التعديلات: `npm run dev`.

فحص الخادم: `GET http://localhost:5000/api/health`. يفحص `server.js` اتصال MySQL قبل الاستماع للطلبات. استخدم `PORT` لتغيير المنفذ.

## إنشاء المسؤول

اضبط `ADMIN_NAME` و`ADMIN_EMAIL` و`ADMIN_PASSWORD` في البيئة أو `.env`، ثم:

```powershell
npm run admin:create
```

كلمة مرور المسؤول 12 حرفًا على الأقل، وبحد أقصى 72 بايت UTF-8. احذف `ADMIN_PASSWORD` من البيئة بعد الإنشاء. لن يعدّل السكربت حسابًا موجودًا بنفس البريد، ولا يمكن التسجيل كمسؤول من واجهة التسجيل العامة.

## تخزين الملفات والاتصال

تُحفظ صور الشهادات وملفات PDF محليًا داخل `uploads/certificates` في مجلد المشروع، ويُنشأ المجلد تلقائيًا عند أول رفع. يحتاج حساب تشغيل الخادم إلى صلاحية الكتابة فيه. استخدم `multipart/form-data` والحقل `certificates`، واترك Fetch/Axios يحدّد `Content-Type` والـ boundary تلقائيًا.

تظهر روابط تحميل خاصة تبدأ بـ `/uploads/certificates/` وتنتهي بعد 300 ثانية لصاحب الشهادة والمسؤول. لحل الرابط من الـ Frontend استخدم `new URL(download_url, 'http://localhost:5000')`؛ يعيد ملف المسؤول الرابط في الحقل `url`. لا تعرض مجلد `uploads` مباشرة عبر خادم الويب، واحتفظ به في مساحة دائمة عند النشر مع نسخه الاحتياطي؛ فهو مستبعد من Git وتصدير المصادر. الملفات السابقة في Cloudinary لا تنتقل تلقائيًا وتحتاج إعادة رفع.

لـ MySQL البعيد استخدم `DB_SSL=true`، ويمكن تحديد `DB_SSL_CA` بمسار شهادة CA. يبقى التحقق من شهادة الخادم مفعّلًا. `DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true` خيار محلي للتطوير على loopback فقط إذا احتاجت طريقة مصادقة MySQL تبادل المفتاح العام دون TLS؛ افتراضيًا هو معطّل. لا تستعمله بدل TLS لاتصال بعيد.

اترك `TRUST_PROXY_HOPS=0` عند الاتصال المباشر. عند تشغيل Proxy موثوق اضبطه على عدد الوسطاء الفعلي. تقييد محاولات المصادقة في الذاكرة لكل نسخة خادم؛ عند تشغيل أكثر من نسخة يلزم فرض حد مشترك عند البوابة أو الـ reverse proxy.

## ربط الـ Frontend

مسارات REST تبدأ بـ `/api`، وروابط تنزيل الشهادات الموقعة تبدأ بـ `/uploads/certificates/`. الرد الناجح بالشكل `{ "success": true, "data": ... }`، والخطأ `{ "success": false, "message": "...", "errors": [...] }` عند وجود تفاصيل تحقق.

```javascript
const response = await fetch('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'person@example.com', password: 'your-password' }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.message);
const { token } = result.data;
const profile = await fetch('http://localhost:5000/api/users/me', {
  headers: { Authorization: `Bearer ${token}` },
}).then(response => response.json());
```

أرسل `Authorization: Bearer <token>` للمسارات المحمية. `POST /api/auth/logout` يلغي الجلسة الحالية فورًا. تعطيل الحساب أو حذفه يلغي الوصول. حذف الحساب يتم بعد التحقق من كلمة المرور وبشكل منطقي مع إخفاء بياناته الشخصية للحفاظ على اتساق سجل الحجوزات.

توثيق المسارات والحقول موجود في [docs/API.md](docs/API.md)، ووظيفة كل ملف وطريقة اختباره في [docs/FILES.md](docs/FILES.md).

## قواعد المواعيد

تواريخ الحجوزات ومواعيد التوفر الأسبوعية تستخدم UTC. يرسل العميل تاريخًا بصيغة ISO 8601 ينتهي بـ `Z` وبثوانٍ صفرية، مثل `2027-01-05T10:00:00Z`؛ ويحوّله عند العرض إلى المنطقة المحلية. يوم الأسبوع `0` يعني الأحد و`6` يعني السبت. مدة الحجز وسعره يؤخذان من الخدمة وإعدادات مقدم الخدمة ويحفظان وقت الحجز.

الحجز المعلّق أو المقبول يحجز الفترة. يمنع التطبيق التداخل داخل transaction باستخدام قفل صف مقدم الخدمة في MySQL، بما يشمل الطلبات المتزامنة. الفترات المتجاورة مسموحة. التقييم متاح لصاحب الحجز بعد اكتماله، مرة واحدة لكل حجز.

## الاختبارات

```powershell
npm run check
npm test
```

الاختبارات السابقة تتحقق من المدخلات والأخطاء والحماية الأساسية عبر HTTP دون قاعدة بيانات. اختبارات التكامل تحتاج قاعدة MySQL منفصلة ينتهي اسمها بـ `_test`. استخدم بيانات اختبار فقط:

```powershell
$env:DB_NAME = 'care_view_test'
$env:RUN_INTEGRATION = '1'
npm run db:init
npm run test:integration
```

تستخدم اختبارات التكامل نفس إعدادات `DB_HOST` و`DB_USER` و`DB_PASSWORD` من البيئة. تنشئ بيانات مميزة لكل تشغيل وتنظف بياناتها بعد الانتهاء، ولا تمسح الجداول أو القاعدة. ترفض العمل إذا لم ينته اسم القاعدة بـ `_test`. تشمل رحلة المصادقة والصلاحيات ومنع الحجز المتزامن وسجل الحجوزات والتقييمات والإشعارات.

تختبر `npm test` حفظ الشهادات محليًا وتنزيلها وحذفها وحماية الروابط دون قاعدة بيانات. تختبر مجموعة التكامل أيضًا الرفع الفعلي عبر `multipart/form-data` وحذف الملف من القرص.
