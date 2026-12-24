-- Development seed data for Care View (locations, providers, services, availability, reviews).
INSERT IGNORE INTO governorates (id, name) VALUES
 (1, 'القليوبية'),
 (2, 'الشرقية'),
 (3, 'الدقهلية'),
 (4, 'القاهرة'),
 (5, 'الجيزة'),
 (6, 'الإسكندرية'),
 (7, 'الغربية'),
 (8, 'المنوفية');

INSERT IGNORE INTO districts (id, governorate_id, name) VALUES
 (1, 1, 'بنها'),
 (2, 2, 'الزقازيق'),
 (3, 3, 'المنصورة'),
 (4, 4, 'مدينة نصر'),
 (5, 4, 'المعادي'),
 (6, 5, 'الدقي'),
 (7, 5, 'الشيخ زايد'),
 (8, 6, 'سموحة'),
 (9, 7, 'طنطا'),
 (10, 8, 'شبين الكوم');

INSERT IGNORE INTO villages (id, district_id, name) VALUES
 (1, 1, 'بطا'),
 (2, 2, 'بردين'),
 (3, 3, 'ميت خميس'),
 (4, 4, 'الحي السابع'),
 (5, 5, 'دجلة'),
 (6, 6, 'ميدان المساحة'),
 (7, 7, 'الحي الأول'),
 (8, 8, 'منطقة سيدي جابر'),
 (9, 9, 'سبرباي'),
 (10, 10, 'ميت خاقان');

INSERT IGNORE INTO users (name, email, password_hash, role, governorate_id, district_id, village_id, is_active) VALUES
 ('ممرض قانوني / ماجد الشمري', 'seed-provider-1@careview.invalid', '!disabled!', 'provider', 4, 4, 4, TRUE),
 ('أ. خالد العتيبي', 'seed-provider-2@careview.invalid', '!disabled!', 'provider', 5, 6, 6, TRUE),
 ('د. نورة السالم', 'seed-provider-3@careview.invalid', '!disabled!', 'provider', 6, 8, 8, TRUE),
 ('د. سلمى عبد الرحمن', 'seed-provider-4@careview.invalid', '!disabled!', 'provider', 4, 5, 5, TRUE),
 ('أ. د. ليلى القحطاني', 'seed-provider-5@careview.invalid', '!disabled!', 'provider', 5, 7, 7, TRUE),
 ('د. عمر الزهراني', 'seed-provider-6@careview.invalid', '!disabled!', 'provider', 2, 2, 2, TRUE),
 ('سارة محمود', 'seed-customer-1@careview.invalid', '!disabled!', 'user', 4, 4, 4, TRUE),
 ('محمد حسن', 'seed-customer-2@careview.invalid', '!disabled!', 'user', 5, 6, 6, TRUE),
 ('هدى إبراهيم', 'seed-customer-3@careview.invalid', '!disabled!', 'user', 6, 8, 8, TRUE),
 ('طارق عبد الله', 'seed-customer-4@careview.invalid', '!disabled!', 'user', 2, 2, 2, TRUE);

UPDATE users SET governorate_id = 4, district_id = 4, village_id = 4 WHERE email = 'seed-provider-1@careview.invalid' AND governorate_id IS NULL;
UPDATE users SET governorate_id = 5, district_id = 6, village_id = 6 WHERE email = 'seed-provider-2@careview.invalid' AND governorate_id IS NULL;
UPDATE users SET governorate_id = 6, district_id = 8, village_id = 8 WHERE email = 'seed-provider-3@careview.invalid' AND governorate_id IS NULL;

INSERT IGNORE INTO providers (user_id, bio, verification_status, verified_at)
SELECT id, 'مقدم رعاية صحية منزلية معتمد ضمن البيانات التوضيحية.', 'approved', UTC_TIMESTAMP()
FROM users
WHERE email IN (
  'seed-provider-1@careview.invalid',
  'seed-provider-2@careview.invalid',
  'seed-provider-3@careview.invalid',
  'seed-provider-4@careview.invalid',
  'seed-provider-5@careview.invalid',
  'seed-provider-6@careview.invalid'
);

UPDATE providers p
JOIN users u ON u.id = p.user_id
SET p.bio = CASE u.email
  WHEN 'seed-provider-1@careview.invalid' THEN 'ممرض قانوني بخبرة 9 سنوات في الرعاية التمريضية المنزلية والعناية بالجروح ومتابعة العلامات الحيوية.'
  WHEN 'seed-provider-2@careview.invalid' THEN 'أخصائي علاج طبيعي وتأهيل حركي بعد الإصابات والعمليات الجراحية وفق أحدث البروتوكولات.'
  WHEN 'seed-provider-3@careview.invalid' THEN 'استشارية طب الأسرة ورعاية كبار السن ووضع خطط المتابعة الصحية الوقائية في المنزل.'
  WHEN 'seed-provider-4@careview.invalid' THEN 'أخصائية تغذية علاجية والتحاليل المنزلية لمتابعة الأمراض المزمنة وتنظيم البرامج الغذائية.'
  WHEN 'seed-provider-5@careview.invalid' THEN 'استشارية صحة نفسية وإرشاد أسري متخصصة في إدارة الضغوط النفسية والتأهيل السلوكي بسرية تامة.'
  WHEN 'seed-provider-6@careview.invalid' THEN 'أخصائي علاج طبيعي وتأهيل تنفسي ووظيفي للمرضى وكبار السن في المنزل.'
  ELSE p.bio
END
WHERE u.email LIKE 'seed-provider-%@careview.invalid';

INSERT IGNORE INTO services (id, name, category, provider_name, description, base_price, duration_minutes) VALUES
 (1, 'تمريض منزلي', 'الرعاية التمريضية', 'ممرض قانوني / ماجد الشمري', 'زيارة رعاية تمريضية منزلية شاملة لقياس العلامات الحيوية وإعطاء المحاليل والحقن وفق الإرشادات الطبية.', 300.00, 60),
 (2, 'علاج طبيعي', 'العلاج الطبيعي', 'أ. خالد العتيبي', 'تقييم حركي شامل وجلسة علاج طبيعي منزلية لتخفيف الألم وتحسين المرونة مع خطة تمارين أسبوعية.', 400.00, 60),
 (3, 'رعاية كبار السن', 'رعاية كبار السن', 'د. نورة السالم', 'زيارة مساعدة ورعاية متكاملة لكبار السن تشمل متابعة الأدوية والضغط والسكري والحالة العامة.', 250.00, 120),
 (4, 'استشارة تغذية علاجية ومتابعة صحية', 'التغذية العلاجية', 'د. سلمى عبد الرحمن', 'إعداد خطة غذائية علاجية مخصصة لمرضى السكري والضغط والسمنة بناء على الفحوصات الطبية الحديثة.', 220.00, 45),
 (5, 'جلسة دعم نفسي وإرشاد أسري', 'الإرشاد النفسي', 'أ. د. ليلى القحطاني', 'جلسة إرشاد نفسي وأسري متخصصة في إدارة القلق والضغوط وتحقيق التوازن النفسي بسرية تامة.', 320.00, 50),
 (6, 'تأهيل تنفسي وعلاج وظيفي منزلي', 'العلاج الطبيعي', 'د. عمر الزهراني', 'جلسة متخصصة لتحسين كفاءة التنفس والقدرات الحركية اليومية بعد التعافي من الإصابات.', 350.00, 60),
 (7, 'متابعة العلامات الحيوية والعناية بالجروح', 'الرعاية التمريضية', 'ممرض قانوني / ماجد الشمري', 'غيار طبي معقم على الجروح المزمنة أو بعد الجراحة مع متابعة دقيقة لمستوى السكر وضغط الدم.', 260.00, 45),
 (8, 'سحب عينات وتحاليل طبية منزلية', 'التحاليل المنزلية', 'د. سلمى عبد الرحمن', 'خدمة سحب عينات الدم والتحاليل الدورية من المنزل مع إرسال النتائج إلكترونيا بأعلى معايير التعقيم.', 180.00, 30),
 (9, 'تأهيل حركي بعد العمليات الجراحية', 'العلاج الطبيعي', 'أ. خالد العتيبي', 'برنامج علاج طبيعي مكثف لاستعادة الحركة والقوة العضلية بعد جراحات العظام والمفاصل.', 450.00, 75);

UPDATE services s
JOIN users u ON u.email = 'seed-provider-1@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.category = COALESCE(s.category, 'الرعاية التمريضية'),
    s.provider_name = COALESCE(s.provider_name, u.name),
    s.default_provider_id = COALESCE(s.default_provider_id, p.id),
    s.description = CASE WHEN s.description = 'زيارة رعاية تمريضية منزلية' THEN 'زيارة رعاية تمريضية منزلية شاملة لقياس العلامات الحيوية وإعطاء المحاليل والحقن وفق الإرشادات الطبية.' ELSE s.description END
WHERE s.id = 1;

UPDATE services s
JOIN users u ON u.email = 'seed-provider-2@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.category = COALESCE(s.category, 'العلاج الطبيعي'),
    s.provider_name = COALESCE(s.provider_name, u.name),
    s.default_provider_id = COALESCE(s.default_provider_id, p.id),
    s.description = CASE WHEN s.description = 'جلسة علاج طبيعي منزلية' THEN 'تقييم حركي شامل وجلسة علاج طبيعي منزلية لتخفيف الألم وتحسين المرونة مع خطة تمارين أسبوعية.' ELSE s.description END
WHERE s.id = 2;

UPDATE services s
JOIN users u ON u.email = 'seed-provider-3@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.category = COALESCE(s.category, 'رعاية كبار السن'),
    s.provider_name = COALESCE(s.provider_name, u.name),
    s.default_provider_id = COALESCE(s.default_provider_id, p.id),
    s.description = CASE WHEN s.description = 'زيارة مساعدة ورعاية لكبار السن' THEN 'زيارة مساعدة ورعاية متكاملة لكبار السن تشمل متابعة الأدوية والضغط والسكري والحالة العامة.' ELSE s.description END
WHERE s.id = 3;

UPDATE services s
JOIN users u ON u.email = 'seed-provider-4@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.default_provider_id = COALESCE(s.default_provider_id, p.id)
WHERE s.id IN (4, 8);

UPDATE services s
JOIN users u ON u.email = 'seed-provider-5@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.default_provider_id = COALESCE(s.default_provider_id, p.id)
WHERE s.id = 5;

UPDATE services s
JOIN users u ON u.email = 'seed-provider-6@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.default_provider_id = COALESCE(s.default_provider_id, p.id)
WHERE s.id = 6;

UPDATE services s
JOIN users u ON u.email = 'seed-provider-1@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.default_provider_id = COALESCE(s.default_provider_id, p.id)
WHERE s.id = 7;

UPDATE services s
JOIN users u ON u.email = 'seed-provider-2@careview.invalid'
JOIN providers p ON p.user_id = u.id
SET s.default_provider_id = COALESCE(s.default_provider_id, p.id)
WHERE s.id = 9;

INSERT IGNORE INTO provider_services (provider_id, service_id, price)
SELECT default_provider_id, id, base_price
FROM services
WHERE id BETWEEN 1 AND 9 AND default_provider_id IS NOT NULL;

INSERT IGNORE INTO provider_services (provider_id, service_id, price)
SELECT p.id, s.id, s.base_price
FROM providers p
JOIN users u ON u.id = p.user_id
JOIN services s ON (
  (u.email = 'seed-provider-3@careview.invalid' AND s.id = 1) OR
  (u.email = 'seed-provider-6@careview.invalid' AND s.id = 2)
);

INSERT IGNORE INTO provider_availability (provider_id, weekday, start_time, end_time)
SELECT p.id, w.weekday, '08:00:00', '22:00:00'
FROM providers p
JOIN users u ON u.id = p.user_id
JOIN (SELECT 0 AS weekday UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6) w
WHERE u.email LIKE 'seed-provider-%@careview.invalid';

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-01 10:00:00', '2026-11-01 11:00:00', 'completed', s.base_price, 'القاهرة - مدينة نصر', 'متابعة منزلية دورية', '2026-11-01 11:05:00'
FROM users cu
JOIN services s ON s.id = 1
WHERE cu.email = 'seed-customer-1@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-01 10:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-02 12:00:00', '2026-11-02 13:00:00', 'completed', s.base_price, 'الجيزة - الدقي', 'جلسة متابعة علاجية', '2026-11-02 13:05:00'
FROM users cu
JOIN services s ON s.id = 2
WHERE cu.email = 'seed-customer-2@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-02 12:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-03 09:00:00', '2026-11-03 11:00:00', 'completed', s.base_price, 'الإسكندرية - سموحة', 'رعاية صباحية لكبار السن', '2026-11-03 11:05:00'
FROM users cu
JOIN services s ON s.id = 3
WHERE cu.email = 'seed-customer-3@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-03 09:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-04 14:00:00', '2026-11-04 14:45:00', 'completed', s.base_price, 'القاهرة - المعادي', 'مراجعة النظام الغذائي', '2026-11-04 14:50:00'
FROM users cu
JOIN services s ON s.id = 4
WHERE cu.email = 'seed-customer-1@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-04 14:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-05 16:00:00', '2026-11-05 16:50:00', 'completed', s.base_price, 'الجيزة - الشيخ زايد', 'استشارة أسرية', '2026-11-05 16:55:00'
FROM users cu
JOIN services s ON s.id = 5
WHERE cu.email = 'seed-customer-2@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-05 16:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-06 10:00:00', '2026-11-06 11:00:00', 'completed', s.base_price, 'الشرقية - الزقازيق', 'جلسة تأهيل تنفسي', '2026-11-06 11:05:00'
FROM users cu
JOIN services s ON s.id = 6
WHERE cu.email = 'seed-customer-4@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-06 10:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-07 11:00:00', '2026-11-07 11:45:00', 'completed', s.base_price, 'القاهرة - مدينة نصر', 'غيار طبي ومتابعة جرح', '2026-11-07 11:50:00'
FROM users cu
JOIN services s ON s.id = 7
WHERE cu.email = 'seed-customer-2@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-07 11:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-08 09:00:00', '2026-11-08 09:30:00', 'completed', s.base_price, 'القاهرة - المعادي', 'سحب عينات تحاليل شاملة', '2026-11-08 09:35:00'
FROM users cu
JOIN services s ON s.id = 8
WHERE cu.email = 'seed-customer-3@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-08 09:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-09 15:00:00', '2026-11-09 16:15:00', 'completed', s.base_price, 'الجيزة - الدقي', 'تأهيل بعد عملية الركبة', '2026-11-09 16:20:00'
FROM users cu
JOIN services s ON s.id = 9
WHERE cu.email = 'seed-customer-4@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-09 15:00:00');

INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, status, price, address, notes, completed_at)
SELECT cu.id, s.default_provider_id, s.id, '2026-11-10 13:00:00', '2026-11-10 14:00:00', 'completed', s.base_price, 'القاهرة - مدينة نصر', 'متابعة تمريضية مسائية', '2026-11-10 14:05:00'
FROM users cu
JOIN services s ON s.id = 1
WHERE cu.email = 'seed-customer-3@careview.invalid' AND s.default_provider_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.customer_id = cu.id AND b.service_id = s.id AND b.start_at = '2026-11-10 13:00:00');

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'خدمة تمريضية ممتازة والتزام تام بالمواعيد والتعقيم الطبي.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-1@careview.invalid' AND b.service_id = 1 AND b.start_at = '2026-11-01 10:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'تحسن واضح من أول جلستين وشرح مفصل للتمارين المنزلية.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-2@careview.invalid' AND b.service_id = 2 AND b.start_at = '2026-11-02 12:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'تعامل راق جدا وصبر واهتمام كبير براحة الوالدة ومتابعة الأدوية.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-3@careview.invalid' AND b.service_id = 3 AND b.start_at = '2026-11-03 09:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'خطة غذائية عملية ومناسبة لظروفنا اليومية مع متابعة مستمرة.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-1@careview.invalid' AND b.service_id = 4 AND b.start_at = '2026-11-04 14:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'جلسة مريحة ومنظمة جدا وساعدتنا كثيرا في حل المشكلة بهدوء.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-2@careview.invalid' AND b.service_id = 5 AND b.start_at = '2026-11-05 16:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 4, 'احترافية عالية وخبرة واضحة في تمارين التنفس والتأهيل المنزلي.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-4@careview.invalid' AND b.service_id = 6 AND b.start_at = '2026-11-06 10:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'عناية دقيقة بالجرح وتعامل مطمئن للغاية.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-2@careview.invalid' AND b.service_id = 7 AND b.start_at = '2026-11-07 11:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'سحب عينة بدون ألم ووصول النتائج في نفس اليوم.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-3@careview.invalid' AND b.service_id = 8 AND b.start_at = '2026-11-08 09:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 5, 'برنامج ممتاز بعد العملية أعاد الحركة الطبيعية تدريجيا.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-4@careview.invalid' AND b.service_id = 9 AND b.start_at = '2026-11-09 15:00:00';

INSERT IGNORE INTO reviews (booking_id, customer_id, provider_id, rating, comment)
SELECT b.id, b.customer_id, b.provider_id, 4, 'دقة في الموعد واهتمام ممتاز بالمريض.'
FROM bookings b
JOIN users cu ON cu.id = b.customer_id
WHERE cu.email = 'seed-customer-3@careview.invalid' AND b.service_id = 1 AND b.start_at = '2026-11-10 13:00:00';
