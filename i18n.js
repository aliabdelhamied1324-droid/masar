const MASAR_LANG_KEY = "masar_lang_v2";

const MASAR_DICT = {
  ar: {
    brand: "مسار",
    langBtn: "EN",
    footerText: "منصة مسار — أسيوط وسوهاج (11 شاشة)",
    footerLink: "التوثيق والأمان",
    "nav.index": "الرئيسية",
    "nav.opportunities": "الفرص",
    "nav.task": "نشر مهمة",
    "nav.tracker": "المتابعة",
    "nav.profile": "ملف الطالب",
    "nav.business": "الأنشطة",
    "nav.messages": "الرسائل",
    "nav.impact": "الأثر",
    "nav.security": "الأمان",
    "nav.auth": "الحساب",
    homeTitle: "منصة مسار لأسيوط وسوهاج",
    homeDesc: "ربط الطلاب والخريجين بالمحلات والشركات الصغيرة في مهام قصيرة مدفوعة وفرص تدريب عملية موثقة.",
    exploreBtn: "استكشف الفرص",
    publishBtn: "انشر مهمة",
    hackathonBtn: "التوثيق والأمان",
    latestTitle: "أحدث الفرص",
    viewAll: "عرض الكل",
    detailsBtn: "التفاصيل",
    statTasks: "إجمالي المهام",
    statApps: "طلبات التقديم",
    statRating: "متوسط التقييم",
    statScreens: "عدد الشاشات"
  },
  en: {
    brand: "Masar",
    langBtn: "عربي",
    footerText: "Masar Platform — Assiut & Sohag (11 Screens)",
    footerLink: "Docs & Security",
    "nav.index": "Home",
    "nav.opportunities": "Opportunities",
    "nav.task": "Publish Task",
    "nav.tracker": "Tracker",
    "nav.profile": "Profile",
    "nav.business": "Businesses",
    "nav.messages": "Messages",
    "nav.impact": "Impact",
    "nav.security": "Security",
    "nav.auth": "Account",
    homeTitle: "Masar Platform for Assiut & Sohag",
    homeDesc: "Connecting students and graduates with local shops and small businesses through paid micro-tasks and practical internships.",
    exploreBtn: "Explore Opportunities",
    publishBtn: "Publish Task",
    hackathonBtn: "Docs & Security",
    latestTitle: "Latest Opportunities",
    viewAll: "View All",
    detailsBtn: "Details",
    statTasks: "Total Tasks",
    statApps: "Applications",
    statRating: "Average Rating",
    statScreens: "Total Screens"
  }
};

function getLang() {
  try {
    const saved = localStorage.getItem(MASAR_LANG_KEY);
    return saved === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
}

function applyLangDirection(lang) {
  const isEn = lang === "en";
  document.documentElement.lang = isEn ? "en" : "ar";
  document.documentElement.dir = isEn ? "ltr" : "rtl";
}

function t(key) {
  const lang = getLang();
  const dict = MASAR_DICT[lang] || MASAR_DICT.ar;
  return dict[key] || MASAR_DICT.ar[key] || key;
}

function toggleLang() {
  const next = getLang() === "en" ? "ar" : "en";
  try {
    localStorage.setItem(MASAR_LANG_KEY, next);
  } catch {}
  applyLangDirection(next);
  location.reload();
}

applyLangDirection(getLang());