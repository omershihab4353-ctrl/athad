# UTL Admin — لوحة الإدارة

تطبيق أندرويد (APK) يغلّف لوحة إدارة الاتحاد باستخدام Capacitor.

## بنية المشروع
```
utl-admin-app/
├── .github/workflows/build-apk.yml   ← يبني الـ APK تلقائياً
├── www/                              ← ملفات الموقع (index.html, js, images)
├── icons/                            ← أيقونات التطبيق الجاهزة
├── capacitor.config.json
├── package.json
└── .gitignore
```

## طريقة الإصدار
1. ارفع المحتوى إلى مستودع GitHub (يفضّل Private).
2. افتح تبويب **Actions** ← **Build APK** ← **Run workflow** (أو أي push إلى main يشغّله تلقائياً).
3. بعد 4–6 دقائق افتح التشغيل المكتمل ونزّل **UTL-Admin-APK** من قسم Artifacts.
4. فك الضغط وثبّت `UTL-Admin.apk` على الهاتف.

## تعديل الموقع لاحقاً
عدّل الملفات داخل `www/` ثم ارفعها، وسيُبنى APK جديد تلقائياً.
