import React, { useState, useMemo, useEffect } from 'react';
import { X, Calendar, Clock, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import { toUtcIsoZeroSeconds, formatCurrency, WEEKDAY_NAMES_AR } from '../utils/datetime';

export default function BookingModal({ service, onClose, onConfirmBooking }) {
  const tomorrow = useMemo(() => {
    const d = new Date(Date.now() + 86400000);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  const [dateStr, setDateStr] = useState(tomorrow);
  const [timeStr, setTimeStr] = useState('10:00');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!service) return;
    setDateStr(tomorrow);
    setTimeStr('10:00');
    setAddress('');
    setNotes('');
    setErrorMsg('');
    setSubmitting(false);
  }, [service, tomorrow]);

  const availabilitySummary = useMemo(() => {
    if (!Array.isArray(service?.availability) || service.availability.length === 0) {
      return { allWeekSame: false, slots: [] };
    }
    const slots = service.availability;
    if (slots.length === 7) {
      const firstRange = `${slots[0].start_time} - ${slots[0].end_time}`;
      const days = new Set(slots.map((s) => Number(s.day_of_week)));
      const allDaysPresent = [0, 1, 2, 3, 4, 5, 6].every((d) => days.has(d));
      const sameTimes = slots.every((s) => `${s.start_time} - ${s.end_time}` === firstRange);
      if (allDaysPresent && sameTimes) {
        return { allWeekSame: true, range: firstRange, slots };
      }
    }
    return { allWeekSame: false, slots };
  }, [service]);

  if (!service) return null;

  const utcPreview = toUtcIsoZeroSeconds(dateStr, timeStr);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!utcPreview) {
      setErrorMsg('يرجى اختيار التاريخ والوقت بشكل صحيح.');
      return;
    }

    const trimmedAddress = address.trim();
    if (trimmedAddress && trimmedAddress.length < 3) {
      setErrorMsg('يرجى إدخال عنوان واضح (3 أحرف على الأقل) أو تركه فارغًا.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        service_id: service.id,
        start_at: utcPreview,
        notes: notes.trim()
      };
      if (service.selected_provider_id) {
        payload.provider_id = service.selected_provider_id;
      }
      if (trimmedAddress) {
        payload.address = trimmedAddress;
      }
      await onConfirmBooking(payload);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'تعذر إتمام الحجز.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
          <div className="min-w-0">
            <span className="inline-block rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
              {service.category}
            </span>
            <h3 className="mt-1 truncate text-lg font-extrabold text-slate-900">{service.title}</h3>
            <p className="truncate text-xs text-slate-500">مقدم الخدمة: {service.provider_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="booking-modal-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4"
        >
          {/* Duration & Price summary */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-teal-600" />
              <div>
                <p className="text-slate-500">مدة الخدمة (من الخادم)</p>
                <p className="font-bold text-slate-900">{service.duration_minutes} دقيقة</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-teal-600" />
              <div>
                <p className="text-slate-500">السعر المعتمد</p>
                <p className="font-bold text-slate-900">{formatCurrency(service.price)}</p>
              </div>
            </div>
          </div>

          {/* Weekly Availability Preview */}
          {availabilitySummary.slots.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-700">
                أوقات التوفر الأسبوعية بتوقيت UTC:
              </p>
              {availabilitySummary.allWeekSame ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                  <span>كل أيام الأسبوع (الأحد – السبت):</span>
                  <span dir="ltr" className="font-mono font-bold text-teal-700">
                    {availabilitySummary.range}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {availabilitySummary.slots.map((slot, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      {WEEKDAY_NAMES_AR[slot.day_of_week] ?? `يوم ${slot.day_of_week}`}:{' '}
                      <span dir="ltr" className="inline-block font-mono">
                        {slot.start_time} - {slot.end_time}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Date & Time Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-teal-600" />
                تاريخ الموعد (بتوقيتك المحلي)
              </label>
              <input
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-teal-600" />
                وقت البدء (بتوقيتك المحلي)
              </label>
              <input
                type="time"
                required
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          </div>

          {/* UTC Zero-Seconds Payload Preview */}
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-teal-900">القيمة المرسلة للـ Backend (UTC Z):</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> ثوانٍ صفرية
              </span>
            </div>
            <p dir="ltr" className="mt-1 rounded bg-white/90 px-2.5 py-1 text-left font-mono text-xs text-teal-900">
              {utcPreview || '—'}
            </p>
          </div>

          {/* Optional Address */}
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">عنوان الزيارة (اختياري)</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="مثال: القاهرة - مدينة نصر - شارع عباس العقاد"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          {/* Optional Notes */}
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">ملاحظات إضافية (اختياري)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="اكتب أي ملاحظات مهمة لمقدم الخدمة..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Sticky Footer Actions */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            form="booking-modal-form"
            disabled={submitting}
            className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white shadow-sm shadow-teal-600/25 transition hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? 'جاري التحقق والحجز...' : 'تأكيد الحجز الآن'}
          </button>
        </div>
      </div>
    </div>
  );
}
