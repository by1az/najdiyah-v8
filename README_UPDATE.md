# تحديث منصة نجديّة: ملف واحد

## نسخة تجريبية للمقارنة
النتيجة المتوقعة بعد النشر تظهر في هذا الرابط: https://najdiyah-preview-agentx.netlify.app

## الواجهة على Netlify (بدون تعديل أي كود)
1. فكّي الضغط في **جذر مشروع الواجهة**، أي المجلد الذي فيه `package.json`.
   - سيُضاف المجلدان `public/__theme/` و`netlify/edge-functions/` دون تغيير أي ملف موجود.
2. انشري أولاً نسخة تجريبية بالأمر `netlify deploy` (بدون `--prod`)، وتحققي منها، ثم انشري على الرابط الأساسي:
   - بالأمر `netlify deploy --prod`؛
   - أو بالدفع إلى المستودع المربوط بـ Netlify.
3. افتحي الرابط للتحقق:
   - `https://najdiyah-ksa.netlify.app/` يجب أن تظهر الصفحة الرئيسية الجديدة.
   - `https://najdiyah-ksa.netlify.app/?app=1` يجب أن تظهر لوحة المؤشرات بالثيم الجديد.

**كيف يعمل التحديث:** الملف `netlify/edge-functions/najdiyah-theme.ts` يضيف الخطوط والثيم والتبويبات وروبوتات الوكلاء والترجمة العربية إلى كل صفحة أثناء العرض، فلا يلزم تعديل `layout.tsx`.

**للتراجع:** احذفي مجلد `netlify/edge-functions/najdiyah-theme.ts` ثم انشري مرة أخرى.

## مهم: «تعذر إرسال الفحص» على الموقع المنشور
**السبب:** الواجهة على Netlify تتصل بمحرك التحليل (الـ Backend) على العنوان `http://127.0.0.1:8000`، وهو عنوان محلي لا يمكن الوصول إليه من الإنترنت.
- تظهر الصفحات ببياناتها، لكن رفع صورة جديدة وتحليلها يفشل.
- اختُبر ذلك فعلياً، فكان رد `/api/inspections/submit` هو: `backend_status: unreachable`.

**الحل:**
1. انشري مجلد `backend/` مع `Dockerfile` على خادم عام، مثل Hugging Face Space من نوع Docker على المنفذ 7860.
2. تأكدي أن الخادم يعمل بفتح `https://<عنوان-الخادم>/health`، ويجب أن يظهر فيه `"agents_available": 6`.
3. في Netlify افتحي: Site configuration ← Environment variables، ثم غيّري:
   - `BACKEND_API_URL` = `https://<عنوان-الخادم>`
4. في إعدادات الخادم أضيفي رابط الموقع إلى `ALLOWED_ORIGINS`: `https://najdiyah-ksa.netlify.app`.
5. أعيدي النشر على Netlify (Trigger deploy)، لأن تغيير المتغيرات لا يُطبَّق إلا بعد إعادة النشر.

## الواجهة الخلفية على Hugging Face (لتظهر ستة وكلاء بدل تسعة)
1. خذي نسخة احتياطية من `backend/app` الحالي.
2. استبدلي `backend/app` و`backend/tests` بالموجودين في مجلد `backend/` هنا.
   - لم تتغير قاعدة البيانات ولا ملفات `storage`.
3. ارفعي التغييرات إلى الـ Space.
4. للتحقق: افتحي `/health`، ويجب أن يظهر فيه `"agents_available": 6`.

مجلد `backend/` لا يُرفع على Netlify.
