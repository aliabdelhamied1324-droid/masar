const MASAR_NAV = [
  { href: "index.html", key: "home" },
  { href: "opportunities.html", key: "opportunities" },
  { href: "task.html", key: "post" },
  { href: "tracker.html", key: "tracker" },
  { href: "messages.html", key: "messages" },
  { href: "impact.html", key: "impact" },
  { href: "auth.html", key: "auth" }
];

const MASAR_NAV_LABELS = {
  ar: {
    home: "الرئيسية",
    opportunities: "الفرص",
    post: "نشر مهمة",
    tracker: "المتابعة",
    messages: "الرسائل",
    impact: "الأثر",
    auth: "الحساب"
  },
  en: {
    home: "Home",
    opportunities: "Opportunities",
    post: "Post",
    tracker: "Tracker",
    messages: "Messages",
    impact: "Impact",
    auth: "Account"
  }
};

function safeUiEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAccountHref(user, displayRole) {
  if (!user) return "auth.html";
  const role = String(displayRole || user.role || "").trim().toLowerCase();
  if (role === "admin" || role === "platform_owner" || role === "superadmin" || role === "owner_platform") {
    return "profile.html";
  }
  if (role === "owner" || role === "business" || role === "employer") {
    return "business.html";
  }
  return "profile.html";
}

function getNavLabel(key, lang) {
  const dict = MASAR_NAV_LABELS[lang] || MASAR_NAV_LABELS.ar;
  if (typeof t === "function") {
    const translated = t("nav." + key);
    if (translated && translated !== "nav." + key && !translated.startsWith("nav.")) {
      return translated;
    }
  }
  return dict[key] || key;
}

function bindAccountNavigation(root, accountHref) {
  if (!root) return;
  const targets = root.querySelectorAll('a.chip, a[data-nav-key="auth"]');
  targets.forEach((el) => {
    el.setAttribute("href", accountHref);
    el.removeAttribute("onclick");
    el.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.location.assign(accountHref);
    };
  });
}

function renderChrome(activeFile) {
  if (typeof getCurrentUser !== "function" || typeof getLang !== "function" || typeof t !== "function") {
    return;
  }

  const lang = getLang() === "en" ? "en" : "ar";
  if (typeof applyLangDirection === "function") {
    applyLangDirection(lang);
  }

  const user = getCurrentUser();
  const displayName =
    user && user.userId === "shop-1" && lang === "en"
      ? "Nile Store"
      : (user && user.name ? user.name : "");
  const displayRole = user && user.role ? user.role : "";
  const accountHref = getAccountHref(user, displayRole);

  const header = document.getElementById("masar-header");
  const footer = document.getElementById("masar-footer");

  if (header) {
    const links = MASAR_NAV.map((item) => {
      const targetHref = item.key === "auth" ? accountHref : item.href;
      const isActive =
        item.href === activeFile ||
        (item.key === "post" && activeFile === "post.html") ||
        (item.key === "auth" && (activeFile === "profile.html" || activeFile === "business.html" || activeFile === "auth.html"));
      const activeClass = isActive ? "active" : "";
      const label = getNavLabel(item.key, lang);
      return `<a href="${targetHref}" data-nav-key="${item.key}" class="${activeClass}">${safeUiEscape(label)}</a>`;
    }).join("");

    const chipText = user
      ? `${safeUiEscape(displayName)} (${safeUiEscape(displayRole)})`
      : safeUiEscape(getNavLabel("auth", lang));

    header.innerHTML = `
      <div class="topbar">
        <a class="brand" href="index.html">${safeUiEscape(t("brand"))}</a>
        <nav class="nav">${links}</nav>
        <div class="filters">
          <button class="btn-ghost" type="button" onclick="toggleLang()">${safeUiEscape(t("langBtn"))}</button>
          <a class="chip" href="${accountHref}">${chipText}</a>
        </div>
      </div>
    `;

    bindAccountNavigation(header, accountHref);
  }

  if (footer) {
    footer.innerHTML = `
      <footer class="footer">
        <span>${safeUiEscape(t("footerText"))}</span>
        <a href="security.html">${safeUiEscape(t("footerLink"))}</a>
      </footer>
    `;
  }
}