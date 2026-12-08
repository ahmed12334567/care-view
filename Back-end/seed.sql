-- Small development sample, not a complete official list of Egyptian locations.
INSERT IGNORE INTO governorates (id, name) VALUES (1, 'القليوبية'), (2, 'الشرقية'), (3, 'الدقهلية');
INSERT IGNORE INTO districts (id, governorate_id, name) VALUES (1, 1, 'بنها'), (2, 2, 'الزقازيق'), (3, 3, 'المنصورة');
INSERT IGNORE INTO villages (id, district_id, name) VALUES (1, 1, 'بطا'), (2, 2, 'بردين'), (3, 3, 'ميت خميس');
INSERT IGNORE INTO services (id, name, description, base_price, duration_minutes) VALUES
 (1, 'تمريض منزلي', 'زيارة رعاية تمريضية منزلية', 300.00, 60),
 (2, 'علاج طبيعي', 'جلسة علاج طبيعي منزلية', 400.00, 60),
 (3, 'رعاية كبار السن', 'زيارة مساعدة ورعاية لكبار السن', 250.00, 120);
