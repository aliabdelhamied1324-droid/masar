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

function masarGetUsersList() {
  const candidates = ["masar_users", "users", "masarUsers"];
  for (const k of candidates) {
    const val = masarReadJson(k, null);
    if (Array.isArray(val)) return val;
  }
  return [];
}

function masarGetTasksList() {
  const candidates = ["masar_tasks", "tasks", "masar_opportunities", "opportunities"];
  for (const k of candidates) {
    const val = masarReadJson(k, null);
    if (Array.isArray(val)) return val;
  }
  return [];
}

function masarGetApplicationsList() {
  const candidates = ["masar_applications", "applications", "task_applications"];
  for (const k of candidates) {
    const val = masarReadJson(k, null);
    if (Array.isArray(val)) return val;
  }
  return [];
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

function masarRenderAccountPrivacyView(containers) {
  const data = masarGetScopedAccountData();
  if (!data.authorized) {
    window.location.replace(data.redirectTo);
    return;
  }

  const esc = typeof safeUiEscape === "function"
    ? safeUiEscape
    : (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const profileEl = document.getElementById(containers.profileId || "account-profile");
  const tasksEl = document.getElementById(containers.tasksId || "account-tasks");
  const usersEl = document.getElementById(containers.usersId || "account-users");

  if (profileEl) {
    const p = data.profile;
    const rows = Object.entries(p)
      .filter(([k]) => !["password", "passwordHash", "token"].includes(k))
      .map(([k, v]) => `<div><strong>${esc(k)}:</strong> ${esc(typeof v === "object" ? JSON.stringify(v) : v)}</div>`)
      .join("");
    profileEl.innerHTML = `<div class="card"><h3>بيانات الحساب</h3>${rows}</div>`;
  }

  if (tasksEl) {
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