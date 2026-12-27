"use strict";

const STORAGE_KEY = "dailyTargetApp_final_v2";
const OLD_KEYS = [
  "dailyTargetApp_final_v1",
  "dailyTargetApp_v1",
  "dailyTargetApp_v2"
];

const $ = id => document.getElementById(id);

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(key, n) {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

function dateObj(key) {
  return new Date(`${key}T12:00:00`);
}

function dateLong(key = todayKey()) {
  return dateObj(key).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function dateShort(key) {
  return dateObj(key).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short"
  });
}

function timeLabel(value) {
  if (!value) return "No time set";

  const [h, m] = value.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);

  return d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit"
  });
}

function clock(seconds) {
  seconds = Math.max(0, Math.floor(seconds));

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return [h, m, s]
    .map(v => String(v).padStart(2, "0"))
    .join(":");
}

function minutesLabel(seconds) {
  const mins = Math.floor(Math.max(0, seconds) / 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;

  return h ? `${h} hr ${m} min` : `${mins} min`;
}

function id(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function esc(value) {
  return String(value).replace(/[&<>'"]/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[c]));
}

function emptyData() {
  return {
    version: 3,
    fixedTargets: [],
    tasks: {},
    studyByDate: {},
    completedDays: {},
    notified: {},
    bestStreak: 0
  };
}

function normalizeTask(t, date) {
  return {
    id: t.id || id("task"),
    name: String(t.name || t.title || "").trim(),
    date: t.date || date || todayKey(),
    time: t.time || "",
    completed: !!(t.completed || t.done)
  };
}

function normalizeData(raw) {
  const out = emptyData();

  if (!raw || typeof raw !== "object") return out;

  out.bestStreak = Math.max(0, Number(raw.bestStreak) || 0);

  if (Array.isArray(raw.fixedTargets)) {
    out.fixedTargets = raw.fixedTargets.map(t => ({
      id: t.id || id("fixed"),
      name: String(t.name || t.title || "").trim(),
      time: t.time || "",
      completedDate: t.completedDate || (t.completed ? todayKey() : "")
    })).filter(t => t.name);
  } else if (raw.fixedTarget?.name) {
    out.fixedTargets.push({
      id: id("fixed"),
      name: raw.fixedTarget.name,
      time: raw.fixedTarget.time || "",
      completedDate: raw.fixedTarget.completed ? todayKey() : ""
    });
  }

  if (Array.isArray(raw.tasks)) {
    raw.tasks.forEach(t => {
      const x = normalizeTask(t, t.date);
      if (x.name) (out.tasks[x.date] ||= []).push(x);
    });
  } else if (raw.tasks && typeof raw.tasks === "object") {
    Object.entries(raw.tasks).forEach(([date, list]) => {
      if (Array.isArray(list)) {
        out.tasks[date] = list
          .map(t => normalizeTask(t, date))
          .filter(t => t.name);
      }
    });
  }

  if (raw.dailyTarget?.name) {
    const d = raw.dailyTarget.date || todayKey();
    (out.tasks[d] ||= []).push(normalizeTask({
      ...raw.dailyTarget,
      date: d
    }, d));
  }

  const study = raw.studyByDate || raw.studyTimeByDate || {};

  Object.entries(study).forEach(([date, v]) => {
    const sec = typeof v === "object"
      ? Number(v.seconds) || Number(v.minutes || v.studyMinutes || 0) * 60
      : Number(v);

    if (Number.isFinite(sec) && sec > 0) {
      out.studyByDate[date] = Math.round(sec);
    }
  });

  if (raw.dailySnapshots && typeof raw.dailySnapshots === "object") {
    Object.entries(raw.dailySnapshots).forEach(([d, s]) => {
      if (!s) return;

      if (!out.studyByDate[d] && Number(s.studyMinutes) > 0) {
        out.studyByDate[d] = Math.round(Number(s.studyMinutes) * 60);
      }

      if (Number(s.total) > 0 &&
          Number(s.completed) >= Number(s.total)) {
        out.completedDays[d] = true;
      }
    });
  }

  if (raw.completedDays && typeof raw.completedDays === "object") {
    Object.assign(out.completedDays, raw.completedDays);
  }

  if (raw.notified && typeof raw.notified === "object") {
    Object.assign(out.notified, raw.notified);
  }

  return out;
}

let data = emptyData();

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error(e);
    alert("Could not save data. Check your browser storage.");
  }
}

function loadData() {
  let raw = null;

  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch (e) {}

  if (!raw) {
    for (const key of OLD_KEYS) {
      try {
        raw = JSON.parse(localStorage.getItem(key) || "null");
        if (raw) break;
      } catch (e) {}
    }
  }

  data = normalizeData(raw);
  saveData();
}

function getTasks(date = todayKey()) {
  return Array.isArray(data.tasks[date]) ? data.tasks[date] : [];
}

function setTasks(date, list) {
  if (list.length) {
    data.tasks[date] = list;
  } else {
    delete data.tasks[date];
  }
}

function studySeconds(date = todayKey()) {
  return Number(data.studyByDate[date] || 0);
}

function updateStreak() {
  let count = 0;
  let missed = 0;
  let key = todayKey();

  for (let i = 0; i < 3650; i++) {
    if (data.completedDays[key]) {
      count++;
      missed = 0;
    } else if (++missed >= 2) {
      break;
    }

    key = addDays(key, -1);
  }

  data.bestStreak = Math.max(
    Number(data.bestStreak) || 0,
    count
  );
}

function updateDayCompletion(date = todayKey()) {
  const tasks = getTasks(date);

  const fixedDone = data.fixedTargets.filter(
    t => t.completedDate === date
  ).length;

  const hasItems = tasks.length > 0 || data.fixedTargets.length > 0;

  if (
    hasItems &&
    tasks.every(t => t.completed) &&
    fixedDone === data.fixedTargets.length
  ) {
    data.completedDays[date] = true;
  } else {
    delete data.completedDays[date];
  }

  updateStreak();
  saveData();
}

function fixedDoneToday(t) {
  return t.completedDate === todayKey();
}
function updateMainUI() {
  const d = todayKey();
  const tasks = getTasks(d);
  const done = tasks.filter(t => t.completed).length;

  const fDone = data.fixedTargets.filter(
    f => f.completedDate === d
  ).length;

  const fTotal = data.fixedTargets.length;
  const total = tasks.length + fTotal;
  const complete = done + fDone;
  const pct = total ? Math.round(complete / total * 100) : 0;

  if ($("todayDate")) $("todayDate").textContent = dateLong(d);
  if ($("progressPercent")) $("progressPercent").textContent = `${pct}%`;
  if ($("progressFill")) $("progressFill").style.width = `${pct}%`;
  if ($("progressText")) {
    $("progressText").textContent = `${complete} of ${total} completed`;
  }

  if ($("dailyTargetName")) {
    $("dailyTargetName").textContent = tasks.length
      ? `${tasks.length} task${tasks.length === 1 ? "" : "s"} planned`
      : "No tasks planned";
  }

  if ($("dailyTargetTime")) {
    $("dailyTargetTime").textContent = tasks.some(t => t.time)
      ? tasks.filter(t => t.time).map(t => timeLabel(t.time)).join(" • ")
      : "No task time set";
  }

  if ($("regularTargetProgress")) {
    $("regularTargetProgress").textContent = `${done} / ${tasks.length} completed`;
  }

  if ($("dailyStatus")) {
    $("dailyStatus").textContent = !tasks.length
      ? "No tasks planned"
      : done === tasks.length
        ? "All regular tasks completed"
        : "Keep going";
  }

  if ($("fixedTargetName")) {
    $("fixedTargetName").textContent = fTotal
      ? `${fTotal} fixed target${fTotal === 1 ? "" : "s"}`
      : "No fixed targets";
  }

  if ($("fixedTargetTime")) {
    $("fixedTargetTime").textContent = data.fixedTargets.some(t => t.time)
      ? data.fixedTargets.filter(t => t.time).map(t => timeLabel(t.time)).join(" • ")
      : "No fixed target time set";
  }

  if ($("fixedStatus")) {
    $("fixedStatus").textContent = `${fDone} / ${fTotal} completed today`;
  }

  if ($("bestStreak")) $("bestStreak").textContent = data.bestStreak;

  if ($("todayTaskSummary")) {
    $("todayTaskSummary").textContent = `${done} / ${tasks.length} completed`;
  }

  if ($("todayFixedSummary")) {
    $("todayFixedSummary").textContent = `${fDone} / ${fTotal} completed`;
  }

  if ($("todayStudySummary")) {
    $("todayStudySummary").textContent = minutesLabel(studySeconds(d));
  }

  if ($("studyTimeToday")) {
    $("studyTimeToday").textContent = minutesLabel(studySeconds(d));
  }

  updateHistory();
}

function updateHistory() {
  const box = $("history");
  if (!box) return;

  box.innerHTML = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(todayKey(), i - 6);
    const tasks = getTasks(d);

    const done = tasks.filter(t => t.completed).length +
      data.fixedTargets.filter(t => t.completedDate === d).length;

    const total = tasks.length + data.fixedTargets.length;
    const pct = total ? Math.round(done / total * 100) : 0;

    return `
      <div class="history-item">
        <div class="history-date">${esc(dateShort(d))}</div>
        <div class="history-bar">
          <div class="history-fill" style="width:${pct}%"></div>
        </div>
        <div class="history-percent">${pct}%</div>
      </div>
    `;
  }).join("");
}

const VIEW_IDS = [
  "regularTasksView",
  "regularPlanner",
  "fixedTargetsView",
  "weeklyStatsView"
];

function showView(viewId) {
  $("mainDashboard")?.classList.add("hidden");

  VIEW_IDS.forEach(v => {
    $(v)?.classList.add("hidden");
  });

  $(viewId)?.classList.remove("hidden");
}

function closeAllViews() {
  VIEW_IDS.forEach(v => {
    $(v)?.classList.add("hidden");
  });

  $("mainDashboard")?.classList.remove("hidden");
}

function openRegularTasks() {
  showView("regularTasksView");

  if ($("regularTasksDate")) {
    $("regularTasksDate").textContent = dateLong();
  }

  renderRegularTasks();
}

function renderRegularTasks() {
  const box = $("regularTasksList");
  if (!box) return;

  const tasks = getTasks();
  const done = tasks.filter(t => t.completed).length;
  const pct = tasks.length ? Math.round(done / tasks.length * 100) : 0;

  box.innerHTML = tasks.length
    ? tasks.map(t => `
      <div class="task-row ${t.completed ? "completed" : ""}">
        <label>
          <input type="checkbox"
            data-action="toggle-task"
            data-id="${esc(t.id)}"
            ${t.completed ? "checked" : ""}>
          <span>${esc(t.name)}</span>
        </label>

        <span class="task-time">${esc(timeLabel(t.time))}</span>

        <button type="button"
          data-action="delete-task"
          data-id="${esc(t.id)}">
          Delete
        </button>
      </div>
    `).join("")
    : '<p class="empty-state">No tasks added for today.</p>';

  if ($("regularTasksProgress")) {
    $("regularTasksProgress").textContent = `${done} / ${tasks.length}`;
  }

  if ($("regularTasksProgressFill")) {
    $("regularTasksProgressFill").style.width = `${pct}%`;
  }

  if ($("regularTasksCount")) {
    $("regularTasksCount").textContent =
      `${tasks.length} task${tasks.length === 1 ? "" : "s"}`;
  }
}

function toggleTask(taskId) {
  const t = getTasks().find(x => x.id === taskId);
  if (!t) return;

  t.completed = !t.completed;

  updateDayCompletion();
  updateMainUI();
  renderRegularTasks();
  renderPlanner();
}

function deleteTask(taskId, date = todayKey()) {
  setTasks(
    date,
    getTasks(date).filter(t => t.id !== taskId)
  );

  updateDayCompletion(date);
  updateMainUI();
  renderRegularTasks();
  renderPlanner();
}

function completeAllRegular() {
  getTasks().forEach(t => {
    t.completed = true;
  });

  updateDayCompletion();
  updateMainUI();
  renderRegularTasks();
  renderPlanner();
}

function openTaskModal(date = todayKey()) {
  if ($("taskNameInput")) $("taskNameInput").value = "";
  if ($("taskDateInput")) $("taskDateInput").value = date;
  if ($("taskTimeInput")) $("taskTimeInput").value = "";

  $("taskModal")?.classList.remove("hidden");
}

function closeTaskModal() {
  $("taskModal")?.classList.add("hidden");
}

function saveTask() {
  const name = $("taskNameInput")?.value.trim();
  const date = $("taskDateInput")?.value || todayKey();
  const time = $("taskTimeInput")?.value || "";

  if (!name) {
    alert("Please enter a task name.");
    $("taskNameInput")?.focus();
    return;
  }

  const task = {
    id: id("task"),
    name,
    date,
    time,
    completed: false
  };

  const list = getTasks(date);
  list.push(task);
  setTasks(date, list);

  saveData();
  closeTaskModal();
  updateDayCompletion(date);
  updateMainUI();
  renderRegularTasks();
  renderPlanner();

  scheduleTaskReminder(task);
}

let plannerDate = todayKey();

function openPlanner() {
  showView("regularPlanner");

  plannerDate = todayKey();

  if ($("plannerDate")) {
    $("plannerDate").value = plannerDate;
  }

  renderPlanner();
}

function renderPlanner() {
  const box = $("plannerTasksList");
  if (!box) return;

  const d = $("plannerDate")?.value || plannerDate;
  const tasks = getTasks(d);

  plannerDate = d;

  box.innerHTML = tasks.length
    ? tasks.map(t => `
      <div class="task-row ${t.completed ? "completed" : ""}">
        <label>
          <input type="checkbox"
            data-action="toggle-planner"
            data-id="${esc(t.id)}"
            ${t.completed ? "checked" : ""}>
          <span>${esc(t.name)}</span>
        </label>

        <span class="task-time">${esc(timeLabel(t.time))}</span>

        <button type="button"
          data-action="delete-planner"
          data-id="${esc(t.id)}">
          Delete
        </button>
      </div>
    `).join("")
    : '<p class="empty-state">No tasks planned for this date.</p>';
}

function togglePlannerTask(taskId) {
  const d = $("plannerDate")?.value || plannerDate;
  const t = getTasks(d).find(x => x.id === taskId);

  if (!t) return;

  t.completed = !t.completed;

  updateDayCompletion(d);
  updateMainUI();
  renderPlanner();

  if (d === todayKey()) renderRegularTasks();
}

function saveRegularPlan() {
  plannerDate = $("plannerDate")?.value || todayKey();

  saveData();
  updateMainUI();
  renderPlanner();

  if (plannerDate === todayKey()) renderRegularTasks();

  alert("Your plan has been saved.");
}

function openFixedTargets() {
  showView("fixedTargetsView");
  renderFixedTargets();
}

function renderFixedTargets() {
  const box = $("fixedTargetsList");
  if (!box) return;

  box.innerHTML = data.fixedTargets.length
    ? data.fixedTargets.map(t => {
      const done = fixedDoneToday(t);

      return `
        <div class="fixed-target-row ${done ? "completed" : ""}">
          <label>
            <input type="checkbox"
              data-action="toggle-fixed"
              data-id="${esc(t.id)}"
              ${done ? "checked" : ""}>
            <span>${esc(t.name)}</span>
          </label>

          <span class="task-time">${esc(timeLabel(t.time))}</span>

          <button type="button"
            data-action="delete-fixed"
            data-id="${esc(t.id)}">
            Delete
          </button>
        </div>
      `;
    }).join("")
    : '<p class="empty-state">No fixed targets added yet.</p>';

  if ($("fixedTargetsCount")) {
    $("fixedTargetsCount").textContent =
      `${data.fixedTargets.length} target${data.fixedTargets.length === 1 ? "" : "s"}`;
  }
}

function toggleFixedTarget(targetId) {
  const t = data.fixedTargets.find(x => x.id === targetId);
  if (!t) return;

  t.completedDate = fixedDoneToday(t) ? "" : todayKey();

  updateDayCompletion();
  updateMainUI();
  renderFixedTargets();
}

function deleteFixedTarget(targetId) {
  data.fixedTargets = data.fixedTargets.filter(t => t.id !== targetId);

  updateDayCompletion();
  updateMainUI();
  renderFixedTargets();
}

function openTargetModal() {
  if ($("modalTitle")) {
    $("modalTitle").textContent = "Add Fixed Target";
  }

  if ($("targetInput")) $("targetInput").value = "";
  if ($("timeInput")) $("timeInput").value = "";

  $("modal")?.classList.remove("hidden");
}

function closeTargetModal() {
  $("modal")?.classList.add("hidden");
}

function saveTarget() {
  const name = $("targetInput")?.value.trim();
  const time = $("timeInput")?.value || "";

  if (!name) {
    alert("Please enter a target name.");
    $("targetInput")?.focus();
    return;
  }

  data.fixedTargets.push({
    id: id("fixed"),
    name,
    time,
    completedDate: ""
  });

  saveData();
  closeTargetModal();
  updateDayCompletion();
  updateMainUI();
  renderFixedTargets();
}
function weeklyDays() {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(todayKey(), i - 6);
    const tasks = getTasks(date);

    return {
      date,
      seconds: studySeconds(date),
      done: tasks.filter(t => t.completed).length +
        data.fixedTargets.filter(t => t.completedDate === date).length,
      total: tasks.length + data.fixedTargets.length
    };
  });
}

function updateWeeklyStatistics() {
  const days = weeklyDays();
  const recorded = days.filter(d => d.seconds > 0);

  if ($("weeklyStatsDateRange")) {
    $("weeklyStatsDateRange").textContent =
      `${dateShort(days[0].date)} – ${dateShort(days[6].date)}`;
  }

  const hi = recorded.length
    ? recorded.reduce((a, b) => a.seconds > b.seconds ? a : b)
    : null;

  const lo = recorded.length
    ? recorded.reduce((a, b) => a.seconds < b.seconds ? a : b)
    : null;

  if ($("highestStudyTime")) {
    $("highestStudyTime").textContent = hi ? minutesLabel(hi.seconds) : "—";
  }

  if ($("highestStudyDay")) {
    $("highestStudyDay").textContent = hi ? dateShort(hi.date) : "No record";
  }

  if ($("lowestStudyTime")) {
    $("lowestStudyTime").textContent = lo ? minutesLabel(lo.seconds) : "—";
  }

  if ($("lowestStudyDay")) {
    $("lowestStudyDay").textContent = lo ? dateShort(lo.date) : "No record";
  }

  if ($("weeklyStudyHistory")) {
    $("weeklyStudyHistory").innerHTML = recorded.length
      ? recorded.map(d => `
        <div class="history-item">
          <span>${esc(dateShort(d.date))}</span>
          <strong>${esc(minutesLabel(d.seconds))}</strong>
        </div>
      `).join("")
      : '<p class="empty-state">No study time recorded this week.</p>';
  }

  if ($("weeklyTaskHistory")) {
    $("weeklyTaskHistory").innerHTML = days.map(d => `
      <div class="history-item">
        <span>${esc(dateShort(d.date))}</span>
        <strong>${d.done} / ${d.total} completed</strong>
      </div>
    `).join("");
  }

  drawStudyChart(days);
}

function drawStudyChart(days = weeklyDays()) {
  const canvas = $("studyChart");
  if (!canvas) return;

  const vals = days.map(d => Math.round(d.seconds / 60));
  const has = vals.some(v => v > 0);

  $("studyChartEmpty")?.classList.toggle("hidden", has);

  const w = Math.max(300, canvas.clientWidth || 600);
  const h = 240;
  const ratio = window.devicePixelRatio || 1;

  canvas.width = w * ratio;
  canvas.height = h * ratio;
  canvas.style.height = `${h}px`;

  const c = canvas.getContext("2d");
  if (!c) return;

  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);

  const l = 40;
  const r = 12;
  const t = 16;
  const b = 34;
  const gw = w - l - r;
  const gh = h - t - b;
  const max = Math.max(60, ...vals);

  c.font = "11px Arial";
  c.fillStyle = "#667085";
  c.strokeStyle = "#d9dee8";

  for (let i = 0; i <= 4; i++) {
    const y = t + gh * i / 4;

    c.beginPath();
    c.moveTo(l, y);
    c.lineTo(w - r, y);
    c.stroke();

    c.fillText(String(Math.round(max * (4 - i) / 4)), 4, y + 4);
  }

  const pts = vals.map((v, i) => ({
    x: l + gw * i / 6,
    y: t + gh - (v / max) * gh
  }));

  c.strokeStyle = "#4f46e5";
  c.lineWidth = 2.5;
  c.beginPath();

  pts.forEach((p, i) => {
    if (i) c.lineTo(p.x, p.y);
    else c.moveTo(p.x, p.y);
  });

  c.stroke();

  pts.forEach((p, i) => {
    c.fillStyle = "#4f46e5";
    c.beginPath();
    c.arc(p.x, p.y, 4, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#667085";
    c.textAlign = "center";

    c.fillText(
      dateObj(days[i].date).toLocaleDateString("en-IN", {
        weekday: "short"
      }),
      p.x,
      h - 10
    );
  });

  c.textAlign = "left";
}

function openWeeklyStats() {
  showView("weeklyStatsView");
  updateWeeklyStatistics();
}

// Study timer
let timerMode = "stopwatch";
let timerRunning = false;
let timerInterval = null;
let elapsedStopwatch = 0;
let countdownRemaining = 0;
let timerLastTick = 0;

function updateTimerDisplay() {
  const sec = timerMode === "countdown"
    ? countdownRemaining
    : elapsedStopwatch +
      (timerRunning ? Math.floor((Date.now() - timerLastTick) / 1000) : 0);

  if ($("timerDisplay")) {
    $("timerDisplay").textContent = clock(sec);
  }
}

function recordStudy(seconds) {
  if (seconds <= 0) return;

  const d = todayKey();

  data.studyByDate[d] = studySeconds(d) + seconds;

  saveData();
  updateMainUI();
}

function stopTimerInterval() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
}

function startStudyTimer() {
  if (timerRunning) return;

  if (timerMode === "countdown" && countdownRemaining <= 0) {
    const m = Number($("countdownMinutes")?.value);

    if (!Number.isFinite(m) || m <= 0) {
      alert("Enter valid countdown minutes.");
      return;
    }

    countdownRemaining = Math.round(m * 60);
  }

  timerRunning = true;
  timerLastTick = Date.now();

  stopTimerInterval();

  timerInterval = setInterval(() => {
    const now = Date.now();
    const sec = Math.floor((now - timerLastTick) / 1000);

    if (sec <= 0) return;

    timerLastTick += sec * 1000;

    if (timerMode === "stopwatch") {
      elapsedStopwatch += sec;
    } else {
      countdownRemaining = Math.max(0, countdownRemaining - sec);
    }

    recordStudy(sec);
    updateTimerDisplay();

    if (timerMode === "countdown" && countdownRemaining === 0) {
      pauseStudyTimer();
      $("timerEndedReminder")?.classList.remove("hidden");
    }
  }, 250);
}

function pauseStudyTimer() {
  if (!timerRunning) return;

  const sec = Math.floor((Date.now() - timerLastTick) / 1000);

  if (sec > 0) {
    if (timerMode === "stopwatch") {
      elapsedStopwatch += sec;
    } else {
      countdownRemaining = Math.max(0, countdownRemaining - sec);
    }

    recordStudy(sec);
  }

  timerRunning = false;
  stopTimerInterval();
  updateTimerDisplay();
}

function resetStudyTimer() {
  pauseStudyTimer();

  elapsedStopwatch = 0;
  countdownRemaining = 0;

  updateTimerDisplay();
}

function setTimerMode(mode) {
  pauseStudyTimer();

  timerMode = mode;
  elapsedStopwatch = 0;
  countdownRemaining = 0;

  $("stopwatchMode")?.classList.toggle("active", mode === "stopwatch");
  $("countdownMode")?.classList.toggle("active", mode === "countdown");
  $("countdownInput")?.classList.toggle("hidden", mode !== "countdown");

  updateTimerDisplay();
}

function addManualStudyTime() {
  const input = $("manualStudyTime");
  const m = Number(input?.value);

  if (!Number.isFinite(m) || m <= 0) {
    alert("Enter valid study minutes.");
    return;
  }

  recordStudy(Math.round(m * 60));

  if (input) input.value = "";
}

// Notifications and reminders
let reminderTimers = {};
let activeReminderId = null;
let repeatReminderTimer = null;

function sendNotification(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }

  try {
    new Notification(title, { body });
  } catch (e) {
    console.warn(e);
  }
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    alert("Notifications are not supported in this browser.");
    return;
  }

  try {
    const p = await Notification.requestPermission();

    if (p === "granted") {
      alert("Notifications enabled.");

      if ($("notificationBtn")) {
        $("notificationBtn").textContent = "Notifications Enabled";
      }
    } else {
      alert("Notification permission was not granted.");
    }
  } catch (e) {
    alert("Could not request notification permission.");
  }
}

function findTask(taskId) {
  for (const list of Object.values(data.tasks)) {
    if (Array.isArray(list)) {
      const t = list.find(x => x.id === taskId);
      if (t) return t;
    }
  }

  return null;
}

function showReminder(task) {
  activeReminderId = task.id;

  if ($("reminderText")) {
    $("reminderText").textContent = `It is time to complete: ${task.name}`;
  }

  $("reminder")?.classList.remove("hidden");

  sendNotification(
    "Daily Target Reminder",
    `Time for: ${task.name}`
  );
}

function scheduleTaskReminder(task) {
  if (!task.time || !task.date) return;

  if (reminderTimers[task.id]) {
    clearTimeout(reminderTimers[task.id]);
  }

  const due = new Date(`${task.date}T${task.time}:00`).getTime();
  const delay = due - Date.now();

  if (delay <= 0) return;

  reminderTimers[task.id] = setTimeout(() => {
    const t = findTask(task.id);

    if (t && !t.completed) {
      showReminder(t);
    }
  }, delay);
}

function scheduleAllReminders() {
  Object.values(data.tasks).forEach(list => {
    if (Array.isArray(list)) {
      list.forEach(t => {
        if (!t.completed) scheduleTaskReminder(t);
      });
    }
  });
}

function closeReminder() {
  $("reminder")?.classList.add("hidden");
  activeReminderId = null;
}

function remindLater() {
  const taskId = activeReminderId;

  closeReminder();

  if (!taskId) return;

  if (repeatReminderTimer) {
    clearTimeout(repeatReminderTimer);
  }

  repeatReminderTimer = setTimeout(() => {
    const t = findTask(taskId);

    if (t && !t.completed) {
      showReminder(t);

      sendNotification(
        "Task Reminder",
        `${t.name} is still incomplete.`
      );
    }
  }, 60 * 60 * 1000);
}

// Button connections
function bindEvents() {
  $("openRegularTarget")?.addEventListener("click", openRegularTasks);
  $("editDaily")?.addEventListener("click", openPlanner);
  $("openFixedTargets")?.addEventListener("click", openFixedTargets);
  $("openWeeklyStats")?.addEventListener("click", openWeeklyStats);

  [
    "closeRegularTasks",
    "closeRegularPlanner",
    "closeFixedTargets",
    "closeWeeklyStats"
  ].forEach(id => {
    $(id)?.addEventListener("click", closeAllViews);
  });

  $("addTaskBtn")?.addEventListener("click", () => {
    openTaskModal(todayKey());
  });

  $("addTaskFromPlanner")?.addEventListener("click", () => {
    openTaskModal($("plannerDate")?.value || todayKey());
  });

  $("closeTaskModal")?.addEventListener("click", closeTaskModal);
  $("saveTaskBtn")?.addEventListener("click", saveTask);

  $("plannerDate")?.addEventListener("change", renderPlanner);
  $("saveRegularPlan")?.addEventListener("click", saveRegularPlan);

  $("completeAllRegular")?.addEventListener("click", completeAllRegular);
  $("completeAllRegularFromView")?.addEventListener("click", completeAllRegular);

  $("addFixedTarget")?.addEventListener("click", openTargetModal);
  $("closeModal")?.addEventListener("click", closeTargetModal);
  $("saveTarget")?.addEventListener("click", saveTarget);

  $("regularTasksList")?.addEventListener("change", e => {
    const x = e.target;

    if (x.matches('[data-action="toggle-task"]')) {
      toggleTask(x.dataset.id);
    }
  });

  $("regularTasksList")?.addEventListener("click", e => {
    const x = e.target.closest('[data-action="delete-task"]');

    if (x) deleteTask(x.dataset.id);
  });

  $("plannerTasksList")?.addEventListener("change", e => {
    const x = e.target;

    if (x.matches('[data-action="toggle-planner"]')) {
      togglePlannerTask(x.dataset.id);
    }
  });

  $("plannerTasksList")?.addEventListener("click", e => {
    const x = e.target.closest('[data-action="delete-planner"]');

    if (x) {
      deleteTask(
        x.dataset.id,
        $("plannerDate")?.value || plannerDate
      );
    }
  });

  $("fixedTargetsList")?.addEventListener("change", e => {
    const x = e.target;

    if (x.matches('[data-action="toggle-fixed"]')) {
      toggleFixedTarget(x.dataset.id);
    }
  });

  $("fixedTargetsList")?.addEventListener("click", e => {
    const x = e.target.closest('[data-action="delete-fixed"]');

    if (x) deleteFixedTarget(x.dataset.id);
  });

  $("stopwatchMode")?.addEventListener("click", () => {
    setTimerMode("stopwatch");
  });

  $("countdownMode")?.addEventListener("click", () => {
    setTimerMode("countdown");
  });

  $("startStudyTimer")?.addEventListener("click", startStudyTimer);
  $("pauseStudyTimer")?.addEventListener("click", pauseStudyTimer);
  $("resetStudyTimer")?.addEventListener("click", resetStudyTimer);

  $("saveManualStudyTime")?.addEventListener("click", addManualStudyTime);

  $("notificationBtn")?.addEventListener("click", requestNotificationPermission);

  $("reminderComplete")?.addEventListener("click", () => {
    const t = activeReminderId ? findTask(activeReminderId) : null;

    if (t && !t.completed) {
      t.completed = true;

      updateDayCompletion(t.date);
      updateMainUI();
      renderRegularTasks();
      renderPlanner();
    }

    closeReminder();
  });

  $("remindLater")?.addEventListener("click", remindLater);

  $("closeTimerEndedReminder")?.addEventListener("click", () => {
    $("timerEndedReminder")?.classList.add("hidden");
  });

  $("taskModal")?.addEventListener("click", e => {
    if (e.target === $("taskModal")) closeTaskModal();
  });

  $("modal")?.addEventListener("click", e => {
    if (e.target === $("modal")) closeTargetModal();
  });

  window.addEventListener("resize", () => {
    if (!$("weeklyStatsView")?.classList.contains("hidden")) {
      drawStudyChart();
    }
  });
}

function initApp() {
  loadData();
  updateStreak();
  saveData();

  bindEvents();
  updateMainUI();

  renderRegularTasks();
  renderFixedTargets();
  updateTimerDisplay();
  scheduleAllReminders();

  if (
    "Notification" in window &&
    Notification.permission === "granted" &&
    $("notificationBtn")
  ) {
    $("notificationBtn").textContent = "Notifications Enabled";
  }

  console.log("Daily Target initialized successfully.");
}

document.addEventListener("DOMContentLoaded", initApp);
