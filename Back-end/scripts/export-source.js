import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative, extname, join } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const destination = resolve(root, '..', 'care-view-source.md');
async function walk(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', '.git', 'coverage', 'uploads'].includes(entry.name) || entry.name === '.env' || entry.name.endsWith('.zip')) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(path));
    else files.push(path);
  }
  return files.sort();
}
function explain(path) {
  if (path === 'schema.sql') return ['جميع جداول MySQL والمفاتيح والعلاقات والفهارس والقيود.', 'npm run db:init ثم npm run test:integration داخل قاعدة اختبار منفصلة.'];
  if (path === 'seed.sql') return ['بيانات تجريبية للمواقع والخدمات؛ ليست قائمة رسمية كاملة للمواقع.', 'يُنفذ عبر npm run db:init.'];
  if (path === '.env.example') return ['قالب إعدادات الاتصال وJWT وCORS.', 'انسخه إلى .env وعدّل القيم حسب README.md.'];
  if (path === 'package.json' || path === 'package-lock.json') return ['مكتبات المشروع وإصداراتها وأوامر تشغيله.', 'npm ci ثم npm run check ثم npm test.'];
  if (path.startsWith('test/')) return ['اختبار سلوك فعلي للتحقق من صحة الـ API والأمان والتعامل مع قاعدة البيانات.', path.includes('integration/') ? 'اضبط RUN_INTEGRATION=1 وDB_NAME بلاحقة _test ثم npm run test:integration.' : 'npm test.'];
  if (path.startsWith('src/controllers/')) return ['يقرأ بيانات الطلب ويرجع استجابة JSON للوحدة المحددة.', 'يُشغل ضمن npm start؛ تحقق منه عبر أمثلة docs/API.md واختبارات المشروع.'];
  if (path.startsWith('src/repositories/')) return ['استعلامات SQL مباشرة بمعاملات مربوطة للوحدة المحددة.', 'يُستخدم ضمن الخادم؛ npm run test:integration يختبره على MySQL.'];
  if (path.startsWith('src/services/')) return ['منطق الأعمال والتحقق من الصلاحيات والمعاملات للوحدة المحددة.', 'يُستخدم ضمن npm start؛ npm run test:integration.'];
  if (path.startsWith('src/routes/')) return ['يربط مسارات REST بوسائط الحماية والتحقق والـ controllers.', 'شغّل npm start ثم نفذ الطلبات الموثقة في docs/API.md.'];
  if (path.startsWith('src/validators/')) return ['قواعد التحقق من مدخلات الوحدة باستخدام express-validator.', 'npm test وnpm run test:integration؛ المدخلات غير الصالحة تعيد 422.'];
  if (path.startsWith('src/middleware/')) return ['وسيط حماية أو تحقق أو معالجة أخطاء للطلبات.', 'يُستخدم عبر مسارات REST؛ npm test وnpm run test:integration.'];
  if (path.startsWith('src/config/')) return ['إعداد اتصال أو بيئة تشغيل للمشروع.', 'عدّل .env وفق README.md ثم npm start.'];
  if (path.startsWith('src/utils/')) return ['دالة مساعدة مشتركة ذات مهمة محددة.', 'يُستخدم ضمن الخادم؛ npm run check وnpm test.'];
  if (path === 'src/app.js') return ['إنشاء تطبيق Express وربط الوحدات والحماية والأخطاء.', 'npm start؛ GET /api/health وnpm test.'];
  if (path === 'src/server.js') return ['التحقق من اتصال MySQL وتشغيل خادم HTTP والإغلاق الآمن.', 'npm start بعد npm run db:init.'];
  if (path.startsWith('scripts/')) return ['أمر إدارة للمشروع؛ الاسم والمحتوى يحددان وظيفته.', path.endsWith('init-db.js') ? 'npm run db:init.' : path.endsWith('create-admin.js') ? 'اضبط ADMIN_NAME وADMIN_EMAIL وADMIN_PASSWORD ثم npm run admin:create.' : path.endsWith('export-source.js') ? 'node scripts/export-source.js.' : 'npm run check.'];
  if (path.endsWith('.md')) return ['توثيق المشروع أو التشغيل أو واجهات API أو وظائف الملفات.', 'اقرأ الملف ونفّذ الأمثلة مع npm start.'];
  return ['إعداد مساعد للمشروع.', 'يُستخدم مع إعداد وتشغيل المشروع كما في README.md.'];
}
const blocks = ['# Care View — الكود الكامل\n\nهذا الملف يحتوي مسار ومحتوى ووظيفة وطريقة تشغيل أو اختبار كل ملف في المشروع. لا يشمل node_modules أو الأسرار المحلية.\n'];
for (const absolute of await walk(root)) {
  const path = relative(root, absolute).replaceAll('\\', '/');
  const [purpose, run] = explain(path);
  const extension = extname(path);
  const language = extension === '.js' ? 'javascript' : extension === '.json' ? 'json' : extension === '.sql' ? 'sql' : extension === '.md' ? 'markdown' : 'text';
  const content = await readFile(absolute, 'utf8');
  blocks.push(`\n## care-view-backend/${path}\n\nالوظيفة: ${purpose}\n\nالتشغيل والاختبار: ${run}\n\n~~~~${language}\n${content.trimEnd()}\n~~~~\n`);
}
await writeFile(destination, blocks.join(''), 'utf8');
console.log(`Exported complete project source to ${destination}`);
