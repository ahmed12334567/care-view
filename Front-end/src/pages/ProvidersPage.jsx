import React, { useState, useMemo } from 'react';
import {
  Search,
  MapPin,
  Star,
  ShieldCheck,
  CalendarPlus,
  RefreshCw,
  Clock,
  Users,
  MessageSquareText,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatCurrency, WEEKDAY_NAMES_AR } from '../utils/datetime';

export default function ProvidersPage({
  providers,
  governorates,
  loading,
  onRefresh,
  onSelectServiceForBooking,
  onOpenReviews
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGovernorate, setSelectedGovernorate] = useState('الكل');
  const [expandedId, setExpandedId] = useState(null);
  const [detailsById, setDetailsById] = useState({});
  const [loadingDetailId, setLoadingDetailId] = useState(null);

  const governorateOptions = useMemo(() => {
    const names = new Set(['الكل']);
    governorates.forEach((g) => {
      if (g.name) names.add(g.name);
    });
    providers.forEach((p) => {
      if (p.governorate_name) names.add(p.governorate_name);
    });
    return Array.from(names);
  }, [governorates, providers]);

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providers.filter((p) => {
      const govMatch =
        selectedGovernorate === 'الكل' || p.governorate_name === selectedGovernorate;
      const locText = [p.governorate_name, p.district_name, p.village_name]
        .filter(Boolean)
        .join(' ');
      const qMatch =
        !q ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.bio || '').toLowerCase().includes(q) ||
        locText.toLowerCase().includes(q);
      return govMatch && qMatch;
    });
  }, [providers, selectedGovernorate, searchQuery]);

  const handleToggleDetails = async (providerId) => {
    if (expandedId === providerId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(providerId);
    if (detailsById[providerId]) return;

    setLoadingDetailId(providerId);
    try {
      const { data } = await apiRequest(`/api/providers/${providerId}`);
      setDetailsById((prev) => ({ ...prev, [providerId]: data }));
    } catch {
      // Keep card usable even if detail request fails
    } finally {
      setLoadingDetailId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">مقدمو الرعاية المعتمدون</h1>
          <p className="mt-1 text-xs text-slate-500">
            تصفح المتخصصين المعتمدين ومناطق التغطية وتقييمات العملاء واحجز خدمتك مباشرة.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {/* Search & Governorate Filter */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم مقدم الخدمة، التخصص، أو المنطقة..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pr-10 pl-4 text-sm text-slate-900 transition focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-teal-600" />
          <select
            value={selectedGovernorate}
            onChange={(e) => setSelectedGovernorate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 focus:border-teal-500 focus:bg-white focus:outline-none"
          >
            {governorateOptions.map((gov) => (
              <option key={gov} value={gov}>
                {gov === 'الكل' ? 'كل المحافظات' : gov}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading && providers.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : filteredProviders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">لا يوجد مقدمو خدمة مطابقون</h3>
          <p className="mt-1 text-xs text-slate-500">جرّب اختيار محافظة أخرى أو تعديل نص البحث.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredProviders.map((provider) => {
            const isExpanded = expandedId === provider.id;
            const details = detailsById[provider.id];
            const locationParts = [
              provider.governorate_name,
              provider.district_name,
              provider.village_name
            ].filter(Boolean);
            const reviewCount = Number(provider.review_count || 0);
            const avgRating = Number(provider.average_rating || 0);

            return (
              <article
                key={provider.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition hover:border-teal-300 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>معتمد</span>
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onOpenReviews({
                          providerId: provider.id,
                          providerName: provider.name
                        })
                      }
                      className="flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 transition hover:bg-amber-100"
                    >
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span>{reviewCount > 0 ? avgRating.toFixed(1) : 'جديد'}</span>
                      <span className="text-[11px] font-normal text-amber-600">
                        ({reviewCount})
                      </span>
                    </button>
                  </div>

                  <h2 className="mt-3 text-lg font-extrabold text-slate-900">{provider.name}</h2>

                  {locationParts.length > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-teal-700">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span>{locationParts.join(' - ')}</span>
                    </p>
                  )}

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {provider.bio || 'مقدم رعاية صحية منزلية معتمد.'}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenReviews({
                        providerId: provider.id,
                        providerName: provider.name
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    <MessageSquareText className="h-3.5 w-3.5 text-amber-500" />
                    <span>آراء العملاء ({reviewCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleDetails(provider.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700"
                  >
                    <span>{isExpanded ? 'إخفاء الخدمات' : 'عرض الخدمات والحجز'}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    {loadingDetailId === provider.id ? (
                      <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
                    ) : details?.services?.length ? (
                      <>
                        <p className="text-xs font-extrabold text-slate-700">الخدمات المتاحة:</p>
                        <div className="space-y-2">
                          {details.services.map((svc) => {
                            const availability = (details.availability || []).map((a) => ({
                              day_of_week: a.weekday,
                              weekday: a.weekday,
                              start_time: String(a.start_time).slice(0, 5),
                              end_time: String(a.end_time).slice(0, 5)
                            }));
                            return (
                              <div
                                key={svc.service_id}
                                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
                              >
                                <div>
                                  <p className="text-xs font-extrabold text-slate-900">
                                    {svc.name}
                                  </p>
                                  <p className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="h-3 w-3 text-teal-600" />
                                      {svc.duration_minutes} د
                                    </span>
                                    <span>•</span>
                                    <span className="font-bold text-slate-700">
                                      {formatCurrency(svc.price)}
                                    </span>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSelectServiceForBooking({
                                      id: svc.service_id,
                                      title: svc.name,
                                      category: svc.category || 'خدمات الرعاية',
                                      provider_id: provider.id,
                                      selected_provider_id: provider.id,
                                      provider_name: provider.name,
                                      price: svc.price,
                                      duration_minutes: svc.duration_minutes,
                                      availability
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 self-start rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-teal-700 sm:self-auto"
                                >
                                  <CalendarPlus className="h-3.5 w-3.5" />
                                  <span>احجز</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>

                        {Array.isArray(details.availability) && details.availability.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {details.availability.map((a, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                              >
                                {WEEKDAY_NAMES_AR[a.weekday] ?? a.weekday}{' '}
                                <span className="font-mono">
                                  {String(a.start_time).slice(0, 5)}-{String(a.end_time).slice(0, 5)}
                                </span>
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">لا توجد خدمات مضافة لهذا المقدم حاليًا.</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
