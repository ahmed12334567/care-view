import { createInitialMockState } from './mockDb';

const STORAGE_KEYS = {
  BASE_URL: 'care_view_api_base_url',
  TOKEN: 'care_view_token',
  USER: 'care_view_user',
  MODE: 'care_view_connection_mode' // 'auto' | 'live' | 'demo'
};

let mockState = createInitialMockState();

export function getApiBaseUrl() {
  const saved = localStorage.getItem(STORAGE_KEYS.BASE_URL);
  if (saved) return saved.replace(/\/$/, '');
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  return (envUrl || 'http://localhost:5000').replace(/\/$/, '');
}

export function setApiBaseUrl(url) {
  const normalized = String(url || 'http://localhost:5000').trim().replace(/\/$/, '');
  localStorage.setItem(STORAGE_KEYS.BASE_URL, normalized);
  return normalized;
}

export function getConnectionMode() {
  return localStorage.getItem(STORAGE_KEYS.MODE) || import.meta.env.VITE_DEMO_MODE || 'auto';
}

export function setConnectionMode(mode) {
  localStorage.setItem(STORAGE_KEYS.MODE, mode);
}

export function getAuthToken() {
  return localStorage.getItem(STORAGE_KEYS.TOKEN) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  } else {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (user) {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER);
  }
}

export function resetMockDatabase() {
  mockState = createInitialMockState();
}

/**
 * Checks GET /api/health on the backend server.
 * Returns { online: boolean, statusText: string, data: any }
 */
export async function checkBackendHealth(customBaseUrl) {
  const baseUrl = (customBaseUrl || getApiBaseUrl()).replace(/\/$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`${baseUrl}/api/health`, {
      method: 'GET',
      signal: controller.signal
    });
    clearTimeout(timeout);
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      return { online: true, statusText: 'متصل بالخادم (Live)', data: json.data ?? json };
    }
    return { online: false, statusText: `استجابة ${res.status}`, data: json };
  } catch {
    clearTimeout(timeout);
    return { online: false, statusText: 'وضع المعاينة التجريبية (Demo)', data: null };
  }
}

function buildError(message, errors = [], status = 400) {
  const err = new Error(message || 'حدث خطأ غير متوقع');
  err.errors = errors;
  err.status = status;
  return err;
}

/**
 * Core HTTP request helper matching { success, data } / { success: false, message, errors }
 * Automatically falls back to stateful mock simulator when in Demo/Auto mode and backend is offline.
 */
export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body = null,
    isFormData = false,
    requiresAuth = false,
    allowDemoFallback = true
  } = options;

  const mode = getConnectionMode();
  const baseUrl = getApiBaseUrl();
  const token = getAuthToken();

  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  // IMPORTANT: For FormData (multipart/form-data), do NOT set Content-Type manually
  // so Fetch/Axios sets the exact boundary automatically.

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (requiresAuth && mode === 'live') {
    throw buildError('يلزم تسجيل الدخول أولًا للوصول إلى هذا المسار المحمي.', [], 401);
  }

  if (mode !== 'demo') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: isFormData ? body : body ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      clearTimeout(timer);

      const payload = await res.json().catch(() => ({
        success: false,
        message: 'تعذر قراءة استجابة الخادم بصيغة JSON'
      }));

      if (!res.ok || payload.success === false) {
        throw buildError(
          payload.message || `فشل الطلب (${res.status})`,
          Array.isArray(payload.errors) ? payload.errors : [],
          res.status
        );
      }

      return {
        data: payload.data !== undefined ? payload.data : payload,
        isDemo: false
      };
    } catch (err) {
      // If it was a real HTTP error from backend (4xx/5xx with message), propagate it
      if (err.status && err.status !== 0 && err.name !== 'AbortError') {
        throw err;
      }
      if (mode === 'live' || !allowDemoFallback) {
        throw buildError(
          'تعذر الاتصال بالخادم الخلفي على ' + baseUrl + '. تأكد من تشغيل npm start وصحّة إعدادات CORS_ORIGINS.'
        );
      }
    }
  }

  // Stateful Demo Fallback
  const data = handleMockRequest(path, method, body, isFormData, token);
  return { data, isDemo: true };
}

function getActiveDemoUser(token) {
  const stored = getStoredUser();
  if (stored && token) {
    const found = mockState.users.find((u) => u.id === stored.id && !u.deleted_at);
    if (found) return found;
  }
  return null;
}

function handleMockRequest(path, method, body, isFormData, token) {
  const urlObj = new URL(path, 'http://localhost:5000');
  const pathname = urlObj.pathname;

  // 1. Health
  if (pathname === '/api/health' && method === 'GET') {
    return { status: 'ok', mode: 'demo', timestamp: new Date().toISOString() };
  }

  // 2. Auth: Login
  if (pathname === '/api/auth/login' && method === 'POST') {
    const { email, password } = body || {};
    const errors = [];
    if (!email) errors.push({ field: 'email', message: 'البريد الإلكتروني مطلوب' });
    if (!password) errors.push({ field: 'password', message: 'كلمة المرور مطلوبة' });
    if (errors.length) throw buildError('بيانات تسجيل الدخول غير مكتملة', errors, 400);

    const user = mockState.users.find(
      (u) => u.email.toLowerCase() === String(email).toLowerCase() && !u.deleted_at
    );
    if (!user || user.password !== password) {
      throw buildError('البريد الإلكتروني أو كلمة المرور غير صحيحة', [], 401);
    }

    const demoToken = `demo-jwt-${user.id}-${Date.now()}`;
    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      bio: user.bio
    };
    return { token: demoToken, user: safeUser };
  }

  // 3. Auth: Register (always standard 'user' role; admin cannot register via public form)
  if (pathname === '/api/auth/register' && method === 'POST') {
    const { name, email, password, phone, bio } = body || {};
    const errors = [];
    if (!name || String(name).trim().length < 2) {
      errors.push({ field: 'name', message: 'الاسم مطلوب (حرفان على الأقل)' });
    }
    if (!email || !String(email).includes('@')) {
      errors.push({ field: 'email', message: 'صيغة البريد الإلكتروني غير صحيحة' });
    }
    if (!password || String(password).length < 8) {
      errors.push({ field: 'password', message: 'كلمة المرور يجب ألا تقل عن 8 أحرف' });
    }
    if (errors.length) throw buildError('يرجى التحقق من الحقول المطلوبة', errors, 400);

    const exists = mockState.users.some(
      (u) => u.email.toLowerCase() === String(email).toLowerCase() && !u.deleted_at
    );
    if (exists) {
      throw buildError('هذا البريد الإلكتروني مسجل مسبقًا', [{ field: 'email', message: 'البريد مستخدم' }], 409);
    }

    const newUser = {
      id: Date.now(),
      name: String(name).trim(),
      email: String(email).trim(),
      password,
      role: 'user',
      phone: phone || '',
      bio: bio || ''
    };
    mockState.users.push(newUser);

    const demoToken = `demo-jwt-${newUser.id}-${Date.now()}`;
    return {
      token: demoToken,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        phone: newUser.phone,
        bio: newUser.bio
      }
    };
  }

  // 4. Auth: Logout
  if (pathname === '/api/auth/logout' && method === 'POST') {
    return { revoked: true, message: 'تم إلغاء الجلسة فورًا' };
  }

  // Protected routes check
  const activeUser = getActiveDemoUser(token) || mockState.users[0];

  // 5. Users: Me (GET / PATCH / DELETE)
  if (pathname === '/api/users/me') {
    if (method === 'GET') {
      return {
        id: activeUser.id,
        name: activeUser.name,
        email: activeUser.email,
        role: activeUser.role,
        phone: activeUser.phone,
        bio: activeUser.bio
      };
    }
    if (method === 'PATCH') {
      if (body?.name) activeUser.name = String(body.name).trim();
      if (body?.phone !== undefined) activeUser.phone = String(body.phone).trim();
      if (body?.bio !== undefined) activeUser.bio = String(body.bio).trim();
      return {
        id: activeUser.id,
        name: activeUser.name,
        email: activeUser.email,
        role: activeUser.role,
        phone: activeUser.phone,
        bio: activeUser.bio
      };
    }
    if (method === 'DELETE') {
      const pw = body?.password;
      if (!pw || activeUser.password !== pw) {
        throw buildError(
          'يجب تأكيد كلمة المرور الصحيحة قبل حذف الحساب منطقيًا.',
          [{ field: 'password', message: 'كلمة المرور غير متطابقة' }],
          400
        );
      }
      // Logical delete: hide personal data & anonymize booking comments
      activeUser.deleted_at = new Date().toISOString();
      activeUser.name = 'مستخدم محذوف';
      activeUser.email = `deleted_${activeUser.id}@anonymized.local`;
      activeUser.phone = '';
      activeUser.bio = '';
      mockState.bookings.forEach((b) => {
        if (b.user_id === activeUser.id) {
          b.notes = '';
          if (b.review) b.review.comment = 'تم إخفاء التعليق بعد حذف الحساب';
        }
      });
      return { deleted: true, logical: true };
    }
  }

  // 6. Services: List & Create
  if (pathname === '/api/services') {
    if (method === 'GET') {
      const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const category = (urlObj.searchParams.get('category') || '').trim();
      const filtered = mockState.services.filter((s) => {
        const matchesCat = !category || category === 'الكل' || s.category === category;
        const matchesQuery =
          !q ||
          s.title.toLowerCase().includes(q) ||
          s.provider_name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q);
        return matchesCat && matchesQuery;
      });
      return filtered;
    }
    if (method === 'POST') {
      const newService = {
        id: Date.now(),
        title: body.title,
        category: body.category || 'العلاج الطبيعي',
        provider_id: activeUser.id,
        provider_name: body.provider_name || activeUser.name,
        duration_minutes: Number(body.duration_minutes) || 60,
        price: Number(body.price) || 150,
        rating_avg: 5.0,
        reviews_count: 0,
        description: body.description || '',
        availability: body.availability || [{ day_of_week: 0, start_time: '09:00', end_time: '17:00' }]
      };
      mockState.services.unshift(newService);
      return newService;
    }
  }

  // 6b. Locations, Providers & Public Reviews
  if (pathname === '/api/locations/governorates' && method === 'GET') {
    return mockState.governorates || [];
  }

  if (pathname === '/api/providers' && method === 'GET') {
    const items = mockState.providers || [];
    return { items, pagination: { page: 1, limit: 50, total: items.length, pages: 1 } };
  }

  const providerDetailMatch = pathname.match(/^\/api\/providers\/(\d+)$/);
  if (providerDetailMatch && method === 'GET') {
    const id = Number(providerDetailMatch[1]);
    const provider = (mockState.providers || []).find((p) => p.id === id);
    if (!provider) throw buildError('مقدم الخدمة غير موجود', [], 404);
    const providerServices = mockState.services.filter((s) => s.provider_id === id);
    const availability = (providerServices[0]?.availability || []).map((a) => ({
      weekday: a.day_of_week,
      start_time: `${a.start_time}:00`,
      end_time: `${a.end_time}:00`
    }));
    return {
      ...provider,
      services: providerServices.map((s) => ({
        service_id: s.id,
        name: s.title,
        category: s.category,
        description: s.description,
        duration_minutes: s.duration_minutes,
        price: s.price
      })),
      availability
    };
  }

  const providerReviewsMatch = pathname.match(/^\/api\/reviews\/provider\/(\d+)$/);
  if (providerReviewsMatch && method === 'GET') {
    const providerId = Number(providerReviewsMatch[1]);
    const items = (mockState.reviews || []).filter((r) => r.provider_id === providerId);
    const avg = items.length
      ? items.reduce((sum, r) => sum + Number(r.rating), 0) / items.length
      : 0;
    return {
      items,
      pagination: { page: 1, limit: 20, total: items.length, pages: 1 },
      averageRating: Number(avg.toFixed(2)),
      reviewCount: items.length
    };
  }

  // 7. Bookings: List & Create
  if (pathname === '/api/bookings') {
    if (method === 'GET') {
      if (activeUser.role === 'admin') return mockState.bookings;
      return mockState.bookings.filter((b) => b.user_id === activeUser.id);
    }
    if (method === 'POST') {
      const { service_id, start_at, notes } = body || {};
      const service = mockState.services.find((s) => Number(s.id) === Number(service_id));
      if (!service) {
        throw buildError('الخدمة المحددة غير موجودة', [{ field: 'service_id', message: 'خدمة غير صالحة' }], 404);
      }
      if (!start_at || !String(start_at).endsWith('Z')) {
        throw buildError(
          'يجب إرسال start_at بصيغة ISO 8601 UTC منتهية بـ Z (مثال: 2027-01-05T10:00:00Z)',
          [{ field: 'start_at', message: 'صيغة UTC مطلوبة' }],
          400
        );
      }

      const startMs = new Date(start_at).getTime();
      if (Number.isNaN(startMs)) {
        throw buildError('تاريخ البداية غير صالح', [], 400);
      }
      const endMs = startMs + Number(service.duration_minutes) * 60000;
      const end_at = new Date(endMs).toISOString().replace('.000Z', 'Z');

      // Provider overlap check (adjacent intervals [A_start, A_end) and [A_end, B_end) are allowed)
      const hasOverlap = mockState.bookings.some((b) => {
        if (b.status === 'cancelled') return false;
        if (b.provider_id !== service.provider_id) return false;
        const bStart = new Date(b.start_at).getTime();
        const bEnd = new Date(b.end_at).getTime();
        return startMs < bEnd && endMs > bStart;
      });

      if (hasOverlap) {
        throw buildError(
          'الفترة الزمنية متداخلة مع حجز قائم لمقدم الخدمة نفسه (الفترات المتجاورة فقط مسموحة).',
          [{ field: 'start_at', message: 'تعارض في المواعيد' }],
          409
        );
      }

      const newBooking = {
        id: Date.now(),
        service_id: service.id,
        service_title: service.title,
        provider_id: service.provider_id,
        provider_name: service.provider_name,
        user_id: activeUser.id,
        start_at,
        end_at,
        duration_minutes: service.duration_minutes,
        price_at_booking: service.price,
        status: 'confirmed',
        notes: notes || '',
        review: null
      };
      mockState.bookings.unshift(newBooking);

      mockState.notifications.unshift({
        id: Date.now() + 1,
        title: 'تم إنشاء حجز جديد',
        body: `تم حجز "${service.title}" وبداية الموعد (${start_at}).`,
        created_at: new Date().toISOString(),
        read: false,
        type: 'booking'
      });

      return newBooking;
    }
  }

  // 8. Booking Cancel & Review
  const cancelMatch = pathname.match(/^\/api\/bookings\/(\d+)\/cancel$/);
  if (cancelMatch && method === 'PATCH') {
    const id = Number(cancelMatch[1]);
    const booking = mockState.bookings.find((b) => b.id === id);
    if (!booking) throw buildError('الحجز غير موجود', [], 404);
    booking.status = 'cancelled';
    return booking;
  }

  const reviewMatch = pathname.match(/^\/api\/bookings\/(\d+)\/review$/);
  if (reviewMatch && method === 'POST') {
    const id = Number(reviewMatch[1]);
    const booking = mockState.bookings.find((b) => b.id === id);
    if (!booking) throw buildError('الحجز غير موجود', [], 404);
    if (booking.status !== 'completed') {
      throw buildError('يمكن إضافة التقييم فقط بعد إتمام الحجز.', [], 400);
    }
    if (booking.review) {
      throw buildError('تم تسجيل تقييم مسبق لهذا الحجز؛ يُسمح بتقييم واحد فقط لكل حجز.', [], 409);
    }
    const rating = Number(body?.rating);
    if (!rating || rating < 1 || rating > 5) {
      throw buildError('التقييم يجب أن يكون بين 1 و 5', [{ field: 'rating', message: 'من 1 إلى 5' }], 400);
    }
    booking.review = {
      rating,
      comment: String(body?.comment || '').trim()
    };
    return booking;
  }

  // 9. Certificates: List, Upload (multipart/form-data field: certificates), Delete
  if (pathname === '/api/certificates') {
    if (method === 'GET') {
      if (activeUser.role === 'admin') return mockState.certificates;
      return mockState.certificates.filter((c) => c.owner_id === activeUser.id);
    }
    if (method === 'POST') {
      let fileName = 'certificate.pdf';
      let fileSize = 184320;
      let certTitle = 'شهادة مرفوعة';

      if (isFormData && body instanceof FormData) {
        const titleVal = body.get('title');
        if (titleVal) certTitle = String(titleVal);
        const fileEntry = body.get('certificates');
        if (fileEntry && typeof fileEntry === 'object' && 'name' in fileEntry) {
          fileName = fileEntry.name || fileName;
          fileSize = fileEntry.size || fileSize;
          if (!/\.(pdf|jpe?g|png)$/i.test(fileName)) {
            throw buildError(
              'يُسمح فقط برفع ملفات PDF أو صور JPG/PNG للشهادات.',
              [{ field: 'certificates', message: 'يجب أن يكون الملف بصيغة PDF أو JPG أو PNG' }],
              400
            );
          }
        }
      }

      const certId = Date.now();
      const safeSlug = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const created = {
        id: certId,
        title: certTitle,
        file_name: fileName,
        file_size_bytes: fileSize,
        owner_id: activeUser.id,
        owner_name: activeUser.name,
        uploaded_at: new Date().toISOString(),
        url: `/uploads/certificates/${certId}-${safeSlug}`,
        expires_in_seconds: 300
      };
      mockState.certificates.unshift(created);
      return created;
    }
  }

  const certDeleteMatch = pathname.match(/^\/api\/certificates\/(\d+)$/);
  if (certDeleteMatch && method === 'DELETE') {
    const id = Number(certDeleteMatch[1]);
    const idx = mockState.certificates.findIndex((c) => c.id === id);
    if (idx === -1) throw buildError('الشهادة غير موجودة', [], 404);
    mockState.certificates.splice(idx, 1);
    return { deleted: true, id };
  }

  // 10. Notifications
  if (pathname === '/api/notifications' && method === 'GET') {
    return mockState.notifications;
  }

  const notifReadMatch = pathname.match(/^\/api\/notifications\/(\d+)\/read$/);
  if (notifReadMatch && method === 'PATCH') {
    const id = Number(notifReadMatch[1]);
    const n = mockState.notifications.find((item) => item.id === id);
    if (!n) throw buildError('الإشعار غير موجود', [], 404);
    n.read = true;
    return n;
  }

  if (pathname === '/api/notifications/read-all' && method === 'PATCH') {
    mockState.notifications.forEach((n) => {
      n.read = true;
    });
    return { updated: true };
  }

  // 11. Admin stats & users overview
  if (pathname === '/api/admin/overview' && method === 'GET') {
    if (activeUser.role !== 'admin') {
      throw buildError('هذا المسار مخصص للمسؤول فقط (Admin).', [], 403);
    }
    return {
      users_count: mockState.users.filter((u) => !u.deleted_at).length,
      services_count: mockState.services.length,
      bookings_count: mockState.bookings.length,
      certificates_count: mockState.certificates.length,
      users: mockState.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        deleted_at: u.deleted_at || null
      }))
    };
  }

  throw buildError(`المسار ${method} ${pathname} غير معرف`, [], 404);
}
