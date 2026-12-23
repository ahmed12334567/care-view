import React, { useState, useEffect } from 'react';
import {
  UserCircle2,
  Save,
  ServerCog,
  Trash2,
  ShieldAlert,
  CheckCircle2
} from 'lucide-react';
import {
  getApiBaseUrl,
  setApiBaseUrl,
  getConnectionMode,
  setConnectionMode,
  checkBackendHealth
} from '../api/client';

export default function ProfilePage({
  user,
  onUpdateProfile,
  onDeleteAccount,
  onHealthRecheck
}) {
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [connMode, setConnMode] = useState(getConnectionMode());
  const [serverMsg, setServerMsg] = useState('');

  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setBio(user?.bio || '');
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileNotice('');
    setSavingProfile(true);
    try {
      await onUpdateProfile({ name: name.trim(), phone: phone.trim(), bio: bio.trim() });
      setProfileNotice('تم تحديث البيانات الشخصية بنجاح.');
    } catch (err) {
      setProfileNotice(err.message || 'تعذر تحديث البيانات.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveServerSettings = async (e) => {
    e.preventDefault();
    const clean = setApiBaseUrl(apiUrl);
    setConnectionMode(connMode);
    setApiUrl(clean);
    const health = await checkBackendHealth(clean);
    onHealthRecheck(health);
    setServerMsg(`تم حفظ إعدادات الاتصال (${clean}) — الحالة: ${health.statusText}`);
  };

  const handleLogicalDelete = async (e) => {
    e.preventDefault();
    setDeleteError('');
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword);
    } catch (err) {
      setDeleteError(err.message || 'تعذر حذف الحساب. تحقق من كلمة المرور.');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">الملف الشخصي وإعدادات الاتصال</h1>
        <p className="mt-1 text-xs text-slate-500">
          إدارة بيانات الحساب، إعداد عنوان الـ Backend، والحذف المنطقي للحساب بعد تأكيد كلمة المرور.
        </p>
      </div>

      {/* Backend Connection Card */}
      <form
        onSubmit={handleSaveServerSettings}
        className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <ServerCog className="h-5 w-5 text-teal-600" />
          <span>إعدادات الخادم الخلفي (Backend API)</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-bold text-slate-700">رابط الـ Backend</label>
            <input
              type="url"
              required
              dir="ltr"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="http://localhost:5000"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left font-mono text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">وضع الاتصال</label>
            <select
              value={connMode}
              onChange={(e) => setConnMode(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 focus:border-teal-500 focus:outline-none"
            >
              <option value="auto">تلقائي (Live ثم Demo)</option>
              <option value="live">مباشر فقط (Live Backend)</option>
              <option value="demo">معاينة تجريبية (Demo)</option>
            </select>
          </div>
        </div>

        {serverMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
            <span>{serverMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            حفظ وفحص الاتصال (/api/health)
          </button>
        </div>
      </form>

      {/* Profile Form */}
      {user && (
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <UserCircle2 className="h-5 w-5 text-teal-600" />
              <span>البيانات الشخصية</span>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs text-slate-600">
              {user.email}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">الاسم</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">رقم الجوال</label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left font-mono text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">نبذة تعريفية</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>

          {profileNotice && (
            <p className="text-xs font-bold text-teal-700">{profileNotice}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{savingProfile ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Logical Delete Account Card */}
      {user && (
        <form
          onSubmit={handleLogicalDelete}
          className="space-y-4 rounded-2xl border border-rose-200 bg-rose-50/40 p-6"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold text-rose-800">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            <span>حذف الحساب منطقيًا (Logical Delete)</span>
          </div>
          <p className="text-xs leading-relaxed text-rose-900/80">
            بعد التحقق من كلمة المرور، يتم حذف الحساب منطقيًا وإخفاء البيانات الشخصية وتعليقات سجل
            الحجوزات وإلغاء الوصول فورًا.
          </p>

          <div className="max-w-md">
            <label className="mb-1 block text-xs font-bold text-rose-900">
              أدخل كلمة المرور للتأكيد
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="كلمة المرور الحالية"
              className="w-full rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-left font-mono text-sm focus:border-rose-500 focus:outline-none"
            />
          </div>

          {deleteError && (
            <p className="text-xs font-bold text-rose-700">{deleteError}</p>
          )}

          <button
            type="submit"
            disabled={deletingAccount}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            <span>{deletingAccount ? 'جاري الحذف...' : 'تأكيد الحذف المنطقي للحساب'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
