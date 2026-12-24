import React from 'react';
import { Bell, CheckCheck, CircleDot } from 'lucide-react';
import { formatUtcToLocal } from '../utils/datetime';

export default function NotificationsPage({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead
}) {
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">الإشعارات</h1>
          <p className="mt-1 text-xs text-slate-500">
            تنبيهات الحجوزات، التقييمات، وحالة الشهادات الموقعة.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-100"
          >
            <CheckCheck className="h-4 w-4" />
            <span>تحديد الكل كمقروء ({unreadCount})</span>
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Bell className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">لا توجد إشعارات حاليًا</h3>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`flex items-start justify-between gap-4 rounded-2xl border p-4 transition ${
                item.read
                  ? 'border-slate-200/80 bg-white'
                  : 'border-teal-200 bg-teal-50/40 shadow-2xs'
              }`}
            >
              <div className="flex items-start gap-3">
                {item.read ? (
                  <Bell className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <CircleDot className="mt-1 h-4 w-4 shrink-0 text-teal-600" />
                )}
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.body}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {formatUtcToLocal(item.created_at)}
                  </p>
                </div>
              </div>

              {!item.read && (
                <button
                  type="button"
                  onClick={() => onMarkAsRead(item.id)}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  تعليم كمقروء
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
