/**
 * Realistic fallback dataset & stateful simulator when the backend server
 * is not running or VITE_DEMO_MODE is forced. Every response matches the
 * exact Backend contract: { success: true, data: ... } or { success: false, message: ..., errors: [...] }
 */

const now = Date.now();
const futureIso = (daysFromNow, utcHour = 10, utcMin = 0) => {
  const d = new Date(now + daysFromNow * 86400000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(utcHour).padStart(2, '0');
  const min = String(utcMin).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:00Z`;
};

const pastIso = (daysAgo, utcHour = 14, utcMin = 0) => {
  const d = new Date(now - daysAgo * 86400000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(utcHour).padStart(2, '0');
  const min = String(utcMin).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}:00Z`;
};

export function createInitialMockState() {
  return {
    governorates: [
      { id: 1, name: 'القليوبية' },
      { id: 2, name: 'الشرقية' },
      { id: 3, name: 'الدقهلية' },
      { id: 4, name: 'القاهرة' },
      { id: 5, name: 'الجيزة' },
      { id: 6, name: 'الإسكندرية' }
    ],
    providers: [
      {
        id: 11,
        name: 'أ. خالد العتيبي',
        bio: 'أخصائي علاج طبيعي وتأهيل حركي بعد الإصابات والعمليات الجراحية.',
        verification_status: 'approved',
        governorate_id: 5,
        governorate_name: 'الجيزة',
        district_name: 'الدقي',
        village_name: 'ميدان المساحة',
        average_rating: 4.9,
        review_count: 1
      },
      {
        id: 12,
        name: 'د. نورة السالم',
        bio: 'استشارية طب الأسرة ورعاية كبار السن والتغذية العلاجية.',
        verification_status: 'approved',
        governorate_id: 6,
        governorate_name: 'الإسكندرية',
        district_name: 'سموحة',
        village_name: 'منطقة سيدي جابر',
        average_rating: 4.8,
        review_count: 1
      },
      {
        id: 13,
        name: 'ممرض قانوني / ماجد الشمري',
        bio: 'ممرض قانوني بخبرة 9 سنوات في الرعاية التمريضية المنزلية والعناية بالجروح.',
        verification_status: 'approved',
        governorate_id: 4,
        governorate_name: 'القاهرة',
        district_name: 'مدينة نصر',
        village_name: 'الحي السابع',
        average_rating: 4.7,
        review_count: 1
      },
      {
        id: 14,
        name: 'أ. د. ليلى القحطاني',
        bio: 'استشارية صحة نفسية وإرشاد أسري بسرية تامة.',
        verification_status: 'approved',
        governorate_id: 5,
        governorate_name: 'الجيزة',
        district_name: 'الشيخ زايد',
        village_name: 'الحي الأول',
        average_rating: 5.0,
        review_count: 1
      }
    ],
    users: [
      {
        id: 1,
        name: 'أحمد منصور',
        email: 'ahmed@careview.local',
        password: 'UserPass@2026',
        role: 'user',
        phone: '+966501234567',
        bio: 'مستفيد من خدمات الرعاية المنزلية والاستشارات الدورية.'
      },
      {
        id: 2,
        name: 'د. سارة الحربي',
        email: 'admin@careview.local',
        password: 'AdminPass@2026!',
        role: 'admin',
        phone: '+966509876543',
        bio: 'مشرفة المنصة ومراجعة الشهادات والخدمات المعتمدة.'
      }
    ],
    services: [
      {
        id: 101,
        title: 'جلسة علاج طبيعي وتأهيل حركي منزلية',
        category: 'العلاج الطبيعي',
        provider_id: 11,
        provider_name: 'أ. خالد العتيبي',
        governorate_id: 5,
        governorate_name: 'الجيزة',
        district_name: 'الدقي',
        provider_bio: 'أخصائي علاج طبيعي وتأهيل حركي بعد الإصابات والعمليات الجراحية.',
        duration_minutes: 60,
        price: 250,
        rating_avg: 4.9,
        reviews_count: 28,
        description: 'تقييم حركي شامل وجلسة تأهيل فردية مع خطة تمارين أسبوعية واضحة.',
        availability: [
          { day_of_week: 0, start_time: '09:00', end_time: '17:00' },
          { day_of_week: 2, start_time: '10:00', end_time: '18:00' },
          { day_of_week: 4, start_time: '09:00', end_time: '15:00' }
        ]
      },
      {
        id: 102,
        title: 'استشارة تغذية علاجية ومتابعة صحية',
        category: 'التغذية العلاجية',
        provider_id: 12,
        provider_name: 'د. نورة السالم',
        governorate_id: 6,
        governorate_name: 'الإسكندرية',
        district_name: 'سموحة',
        provider_bio: 'استشارية طب الأسرة ورعاية كبار السن والتغذية العلاجية.',
        duration_minutes: 45,
        price: 180,
        rating_avg: 4.8,
        reviews_count: 41,
        description: 'إعداد نظام غذائي مخصص بناءً على الفحوصات والأهداف الصحية الحالية.',
        availability: [
          { day_of_week: 1, start_time: '11:00', end_time: '19:00' },
          { day_of_week: 3, start_time: '11:00', end_time: '19:00' },
          { day_of_week: 6, start_time: '10:00', end_time: '14:00' }
        ]
      },
      {
        id: 103,
        title: 'رعاية تمريضية ومتابعة علامات حيوية',
        category: 'الرعاية التمريضية',
        provider_id: 13,
        provider_name: 'ممرض قانوني / ماجد الشمري',
        governorate_id: 4,
        governorate_name: 'القاهرة',
        district_name: 'مدينة نصر',
        provider_bio: 'ممرض قانوني بخبرة 9 سنوات في الرعاية التمريضية المنزلية والعناية بالجروح.',
        duration_minutes: 60,
        price: 220,
        rating_avg: 4.7,
        reviews_count: 19,
        description: 'متابعة ضغط الدم والسكر والعناية بالجروح وفق البروتوكولات المعتمدة.',
        availability: [
          { day_of_week: 0, start_time: '08:00', end_time: '20:00' },
          { day_of_week: 1, start_time: '08:00', end_time: '20:00' },
          { day_of_week: 3, start_time: '08:00', end_time: '20:00' }
        ]
      },
      {
        id: 104,
        title: 'جلسة دعم نفسي وإرشاد أسري',
        category: 'الإرشاد النفسي',
        provider_id: 14,
        provider_name: 'أ. د. ليلى القحطاني',
        governorate_id: 5,
        governorate_name: 'الجيزة',
        district_name: 'الشيخ زايد',
        provider_bio: 'استشارية صحة نفسية وإرشاد أسري بسرية تامة.',
        duration_minutes: 50,
        price: 300,
        rating_avg: 5.0,
        reviews_count: 54,
        description: 'جلسة إرشاد متخصصة في إدارة الضغوط والتوازن النفسي بسرية تامة.',
        availability: [
          { day_of_week: 2, start_time: '12:00', end_time: '20:00' },
          { day_of_week: 4, start_time: '12:00', end_time: '18:00' }
        ]
      }
    ],
    bookings: [
      {
        id: 501,
        service_id: 101,
        service_title: 'جلسة علاج طبيعي وتأهيل حركي منزلية',
        provider_id: 11,
        provider_name: 'أ. خالد العتيبي',
        user_id: 1,
        start_at: futureIso(2, 10, 0),
        end_at: futureIso(2, 11, 0),
        duration_minutes: 60,
        price_at_booking: 250,
        status: 'confirmed',
        notes: 'التركيز على تمارين أسفل الظهر',
        review: null
      },
      {
        id: 502,
        service_id: 102,
        service_title: 'استشارة تغذية علاجية ومتابعة صحية',
        provider_id: 12,
        provider_name: 'د. نورة السالم',
        user_id: 1,
        start_at: pastIso(5, 14, 0),
        end_at: pastIso(5, 14, 45),
        duration_minutes: 45,
        price_at_booking: 180,
        status: 'completed',
        notes: 'مراجعة نتائج التحاليل الأخيرة',
        review: null
      },
      {
        id: 503,
        service_id: 104,
        service_title: 'جلسة دعم نفسي وإرشاد أسري',
        provider_id: 14,
        provider_name: 'أ. د. ليلى القحطاني',
        user_id: 1,
        start_at: pastIso(12, 15, 0),
        end_at: pastIso(12, 15, 50),
        duration_minutes: 50,
        price_at_booking: 300,
        status: 'completed',
        notes: '',
        review: {
          rating: 5,
          comment: 'جلسة منظمة ومريحة جدًا والمواعيد دقيقة.'
        }
      },
      {
        id: 504,
        service_id: 103,
        service_title: 'رعاية تمريضية ومتابعة علامات حيوية',
        provider_id: 13,
        provider_name: 'ممرض قانوني / ماجد الشمري',
        user_id: 1,
        start_at: pastIso(20, 9, 0),
        end_at: pastIso(20, 10, 0),
        duration_minutes: 60,
        price_at_booking: 220,
        status: 'cancelled',
        notes: 'تم الإلغاء لتعديل الموعد',
        review: null
      }
    ],
    reviews: [
      {
        id: 1,
        booking_id: 503,
        provider_id: 14,
        rating: 5,
        comment: 'جلسة منظمة ومريحة جدًا والمواعيد دقيقة.',
        customer_name: 'أحمد منصور',
        created_at: pastIso(11, 16, 0)
      },
      {
        id: 2,
        booking_id: 501,
        provider_id: 11,
        rating: 5,
        comment: 'تحسن واضح بعد الجلسة مع متابعة دقيقة.',
        customer_name: 'سارة محمود',
        created_at: pastIso(4, 12, 0)
      }
    ],
    certificates: [
      {
        id: 901,
        title: 'تقرير تقييم الحالة الصحية - ديسمبر',
        file_name: 'health-assessment-dec.pdf',
        file_size_bytes: 248920,
        owner_id: 1,
        owner_name: 'أحمد منصور',
        uploaded_at: pastIso(3, 11, 30),
        url: '/uploads/certificates/cert-901-health-assessment-dec.pdf',
        expires_in_seconds: 300
      },
      {
        id: 902,
        title: 'شهادة إتمام برنامج التأهيل الأولي',
        file_name: 'rehab-completion-cert.pdf',
        file_size_bytes: 412500,
        owner_id: 1,
        owner_name: 'أحمد منصور',
        uploaded_at: pastIso(9, 16, 0),
        url: '/uploads/certificates/cert-902-rehab-completion-cert.pdf',
        expires_in_seconds: 300
      }
    ],
    notifications: [
      {
        id: 701,
        title: 'تأكيد موعد جلسة العلاج الطبيعي',
        body: 'تم تأكيد حجزك مع أ. خالد العتيبي. المواعيد مخزنة ومجدولة بتوقيت UTC.',
        created_at: pastIso(1, 9, 15),
        read: false,
        type: 'booking'
      },
      {
        id: 702,
        title: 'أضف تقييمك للجلسة المكتملة',
        body: 'أصبحت استشارة التغذية العلاجية مكتملة؛ يمكنك تقييم الخدمة مرة واحدة من صفحة الحجوزات.',
        created_at: pastIso(4, 15, 0),
        read: false,
        type: 'review'
      },
      {
        id: 703,
        title: 'رابط تنزيل الشهادات الموقعة (300 ثانية)',
        body: 'تتوفر شهاداتك بصيغة PDF عبر روابط موقعة صالحة لمدة 300 ثانية لصاحب الملف والمسؤول.',
        created_at: pastIso(6, 12, 0),
        read: true,
        type: 'certificate'
      }
    ]
  };
}
