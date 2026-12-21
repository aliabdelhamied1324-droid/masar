const MASAR_MOD_OVERRIDES_KEY = "masar_app_moderation_overrides_v1";

function masarNormalizeRole(role) {
  return String(role || "").trim().toLowerCase();
}

function masarIsPlatformOwner(user) {
  const r = masarNormalizeRole(user && user.role);
  return r === "admin" || r === "platform_owner" || r === "superadmin" || r === "owner_platform";
}

function masarIsTaskOwner(user) {
  const r = masarNormalizeRole(user && user.role);
  return r === "owner" || r === "business" || r === "employer";
}

function masarReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function masarGetModOverrides() {
  const obj = masarReadJson(MASAR_MOD_OVERRIDES_KEY, {});
  return obj && typeof obj === "object" ? obj : {};
}

function masarSaveModOverrides(obj) {
  localStorage.setItem(MASAR_MOD_OVERRIDES_KEY, JSON.stringify(obj || {}));
}

function masarCardIdentity(card, index) {
  const text = (card.textContent || "").replace(/\s+/g, " ").trim();
  const titleEl = card.querySelector("strong, h3, h4, h5, .title");
  const title = (titleEl ? titleEl.textContent : text.slice(0, 60)).replace(/\s+/g, " ").trim();
  const applicantMatch = text.match(/المتقدم[:\s]*([^\n•|]+)/);
  const applicant = applicantMatch ? applicantMatch[1].trim() : "";
  return `${title}__${applicant}__${index}`;
}

function masarFindArrayKey(candidates) {
  for (const k of candidates) {
    const val = masarReadJson(k, null);
    if (Array.isArray(val)) return k;
  }
  return null;
}

function masarGetUsersList() {
  const key = masarFindArrayKey(["masar_users", "users", "masarUsers"]);
  return key ? masarReadJson(key, []) : [];
}

function masarGetTasksList() {
  const key = masarFindArrayKey(["masar_tasks", "tasks", "masar_opportunities", "opportunities"]);
  return key ? masarReadJson(key, []) : [];
}

function masarGetApplicationsList() {
  const key = masarFindArrayKey(["masar_applications", "applications", "task_applications", "masar_apps"]);
  return key ? masarReadJson(key, []) : [];
}

function masarSaveApplicationsList(list) {
  const key =
    masarFindArrayKey(["masar_applications", "applications", "task_applications", "masar_apps"]) ||
    "masar_applications";
  localStorage.setItem(key, JSON.stringify(list));
}

function masarMatchesUser(record, user, fields) {
  if (!record || !user) return false;
  const uid = String(user.userId || user.id || "").trim();
  const email = String(user.email || "").trim().toLowerCase();
  const name = String(user.name || "").trim();

  return fields.some((f) => {
    const val = record[f];
    if (val === undefined || val === null) return false;
    const s = String(val).trim();
    if (!s) return false;
    return (uid && s === uid) || (email && s.toLowerCase() === email) || (name && s === name);
  });
}

function masarGetScopedAccountData() {
  const currentUser = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!currentUser) {
    return { authorized: false, redirectTo: "auth.html" };
  }

  const allUsers = masarGetUsersList();
  const fullProfile =
    allUsers.find((u) => masarMatchesUser(u, currentUser, ["userId", "id", "email"])) || currentUser;

  const isPlatformOwner = masarIsPlatformOwner(currentUser);
  const isTaskOwner = masarIsTaskOwner(currentUser);

  const allTasks = masarGetTasksList();
  const allApps = masarGetApplicationsList();

  let visibleTasks = [];
  let visibleApplications = [];
  let visibleUsers = [];

  if (isPlatformOwner) {
    visibleUsers = allUsers.length ? allUsers : [fullProfile];
    visibleTasks = allTasks;
    visibleApplications = allApps;
  } else if (isTaskOwner) {
    visibleUsers = [fullProfile];
    visibleTasks = allTasks.filter((tItem) =>
      masarMatchesUser(tItem, currentUser, ["ownerId", "businessId", "userId", "createdBy", "ownerEmail", "ownerName"])
    );
    const ownedTaskIds = new Set(
      visibleTasks.map((tItem) => String(tItem.id ?? tItem.taskId ?? "")).filter(Boolean)
    );
    visibleApplications = allApps.filter((app) =>
      ownedTaskIds.has(String(app.taskId ?? app.opportunityId ?? ""))
    );
  } else {
    visibleUsers = [fullProfile];
    const myApps = allApps.filter((app) =>
      masarMatchesUser(app, currentUser, ["studentId", "applicantId", "userId", "email", "studentEmail"])
    );
    visibleApplications = myApps;

    const enrolledTaskIds = new Set(
      myApps.map((app) => String(app.taskId ?? app.opportunityId ?? "")).filter(Boolean)
    );
    visibleTasks = allTasks.filter((tItem) => {
      const tid = String(tItem.id ?? tItem.taskId ?? "");
      const assignedMatch = masarMatchesUser(tItem, currentUser, ["assignedTo", "studentId", "assigneeId"]);
      const applicantsArr = Array.isArray(tItem.applicants) ? tItem.applicants : [];
      const inApplicants = applicantsArr.some((a) =>
        typeof a === "string"
          ? a === currentUser.userId || a === currentUser.email
          : masarMatchesUser(a, currentUser, ["userId", "studentId", "email"])
      );
      return (tid && enrolledTaskIds.has(tid)) || assignedMatch || inApplicants;
    });
  }

  return {
    authorized: true,
    scope: isPlatformOwner ? "platform_owner" : isTaskOwner ? "task_owner" : "student",
    profile: fullProfile,
    users: visibleUsers,
    tasks: visibleTasks,
    applications: visibleApplications
  };
}

let masarLastContainers = {
  profileId: "account-profile",
  tasksId: "account-tasks",
  usersId: "account-users",
  appsId: "account-applications"
};

function masarGetAppKey(app, index) {
  return String(app.id ?? app.applicationId ?? `idx-${index}`);
}

function masarApplyOverrideToCardText(card, status) {
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  let replaced = false;
  let node;
  while ((node = walker.nextNode())) {
    if (/الحالة\s*:\s*[^\n•|]+/.test(node.nodeValue)) {
      node.nodeValue = node.nodeValue.replace(/الحالة\s*:\s*[^\n•|]+/, `الحالة: ${status}`);
      replaced = true;
    }
  }
  if (!replaced) {
    let badge = card.querySelector("[data-masar-status-badge]");
    if (!badge) {
      badge = document.createElement("span");
      badge.setAttribute("data-masar-status-badge", "1");
      badge.style.cssText = "margin-inline-start:8px;font-weight:600;";
      card.appendChild(badge);
    }
    badge.textContent = `• الحالة: ${status}`;
  }
}

function masarSyncStorageStatusByTitle(titleText, newStatus, deleteMode) {
  const allApps = masarGetApplicationsList();
  if (!allApps.length || !titleText) return;
  const cleanTitle = titleText.trim();

  const nextApps = deleteMode
    ? allApps.filter((a) => String(a.taskTitle || a.title || "").trim() !== cleanTitle)
    : allApps.map((a) =>
        String(a.taskTitle || a.title || "").trim() === cleanTitle ? { ...a, status: newStatus } : a
      );

  masarSaveApplicationsList(nextApps);
}

function masarUpdateApplicationStatus(appKey, newStatus) {
  const data = masarGetScopedAccountData();
  if (!data.authorized || data.scope === "student") return;

  const allApps = masarGetApplicationsList();
  const updated = allApps.map((app, index) => {
    if (masarGetAppKey(app, index) !== appKey) return app;
    return { ...app, status: newStatus };
  });

  masarSaveApplicationsList(updated);
  masarRenderAccountPrivacyView(masarLastContainers);
}

function masarDeleteApplication(appKey) {
  const data = masarGetScopedAccountData();
  if (!data.authorized || data.scope === "student") return;

  const allApps = masarGetApplicationsList();
  const filtered = allApps.filter((app, index) => masarGetAppKey(app, index) !== appKey);

  masarSaveApplicationsList(filtered);
  masarRenderAccountPrivacyView(masarLastContainers);
}

function masarInjectActionsIntoExistingDomCards(canManage) {
  if (!canManage) return;

  const overrides = masarGetModOverrides();
  const headings = Array.from(document.querySelectorAll("h1, h2, h3, h4"));
  const appsHeading = headings.find((h) => /الطلبات المقد/i.test(h.textContent || ""));
  const section = appsHeading ? appsHeading.closest("section, .card, div") : null;
  if (!section) return;

  const cards = Array.from(section.querySelectorAll(".card, article, .item, li")).filter(
    (card) => !card.contains(appsHeading) && card !== section
  );

  cards.forEach((card, idx) => {
    const identity = masarCardIdentity(card, idx);
    const saved = overrides[identity];

    if (saved && saved.deleted) {
      card.remove();
      return;
    }

    if (saved && saved.status) {
      masarApplyOverrideToCardText(card, saved.status);
    }

    if (card.querySelector("[data-masar-mod-bar]")) return;

    const firstLine = (card.querySelector("strong, h4, h5, .title")?.textContent || card.textContent || "")
      .split("\n")[0]
      .trim();

    const bar = document.createElement("div");
    bar.setAttribute("data-masar-mod-bar", "1");
    bar.style.cssText = "margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;";

    const acceptBtn = document.createElement("button");
    acceptBtn.type = "button";
    acceptBtn.className = "btn";
    acceptBtn.textContent = "قبول";

    const rejectBtn = document.createElement("button");
    rejectBtn.type = "button";
    rejectBtn.className = "btn-ghost";
    rejectBtn.textContent = "رفض";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn-ghost";
    deleteBtn.textContent = "حذف";

    const setStatus = (label) => {
      const currentOverrides = masarGetModOverrides();
      currentOverrides[identity] = { status: label, deleted: false };
      masarSaveModOverrides(currentOverrides);
      masarApplyOverrideToCardText(card, label);
      masarSyncStorageStatusByTitle(firstLine, label, false);
      masarUpdateApplicationStatus(String(idx), label);
    };

    acceptBtn.addEventListener("click", () => setStatus("مقبول"));
    rejectBtn.addEventListener("click", () => setStatus("مرفوض"));
    deleteBtn.addEventListener("click", () => {
      const currentOverrides = masarGetModOverrides();
      currentOverrides[identity] = { deleted: true };
      masarSaveModOverrides(currentOverrides);
      masarSyncStorageStatusByTitle(firstLine, "", true);
      card.remove();
    });

    bar.append(acceptBtn, rejectBtn, deleteBtn);
    card.appendChild(bar);
  });
}

function masarRenderAccountPrivacyView(containers) {
  masarLastContainers = { ...masarLastContainers, ...(containers || {}) };

  const data = masarGetScopedAccountData();
  if (!data.authorized) {
    window.location.replace(data.redirectTo);
    return;
  }

  const esc =
    typeof safeUiEscape === "function"
      ? safeUiEscape
      : (v) =>
          String(v ?? "").replace(/[&<>"']/g, (c) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
          );

  const profileEl = document.getElementById(masarLastContainers.profileId);
  const tasksEl = document.getElementById(masarLastContainers.tasksId);
  const usersEl = document.getElementById(masarLastContainers.usersId);
  let appsEl = document.getElementById(masarLastContainers.appsId);

  const canManage = data.scope === "platform_owner" || data.scope === "task_owner";
  const overrides = masarGetModOverrides();

  if (profileEl && profileEl.children.length === 0) {
    const p = data.profile;
    const rows = Object.entries(p)
      .filter(([k]) => !["password", "passwordHash", "token"].includes(k))
      .map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(typeof v === "object" ? JSON.stringify(v) : v)}</div>`)
      .join("");
    profileEl.innerHTML = `<div class="card"><h3>بيانات الحساب</h3>${rows}</div>`;
  }

  if (tasksEl && tasksEl.children.length === 0) {
    const heading =
      data.scope === "platform_owner"
        ? `كل المهام على المنصة (${data.tasks.length})`
        : data.scope === "task_owner"
          ? `مهامي أنا فقط (${data.tasks.length})`
          : `المهام المسجل فيها (${data.tasks.length})`;

    const items = data.tasks.length
      ? data.tasks
          .map((tItem) => {
            const title = tItem.title || tItem.name || "مهمة";
            const status = tItem.status || "نشطة";
            return `<div class="card"><strong>${esc(title)}</strong> — <span>${esc(status)}</span></div>`;
          })
          .join("")
      : `<p>لا توجد مهام ضمن نطاق صلاحيتك حالياً.</p>`;

    tasksEl.innerHTML = `<h3>${esc(heading)}</h3>${items}`;
  }

  if (data.applications.length > 0) {
    if (!appsEl && tasksEl && tasksEl.parentElement) {
      appsEl = document.createElement("section");
      appsEl.id = masarLastContainers.appsId;
      tasksEl.insertAdjacentElement("afterend", appsEl);
    }

    if (appsEl) {
      const visibleApps = data.applications.filter((app, index) => {
        const appKey = masarGetAppKey(app, index);
        const title = String(app.taskTitle || app.title || "طلب تقديم").trim();
        const applicant = String(app.applicantName || app.studentName || app.userName || "متقدم").trim();
        const idKey = `${title}__${applicant}__${index}`;
        return !(overrides[idKey] && overrides[idKey].deleted) && !(overrides[appKey] && overrides[appKey].deleted);
      });

      const appCards = visibleApps
        .map((app, index) => {
          const appKey = masarGetAppKey(app, index);
          const title = app.taskTitle || app.title || "طلب تقديم";
          const applicant = app.applicantName || app.studentName || app.userName || "متقدم";
          const idKey = `${title}__${applicant}__${index}`;
          const ov = overrides[idKey] || overrides[appKey];
          const status = (ov && ov.status) || app.status || "قيد المراجعة";

          const actionsHtml = canManage
            ? `
                <div class="actions" style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn" data-app-action="accept" data-app-key="${esc(appKey)}" data-id-key="${esc(idKey)}">قبول</button>
                  <button type="button" class="btn-ghost" data-app-action="reject" data-app-key="${esc(appKey)}" data-id-key="${esc(idKey)}">رفض</button>
                  <button type="button" class="btn-ghost" data-app-action="delete" data-app-key="${esc(appKey)}" data-id-key="${esc(idKey)}">حذف</button>
                </div>
              `
            : "";

          return `
            <div class="card">
              <div><strong>${esc(title)}</strong></div>
              <div>المتقدم: ${esc(applicant)} • الحالة: <span>${esc(status)}</span></div>
              ${actionsHtml}
            </div>
          `;
        })
        .join("");

      appsEl.innerHTML = `<h3>الطلبات المقدّمة على الفرص (${visibleApps.length})</h3>${appCards}`;

      if (canManage) {
        appsEl.querySelectorAll("button[data-app-action]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const action = btn.getAttribute("data-app-action");
            const appKey = btn.getAttribute("data-app-key");
            const idKey = btn.getAttribute("data-id-key");
            const currentOverrides = masarGetModOverrides();

            if (action === "accept") {
              currentOverrides[idKey] = { status: "مقبول", deleted: false };
              masarSaveModOverrides(currentOverrides);
              masarUpdateApplicationStatus(appKey, "مقبول");
            } else if (action === "reject") {
              currentOverrides[idKey] = { status: "مرفوض", deleted: false };
              masarSaveModOverrides(currentOverrides);
              masarUpdateApplicationStatus(appKey, "مرفوض");
            } else if (action === "delete") {
              currentOverrides[idKey] = { deleted: true };
              masarSaveModOverrides(currentOverrides);
              masarDeleteApplication(appKey);
            }
          });
        });
      }
    }
  } else {
    masarInjectActionsIntoExistingDomCards(canManage);
  }

  if (usersEl) {
    if (data.scope === "platform_owner") {
      const uItems = data.users
        .map((u) => `<div class="card"><strong>${esc(u.name || u.email || u.userId)}</strong> (${esc(u.role || "")})</div>`)
        .join("");
      usersEl.innerHTML = `<h3>حسابات المنصة (صاحب المنصة فقط)</h3>${uItems}`;
    } else {
      usersEl.innerHTML = "";
    }
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", function () {
    const runPass = () => {
      const data = masarGetScopedAccountData();
      if (!data.authorized) return;
      const canManage = data.scope === "platform_owner" || data.scope === "task_owner";
      masarInjectActionsIntoExistingDomCards(canManage);
    };
    setTimeout(runPass, 0);
    setTimeout(runPass, 250);
  });
}