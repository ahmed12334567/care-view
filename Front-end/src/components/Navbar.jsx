import React from 'react';
import {
  LayoutGrid,
  CalendarCheck2,
  FileBadge2,
  Bell,
  UserCircle2,
  ShieldCheck,
  LogOut,
  LogIn,
  Wifi,
  WifiOff,
  Users
} from 'lucide-react';

export default function Navbar({
  activeTab,
  setActiveTab,
  user,
  unreadCount,
  healthStatus,
  onLogout
}) {
  const navItems = [
    { id: 'services', label: 'الخدمات', icon: LayoutGrid },
    { id: 'providers', label: 'مقدمو الخدمة', icon: Users },
    { id: 'bookings', label: 'الحجوزات', icon: CalendarCheck2 },
    { id: 'certificates', label: 'الشهادات', icon: FileBadge2 },
    { id: 'notifications', label: 'الإشعارات', icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'الملف الشخصي', icon: UserCircle2 }
  ];

  if (user?.role === 'admin') {
    navItems.push({ id: 'admin', label: 'لوحة المسؤول', icon: ShieldCheck });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand + Live/Demo Status */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('services')}
            className="flex items-center gap-2.5 text-right focus:outline-none"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm shadow-teal-600/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-slate-900">عرض الرعاية</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                  Care View
                </span>
              </div>
              <p className="text-[11px] text-slate-500">منصة الحجز والخدمات والشهادات</p>
            </div>
          </button>

          <span
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold md:inline-flex ${
              healthStatus.online
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
            title="حالة الاتصال بـ /api/health"
          >
            {healthStatus.online ? (
              <Wifi className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-amber-600" />
            )}
            {healthStatus.statusText}
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-1 pt-1 lg:order-2 lg:w-auto lg:overflow-visible lg:pb-0 lg:pt-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm shadow-teal-600/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span
                    className={`mr-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                      active ? 'bg-white text-teal-700' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Auth Action */}
        <div className="order-2 flex items-center gap-2 lg:order-3">
          {user ? (
            <>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-bold text-slate-800">{user.name}</p>
                <p className="text-[11px] text-slate-500">
                  {user.role === 'admin' ? 'مسؤول النظام' : 'حساب مستخدم'}
                </p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                <span>تسجيل الخروج</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('auth')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              <LogIn className="h-4 w-4" />
              <span>دخول / تسجيل</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
