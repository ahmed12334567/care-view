import React, { useState, useEffect } from 'react';
import { X, Star, MessageSquareQuote, AlertCircle } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatUtcToLocal } from '../utils/datetime';

export default function ReviewsModal({ target, onClose }) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [reviewsData, setReviewsData] = useState({
    items: [],
    total: 0,
    averageRating: 0
  });

  useEffect(() => {
    if (!target?.providerId) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    apiRequest(`/api/reviews/provider/${target.providerId}?limit=20`)
      .then(({ data }) => {
        if (cancelled) return;
        setReviewsData({
          items: Array.isArray(data?.items) ? data.items : [],
          total: Number(data?.pagination?.total ?? data?.items?.length ?? 0),
          averageRating: Number(data?.averageRating || 0)
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err.message || 'تعذر جلب التقييمات.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
          <div>
            <span className="inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              تقييمات العملاء
            </span>
            <h3 className="mt-1 text-lg font-extrabold text-slate-900">
              {target.providerName || 'مقدم الخدمة'}
            </h3>
            {target.serviceTitle && (
              <p className="text-xs text-slate-500">{target.serviceTitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          <div className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              <span className="text-lg font-extrabold text-slate-900">
                {reviewsData.total > 0 ? reviewsData.averageRating.toFixed(1) : '—'}
              </span>
              <span className="text-xs font-semibold text-slate-500">من 5</span>
            </div>
            <span className="text-xs font-bold text-amber-800">
              إجمالي التقييمات: {reviewsData.total}
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : errorMsg ? (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          ) : reviewsData.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
              <MessageSquareQuote className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-xs font-bold text-slate-600">
                لا توجد تقييمات مسجلة لهذا المقدم بعد.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviewsData.items.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      {rev.customer_name || 'عميل'}
                    </span>
                    <div className="flex items-center gap-1 rounded-lg bg-amber-100/80 px-2 py-0.5 text-xs font-bold text-amber-800">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>{rev.rating}</span>
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-700">
                      {rev.comment}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-slate-400">
                    {formatUtcToLocal(rev.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
