# عرض الرعاية (Care View) — الواجهة الأمامية

واجهة أمامية متكاملة مبنية بـ React + Vite + Tailwind CSS ومتوافقة مع الـ REST Backend في **Care View**.

## التشغيل السريع

```bash
cd care-view-frontend
npm install
npm run dev
```

## التوافق مع الـ Backend
- **المصادقة:** إرسال `Authorization: Bearer <token>` للمسارات المحمية واستدعاء `POST /api/auth/logout` لإلغاء الجلسة.
- **تنسيق الاستجابات:** يتعامل العميل مع `{ success: true, data }` وحالات الخطأ `{ success: false, message, errors }`.
- **المواعيد (UTC Z):** يُحوّل مواعيد الحجز إلى صيغة ISO 8601 UTC بثوانٍ صفرية تنتهي بـ `Z` (مثل `2027-01-05T10:00:00Z`) عند الإرسال، ويعرضها بالتوقيت المحلي للمستخدم.
- **الشهادات (PDF):** يرفع ملفات PDF عبر `multipart/form-data` بحقل `certificates` دون فرض `Content-Type` يدويًا، ويحل روابط التنزيل عبر `new URL(download_url, 'http://localhost:5000')` بمهلة 300 ثانية.
- **الحذف المنطقي:** يطلب تأكيد كلمة المرور عند حذف الحساب منطقيًا (`DELETE /api/users/me`).
