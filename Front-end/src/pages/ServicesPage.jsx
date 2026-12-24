import React, { useState, useMemo } from 'react';
import {
  Search,
  Clock,
  Star,
  CalendarPlus,
  RefreshCw,
  Stethoscope,
  Sparkles,
  MapPin,
  MessageSquareText
} from 'lucide-react';
import { formatCurrency, WEEKDAY_NAMES_AR } from '../utils/datetime';

export default function ServicesPage({
  services,
  governorates = [],
  loading,
  onRefresh,
  onSelectServiceForBooking,
  onOpenReviews
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [selectedGovernorate, setSelectedGovernorate] = useState('الكل');

  const categories = useMemo(() => {
    const set = new Set(['الكل']);
    services.forEach((s) => {
      if (s.category) set.add(s.category);
    });
    return Array.from(set);
  }, [services]);

  const governorateOptions = useMemo(() => {
    const set = new Set(['الكل']);
    governorates.forEach((g) => {
      if (g.name) set.add(g.name);
    });
    services.forEach((s) => {
      if (s.governorate_name) set.add(s.governorate_name);
    });
    return Array.from(set);
  }, [governorates, services]);

  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      const catMatch = selectedCategory === 'الكل' || s.category === selectedCategory;
      const govMatch =
        selectedGovernorate === 'الكل' || s.governorate_name === selectedGovernorate;
      const q = searchQuery.trim().toLowerCase();
      const qMatch =
        !q ||
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.provider_name || '').toLowerCase().includes(q) ||
        String(s.governorate_name || '').toLowerCase().includes(q) ||
        String(s.district_name || '').toLowerCase().includes(q) ||
        String(s.description || '').toLowerCase().includes(q);
      return catMatch && govMatch && qMatch;
    });
  }, [services, selectedCategory, selectedGovernorate, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-teal-900/10 bg-gradient-to-l from-teal-800 via-teal-700 to-slate-900 px-6 py-8 text-white shadow-sm sm:px-8">
        <div className="max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-teal-100 backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5" />
            <span>متوافق مع واجهات REST وJWT في Care View</span>
          </div>
          <h1 className="text-2xl font-extrabold leading-snug sm:text-3xl">
            احجز خدمات الرعاية المتخصصة بسهولة وأمان
          </h1>
          <p className="text-sm leading-relaxed text-teal-50/90">
            تصفح الخدمات المعتمدة، تحقق من التوفر الأسبوعي، واحجز موعدك مع تحويل تلقائي للمواعيد بين
            التوقيت المحلي و<span className="font-mono font-semibold">UTC (Z)</span> ومنع تداخل الفترات.
          </p>
        </div>
      </section>

      {/* Search & Category Filter Bar */}
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الخدمة، مقدم الخدمة، أو التخصص..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-10 pl-4 text-sm text-slate-900 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {governorateOptions.length > 1 && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <MapPin className="h-3.5 w-3.5 text-teal-600" />
              <select
                value={selectedGovernorate}
                onChange={(e) => setSelectedGovernorate(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none"
              >
                {governorateOptions.map((gov) => (
                  <option key={gov} value={gov}>
                    {gov === 'الكل' ? 'كل المحافظات' : gov}
                  </option>
                ))}
              </select>
            </div>
          )}

          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="تحديث قائمة الخدمات"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
        </div>
      </section>

      {/* Services Grid */}
      {loading && services.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />
          ))}
        </div>
      ) : filteredServices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Stethoscope className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">لا توجد خدمات مطابقة للبحث</h3>
          <p className="mt-1 text-xs text-slate-500">جرّب تغيير كلمة البحث أو اختيار تصنيف آخر.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredServices.map((service) => (
            <article
              key={service.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">
                    {service.category || 'خدمة رعاية'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      service.provider_id &&
                      onOpenReviews?.({
                        providerId: service.provider_id,
                        providerName: service.provider_name,
                        serviceTitle: service.title
                      })
                    }
                    className="flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700 transition hover:bg-amber-100"
                    title="عرض تقييمات العملاء"
                  >
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>
                      {Number(service.reviews_count || 0) > 0
                        ? Number(service.rating_avg || 0).toFixed(1)
                        : 'جديد'}
                    </span>
                    <span className="text-[11px] font-normal text-amber-600">
                      ({service.reviews_count || 0})
                    </span>
                  </button>
                </div>

                <h2 className="mt-3 text-lg font-extrabold text-slate-900">{service.title}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-500">
                  <span>
                    مقدم الخدمة: <span className="text-slate-700">{service.provider_name}</span>
                  </span>
                  {service.governorate_name && (
                    <span className="inline-flex items-center gap-1 text-teal-700">
                      <MapPin className="h-3 w-3" />
                      <span>
                        {[service.governorate_name, service.district_name].filter(Boolean).join(' - ')}
                      </span>
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{service.description}</p>
                {service.provider_bio && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-500">
                    {service.provider_bio}
                  </p>
                )}

                {Array.isArray(service.availability) && service.availability.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {service.availability.map((a, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600"
                      >
                        {WEEKDAY_NAMES_AR[a.day_of_week] ?? a.day_of_week}{' '}
                        <span className="font-mono">{a.start_time}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <div className="flex items-center gap-4">
                  <div>
                    <span className="block text-[11px] text-slate-400">السعر</span>
                    <span className="text-base font-extrabold text-slate-900">
                      {formatCurrency(service.price)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                    <Clock className="h-3.5 w-3.5 text-teal-600" />
                    <span>{service.duration_minutes} د</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {service.provider_id && onOpenReviews && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReviews({
                          providerId: service.provider_id,
                          providerName: service.provider_name,
                          serviceTitle: service.title
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      <MessageSquareText className="h-3.5 w-3.5 text-amber-500" />
                      <span>التقييمات</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectServiceForBooking(service)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    <span>احجز موعدًا</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
