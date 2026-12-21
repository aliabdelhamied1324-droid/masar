const MASAR_KEYS = {
  DEMO_TASKS: "masar_demo_tasks_v2",
  USER_TASKS: "masar_user_tasks_v2",
  APPS: "masar_apps_v2",
  MESSAGES: "masar_messages_v2",
  REVIEWS: "masar_reviews_v2",
  SESSION: "masar_session_v2"
};

const DEFAULT_DEMO_TASKS = [
  {
    id: "demo-1",
    title: "تنسيق صفحة منتجات لمحل ملابس",
    description: "إعادة ترتيب صور المنتجات وتوحيد الأوصاف لموسم الشتاء.",
    city: "أسيوط",
    type: "مهمة مدفوعة",
    budget: "800 ج.م",
    ownerId: "shop-1",
    ownerName: "متجر النيل",
    status: "متاحة",
    isDemo: true
  },
  {
    id: "demo-2",
    title: "تنظيم جدول مخزون أسبوعي",
    description: "بناء شيت متابعة للمخزون وحساب نواقص الفروع.",
    city: "سوهاج",
    type: "تدريب عملي",
    budget: "شهادة + مكافأة",
    ownerId: "shop-2",
    ownerName: "مكتبة الوادي",
    status: "متاحة",
    isDemo: true
  }
];

const DEFAULT_MESSAGES = [
  {
    id: "msg-1",
    taskId: "demo-1",
    fromId: "shop-1",
    from: "متجر النيل",
    to: "طالب متقدم",
    text: "أهلاً بك، هل يتوفر لديك وقت لتسليم المهمة خلال 3 أيام؟",
    time: "اليوم"
  }
];

const DEFAULT_REVIEWS = [
  { id: "rev-1", org: "متجر النيل", rating: 5, comment: "التزام ممتاز وسرعة في التسليم." },
  { id: "rev-2", org: "مكتبة الوادي", rating: 4.8, comment: "تنظيم واضح وتواصل مريح." }
];

const ALLOWED_STATUSES = ["متاحة", "منشورة", "قيد التنفيذ", "مكتملة"];
const ALLOWED_ROLES = ["student", "owner", "admin"];

function storageMsg(arText, enText) {
  const isEn = typeof getLang === "function" && getLang() === "en";
  return isEn ? enText : arText;
}

function cloneFallback(value) {
  return JSON.parse(JSON.stringify(value));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeText(value) {
  return String(value ?? "").replace(/[<>]/g, "").trim();
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return cloneFallback(fallback);
    const parsed = JSON.parse(raw);
    return parsed ?? cloneFallback(fallback);
  } catch {
    return cloneFallback(fallback);
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function initMasarStorage() {
  if (!localStorage.getItem(MASAR_KEYS.DEMO_TASKS)) {
    writeJson(MASAR_KEYS.DEMO_TASKS, DEFAULT_DEMO_TASKS);
  }
  if (!localStorage.getItem(MASAR_KEYS.USER_TASKS)) {
    writeJson(MASAR_KEYS.USER_TASKS, []);
  }
  if (!localStorage.getItem(MASAR_KEYS.APPS)) {
    writeJson(MASAR_KEYS.APPS, []);
  }
  if (!localStorage.getItem(MASAR_KEYS.MESSAGES)) {
    writeJson(MASAR_KEYS.MESSAGES, DEFAULT_MESSAGES);
  }
  if (!localStorage.getItem(MASAR_KEYS.REVIEWS)) {
    writeJson(MASAR_KEYS.REVIEWS, DEFAULT_REVIEWS);
  }
  if (!localStorage.getItem(MASAR_KEYS.SESSION)) {
    writeJson(MASAR_KEYS.SESSION, {
      userId: "shop-1",
      name: "متجر النيل",
      role: "owner"
    });
  }
}

function getCurrentUser() {
  initMasarStorage();
  const current = readJson(MASAR_KEYS.SESSION, { userId: "guest", name: "زائر", role: "student" });
  return {
    userId: sanitizeText(current.userId) || "guest",
    name: sanitizeText(current.name) || "مستخدم",
    role: ALLOWED_ROLES.includes(current.role) ? current.role : "student"
  };
}

function setCurrentUser(user) {
  initMasarStorage();
  const safe = user || {};
  writeJson(MASAR_KEYS.SESSION, {
    userId: sanitizeText(safe.userId) || "guest",
    name: sanitizeText(safe.name) || "مستخدم",
    role: ALLOWED_ROLES.includes(safe.role) ? safe.role : "student"
  });
}

function getAllTasks() {
  initMasarStorage();
  const userTasks = readJson(MASAR_KEYS.USER_TASKS, []);
  const demoTasks = readJson(MASAR_KEYS.DEMO_TASKS, []);
  return [...userTasks, ...demoTasks];
}

function getTaskById(taskId) {
  if (!taskId) return null;
  return getAllTasks().find((t) => t.id === taskId) || null;
}

function publishTask({ title, description, city, type, budget }) {
  initMasarStorage();
  const cleanTitle = sanitizeText(title);
  const cleanDesc = sanitizeText(description);
  const cleanCity = sanitizeText(city);
  const cleanType = sanitizeText(type);
  const cleanBudget = sanitizeText(budget);

  if (!cleanTitle || !cleanCity || !cleanType) {
    return {
      ok: false,
      error: storageMsg(
        "يرجى إدخال العنوان والمحافظة ونوع المهمة.",
        "Please enter title, governorate, and task type."
      )
    };
  }

  const user = getCurrentUser();
  const userTasks = readJson(MASAR_KEYS.USER_TASKS, []);
  const task = {
    id: "task-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    title: cleanTitle,
    description: cleanDesc || storageMsg("مهمة عملية محلية ضمن منصة مسار.", "Local practical task on Masar."),
    city: cleanCity,
    type: cleanType,
    budget: cleanBudget || storageMsg("حسب الاتفاق", "To be agreed"),
    ownerId: user.userId,
    ownerName: user.name,
    status: "منشورة",
    isDemo: false,
    createdAt: new Date().toISOString()
  };

  userTasks.unshift(task);
  writeJson(MASAR_KEYS.USER_TASKS, userTasks);
  return { ok: true, task };
}

function updateTaskStatus(taskId, nextStatus) {
  initMasarStorage();
  if (!ALLOWED_STATUSES.includes(nextStatus)) {
    return { ok: false, error: storageMsg("حالة غير صالحة.", "Invalid status.") };
  }

  const userTasks = readJson(MASAR_KEYS.USER_TASKS, []);
  const uIdx = userTasks.findIndex((t) => t.id === taskId);
  if (uIdx !== -1) {
    userTasks[uIdx].status = nextStatus;
    writeJson(MASAR_KEYS.USER_TASKS, userTasks);
    return { ok: true };
  }

  const demoTasks = readJson(MASAR_KEYS.DEMO_TASKS, []);
  const dIdx = demoTasks.findIndex((t) => t.id === taskId);
  if (dIdx !== -1) {
    demoTasks[dIdx].status = nextStatus;
    writeJson(MASAR_KEYS.DEMO_TASKS, demoTasks);
    return { ok: true };
  }

  return { ok: false, error: storageMsg("المهمة غير موجودة.", "Task not found.") };
}

function canDeleteTask(task, user = getCurrentUser()) {
  if (!task || !user) return false;
  if (user.role === "admin") return true;
  if (task.isDemo) return false;
  return task.ownerId === user.userId;
}

function deleteTask(taskId) {
  initMasarStorage();
  const user = getCurrentUser();
  const userTasks = readJson(MASAR_KEYS.USER_TASKS, []);
  const targetUser = userTasks.find((t) => t.id === taskId);

  if (targetUser) {
    if (!canDeleteTask(targetUser, user)) {
      return {
        ok: false,
        error: storageMsg(
          "الحذف متاح لصاحب المهمة أو المشرف فقط.",
          "Only the task owner or admin can delete this task."
        )
      };
    }
    writeJson(
      MASAR_KEYS.USER_TASKS,
      userTasks.filter((t) => t.id !== taskId)
    );
    return { ok: true };
  }

  const demoTasks = readJson(MASAR_KEYS.DEMO_TASKS, []);
  const targetDemo = demoTasks.find((t) => t.id === taskId);
  if (targetDemo) {
    if (user.role !== "admin") {
      return {
        ok: false,
        error: storageMsg(
          "لا يمكن حذف مهام العرض التجريبي إلا بواسطة المشرف.",
          "Demo tasks can only be deleted by an admin."
        )
      };
    }
    writeJson(
      MASAR_KEYS.DEMO_TASKS,
      demoTasks.filter((t) => t.id !== taskId)
    );
    return { ok: true };
  }

  return { ok: false, error: storageMsg("المهمة غير موجودة.", "Task not found.") };
}

function resetDemoTasksOnly() {
  initMasarStorage();
  writeJson(MASAR_KEYS.DEMO_TASKS, DEFAULT_DEMO_TASKS);
}

function applyToTask(taskId, note, cvMeta = null) {
  initMasarStorage();
  const task = getTaskById(taskId);
  if (!task) {
    return { ok: false, error: storageMsg("المهمة غير موجودة.", "Task not found.") };
  }

  const user = getCurrentUser();
  const apps = readJson(MASAR_KEYS.APPS, []);
  const exists = apps.some((a) => a.taskId === taskId && a.studentId === user.userId);
  if (exists) {
    return {
      ok: false,
      error: storageMsg("لقد قدمت على هذه المهمة مسبقاً.", "You have already applied to this task.")
    };
  }

  const cleanCv = cvMeta && typeof cvMeta === "object"
    ? {
        link: sanitizeText(cvMeta.link || ""),
        fileName: sanitizeText(cvMeta.fileName || ""),
        fileSizeKb: Number.isFinite(Number(cvMeta.fileSizeKb)) ? Number(cvMeta.fileSizeKb) : 0
      }
    : { link: "", fileName: "", fileSizeKb: 0 };

  apps.unshift({
    id: "app-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    taskId,
    taskTitle: task.title,
    studentId: user.userId,
    studentName: user.name,
    note: sanitizeText(note) || storageMsg("مهتم بتنفيذ المهمة.", "Interested in completing this task."),
    cv: cleanCv,
    status: "قيد المراجعة"
  });
  writeJson(MASAR_KEYS.APPS, apps);
  return { ok: true };
}

function getApplications() {
  initMasarStorage();
  return readJson(MASAR_KEYS.APPS, []);
}

function getMessages() {
  initMasarStorage();
  return readJson(MASAR_KEYS.MESSAGES, []);
}

function sendMessage(to, text, taskId = "") {
  initMasarStorage();
  const cleanText = sanitizeText(text);
  if (!cleanText) {
    return { ok: false, error: storageMsg("اكتب نص الرسالة أولاً.", "Please enter a message first.") };
  }
  const user = getCurrentUser();
  const msgs = readJson(MASAR_KEYS.MESSAGES, []);
  msgs.unshift({
    id: "msg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    taskId: sanitizeText(taskId),
    fromId: user.userId,
    from: user.name,
    to: sanitizeText(to) || storageMsg("الطرف الآخر", "Recipient"),
    text: cleanText,
    time: new Date().toLocaleTimeString(typeof getLang === "function" && getLang() === "en" ? "en-US" : "ar-EG", {
      hour: "2-digit",
      minute: "2-digit"
    })
  });
  writeJson(MASAR_KEYS.MESSAGES, msgs);
  return { ok: true };
}

function isTaskOwner(taskId, user) {
  if (!taskId || !user) return false;
  const task = getTaskById(taskId);
  if (!task) return false;
  return task.ownerId === user.userId || task.ownerName === user.name;
}

function canDeleteMessage(msg, user = getCurrentUser()) {
  if (!msg || !user) return false;
  if (user.role === "admin") return true;
  if (msg.taskId && isTaskOwner(msg.taskId, user)) return true;
  if (msg.fromId) return msg.fromId === user.userId;
  return msg.from === user.name;
}

function deleteMessage(msgId) {
  initMasarStorage();
  const user = getCurrentUser();
  const msgs = readJson(MASAR_KEYS.MESSAGES, []);
  const target = msgs.find((m) => m.id === msgId);
  if (!target) {
    return { ok: false, error: storageMsg("الرسالة غير موجودة.", "Message not found.") };
  }
  if (!canDeleteMessage(target, user)) {
    return {
      ok: false,
      error: storageMsg(
        "الحذف متاح لمرسل الرسالة أو صاحب المهمة أو المشرف فقط.",
        "Only the sender, task owner, or admin can delete this message."
      )
    };
  }
  writeJson(
    MASAR_KEYS.MESSAGES,
    msgs.filter((m) => m.id !== msgId)
  );
  return { ok: true };
}

function canClearAllMessages(user = getCurrentUser()) {
  return Boolean(user && user.role === "admin");
}

function clearAllMessages() {
  initMasarStorage();
  const user = getCurrentUser();
  if (!canClearAllMessages(user)) {
    return {
      ok: false,
      error: storageMsg(
        "مسح جميع رسائل المنصة متاح للمشرف فقط.",
        "Only an admin can clear all platform messages."
      )
    };
  }
  writeJson(MASAR_KEYS.MESSAGES, []);
  return { ok: true };
}

function canDeleteTaskMessages(taskId, user = getCurrentUser()) {
  if (!taskId || !user) return false;
  if (user.role === "admin") return true;
  return isTaskOwner(taskId, user);
}

function deleteTaskMessages(taskId) {
  initMasarStorage();
  const user = getCurrentUser();
  if (!taskId) {
    return { ok: false, error: storageMsg("المهمة غير محددة.", "Task is not specified.") };
  }
  if (!canDeleteTaskMessages(taskId, user)) {
    return {
      ok: false,
      error: storageMsg(
        "حذف رسائل المهمة متاح لصاحب المهمة أو المشرف فقط.",
        "Only the task owner or admin can delete task messages."
      )
    };
  }
  const msgs = readJson(MASAR_KEYS.MESSAGES, []);
  writeJson(
    MASAR_KEYS.MESSAGES,
    msgs.filter((m) => m.taskId !== taskId)
  );
  return { ok: true };
}

function getReviews() {
  initMasarStorage();
  return readJson(MASAR_KEYS.REVIEWS, []);
}

function addReview(org, rating, comment) {
  initMasarStorage();
  const cleanOrg = sanitizeText(org);
  const cleanComment = sanitizeText(comment);
  const parsed = Number(rating);
  const numRating = Number.isFinite(parsed) ? Math.min(5, Math.max(1, parsed)) : 5;

  if (!cleanOrg || !cleanComment) {
    return {
      ok: false,
      error: storageMsg("أكمل اسم الجهة والتقييم.", "Please complete the organization name and review.")
    };
  }

  const reviews = readJson(MASAR_KEYS.REVIEWS, []);
  reviews.unshift({
    id: "rev-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    org: cleanOrg,
    rating: numRating,
    comment: cleanComment
  });
  writeJson(MASAR_KEYS.REVIEWS, reviews);
  return { ok: true };
}