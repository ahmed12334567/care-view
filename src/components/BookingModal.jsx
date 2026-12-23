import React, { useState, useMemo } from 'react';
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
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!service) return null;

  const utcPreview = toUtcIsoZeroSeconds(dateStr, timeStr);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!utcPreview) {
      setErrorMsg('يرجى اختيار التاريخ والوقت بشكل صحيح.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirmBooking({
        service_id: service.id,
        start_at: utcPreview,
        notes: notes.trim()
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'تعذر إتمام الحجز.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div>
            <span className="inline-block rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
              {service.category}
            </span>
            <h3 className="mt-1 text-lg font-extrabold text-slate-900">{service.title}</h3>
            <p className="text-xs text-slate-500">مقدم الخدمة: {service.provider_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Duration & Price summary */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-teal-600" />
              <div>
                <p className="text-slate-500">مدة الخدمة (من الخادم)</p>
                <p className="font-bold text-slate-900">{service.duration_minutes} دقيقة</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              <div>
                <p className="text-slate-500">السعر المعتمد</p>
                <p className="font-bold text-slate-900">{formatCurrency(service.price)}</p>
              </div>
            </div>
          </div>

          {/* Weekly Availability Preview */}
          {Array.isArray(service.availability) && service.availability.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-700">
                أوقات التوفر الأسبوعية (0 = الأحد .. 6 = السبت):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {service.availability.map((slot, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {WEEKDAY_NAMES_AR[slot.day_of_week] ?? `يوم ${slot.day_of_week}`}:{' '}
                    <span className="font-mono">
                      {slot.start_time} - {slot.end_time}
                    </span>
                  </span>
                ))}
              </div>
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
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-teal-900">القيمة المرسلة للـ Backend (UTC Z):</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700">
                <CheckCircle2 className="h-3.5 w-3.5" /> ثوانٍ صفرية
              </span>
            </div>
            <p className="mt-1 rounded bg-white/90 px-2.5 py-1 font-mono text-xs text-teal-900">
              {utcPreview || '—'}
            </p>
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

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm shadow-teal-600/25 transition hover:bg-teal-700 disabled:opacity-50"
            >
              {submitting ? 'جاري التحقق والحجز...' : 'تأكيد الحجز الآن'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
