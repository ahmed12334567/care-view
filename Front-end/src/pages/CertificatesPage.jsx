import React, { useState, useEffect, useRef } from 'react';
import {
  FileBadge2,
  UploadCloud,
  ExternalLink,
  Trash2,
  Timer,
  ShieldAlert,
  FileText
} from 'lucide-react';
import { resolveCertificateUrl, formatUtcToLocal } from '../utils/datetime';
import { getApiBaseUrl } from '../api/client';

export default function CertificatesPage({
  certificates,
  loading,
  onUploadCertificate,
  onDeleteCertificate
}) {
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(300);
  const [deletingId, setDeletingId] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 300));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_MIME_TYPES = new Set([
    'application/pdf',
    'application/x-pdf',
    'image/jpeg',
    'image/jpg',
    'image/pjpeg',
    'image/png',
    'image/x-png'
  ]);

  const handleFileChange = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = /\.(pdf|jpe?g|png)$/.test(lowerName);
    const hasAllowedMime = ALLOWED_MIME_TYPES.has(String(file.type || '').toLowerCase());
    if (!hasAllowedExt && !hasAllowedMime) {
      setErrorMsg('يرجى اختيار ملف بصيغة PDF أو صورة (JPG / PNG) فقط.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg('حجم الملف يجب ألا يتجاوز 5 ميجابايت.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    if (!title) {
      setTitle(file.name.replace(/\.(pdf|jpe?g|png)$/i, ''));
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!selectedFile) {
      setErrorMsg('يرجى اختيار ملف الشهادة (PDF أو صورة) أولًا.');
      return;
    }

    // IMPORTANT: multipart/form-data with field name 'certificates'.
    // Do NOT manually set Content-Type so browser/Fetch sets boundary automatically.
    const formData = new FormData();
    formData.append('certificates', selectedFile);
    if (title.trim()) {
      formData.append('title', title.trim());
    }

    setUploading(true);
    try {
      await onUploadCertificate(formData);
      setSelectedFile(null);
      setTitle('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setRemainingSeconds(300);
    } catch (err) {
      setErrorMsg(err.message || 'فشل رفع الشهادة.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (certId) => {
    setErrorMsg('');
    setDeletingId(certId);
    try {
      await onDeleteCertificate(certId);
    } catch (err) {
      setErrorMsg(err.message || 'تعذر حذف الشهادة.');
    } finally {
      setDeletingId(null);
    }
  };

  const baseUrl = getApiBaseUrl();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">الشهادات والملفات (PDF / صور)</h1>
          <p className="mt-1 text-xs text-slate-500">
            رفع ملفات PDF أو صور JPEG/PNG عبر <span className="font-mono">multipart/form-data</span> بحقل{' '}
            <span className="font-mono">certificates</span> مع روابط تنزيل موقعة تنتهي بعد 300 ثانية.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800">
          <Timer className="h-4 w-4 text-teal-600" />
          <span>صلاحية الرابط الموقع: {remainingSeconds} ثانية / 300 ث</span>
        </div>
      </div>

      {/* Upload Box */}
      <form
        onSubmit={handleUpload}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <UploadCloud className="h-5 w-5 text-teal-600" />
          <span>رفع شهادة جديدة (PDF أو JPG / PNG)</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">عنوان الشهادة</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: شهادة التقييم الصحي"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              ملف الشهادة PDF / JPG / PNG (حقل <span className="font-mono">certificates</span>)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="block w-full cursor-pointer rounded-xl border border-slate-300 bg-slate-50 text-xs text-slate-700 file:ml-3 file:cursor-pointer file:border-0 file:bg-teal-600 file:px-4 file:py-2.5 file:font-bold file:text-white hover:file:bg-teal-700"
            />
          </div>
        </div>

        {selectedFile && (
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
            <span className="font-bold text-slate-800">{selectedFile.name}</span>
            <span className="font-mono text-slate-500">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-50"
          >
            <UploadCloud className="h-4 w-4" />
            <span>{uploading ? 'جاري الرفع...' : 'رفع الشهادة'}</span>
          </button>
        </div>
      </form>

      {/* Certificates List */}
      {loading && certificates.length === 0 ? (
        <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ) : certificates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FileBadge2 className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">لا توجد شهادات مرفوعة بعد</h3>
          <p className="mt-1 text-xs text-slate-500">ارفع أول ملف شهادة (PDF أو JPG / PNG) من النموذج بالأعلى.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {certificates.map((cert) => {
            const resolvedUrl = resolveCertificateUrl(cert.url, baseUrl);
            return (
              <div
                key={cert.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-extrabold text-slate-900">
                      {cert.title || cert.file_name}
                    </h3>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                      {cert.file_name}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      رُفعت في: {formatUtcToLocal(cert.uploaded_at)}
                    </p>
                    <p className="mt-1.5 truncate rounded bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-600">
                      {resolvedUrl}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <a
                    href={resolvedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>فتح / تنزيل (300ث)</span>
                  </a>

                  <button
                    type="button"
                    disabled={deletingId === cert.id}
                    onClick={() => handleDelete(cert.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{deletingId === cert.id ? 'حذف...' : 'حذف'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
