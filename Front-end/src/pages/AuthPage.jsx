import React, { useState } from 'react';
import { LogIn, UserPlus, ShieldCheck, KeyRound, Mail, User, Phone } from 'lucide-react';

export default function AuthPage({ onLogin, onRegister }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('ahmed@careview.local');
  const [password, setPassword] = useState('UserPass@2026');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin({ email: email.trim(), password });
      } else {
        await onRegister({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim()
        });
      }
    } catch (err) {
      setErrorMsg(err.message || 'حدث خطأ أثناء المصادقة.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoAccount = (type) => {
    setMode('login');
    setErrorMsg('');
    if (type === 'admin') {
      setEmail('admin@careview.local');
      setPassword('AdminPass@2026!');
    } else {
      setEmail('ahmed@careview.local');
      setPassword('UserPass@2026');
    }
  };

  return (
    <div className="mx-auto max-w-xl">
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50/70 p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-extrabold transition sm:text-sm ${
              mode === 'login'
                ? 'bg-white text-teal-700 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LogIn className="h-4 w-4" />
            <span>تسجيل الدخول</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
              setEmail('');
              setPassword('');
            }}
            className={`flex items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-extrabold transition sm:text-sm ${
              mode === 'register'
                ? 'bg-white text-teal-700 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            <span>حساب جديد</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 sm:p-8">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {mode === 'login' ? 'مرحبًا بعودتك إلى عرض الرعاية' : 'إنشاء حساب مستخدم جديد'}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {mode === 'login'
                ? 'المصادقة عبر Bearer JWT مع دعم الإلغاء الفوري عند تسجيل الخروج.'
                : 'التسجيل العام ينشئ حساب مستخدم عادي؛ حسابات المسؤول تُنشأ عبر npm run admin:create.'}
            </p>
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <User className="h-3.5 w-3.5 text-teal-600" />
                الاسم الكامل
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: محمد حسن"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          )}

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Mail className="h-3.5 w-3.5 text-teal-600" />
              البريد الإلكتروني
            </label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="person@example.com"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left font-mono text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <KeyRound className="h-3.5 w-3.5 text-teal-600" />
              كلمة المرور
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left font-mono text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Phone className="h-3.5 w-3.5 text-teal-600" />
                رقم الجوال (اختياري)
              </label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+966500000000"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left font-mono text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-teal-600 py-3 text-sm font-extrabold text-white shadow-sm shadow-teal-600/20 transition hover:bg-teal-700 disabled:opacity-50"
          >
            {submitting
              ? 'جاري التنفيذ...'
              : mode === 'login'
              ? 'تسجيل الدخول'
              : 'إنشاء الحساب'}
          </button>

          {/* Quick Demo Credentials */}
          <div className="border-t border-slate-100 pt-4">
            <p className="mb-2 text-[11px] font-bold text-slate-500">
              بيانات تجربة سريعة (في وضع المعاينة Demo):
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('user')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                حساب مستخدم (ahmed@careview.local)
              </button>
              <button
                type="button"
                onClick={() => fillDemoAccount('admin')}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>حساب مسؤول (Admin)</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
