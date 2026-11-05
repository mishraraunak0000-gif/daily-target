// =========================================================
// DAILY TARGET — UPDATED JAVASCRIPT
// PART 1 OF 3
// =========================================================

const STORAGE_KEY = "dailyTargetApp_final_v2";

const OLD_KEYS = [
  "dailyTargetApp_final_v1",
  "dailyTargetApp_v1",
  "dailyTargetApp_v2"
];

const $ = (id) => document.getElementById(id);

// =========================================================
// DATE / ID HELPERS
// =========================================================

function todayKey() {
  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dateFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);

  return new Date(year, month - 1, day);
}

function makeId(prefix = "id") {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatDateLong(key = todayKey()) {
  return dateFromKey(key).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function formatDateShort(key) {
  return dateFromKey(key).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function dateLabel(key) {
  return dateFromKey(key).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function formatTime(time) {
  if (!time) return "No time set";

  const [hours, minutes] = time.split(":").map(Number);

  const d = new Date();

  d.setHours(hours, minutes, 0, 0);

  return d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatClock(milliseconds) {
  const totalSeconds = Math.max(
    0,
    Math.floor(milliseconds / 1000)
  );

  const hours = Math.floor(totalSeconds / 3600);

  const minutes = Math.floor(
    (totalSeconds % 3600) / 60
  );

  const seconds = totalSeconds % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatMinutes(seconds) {
  return `${Math.floor(Math.max(0, seconds) / 60)} min`;
}

function escapeHtml(value) {
  return String(value).replace(
    /[&<>'"]/g,
    (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;"
    })[character]
  );
}

// =========================================================
// DATA
// =========================================================

function emptyData() {
  return {
    version: 2,

    fixedTargets: [],

    tasks: {},

    studyByDate: {},

    completedDays: {},

    notified: {},

    bestStreak: 0,

    streak: 0
  };
}

function normalizeTask(
  task,
  dateFallback = todayKey()
) {
  return {
    id:
      task.id ||
      makeId("task"),

    name:
      String(
        task.name ||
        task.title ||
        ""
      ).trim(),

    date:
      task.date ||
      dateFallback,

    time:
      task.time ||
      "",

    completed:
      Boolean(
        task.completed ||
        task.done
      )
  };
}

function normalizeFixed(target) {
  const completedDate =
    target.completedDate ||
    (
      target.completed
        ? todayKey()
        : ""
    );

  return {
    id:
      target.id ||
      makeId("fixed"),

    name:
      String(
        target.name ||
        target.title ||
        ""
      ).trim(),

    time:
      target.time ||
      "",

    completed:
      completedDate === todayKey(),

    completedDate
  };
}

function normalizeData(input) {
  const data = emptyData();

  if (
    Number.isFinite(
      Number(input.bestStreak)
    )
  ) {
    data.bestStreak =
      Number(input.bestStreak);
  }

  if (
    Number.isFinite(
      Number(input.streak)
    )
  ) {
    data.streak =
      Number(input.streak);
  }

  if (Array.isArray(input.fixedTargets)) {
    data.fixedTargets =
      input.fixedTargets
        .map(normalizeFixed)
        .filter(
          target => target.name
        );
  }

  if (
    input.tasks &&
    typeof input.tasks === "object"
  ) {
    for (
      const [date, list]
      of Object.entries(input.tasks)
    ) {
      if (Array.isArray(list)) {
        data.tasks[date] =
          list
            .map(
              task =>
                normalizeTask(
                  task,
                  date
                )
            )
            .filter(
              task => task.name
            );
      }
    }
  }

  if (
    input.studyByDate &&
    typeof input.studyByDate === "object"
  ) {
    for (
      const [date, value]
      of Object.entries(input.studyByDate)
    ) {
      let seconds = 0;

      if (
        value &&
        typeof value === "object"
      ) {
        seconds =
          Number(
            value.seconds ||
            (
              Number(value.minutes || 0) *
              60
            ) ||
            0
          );
      } else {
        seconds =
          Number(value || 0);
      }

      if (
        Number.isFinite(seconds) &&
        seconds > 0
      ) {
        data.studyByDate[date] =
          Math.round(seconds);
      }
    }
  }

  if (
    input.completedDays &&
    typeof input.completedDays === "object"
  ) {
    data.completedDays = {
      ...input.completedDays
    };
  }

  if (
    input.notified &&
    typeof input.notified === "object"
  ) {
    data.notified = {
      ...input.notified
    };
  }

  return data;
}

// =========================================================
// OLD DATA MIGRATION
// =========================================================

function migrateData() {
  let currentData = null;

  try {
    currentData =
      JSON.parse(
        localStorage.getItem(
          STORAGE_KEY
        ) || "null"
      );
  } catch (_) {
    currentData = null;
  }

  if (currentData) {
    return normalizeData(currentData);
  }

  for (const key of OLD_KEYS) {
    try {
      const old =
        JSON.parse(
          localStorage.getItem(key) ||
          "null"
        );

      if (!old) {
        continue;
      }

      const migrated =
        emptyData();

      // Fixed targets

      if (
        Array.isArray(
          old.fixedTargets
        )
      ) {
        migrated.fixedTargets =
          old.fixedTargets
            .map(normalizeFixed)
            .filter(
              target => target.name
            );
      } else if (
        old.fixedTarget &&
        old.fixedTarget.name
      ) {
        migrated.fixedTargets.push(
          normalizeFixed(
            old.fixedTarget
          )
        );
      }

      // New-style tasks

      if (
        old.tasks &&
        typeof old.tasks === "object"
      ) {
        for (
          const [date, list]
          of Object.entries(old.tasks)
        ) {
          if (
            Array.isArray(list)
          ) {
            migrated.tasks[date] =
              list
                .map(
                  task =>
                    normalizeTask(
                      task,
                      date
                    )
                )
                .filter(
                  task => task.name
                );
          }
        }
      }

      // Old single daily target

      if (
        old.dailyTarget &&
        old.dailyTarget.name
      ) {
        const date =
          old.dailyTarget.date ||
          todayKey();

        migrated.tasks[date] =
          migrated.tasks[date] || [];

        migrated.tasks[date].push(
          normalizeTask(
            {
              name:
                old.dailyTarget.name,

              time:
                old.dailyTarget.time,

              completed:
                old.dailyTarget.completed,

              date
            },
            date
          )
        );
      }

      // Study history

      if (
        old.studyByDate &&
        typeof old.studyByDate === "object"
      ) {
        migrated.studyByDate = {
          ...old.studyByDate
        };
      } else if (
        old.studyTimeByDate &&
        typeof old.studyTimeByDate === "object"
      ) {
        migrated.studyByDate = {
          ...old.studyTimeByDate
        };
      }

      // Completed days

      if (
        old.completedDays &&
        typeof old.completedDays === "object"
      ) {
        migrated.completedDays = {
          ...old.completedDays
        };
      }

      // Streak information

      if (
        Number.isFinite(
          Number(old.bestStreak)
        )
      ) {
        migrated.bestStreak =
          Number(old.bestStreak);
      }

      if (
        Number.isFinite(
          Number(old.streak)
        )
      ) {
        migrated.streak =
          Number(old.streak);
      }

      return normalizeData(migrated);

    } catch (_) {
      // Try the next old storage key.
    }
  }

  return emptyData();
}

let data = migrateData();

// =========================================================
// APPLICATION STATE
// =========================================================

let plannerDate =
  todayKey();

let reminderTimer =
  null;

let notificationCheckTimer =
  null;

// =========================================================
// TIMER STATE
// =========================================================

const timer = {
  mode:
    "stopwatch",

  running:
    false,

  startedAt:
    null,

  elapsedMs:
    0,

  savedMs:
    0,

  countdownDurationMs:
    0,

  countdownRemainingMs:
    0,

  lastDisplaySecond:
    -1
};

// =========================================================
// STORAGE
// =========================================================

function save() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(data)
    );
  } catch (error) {
    console.error(
      "Could not save application data:",
      error
    );
  }
}

// =========================================================
// TASK HELPERS
// =========================================================

function getTasks(
  date = todayKey()
) {
  return Array.isArray(
    data.tasks[date]
  )
    ? data.tasks[date]
    : [];
}

function setTasks(
  date,
  tasks
) {
  if (
    Array.isArray(tasks) &&
    tasks.length > 0
  ) {
    data.tasks[date] =
      tasks;
  } else {
    delete data.tasks[date];
  }
}

function getStudySeconds(
  date = todayKey()
) {
  return Number(
    data.studyByDate[date] || 0
  );
}

function formatTaskSummary(
  tasks
) {
  const completed =
    tasks.filter(
      task =>
        task.completed
    ).length;

  return `${completed} / ${tasks.length} completed`;
}

// =========================================================
// FIXED TARGET DAILY RESET
// =========================================================

function resetFixedTargetsForToday() {
  const today =
    todayKey();

  let changed =
    false;

  data.fixedTargets.forEach(
    target => {
      if (
        target.completedDate !==
        today
      ) {
        target.completed = false;

        target.completedDate =
          today;

        changed = true;
      }
    }
  );

  if (changed) {
    save();
  }
}

// =========================================================
// STREAK
// =========================================================

function updateDayCompletion(
  date
) {
  const tasks =
    getTasks(date);

  const fixedCount =
    data.fixedTargets.length;

  const fixedDone =
    data.fixedTargets.filter(
      target =>
        target.completed
    ).length;

  const hasItems =
    tasks.length > 0 ||
    fixedCount > 0;

  const tasksComplete =
    tasks.length === 0 ||
    tasks.every(
      task =>
        task.completed
    );

  const complete =
    hasItems &&
    tasksComplete &&
    fixedDone === fixedCount;

  if (complete) {
    data.completedDays[date] =
      true;
  } else {
    delete data.completedDays[date];
  }

  updateStreak();

  save();
}

function updateStreak() {
  let current =
    0;

  let misses =
    0;

  const previousBest =
    Number(
      data.bestStreak || 0
    );

  const date =
    new Date();

  while (true) {
    const key =
      `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}-${String(
        date.getDate()
      ).padStart(2, "0")}`;

    if (
      data.completedDays[key]
    ) {
      current++;
      misses = 0;
    } else {
      misses++;

      // One missed day is allowed.
      // Two consecutive missed days break the streak.

      if (
        misses >= 2
      ) {
        break;
      }
    }

    date.setDate(
      date.getDate() - 1
    );
  }

  data.streak =
    current;

  data.bestStreak =
    Math.max(
      previousBest,
      current
    );
}

// =========================================================
// END OF PART 1
// =========================================================
// ===============================
// MAIN DASHBOARD
// ===============================

function updateMainUI() {
  resetFixedTargetsForToday();
  updateStreak();

  const today = todayKey();

  const todayTasks = data.tasks.filter(t => t.date === today);
  const completedTasks = todayTasks.filter(t => t.completed).length;

  const fixedDone = data.fixedTargets.filter(t => t.completedDate === today).length;
  const fixedTotal = data.fixedTargets.length;

  const regularDone = completedTasks;
  const regularTotal = todayTasks.length;

  const totalDone = fixedDone + regularDone;
  const totalTasks = fixedTotal + regularTotal;

  const percentage = totalTasks
    ? Math.round((totalDone / totalTasks) * 100)
    : 0;

  const progress = document.getElementById("progressPercent");
  if (progress) progress.textContent = percentage + "%";

  const progressBar = document.getElementById("progressBar");
  if (progressBar) progressBar.style.width = percentage + "%";

  const completedCount = document.getElementById("completedCount");
  if (completedCount) completedCount.textContent = totalDone;

  const totalCount = document.getElementById("totalCount");
  if (totalCount) totalCount.textContent = totalTasks;

  const fixedProgress = document.getElementById("fixedProgress");
  if (fixedProgress) {
    fixedProgress.textContent = `${fixedDone}/${fixedTotal}`;
  }

  const regularProgress = document.getElementById("regularProgress");
  if (regularProgress) {
    regularProgress.textContent = `${regularDone}/${regularTotal}`;
  }

  const todayDate = document.getElementById("todayDate");
  if (todayDate) {
    todayDate.textContent = new Date().toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  updateHistory();
  updateWeeklyStats();
  updateStudyGraph();
}


// ===============================
// HISTORY
// ===============================

function updateHistory() {
  const container = document.getElementById("historyList");
  if (!container) return;

  const history = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const key = date.toISOString().split("T")[0];

    const snapshot = data.dailySnapshots[key];

    history.push({
      date: key,
      completed: snapshot ? snapshot.completed : 0,
      total: snapshot ? snapshot.total : 0
    });
  }

  container.innerHTML = history.map(day => {
    const percentage = day.total
      ? Math.round((day.completed / day.total) * 100)
      : 0;

    const formattedDate = new Date(day.date + "T00:00:00")
      .toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
      });

    return `
      <div class="history-item">
        <div class="history-date">${formattedDate}</div>
        <div class="history-bar">
          <div class="history-fill" style="width:${percentage}%"></div>
        </div>
        <div class="history-percent">${percentage}%</div>
      </div>
    `;
  }).join("");
}


// ===============================
// VIEW NAVIGATION
// ===============================

function showView(viewId) {
  closeAllViews();

  const view = document.getElementById(viewId);
  if (view) {
    view.classList.add("active");
  }
}

function closeAllViews() {
  document.querySelectorAll(".view").forEach(view => {
    view.classList.remove("active");
  });
}


// ===============================
// REGULAR TASKS
// ===============================

function openRegularTasks() {
  showView("regularTasksView");
  renderRegularTasks();
}

function renderRegularTasks() {
  const container = document.getElementById("regularTasksList");
  if (!container) return;

  const today = todayKey();

  const tasks = data.tasks.filter(task => task.date === today);

  if (tasks.length === 0) {
    container.innerHTML = `
      <p class="empty-message">No tasks added for today.</p>
    `;
    return;
  }

  container.innerHTML = tasks.map(task => `
    <div class="task-item ${task.completed ? "completed" : ""}">
      <label>
        <input
          type="checkbox"
          ${task.completed ? "checked" : ""}
          onchange="toggleTask('${task.id}')"
        >
        <span>${escapeHtml(task.title)}</span>
      </label>

      <div class="task-time">
        ${task.time ? escapeHtml(task.time) : ""}
      </div>

      <button onclick="deleteTask('${task.id}')">Delete</button>
    </div>
  `).join("");
}


// ===============================
// PLANNER
// ===============================

function openPlanner() {
  showView("plannerView");
  renderPlanner();
}

function renderPlanner() {
  const container = document.getElementById("plannerList");
  if (!container) return;

  const selectedDateInput = document.getElementById("plannerDate");
  const selectedDate = selectedDateInput?.value || todayKey();

  const tasks = data.tasks.filter(task => task.date === selectedDate);

  if (tasks.length === 0) {
    container.innerHTML = `
      <p class="empty-message">No tasks planned for this date.</p>
    `;
    return;
  }

  container.innerHTML = tasks.map(task => `
    <div class="task-item ${task.completed ? "completed" : ""}">
      <label>
        <input
          type="checkbox"
          ${task.completed ? "checked" : ""}
          onchange="toggleTask('${task.id}')"
        >
        <span>${escapeHtml(task.title)}</span>
      </label>

      <div class="task-time">
        ${task.time ? escapeHtml(task.time) : ""}
      </div>

      <button onclick="deleteTask('${task.id}')">Delete</button>
    </div>
  `).join("");
}


// ===============================
// TASK MODAL
// ===============================

function openTaskModal() {
  const modal = document.getElementById("taskModal");
  if (modal) modal.classList.add("active");

  const titleInput = document.getElementById("taskTitle");
  if (titleInput) titleInput.value = "";

  const timeInput = document.getElementById("taskTime");
  if (timeInput) timeInput.value = "";

  const dateInput = document.getElementById("taskDate");
  if (dateInput) dateInput.value = todayKey();
}

function closeTaskModal() {
  const modal = document.getElementById("taskModal");
  if (modal) modal.classList.remove("active");
}

function saveTask() {
  const titleInput = document.getElementById("taskTitle");
  const timeInput = document.getElementById("taskTime");
  const dateInput = document.getElementById("taskDate");

  const title = titleInput?.value.trim();
  const time = timeInput?.value || "";
  const date = dateInput?.value || todayKey();

  if (!title) {
    alert("Please enter a task name.");
    return;
  }

  const task = {
    id: makeId(),
    title,
    time,
    date,
    completed: false,
    createdAt: Date.now()
  };

  data.tasks.push(task);

  saveData();
  closeTaskModal();

  renderRegularTasks();
  renderPlanner();
  updateMainUI();

  scheduleTaskReminder(task);
}


// ===============================
// COMPLETE ALL REGULAR TASKS
// ===============================

function completeAllRegular() {
  const today = todayKey();

  data.tasks.forEach(task => {
    if (task.date === today) {
      task.completed = true;
    }
  });

  saveData();
  updateDayCompletion(today);
  updateMainUI();
  renderRegularTasks();
  renderPlanner();
}


// ===============================
// FIXED TARGETS
// ===============================

function openFixedTargets() {
  showView("fixedTargetsView");
  renderFixedTargets();
}

function renderFixedTargets() {
  const container = document.getElementById("fixedTargetsList");
  if (!container) return;

  if (data.fixedTargets.length === 0) {
    container.innerHTML = `
      <p class="empty-message">No fixed targets added yet.</p>
    `;
    return;
  }

  const today = todayKey();

  container.innerHTML = data.fixedTargets.map(target => {
    const completed = target.completedDate === today;

    return `
      <div class="task-item ${completed ? "completed" : ""}">
        <label>
          <input
            type="checkbox"
            ${completed ? "checked" : ""}
            onchange="toggleFixedTarget('${target.id}')"
          >
          <span>${escapeHtml(target.title)}</span>
        </label>

        <button onclick="deleteFixedTarget('${target.id}')">Delete</button>
      </div>
    `;
  }).join("");
}


// ===============================
// FIXED TARGET MODAL
// ===============================

function openTargetModal() {
  const modal = document.getElementById("targetModal");
  if (modal) modal.classList.add("active");

  const input = document.getElementById("targetTitle");
  if (input) input.value = "";
}

function closeModal() {
  const modal = document.getElementById("targetModal");
  if (modal) modal.classList.remove("active");
}

function saveTarget() {
  const input = document.getElementById("targetTitle");
  const title = input?.value.trim();

  if (!title) {
    alert("Please enter a target name.");
    return;
  }

  data.fixedTargets.push({
    id: makeId(),
    title,
    completedDate: ""
  });

  saveData();
  closeModal();

  renderFixedTargets();
  updateMainUI();
}
// ===============================
// WEEKLY STATISTICS
// ===============================

function updateWeeklyStats() {
  const container = document.getElementById("weeklyStats");
  if (!container) return;

  let totalCompleted = 0;
  let totalTasks = 0;

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const key = date.toISOString().split("T")[0];
    const snapshot = data.dailySnapshots[key];

    if (snapshot) {
      totalCompleted += snapshot.completed || 0;
      totalTasks += snapshot.total || 0;
    }
  }

  const percentage = totalTasks
    ? Math.round((totalCompleted / totalTasks) * 100)
    : 0;

  container.innerHTML = `
    <div class="weekly-stat">
      <span>Tasks completed</span>
      <strong>${totalCompleted}</strong>
    </div>

    <div class="weekly-stat">
      <span>Total tasks</span>
      <strong>${totalTasks}</strong>
    </div>

    <div class="weekly-stat">
      <span>Completion rate</span>
      <strong>${percentage}%</strong>
    </div>
  `;
}


// ===============================
// STUDY GRAPH
// ===============================

function updateStudyGraph() {
  const canvas = document.getElementById("studyGraph");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);

  const values = [];

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const key = date.toISOString().split("T")[0];
    const snapshot = data.dailySnapshots[key];

    values.push(snapshot ? snapshot.studyMinutes || 0 : 0);
  }

  const maxValue = Math.max(...values, 60);
  const padding = 25;
  const graphHeight = height - padding * 2;
  const graphWidth = width - padding * 2;

  ctx.beginPath();
  ctx.strokeStyle = "#cccccc";
  ctx.lineWidth = 1;

  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, height - padding);
  ctx.lineTo(width - padding, height - padding);

  ctx.stroke();

  const pointGap = graphWidth / 6;

  ctx.beginPath();
  ctx.strokeStyle = "#4f46e5";
  ctx.lineWidth = 3;

  values.forEach((value, index) => {
    const x = padding + index * pointGap;
    const y = height - padding - (value / maxValue) * graphHeight;

    if (index === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });

  ctx.stroke();

  values.forEach((value, index) => {
    const x = padding + index * pointGap;
    const y = height - padding - (value / maxValue) * graphHeight;

    ctx.beginPath();
    ctx.fillStyle = "#4f46e5";
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
}


// ===============================
// TIMER
// ===============================

let timerInterval = null;
let timerSeconds = 0;
let timerRunning = false;
let timerMode = "stopwatch";

function updateTimerDisplay() {
  const display = document.getElementById("timerDisplay");
  if (!display) return;

  display.textContent = formatClock(timerSeconds);
}

function startTimer() {
  if (timerRunning) return;

  timerRunning = true;

  timerInterval = setInterval(() => {
    if (timerMode === "stopwatch") {
      timerSeconds++;
    } else {
      timerSeconds--;

      if (timerSeconds <= 0) {
        timerSeconds = 0;
        pauseTimer();
        alert("Timer completed!");
      }
    }

    updateTimerDisplay();
  }, 1000);
}

function pauseTimer() {
  timerRunning = false;

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function resetTimer() {
  pauseTimer();

  timerSeconds = 0;
  updateTimerDisplay();
}

function setTimerMode(mode) {
  pauseTimer();

  timerMode = mode;
  timerSeconds = 0;

  updateTimerDisplay();
}

function setCountdown() {
  const input = document.getElementById("countdownMinutes");
  const minutes = Number(input?.value);

  if (!Number.isFinite(minutes) || minutes <= 0) {
    alert("Please enter a valid number of minutes.");
    return;
  }

  pauseTimer();

  timerMode = "countdown";
  timerSeconds = Math.round(minutes * 60);

  updateTimerDisplay();
}

function addManualStudyTime() {
  const input = document.getElementById("manualStudyMinutes");
  const minutes = Number(input?.value);

  if (!Number.isFinite(minutes) || minutes <= 0) {
    alert("Please enter valid study minutes.");
    return;
  }

  const today = todayKey();

  if (!data.dailySnapshots[today]) {
    data.dailySnapshots[today] = {
      completed: 0,
      total: 0,
      studyMinutes: 0
    };
  }

  data.dailySnapshots[today].studyMinutes =
    (data.dailySnapshots[today].studyMinutes || 0) + Math.round(minutes);

  saveData();

  if (input) input.value = "";

  updateWeeklyStats();
  updateStudyGraph();
}


// ===============================
// NOTIFICATIONS
// ===============================

function requestNotificationPermission() {
  if (!("Notification" in window)) {
    alert("Notifications are not supported in this browser.");
    return;
  }

  Notification.requestPermission().then(permission => {
    if (permission === "granted") {
      alert("Notifications enabled.");
    } else {
      alert("Notification permission was not granted.");
    }
  });
}

function sendNotification(title, body) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  new Notification(title, {
    body,
    icon: ""
  });
}


// ===============================
// TASK REMINDERS
// ===============================

const scheduledReminders = {};

function scheduleTaskReminder(task) {
  if (!task.time || !task.date) return;

  const reminderKey = `${task.id}`;

  if (scheduledReminders[reminderKey]) {
    clearTimeout(scheduledReminders[reminderKey]);
  }

  const targetTime = new Date(`${task.date}T${task.time}`).getTime();
  const delay = targetTime - Date.now();

  if (delay <= 0) return;

  scheduledReminders[reminderKey] = setTimeout(() => {
    const currentTask = data.tasks.find(t => t.id === task.id);

    if (!currentTask || currentTask.completed) return;

    sendNotification(
      "Daily Target Reminder",
      `Time for: ${currentTask.title}`
    );

    scheduleRemindLater(currentTask);
  }, delay);
}

function scheduleRemindLater(task) {
  const reminderKey = `${task.id}_later`;

  if (scheduledReminders[reminderKey]) {
    clearTimeout(scheduledReminders[reminderKey]);
  }

  scheduledReminders[reminderKey] = setTimeout(() => {
    const currentTask = data.tasks.find(t => t.id === task.id);

    if (!currentTask || currentTask.completed) return;

    sendNotification(
      "Task Reminder",
      `Reminder: ${currentTask.title} is still incomplete.`
    );

    scheduleRemindLater(currentTask);
  }, 60 * 60 * 1000);
}


// ===============================
// EVENT BINDING
// ===============================

function bindEvents() {
  const addTaskButton = document.getElementById("addTaskButton");
  if (addTaskButton) {
    addTaskButton.addEventListener("click", openTaskModal);
  }

  const saveTaskButton = document.getElementById("saveTaskButton");
  if (saveTaskButton) {
    saveTaskButton.addEventListener("click", saveTask);
  }

  const closeTaskButton = document.getElementById("closeTaskButton");
  if (closeTaskButton) {
    closeTaskButton.addEventListener("click", closeTaskModal);
  }

  const addTargetButton = document.getElementById("addTargetButton");
  if (addTargetButton) {
    addTargetButton.addEventListener("click", openTargetModal);
  }

  const saveTargetButton = document.getElementById("saveTargetButton");
  if (saveTargetButton) {
    saveTargetButton.addEventListener("click", saveTarget);
  }

  const closeTargetButton = document.getElementById("closeTargetButton");
  if (closeTargetButton) {
    closeTargetButton.addEventListener("click", closeModal);
  }

  const plannerDate = document.getElementById("plannerDate");
  if (plannerDate) {
    plannerDate.addEventListener("change", renderPlanner);
  }

  const startTimerButton = document.getElementById("startTimer");
  if (startTimerButton) {
    startTimerButton.addEventListener("click", startTimer);
  }

  const pauseTimerButton = document.getElementById("pauseTimer");
  if (pauseTimerButton) {
    pauseTimerButton.addEventListener("click", pauseTimer);
  }

  const resetTimerButton = document.getElementById("resetTimer");
  if (resetTimerButton) {
    resetTimerButton.addEventListener("click", resetTimer);
  }

  const manualStudyButton = document.getElementById("addStudyTime");
  if (manualStudyButton) {
    manualStudyButton.addEventListener("click", addManualStudyTime);
  }

  const notificationButton = document.getElementById("enableNotifications");
  if (notificationButton) {
    notificationButton.addEventListener("click", requestNotificationPermission);
  }
}


// ===============================
// CLEAN OLD NOTIFICATION RECORDS
// ===============================

function cleanOldNotificationRecords() {
  const today = todayKey();

  data.tasks = data.tasks.filter(task => {
    if (!task.date) return true;

    return task.date >= today || !task.completed;
  });

  saveData();
}


// ===============================
// INITIALIZATION
// ===============================

function initApp() {
  loadData();

  cleanOldNotificationRecords();

  bindEvents();

  updateMainUI();
  updateTimerDisplay();

  data.tasks.forEach(task => {
    if (!task.completed) {
      scheduleTaskReminder(task);
    }
  });

  console.log("Daily Target App initialized successfully.");
}

document.addEventListener("DOMContentLoaded", initApp);
