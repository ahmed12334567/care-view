import React, { useState } from 'react';
import { ShieldCheck, PlusCircle, Users, Layers, Calendar, FileBadge2 } from 'lucide-react';

export default function AdminPage({ services, bookings, certificates, onCreateService }) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('العلاج الطبيعي');
  const [providerName, setProviderName] = useState('د. عمر الزهراني');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [price, setPrice] = useState(200);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const handleAddService = async (e) => {
    e.preventDefault();
    setMsg('');
    setSubmitting(true);
    try {
      await onCreateService({
        title: title.trim(),
        category,
        provider_name: providerName.trim(),
        duration_minutes: Number(durationMinutes),
        price: Number(price),
        description: description.trim(),
        availability: [{ day_of_week: 0, start_time: '09:00', end_time: '17:00' }]
      });
      setTitle('');
      setDescription('');
      setMsg('تمت إضافة الخدمة الجديدة بنجاح.');
    } catch (err) {
      setMsg(err.message || 'تعذر إضافة الخدمة.');
    } finally {
      setSubmitting(false);
    }
  };

  const stats = [
    { label: 'الخدمات النشطة', value: services.length, icon: Layers },
    { label: 'إجمالي الحجوزات', value: bookings.length, icon: Calendar },
    { label: 'الشهادات المرفوعة', value: certificates.length, icon: FileBadge2 },
    { label: 'صلاحية الجلسة', value: 'ADMIN', icon: Users }
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">لوحة المسؤول</h1>
          <p className="text-xs text-slate-500">متابعة إحصائيات المنصة وإضافة خدمات جديدة.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-bold text-slate-500">{st.label}</span>
                <Icon className="h-4 w-4 text-teal-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">{st.value}</p>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleAddService}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
      >
        <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <PlusCircle className="h-5 w-5 text-teal-600" />
          <span>إضافة خدمة رعاية جديدة</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">اسم الخدمة</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: جلسة متابعة تنفسية منزلية"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">التصنيف</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold focus:border-teal-500 focus:outline-none"
            >
              <option value="العلاج الطبيعي">العلاج الطبيعي</option>
              <option value="التغذية العلاجية">التغذية العلاجية</option>
              <option value="الرعاية التمريضية">الرعاية التمريضية</option>
              <option value="الإرشاد النفسي">الإرشاد النفسي</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">مقدم الخدمة</label>
            <input
              type="text"
              required
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">المدة (دقيقة)</label>
              <input
                type="number"
                min={15}
                max={240}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">السعر</label>
              <input
                type="number"
                min={0}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">وصف الخدمة</label>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="اشرح تفاصيل الخدمة بإيجاز..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-500 focus:outline-none"
          />
        </div>

        {msg && <p className="text-xs font-bold text-teal-700">{msg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting ? 'جاري الإضافة...' : 'نشر الخدمة'}
          </button>
        </div>
      </form>
    </div>
  );
}
