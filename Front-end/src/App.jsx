import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import BookingModal from './components/BookingModal';
import ReviewsModal from './components/ReviewsModal';
import ServicesPage from './pages/ServicesPage';
import ProvidersPage from './pages/ProvidersPage';
import BookingsPage from './pages/BookingsPage';
import CertificatesPage from './pages/CertificatesPage';
import NotificationsPage from './pages/NotificationsPage';
import AuthPage from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';
import {
  apiRequest,
  checkBackendHealth,
  getAuthToken,
  setAuthToken,
  getStoredUser,
  setStoredUser
} from './api/client';

export default function App() {
  const [activeTab, setActiveTab] = useState('services');
  const [user, setUser] = useState(() => getStoredUser());
  const [healthStatus, setHealthStatus] = useState({
    online: false,
    statusText: 'وضع المعاينة التجريبية (Demo)'
  });

  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [governorates, setGovernorates] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [loadingServices, setLoadingServices] = useState(false);
  const [loadingProviders, setLoadingProviders] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [loadingCerts, setLoadingCerts] = useState(false);

  const [bookingModalService, setBookingModalService] = useState(null);
  const [reviewsModalTarget, setReviewsModalTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((text, type = 'success') => {
    setToast({ id: Date.now(), text, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  // Initial health check
  useEffect(() => {
    checkBackendHealth().then((res) => {
      setHealthStatus({ online: res.online, statusText: res.statusText });
    });
  }, []);

  const fetchServices = useCallback(async () => {
    setLoadingServices(true);
    try {
      const { data } = await apiRequest('/api/services');
      setServices(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message || 'تعذر جلب الخدمات', 'error');
    } finally {
      setLoadingServices(false);
    }
  }, [showToast]);

  const fetchProviders = useCallback(async () => {
    setLoadingProviders(true);
    try {
      const { data } = await apiRequest('/api/providers?limit=50');
      setProviders(Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : []);
    } catch {
      setProviders([]);
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  const fetchGovernorates = useCallback(async () => {
    try {
      const { data } = await apiRequest('/api/locations/governorates');
      setGovernorates(Array.isArray(data) ? data : []);
    } catch {
      setGovernorates([]);
    }
  }, []);

  const fetchBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const { data } = await apiRequest('/api/bookings', { requiresAuth: true });
      setBookings(Array.isArray(data) ? data : []);
    } catch {
      setBookings([]);
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  const fetchCertificates = useCallback(async () => {
    setLoadingCerts(true);
    try {
      const { data } = await apiRequest('/api/certificates', { requiresAuth: true });
      setCertificates(Array.isArray(data) ? data : []);
    } catch {
      setCertificates([]);
    } finally {
      setLoadingCerts(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await apiRequest('/api/notifications', { requiresAuth: true });
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      setNotifications([]);
    }
  }, []);

  // Hydrate user profile if token exists
  useEffect(() => {
    const token = getAuthToken();
    if (token && !user) {
      apiRequest('/api/users/me', { requiresAuth: true })
        .then(({ data }) => {
          setUser(data);
          setStoredUser(data);
        })
        .catch(() => {
          setAuthToken('');
          setStoredUser(null);
        });
    }
  }, [user]);

  useEffect(() => {
    fetchServices();
    fetchProviders();
    fetchGovernorates();
    fetchBookings();
    fetchCertificates();
    fetchNotifications();
  }, [fetchServices, fetchProviders, fetchGovernorates, fetchBookings, fetchCertificates, fetchNotifications, user]);

  // Auth handlers
  const handleLogin = async (credentials) => {
    const { data } = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: credentials
    });
    setAuthToken(data.token);
    setUser(data.user);
    setStoredUser(data.user);
    setActiveTab('services');
    showToast(`مرحبًا ${data.user.name}، تم تسجيل الدخول بنجاح.`);
  };

  const handleRegister = async (payload) => {
    const { data } = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: payload
    });
    setAuthToken(data.token);
    setUser(data.user);
    setStoredUser(data.user);
    setActiveTab('services');
    showToast('تم إنشاء الحساب وتسجيل الدخول بنجاح.');
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', requiresAuth: true });
    } catch {
      // Clear local session even if token already expired
    }
    setAuthToken('');
    setStoredUser(null);
    setUser(null);
    setActiveTab('services');
    showToast('تم تسجيل الخروج وإلغاء الجلسة.');
  };

  // Booking handlers
  const handleSelectServiceForBooking = (service) => {
    if (!user && !getAuthToken()) {
      showToast('سجّل دخولك أولًا (أو استخدم حساب المعاينة) لإتمام الحجز.', 'error');
      setActiveTab('auth');
      return;
    }
    setBookingModalService(service);
  };

  const handleConfirmBooking = async (payload) => {
    await apiRequest('/api/bookings', {
      method: 'POST',
      body: payload,
      requiresAuth: true
    });
    await Promise.all([fetchBookings(), fetchNotifications()]);
    showToast('تم تأكيد الحجز بنجاح.');
    setActiveTab('bookings');
  };

  const handleCancelBooking = async (bookingId) => {
    await apiRequest(`/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      requiresAuth: true
    });
    await fetchBookings();
    showToast('تم إلغاء الحجز.');
  };

  const handleSubmitReview = async (bookingId, reviewPayload) => {
    await apiRequest(`/api/bookings/${bookingId}/review`, {
      method: 'POST',
      body: reviewPayload,
      requiresAuth: true
    });
    await Promise.all([fetchBookings(), fetchServices(), fetchProviders()]);
    showToast('شكرًا لك! تم تسجيل تقييمك للخدمة.');
  };

  // Certificate handlers
  const handleUploadCertificate = async (formData) => {
    await apiRequest('/api/certificates', {
      method: 'POST',
      body: formData,
      isFormData: true,
      requiresAuth: true
    });
    await fetchCertificates();
    showToast('تم رفع الشهادة بنجاح.');
  };

  const handleDeleteCertificate = async (certId) => {
    await apiRequest(`/api/certificates/${certId}`, {
      method: 'DELETE',
      requiresAuth: true
    });
    await fetchCertificates();
    showToast('تم حذف الشهادة.');
  };

  // Notifications handlers
  const handleMarkAsRead = async (id) => {
    await apiRequest(`/api/notifications/${id}/read`, {
      method: 'PATCH',
      requiresAuth: true
    });
    await fetchNotifications();
  };

  const handleMarkAllAsRead = async () => {
    await apiRequest('/api/notifications/read-all', {
      method: 'PATCH',
      requiresAuth: true
    });
    await fetchNotifications();
    showToast('تم تحديد جميع الإشعارات كمقروءة.');
  };

  // Profile & Logical Delete handlers
  const handleUpdateProfile = async (profilePayload) => {
    const { data } = await apiRequest('/api/users/me', {
      method: 'PATCH',
      body: profilePayload,
      requiresAuth: true
    });
    setUser(data);
    setStoredUser(data);
  };

  const handleDeleteAccount = async (password) => {
    await apiRequest('/api/users/me', {
      method: 'DELETE',
      body: { password },
      requiresAuth: true
    });
    setAuthToken('');
    setStoredUser(null);
    setUser(null);
    await fetchBookings();
    setActiveTab('services');
    showToast('تم حذف الحساب منطقيًا وإخفاء البيانات الشخصية.');
  };

  // Admin create service
  const handleCreateService = async (servicePayload) => {
    await apiRequest('/api/services', {
      method: 'POST',
      body: servicePayload,
      requiresAuth: true
    });
    await fetchServices();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        unreadCount={unreadCount}
        healthStatus={healthStatus}
        onLogout={handleLogout}
      />

      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 rounded-2xl border px-4 py-3 text-xs font-extrabold shadow-lg ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-600 text-white'
              : 'border-teal-700 bg-slate-900 text-white'
          }`}
        >
          {toast.text}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">
        {activeTab === 'services' && (
          <ServicesPage
            services={services}
            governorates={governorates}
            loading={loadingServices}
            onRefresh={() => {
              fetchServices();
              fetchGovernorates();
            }}
            onSelectServiceForBooking={handleSelectServiceForBooking}
            onOpenReviews={setReviewsModalTarget}
          />
        )}

        {activeTab === 'providers' && (
          <ProvidersPage
            providers={providers}
            governorates={governorates}
            loading={loadingProviders}
            onRefresh={() => {
              fetchProviders();
              fetchGovernorates();
            }}
            onSelectServiceForBooking={handleSelectServiceForBooking}
            onOpenReviews={setReviewsModalTarget}
          />
        )}

        {activeTab === 'bookings' && (
          <BookingsPage
            bookings={bookings}
            loading={loadingBookings}
            onCancelBooking={handleCancelBooking}
            onSubmitReview={handleSubmitReview}
          />
        )}

        {activeTab === 'certificates' && (
          <CertificatesPage
            certificates={certificates}
            loading={loadingCerts}
            onUploadCertificate={handleUploadCertificate}
            onDeleteCertificate={handleDeleteCertificate}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsPage
            notifications={notifications}
            onMarkAsRead={handleMarkAsRead}
            onMarkAllAsRead={handleMarkAllAsRead}
          />
        )}

        {activeTab === 'auth' && (
          <AuthPage onLogin={handleLogin} onRegister={handleRegister} />
        )}

        {activeTab === 'profile' && (
          <ProfilePage
            user={user}
            onUpdateProfile={handleUpdateProfile}
            onDeleteAccount={handleDeleteAccount}
            onHealthRecheck={(h) =>
              setHealthStatus({ online: h.online, statusText: h.statusText })
            }
          />
        )}

        {activeTab === 'admin' && user?.role === 'admin' && (
          <AdminPage
            services={services}
            bookings={bookings}
            certificates={certificates}
            onCreateService={handleCreateService}
          />
        )}
      </main>

      <BookingModal
        service={bookingModalService}
        onClose={() => setBookingModalService(null)}
        onConfirmBooking={handleConfirmBooking}
      />

      <ReviewsModal
        target={reviewsModalTarget}
        onClose={() => setReviewsModalTarget(null)}
      />
    </div>
  );
}
