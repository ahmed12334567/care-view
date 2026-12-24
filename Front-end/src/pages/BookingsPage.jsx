import React, { useState, useMemo } from 'react';
import {
  CalendarCheck2,
  Clock,
  Star,
  XCircle,
  CheckCircle2,
  MessageSquarePlus,
  Globe
} from 'lucide-react';
import { formatUtcToLocal, formatCurrency } from '../utils/datetime';

const STATUS_BADGES = {
  confirmed: { label: 'مؤكد / قادم', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
  pending: { label: 'قيد الانتظار', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  completed: { label: 'مكتمل', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelled: { label: 'ملغي', cls: 'bg-rose-50 text-rose-700 border-rose-200' }
};

export default function BookingsPage({
  bookings,
  loading,
  onCancelBooking,
  onSubmitReview
}) {
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'upcoming' | 'completed' | 'cancelled'
  const [reviewingBookingId, setReviewingBookingId] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (filterTab === 'all') return true;
      if (filterTab === 'upcoming') return b.status === 'confirmed' || b.status === 'pending';
      if (filterTab === 'completed') return b.status === 'completed';
      if (filterTab === 'cancelled') return b.status === 'cancelled';
      return true;
    });
  }, [bookings, filterTab]);

  const handleCancel = async (bookingId) => {
    setActionError('');
    setBusyId(bookingId);
    try {
      await onCancelBooking(bookingId);
    } catch (err) {
      setActionError(err.message || 'تعذر إلغاء الحجز.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewSubmit = async (e, bookingId) => {
    e.preventDefault();
    setActionError('');
    setBusyId(bookingId);
    try {
      await onSubmitReview(bookingId, { rating: Number(rating), comment: comment.trim() });
      setReviewingBookingId(null);
      setRating(5);
      setComment('');
    } catch (err) {
      setActionError(err.message || 'تعذر إرسال التقييم.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs = [
    { id: 'all', label: 'الكل' },
    { id: 'upcoming', label: 'القادمة' },
    { id: 'completed', label: 'المكتملة' },
    { id: 'cancelled', label: 'الملغاة' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">حجوزاتي</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Globe className="h-3.5 w-3.5 text-teal-600" />
            <span>يتم تحويل مواعيد UTC القادمة من الخادم تلقائيًا إلى منطقتك الزمنية المحلية.</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTab(t.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                filterTab === t.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {actionError}
        </div>
      )}

      {loading && bookings.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarCheck2 className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">لا توجد حجوزات في هذا القسم</h3>
          <p className="mt-1 text-xs text-slate-500">يمكنك حجز خدمة جديدة من تبويب الخدمات.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const badge = STATUS_BADGES[booking.status] || {
              label: booking.status,
              cls: 'bg-slate-100 text-slate-700 border-slate-200'
            };
            const canCancel = booking.status === 'confirmed' || booking.status === 'pending';
            const canReview = booking.status === 'completed' && !booking.review;

            return (
              <div
                key={booking.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:border-slate-300"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-mono text-xs text-slate-400">#{booking.id}</span>
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      {booking.service_title || `خدمة #${booking.service_id}`}
                    </h3>
                    <p className="text-xs text-slate-500">
                      مقدم الخدمة: <span className="font-semibold text-slate-700">{booking.provider_name}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2">
                      <span className="block text-[11px] text-slate-400">الموعد المحلي</span>
                      <span className="font-bold text-slate-900">
                        {formatUtcToLocal(booking.start_at)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] text-slate-400">
                        UTC: {booking.start_at}
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 px-3.5 py-2">
                      <span className="block text-[11px] text-slate-400">المدة والسعر</span>
                      <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                        <Clock className="h-3.5 w-3.5 text-teal-600" />
                        {booking.duration_minutes} د • {formatCurrency(booking.price_at_booking)}
                      </span>
                    </div>
                  </div>
                </div>

                {booking.notes && (
                  <p className="mt-3 rounded-xl bg-slate-50/80 px-3.5 py-2 text-xs text-slate-600">
                    <span className="font-bold text-slate-700">ملاحظات:</span> {booking.notes}
                  </p>
                )}

                {/* Existing Review */}
                {booking.review && (
                  <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 text-xs">
                    <div>
                      <div className="flex items-center gap-1 font-bold text-amber-900">
                        <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                        <span>تقييمك: {booking.review.rating} / 5</span>
                      </div>
                      {booking.review.comment && (
                        <p className="mt-1 text-amber-950/80">{booking.review.comment}</p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> تقييم واحد مسجل
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  {canCancel && (
                    <button
                      type="button"
                      disabled={busyId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      <span>{busyId === booking.id ? 'جاري الإلغاء...' : 'إلغاء الحجز'}</span>
                    </button>
                  )}

                  {canReview && reviewingBookingId !== booking.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewingBookingId(booking.id);
                        setRating(5);
                        setComment('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-600"
                    >
                      <MessageSquarePlus className="h-4 w-4" />
                      <span>تقييم الخدمة (مرة واحدة)</span>
                    </button>
                  )}
                </div>

                {/* Review Form */}
                {reviewingBookingId === booking.id && (
                  <form
                    onSubmit={(e) => handleReviewSubmit(e, booking.id)}
                    className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-800">اختر التقييم (من 1 إلى 5):</label>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setRating(starVal)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                              rating >= starVal
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white text-slate-400 border border-slate-200'
                            }`}
                          >
                            {starVal} ★
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="اكتب تعليقك حول جودة الخدمة..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-amber-500 focus:outline-none"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewingBookingId(null)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={busyId === booking.id}
                        className="rounded-xl bg-teal-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
                      >
                        {busyId === booking.id ? 'جاري الإرسال...' : 'إرسال التقييم'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
