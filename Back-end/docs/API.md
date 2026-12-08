# Care View REST API

العنوان الافتراضي `http://localhost:5000/api`. أرسل JSON مع `Content-Type: application/json`، والمصادقة مع `Authorization: Bearer <token>`. مسارات الرفع تستخدم `multipart/form-data`.

النجاح: `{ "success": true, "data": ... }`. الخطأ: `{ "success": false, "message": "...", "errors": [...] }` عند وجود تفاصيل. القوائم المقسّمة لصفحات تعيد `data.items` و`data.pagination`؛ يدعم `page` من 1 و`limit` من 1 إلى 100، والافتراضي 20. حقول الإدخال camelCase، بينما بيانات الجداول المسترجعة قد تتضمن أسماء snake_case. مسارات المصادقة والملف الشخصي ترفض الحقول غير المعروفة؛ بقية المسارات تستخدم الحقول الموثقة صراحةً.

الأكواد: `200` للنجاح، `201` للإنشاء، `400` لـ JSON غير صالح، `401` لمصادقة مفقودة/منتهية/ملغاة، `403` للصلاحيات، `404` لمورد غير موجود أو غير متاح للمستخدم، `409` لتعارض الحالة/البريد/الموعد، `413` للحجم الزائد، `422` لمدخلات غير صحيحة، `429` لتجاوز محاولات المصادقة، و`500` لخطأ داخلي دون كشف تفاصيل SQL.

## المصادقة والحساب

| Method | Path | الصلاحية | المدخلات/الوظيفة |
|---|---|---|---|
| GET | `/health` | عام | فحص حياة التطبيق |
| POST | `/auth/register` | عام | `{name,email,password,phone?,governorateId?,districtId?,villageId?}` |
| POST | `/auth/login` | عام | `{email,password}` |
| POST | `/auth/logout` | مسجّل | إلغاء جلسة التوكن الحالي |
| GET | `/users/me` | مسجّل | الملف الشخصي فقط |
| PATCH | `/users/me` | مسجّل | `{name?,email?,phone?,governorateId?,districtId?,villageId?}` |
| DELETE | `/users/me` | مسجّل | `{password}`؛ يرفض الحذف مع وجود حجوزات نشطة |

التسجيل والدخول يعيدان `data: {user,token,expiresAt}`. الاسم 2–120 حرفًا، والبريد حتى 254 حرفًا، وكلمة المرور 8 أحرف على الأقل وبحد أقصى 72 بايت UTF-8. لا يمكن تعيين `role` من هذه المسارات. أرسل مواقع مترابطة صحيحة؛ لا يمكن تعيين قرية دون مركز ومحافظة. استخدم `null` لمسح الهاتف أو بيانات الموقع الاختيارية، مع الحفاظ على ترابطها.

## المواقع والخدمات

| Method | Path | الصلاحية | المدخلات/الوظيفة |
|---|---|---|---|
| GET | `/locations/governorates` | عام | المحافظات |
| GET | `/locations/districts?governorateId=1` | عام | المراكز/الأحياء التابعة لمحافظة |
| GET | `/locations/villages?districtId=1` | عام | القرى التابعة لمركز |
| GET | `/services` | عام | الخدمات النشطة |
| GET | `/services/:id` | عام | تفاصيل خدمة نشطة |
| POST | `/services` | admin | `{name,description?,basePrice,durationMinutes,isActive?}` |
| PATCH | `/services/:id` | admin | نفس الحقول، اختيارية مع وجود حقل واحد على الأقل |
| DELETE | `/services/:id` | admin | تعطيل الخدمة مع الاحتفاظ بتاريخ الحجوزات |

سعر الخدمة غير سالب، والمدة من 15 إلى 720 دقيقة.

## مقدمو الخدمة

| Method | Path | الصلاحية | المدخلات/الوظيفة |
|---|---|---|---|
| GET | `/providers` | عام | قائمة مقدمي الخدمة المعتمدين |
| GET | `/providers/:id` | عام | ملف مقدم خدمة معتمد وخدماته وتوفره وتقييمه |
| POST | `/providers/register` | user | `{bio}` لتحويل الحساب إلى مقدم خدمة بحالة pending |
| GET | `/providers/me` | provider | ملف مقدم الخدمة الحالي وبيانات التحقق والشهادات |
| PATCH | `/providers/me` | provider | `{bio}` |
| POST | `/providers/me/certificates` | provider | رفع شهادات في الحقل `certificates` |
| DELETE | `/providers/me/certificates/:certificateId` | provider | حذف شهادة يملكها مقدم الخدمة |
| PUT | `/providers/me/services` | provider | استبدال الخدمات بـ `{services:[{serviceId,price}]}` |
| PUT | `/providers/me/availability` | provider | استبدال التوفر بـ `{slots:[{weekday,startTime,endTime}]}` |

`bio` بين 20 و5000 حرف. اختيار الخدمات بحد أقصى 30 خدمة دون تكرار، والأسعار غير سالبة. التوفر بحد أقصى 28 فترة؛ `weekday` من 0 (الأحد) إلى 6 (السبت)، و`startTime`/`endTime` بصيغة `HH:mm` بتوقيت UTC. الفترات داخل اليوم نفسه ولا تتداخل. يمكن إرسال مصفوفة فارغة لمسح الإعدادات إذا لم يضر ذلك بحجز نشط قادم. لا يسمح بتغيير الخدمات أو التوفر بما يلغي متطلبات حجز نشط قادم.

مثال:

```json
{
  "slots": [
    { "weekday": 1, "startTime": "08:00", "endTime": "12:00" },
    { "weekday": 1, "startTime": "13:00", "endTime": "17:00" }
  ]
}
```

يمكن فلترة قائمة مقدمي الخدمة بـ `governorateId` و`districtId` و`villageId` و`serviceId`، مع `page` و`limit`. حساب مقدم الخدمة يجب أن يكون نشطًا ومعتمدًا ليظهر للجمهور ويقبل الحجوزات.

الشهادات JPEG أو PNG أو PDF، بحد أقصى 5MB لكل ملف و3 ملفات في الطلب و10 شهادات مخزنة للمقدم. تُفحص MIME وتوقيعات المحتوى. تُحفظ الملفات محليًا في `uploads/certificates` داخل المشروع وتبقى خاصة، وتظهر روابط تحميل موقعة تنتهي بعد 300 ثانية في ملف المقدم لنفسه وللمسؤول فقط. روابط التنزيل نسبية إلى عنوان الخادم وتبدأ بـ `/uploads/certificates/` خارج بادئة `/api`؛ يعيد ملف المقدم `download_url` و`download_expires_in`، ويعيد ملف المسؤول `url` و`expiresIn`. الرابط الموقّع يكفي للتنزيل خلال صلاحيته، ولا يتيح اسم الملف وحده الوصول إليه. إضافة شهادة أو حذفها يعيد حالة التحقق إلى pending، ويُرفض التغيير مع وجود حجوزات pending أو accepted.

## الحجوزات

| Method | Path | الصلاحية | المدخلات/الوظيفة |
|---|---|---|---|
| POST | `/bookings` | مسجّل | `{providerId,serviceId,startAt,address,notes?}` |
| GET | `/bookings?status=completed` | مسجّل | سجل الحجوزات الخاصة بالمستخدم/مقدم الخدمة |
| GET | `/bookings/:id` | طرف الحجز أو admin | التفاصيل |
| PATCH | `/bookings/:id/accept` | مقدم الخدمة المعيّن أو admin | قبول pending |
| PATCH | `/bookings/:id/reject` | مقدم الخدمة المعيّن أو admin | رفض pending |
| PATCH | `/bookings/:id/cancel` | طرف الحجز أو admin | `{reason?}` لإلغاء pending أو accepted |
| PATCH | `/bookings/:id/complete` | مقدم الخدمة المعيّن أو admin | إكمال accepted بعد انتهاء الموعد |

`startAt` وقت مستقبلي بصيغة UTC ISO ينتهي بـ `Z` وعلى حد دقيقة، مثل `2027-01-05T10:00:00Z`. يحسب الخادم `end_at` من مدة الخدمة، ويحفظ السعر من إعداد مقدم الخدمة. يجب أن يقع الحجز كاملًا داخل فترة توفر واحدة، وألا يعبر منتصف الليل UTC. لا يحق لمقدم الخدمة حجز نفسه. حالات pending وaccepted تمنع أي حجز متداخل، حتى عند إرسال طلبات متزامنة. الفترات المتجاورة مسموحة.

يمكن إلغاء الحجز قبل بدايته؛ يملك المسؤول تجاوز قيد وقت الإلغاء. لا يمكن قبول حجز بدأ وقته أو إعادة فتح الحالات النهائية. `status` في الفلاتر أحد `pending`, `accepted`, `rejected`, `cancelled`, `completed`.

```json
{
  "providerId": 3,
  "serviceId": 1,
  "startAt": "2027-01-05T10:00:00Z",
  "address": "العنوان التفصيلي لتقديم الخدمة",
  "notes": "تفاصيل اختيارية"
}
```

## التقييمات والإشعارات

| Method | Path | الصلاحية | المدخلات/الوظيفة |
|---|---|---|---|
| POST | `/reviews` | صاحب حجز مكتمل | `{bookingId,rating,comment?}`؛ rating عدد صحيح 1–5 |
| GET | `/reviews/provider/:providerId` | عام | التقييمات ومتوسطها وعددها |
| GET | `/notifications?unreadOnly=true` | مسجّل | إشعارات المستخدم الحالي فقط |
| PATCH | `/notifications/:id/read` | مالك الإشعار | تحديد إشعار كمقروء |
| PATCH | `/notifications/read-all` | مسجّل | تحديد كل إشعاراته كمقروءة |
| POST | `/notifications` | admin | `{userId,type,title,message}` |

تقييم واحد لكل حجز مكتمل. تُنشأ الإشعارات تلقائيًا عند أحداث الحجز والتحقق، ويقرأها الـ Frontend بطلب GET أو polling دوري باستخدام Fetch/Axios.

## الإدارة

| Method | Path | المدخلات/الوظيفة |
|---|---|---|
| GET | `/admin/statistics` | إحصاءات المستخدمين ومقدمي الخدمة والخدمات والحجوزات |
| GET | `/admin/users` | قائمة المستخدمين وفلاتر الدور/الحالة |
| PATCH | `/admin/users/:id/status` | `{isActive:true}` أو `{isActive:false}` |
| GET | `/admin/providers` | مقدمو الخدمة، وفلتر `status=pending` |
| GET | `/admin/providers/:id` | ملف المقدم وشهاداته بروابط تحميل خاصة لمدة 300 ثانية |
| PATCH | `/admin/providers/:id/verification` | `{status:"approved",notes?}` أو status rejected |
| GET | `/admin/bookings` | جميع الحجوزات وفلاترها |
| GET | `/admin/services?includeInactive=true` | الخدمات بما فيها غير النشطة |
| GET | `/admin/services/:id` | تفاصيل خدمة حتى لو كانت غير نشطة |

جميع هذه المسارات تتطلب admin. الاعتماد يتطلب شهادة واحدة على الأقل. تعطيل مستخدم أو رفض مقدم خدمة له حجوزات pending/accepted مرفوض حتى تُعالج الحجوزات. لا يمكن تعطيل حساب مسؤول من هذه الواجهة. قائمة المستخدمين تدعم `role` و`isActive=true|false` و`search`؛ والقوائم تدعم `page` و`limit`. إدارة حالات الحجز تستخدم نفس مسارات `/bookings/:id/...`، وعمليات تعديل الخدمات تستخدم `/services`.
