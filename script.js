"use strict";
const STORAGE_KEY = "dailyTargetApp_final_v2";
const OLD_KEYS = ["dailyTargetApp_final_v1", "dailyTargetApp_v1", "dailyTargetApp_v2"];
const $ = id =&gt; document.getElementById(id);
function todayKey() {
 const d = new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function dateKey(d) {
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function addDays(key, n) {
 const d = new Date(`${key}T12:00:00`);
 d.setDate(d.getDate()+n);
 return dateKey(d);
}
function dateObj(key) { return new Date(`${key}T12:00:00`); }
function dateLong(key=todayKey()) {
 return dateObj(key).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
}
function dateShort(key) {
 return dateObj(key).toLocaleDateString("en-IN",{day:"numeric",month:"short"});
}
function timeLabel(value) {
 if (!value) return "No time set";
 const [h,m] = value.split(":").map(Number);
 const d = new Date(); d.setHours(h,m,0,0);
 return d.toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"});
}
function clock(seconds) {
 seconds = Math.max(0,Math.floor(seconds));
 const h=Math.floor(seconds/3600), m=Math.floor(seconds%3600/60), s=seconds%60;
 return [h,m,s].map(v=&gt;String(v).padStart(2,"0")).join(":");
}
function minutesLabel(seconds) {
 const mins=Math.floor(Math.max(0,seconds)/60), h=Math.floor(mins/60), m=mins%60;
 return h ? `${h} hr ${m} min` : `${mins} min`;
}
function id(prefix) { return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2,8)}`; }
function esc(value) {
 return String(value).replace(/[&amp;&lt;&gt;'"]/g,c=&gt;({"&amp;":"&amp;amp;","&lt;":"&amp;lt;","&gt;":"&amp;gt;","'":"&amp;#39;",'"':"&amp;quot;"}[c]));
}
function emptyData() {
 return {version:3,fixedTargets:[],tasks:{},studyByDate:{},completedDays:{},notified:{},bestStreak:0};
}
function normalizeTask(t,date) {
 return {id:t.id||id("task"),name:String(t.name||t.title||"").trim(),
 date:t.date||date||todayKey(),time:t.time||"",completed:!!(t.completed||t.done)};
}
function normalizeData(raw) {
 const out=emptyData();
 if (!raw || typeof raw!=="object") return out;
 out.bestStreak=Math.max(0,Number(raw.bestStreak)||0);
 if (Array.isArray(raw.fixedTargets)) out.fixedTargets=raw.fixedTargets.map(t=&gt;({
 id:t.id||id("fixed"),name:String(t.name||t.title||"").trim(),
 time:t.time||"",completedDate:t.completedDate||(t.completed?todayKey():"")
 })).filter(t=&gt;t.name);Daily Target — script.js replacement Page 1
else if (raw.fixedTarget?.name) out.fixedTargets.push({
 id:id("fixed"),name:raw.fixedTarget.name,time:raw.fixedTarget.time||"",
 completedDate:raw.fixedTarget.completed?todayKey():""
 });
 if (Array.isArray(raw.tasks)) {
 raw.tasks.forEach(t=&gt;{const x=normalizeTask(t,t.date);if(x.name)(out.tasks[x.date]||=[]).push(x);});
 } else if (raw.tasks &amp;&amp; typeof raw.tasks==="object") {
 Object.entries(raw.tasks).forEach(([date,list])=&gt;{
 if(Array.isArray(list)) out.tasks[date]=list.map(t=&gt;normalizeTask(t,date)).filter(t=&gt;t.name);
 });
 }
 if(raw.dailyTarget?.name) {
 const d=raw.dailyTarget.date||todayKey();
 (out.tasks[d]||=[]).push(normalizeTask({...raw.dailyTarget,date:d},d));
 }
 const study=raw.studyByDate||raw.studyTimeByDate||{};
 Object.entries(study).forEach(([date,v])=&gt;{
 const sec=typeof v==="object" ? Number(v.seconds)||Number(v.minutes||v.studyMinutes||0)*60 : Number(v);
 if(Number.isFinite(sec)&amp;&amp;sec&gt;0) out.studyByDate[date]=Math.round(sec);
 });
 if(raw.dailySnapshots &amp;&amp; typeof raw.dailySnapshots==="object") {
 Object.entries(raw.dailySnapshots).forEach(([d,s])=&gt;{
 if(!s)return;
 if(!out.studyByDate[d] &amp;&amp; Number(s.studyMinutes)&gt;0) out.studyByDate[d]=Math.round(Number(s.studyMinutes)*60);
 if(Number(s.total)&gt;0 &amp;&amp; Number(s.completed)&gt;=Number(s.total)) out.completedDays[d]=true;
 });
 }
 if(raw.completedDays &amp;&amp; typeof raw.completedDays==="object") Object.assign(out.completedDays,raw.completedDays);
 if(raw.notified &amp;&amp; typeof raw.notified==="object") Object.assign(out.notified,raw.notified);
 return out; }
let data=emptyData();
function saveData() {
 try { localStorage.setItem(STORAGE_KEY,JSON.stringify(data)); }
 catch(e) { console.error(e); alert("Could not save data. Check your browser storage."); } }
function loadData() {
 let raw=null;
 try { raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null"); } catch(e) {}
 if(!raw) for(const key of OLD_KEYS) {
 try { raw=JSON.parse(localStorage.getItem(key)||"null"); if(raw) break; } catch(e) {}
 }
 data=normalizeData(raw);
 saveData(); }
function getTasks(date=todayKey()) { return Array.isArray(data.tasks[date])?data.tasks[date]:[]; }
function setTasks(date,list) { if(list.length)data.tasks[date]=list;else delete data.tasks[date]; }
function studySeconds(date=todayKey()) { return Number(data.studyByDate[date]||0); }
function updateStreak() {
 let count=0, missed=0, key=todayKey();
 for(let i=0;i&lt;3650;i++) {
 if(data.completedDays[key]) { count++; missed=0; }
 else if(++missed&gt;=2) break;
 key=addDays(key,-1);
 }
 data.bestStreak=Math.max(Number(data.bestStreak)||0,count); }
function updateDayCompletion(date=todayKey()) {
 const tasks=getTasks(date);
 const fixedDone=data.fixedTargets.filter(t=&gt;t.completedDate===date).length;
 const hasItems=tasks.length&gt;0||data.fixedTargets.length&gt;0;
 if(hasItems &amp;&amp; tasks.every(t=&gt;t.completed) &amp;&amp; fixedDone===data.fixedTargets.length) data.completedDays[date]=true;
 else delete data.completedDays[date];
 updateStreak(); saveData(); }
function fixedDoneToday(t) { return t.completedDate===todayKey(); }
function updateMainUI() {
 const d=todayKey(), tasks=getTasks(d), done=tasks.filter(t=&gt;t.completed).length;
 const fDone=data.fixedTargets.filter(f=&gt;f.completedDate===d).length, fTotal=data.fixedTargets.length;Daily Target — script.js replacement Page 2
 const total=tasks.length+fTotal, complete=done+fDone, pct=total?Math.round(complete/total*100):0;
 if($("todayDate"))$("todayDate").textContent=dateLong(d);
 if($("progressPercent"))$("progressPercent").textContent=`${pct}%`;
 if($("progressFill"))$("progressFill").style.width=`${pct}%`;
 if($("progressText"))$("progressText").textContent=`${complete} of ${total} completed`;
 if($("dailyTargetName"))$("dailyTargetName").textContent=tasks.length?`${tasks.length} task${tasks.length===1?"":"s"} planned`:"No tasks planned";
 if($("dailyTargetTime"))$("dailyTargetTime").textContent=tasks.some(t=&gt;t.time)?tasks.filter(t=&gt;t.time).map(t=&gt;timeLabel(t.time)).join(" • "):"No task time 
set";
 if($("regularTargetProgress"))$("regularTargetProgress").textContent=`${done} / ${tasks.length} completed`;
 if($("dailyStatus"))$("dailyStatus").textContent=!tasks.length?"No tasks planned":done===tasks.length?"All regular tasks completed":"Keep going";
 if($("fixedTargetName"))$("fixedTargetName").textContent=fTotal?`${fTotal} fixed target${fTotal===1?"":"s"}`:"No fixed targets";
 if($("fixedTargetTime"))$("fixedTargetTime").textContent=data.fixedTargets.some(t=&gt;t.time)?data.fixedTargets.filter(t=&gt;t.time).map(t=&gt;timeLabel(t.time)).join(
" • "):"No fixed target time set";
 if($("fixedStatus"))$("fixedStatus").textContent=`${fDone} / ${fTotal} completed today`;
 if($("bestStreak"))$("bestStreak").textContent=data.bestStreak;
 if($("todayTaskSummary"))$("todayTaskSummary").textContent=`${done} / ${tasks.length} completed`;
 if($("todayFixedSummary"))$("todayFixedSummary").textContent=`${fDone} / ${fTotal} completed`;
 if($("todayStudySummary"))$("todayStudySummary").textContent=minutesLabel(studySeconds(d));
 if($("studyTimeToday"))$("studyTimeToday").textContent=minutesLabel(studySeconds(d));
 updateHistory();
}
function updateHistory() {
 const box=$("history"); if(!box)return;
 box.innerHTML=Array.from({length:7},(_,i)=&gt;{
 const d=addDays(todayKey(),i-6), tasks=getTasks(d);
 const done=tasks.filter(t=&gt;t.completed).length+data.fixedTargets.filter(t=&gt;t.completedDate===d).length;
 const total=tasks.length+data.fixedTargets.length, pct=total?Math.round(done/total*100):0;
 return `&lt;div class="history-item"&gt;&lt;div class="history-date"&gt;${esc(dateShort(d))}&lt;/div&gt;&lt;div class="history-bar"&gt;&lt;div class="history-fill" 
style="width:${pct}%"&gt;&lt;/div&gt;&lt;/div&gt;&lt;div class="history-percent"&gt;${pct}%&lt;/div&gt;&lt;/div&gt;`;
 }).join("");
}
const VIEW_IDS=["regularTasksView","regularPlanner","fixedTargetsView","weeklyStatsView"];
function showView(id) {
 $("mainDashboard")?.classList.add("hidden");
 VIEW_IDS.forEach(v=&gt;$(v)?.classList.add("hidden"));
 $(id)?.classList.remove("hidden");
}
function closeAllViews() {
 VIEW_IDS.forEach(v=&gt;$(v)?.classList.add("hidden"));
 $("mainDashboard")?.classList.remove("hidden");
}
function openRegularTasks() {
 showView("regularTasksView");
 if($("regularTasksDate"))$("regularTasksDate").textContent=dateLong();
 renderRegularTasks();
}
function renderRegularTasks() {
 const box=$("regularTasksList"); if(!box)return;
 const tasks=getTasks(), done=tasks.filter(t=&gt;t.completed).length, pct=tasks.length?Math.round(done/tasks.length*100):0;
 box.innerHTML=tasks.length?tasks.map(t=&gt;`
 &lt;div class="task-row ${t.completed?"completed":""}"&gt;
 &lt;label&gt;&lt;input type="checkbox" data-action="toggle-task" data-id="${esc(t.id)}" ${t.completed?"checked":""}&gt;
 &lt;span&gt;${esc(t.name)}&lt;/span&gt;&lt;/label&gt;
 &lt;span class="task-time"&gt;${esc(timeLabel(t.time))}&lt;/span&gt;
 &lt;button type="button" data-action="delete-task" data-id="${esc(t.id)}"&gt;Delete&lt;/button&gt;
 &lt;/div&gt;`).join(""):'&lt;p class="empty-state"&gt;No tasks added for today.&lt;/p&gt;';
 if($("regularTasksProgress"))$("regularTasksProgress").textContent=`${done} / ${tasks.length}`;
 if($("regularTasksProgressFill"))$("regularTasksProgressFill").style.width=`${pct}%`;
 if($("regularTasksCount"))$("regularTasksCount").textContent=`${tasks.length} task${tasks.length===1?"":"s"}`;
}
function toggleTask(taskId) {
 const t=getTasks().find(x=&gt;x.id===taskId); if(!t)return;
 t.completed=!t.completed; updateDayCompletion(); updateMainUI(); renderRegularTasks(); renderPlanner();
}
function deleteTask(taskId,date=todayKey()) {
 setTasks(date,getTasks(date).filter(t=&gt;t.id!==taskId));
 updateDayCompletion(date); updateMainUI(); renderRegularTasks(); renderPlanner();
}
function completeAllRegular() {Daily Target — script.js replacement Page 3
 getTasks().forEach(t=&gt;t.completed=true);
 updateDayCompletion(); updateMainUI(); renderRegularTasks(); renderPlanner(); }
function openTaskModal(date=todayKey()) {
 if($("taskNameInput"))$("taskNameInput").value="";
 if($("taskDateInput"))$("taskDateInput").value=date;
 if($("taskTimeInput"))$("taskTimeInput").value="";
 $("taskModal")?.classList.remove("hidden"); }
function closeTaskModal() { $("taskModal")?.classList.add("hidden"); }
function saveTask() {
 const name=$("taskNameInput")?.value.trim(), date=$("taskDateInput")?.value||todayKey(), time=$("taskTimeInput")?.value||"";
 if(!name){alert("Please enter a task name.");$("taskNameInput")?.focus();return;}
 const task={id:id("task"),name,date,time,completed:false};
 const list=getTasks(date); list.push(task); setTasks(date,list);
 saveData(); closeTaskModal(); updateDayCompletion(date); updateMainUI(); renderRegularTasks(); renderPlanner();
 scheduleTaskReminder(task); }
let plannerDate=todayKey();
function openPlanner() {
 showView("regularPlanner"); plannerDate=todayKey();
 if($("plannerDate"))$("plannerDate").value=plannerDate;
 renderPlanner(); }
function renderPlanner() {
 const box=$("plannerTasksList"); if(!box)return;
 const d=$("plannerDate")?.value||plannerDate, tasks=getTasks(d); plannerDate=d;
 box.innerHTML=tasks.length?tasks.map(t=&gt;`
 &lt;div class="task-row ${t.completed?"completed":""}"&gt;
 &lt;label&gt;&lt;input type="checkbox" data-action="toggle-planner" data-id="${esc(t.id)}" ${t.completed?"checked":""}&gt;
 &lt;span&gt;${esc(t.name)}&lt;/span&gt;&lt;/label&gt;&lt;span class="task-time"&gt;${esc(timeLabel(t.time))}&lt;/span&gt;
 &lt;button type="button" data-action="delete-planner" data-id="${esc(t.id)}"&gt;Delete&lt;/button&gt;
 &lt;/div&gt;`).join(""):'&lt;p class="empty-state"&gt;No tasks planned for this date.&lt;/p&gt;'; }
function togglePlannerTask(taskId) {
 const d=$("plannerDate")?.value||plannerDate, t=getTasks(d).find(x=&gt;x.id===taskId); if(!t)return;
 t.completed=!t.completed; updateDayCompletion(d); updateMainUI(); renderPlanner(); if(d===todayKey())renderRegularTasks(); }
function saveRegularPlan() {
 plannerDate=$("plannerDate")?.value||todayKey(); saveData(); updateMainUI(); renderPlanner();
 if(plannerDate===todayKey())renderRegularTasks();
 alert("Your plan has been saved."); }
function openFixedTargets() { showView("fixedTargetsView"); renderFixedTargets(); }
function renderFixedTargets() {
 const box=$("fixedTargetsList"); if(!box)return;
 box.innerHTML=data.fixedTargets.length?data.fixedTargets.map(t=&gt;{
 const done=fixedDoneToday(t);
 return `&lt;div class="fixed-target-row ${done?"completed":""}"&gt;
 &lt;label&gt;&lt;input type="checkbox" data-action="toggle-fixed" data-id="${esc(t.id)}" ${done?"checked":""}&gt;
 &lt;span&gt;${esc(t.name)}&lt;/span&gt;&lt;/label&gt;&lt;span class="task-time"&gt;${esc(timeLabel(t.time))}&lt;/span&gt;
 &lt;button type="button" data-action="delete-fixed" data-id="${esc(t.id)}"&gt;Delete&lt;/button&gt;&lt;/div&gt;`;
 }).join(""):'&lt;p class="empty-state"&gt;No fixed targets added yet.&lt;/p&gt;';
 if($("fixedTargetsCount"))$("fixedTargetsCount").textContent=`${data.fixedTargets.length} target${data.fixedTargets.length===1?"":"s"}`; }
function toggleFixedTarget(targetId) {
 const t=data.fixedTargets.find(x=&gt;x.id===targetId); if(!t)return;
 t.completedDate=fixedDoneToday(t)?"":todayKey();
 updateDayCompletion(); updateMainUI(); renderFixedTargets(); }
function deleteFixedTarget(targetId) {
 data.fixedTargets=data.fixedTargets.filter(t=&gt;t.id!==targetId);
 updateDayCompletion(); updateMainUI(); renderFixedTargets(); }
function openTargetModal() {
 if($("modalTitle"))$("modalTitle").textContent="Add Fixed Target";
 if($("targetInput"))$("targetInput").value="";
 if($("timeInput"))$("timeInput").value="";
 $("modal")?.classList.remove("hidden");Daily Target — script.js replacement Page 4
 }
function closeTargetModal() { $("modal")?.classList.add("hidden"); }
function saveTarget() {
 const name=$("targetInput")?.value.trim(), time=$("timeInput")?.value||"";
 if(!name){alert("Please enter a target name.");$("targetInput")?.focus();return;}
 data.fixedTargets.push({id:id("fixed"),name,time,completedDate:""});
 saveData(); closeTargetModal(); updateDayCompletion(); updateMainUI(); renderFixedTargets();
}
function weeklyDays() {
 return Array.from({length:7},(_,i)=&gt;{
 const date=addDays(todayKey(),i-6), tasks=getTasks(date);
 return {date,seconds:studySeconds(date),done:tasks.filter(t=&gt;t.completed).length+
 data.fixedTargets.filter(t=&gt;t.completedDate===date).length,
 total:tasks.length+data.fixedTargets.length};
 });
}
function updateWeeklyStatistics() {
 const days=weeklyDays(), recorded=days.filter(d=&gt;d.seconds&gt;0);
 if($("weeklyStatsDateRange"))$("weeklyStatsDateRange").textContent=`${dateShort(days[0].date)} – ${dateShort(days[6].date)}`;
 const hi=recorded.length?recorded.reduce((a,b)=&gt;a.seconds&gt;b.seconds?a:b):null;
 const lo=recorded.length?recorded.reduce((a,b)=&gt;a.seconds&lt;b.seconds?a:b):null;
 if($("highestStudyTime"))$("highestStudyTime").textContent=hi?minutesLabel(hi.seconds):"—";
 if($("highestStudyDay"))$("highestStudyDay").textContent=hi?dateShort(hi.date):"No record";
 if($("lowestStudyTime"))$("lowestStudyTime").textContent=lo?minutesLabel(lo.seconds):"—";
 if($("lowestStudyDay"))$("lowestStudyDay").textContent=lo?dateShort(lo.date):"No record";
 if($("weeklyStudyHistory"))$("weeklyStudyHistory").innerHTML=recorded.length?recorded.map(d=&gt;
 `&lt;div class="history-item"&gt;&lt;span&gt;${esc(dateShort(d.date))}&lt;/span&gt;&lt;strong&gt;${esc(minutesLabel(d.seconds))}&lt;/strong&gt;&lt;/div&gt;`).join(
""):'&lt;p class="empty-state"&gt;No study time recorded this week.&lt;/p&gt;';
 if($("weeklyTaskHistory"))$("weeklyTaskHistory").innerHTML=days.map(d=&gt;
 `&lt;div class="history-item"&gt;&lt;span&gt;${esc(dateShort(d.date))}&lt;/span&gt;&lt;strong&gt;${d.done} / ${d.total} completed&lt;/strong&gt;&lt;/div&gt;`).join(
"");
 drawStudyChart(days);
}
function drawStudyChart(days=weeklyDays()) {
 const canvas=$("studyChart"); if(!canvas)return;
 const vals=days.map(d=&gt;Math.round(d.seconds/60)), has=vals.some(v=&gt;v&gt;0);
 $("studyChartEmpty")?.classList.toggle("hidden",has);
 const w=Math.max(300,canvas.clientWidth||600),h=240,ratio=window.devicePixelRatio||1;
 canvas.width=w*ratio;canvas.height=h*ratio;canvas.style.height=`${h}px`;
 const c=canvas.getContext("2d");if(!c)return;c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
 const l=40,r=12,t=16,b=34,gw=w-l-r,gh=h-t-b,max=Math.max(60,...vals);
 c.font="11px Arial";c.fillStyle="#667085";c.strokeStyle="#d9dee8";
 for(let i=0;i&lt;=4;i++){const y=t+gh*i/4;c.beginPath();c.moveTo(l,y);c.lineTo(w-r,y);c.stroke();c.fillText(String(Math.round(max*(4-i)/4)),4,y+4);}
 const pts=vals.map((v,i)=&gt;({x:l+gw*i/6,y:t+gh-(v/max)*gh}));
 c.strokeStyle="#4f46e5";c.lineWidth=2.5;c.beginPath();pts.forEach((p,i)=&gt;i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();
 pts.forEach((p,i)=&gt;{c.fillStyle="#4f46e5";c.beginPath();c.arc(p.x,p.y,4,0,Math.PI*2);c.fill();c.fillStyle="#667085";c.textAlign="center";c.fillText(dateObj(days[i].
date).toLocaleDateString("en-IN",{weekday:"short"}),p.x,h-10);});
 c.textAlign="left";
}
function openWeeklyStats() { showView("weeklyStatsView"); updateWeeklyStatistics(); }
// Study timer records time while it is running.
let timerMode="stopwatch", timerRunning=false, timerInterval=null;
let elapsedStopwatch=0, countdownRemaining=0, timerLastTick=0;
function updateTimerDisplay() {
 const sec=timerMode==="countdown"?countdownRemaining:
 elapsedStopwatch+(timerRunning?Math.floor((Date.now()-timerLastTick)/1000):0);
 if($("timerDisplay"))$("timerDisplay").textContent=clock(sec);
}
function recordStudy(seconds) {
 if(seconds&lt;=0)return;
 const d=todayKey();data.studyByDate[d]=studySeconds(d)+seconds;saveData();updateMainUI();
}
function stopTimerInterval(){if(timerInterval)clearInterval(timerInterval);timerInterval=null;}
function startStudyTimer() {
 if(timerRunning)return;
 if(timerMode==="countdown"&amp;&amp;countdownRemaining&lt;=0){
 const m=Number($("countdownMinutes")?.value);
 if(!Number.isFinite(m)||m&lt;=0){alert("Enter valid countdown minutes.");return;}
 countdownRemaining=Math.round(m*60);Daily Target — script.js replacement Page 5
}
 timerRunning=true;timerLastTick=Date.now();stopTimerInterval();
 timerInterval=setInterval(()=&gt;{
 const now=Date.now(),sec=Math.floor((now-timerLastTick)/1000);if(sec&lt;=0)return;
 timerLastTick+=sec*1000;
 if(timerMode==="stopwatch")elapsedStopwatch+=sec;
 else countdownRemaining=Math.max(0,countdownRemaining-sec);
 recordStudy(sec);updateTimerDisplay();
 if(timerMode==="countdown"&amp;&amp;countdownRemaining===0){pauseStudyTimer();$("timerEndedReminder")?.classList.remove("hidden");}
 },250); }
function pauseStudyTimer() {
 if(!timerRunning)return;
 const sec=Math.floor((Date.now()-timerLastTick)/1000);
 if(sec&gt;0){if(timerMode==="stopwatch")elapsedStopwatch+=sec;else countdownRemaining=Math.max(0,countdownRemaining-sec);recordStudy(sec);}
 timerRunning=false;stopTimerInterval();updateTimerDisplay(); }
function resetStudyTimer(){pauseStudyTimer();elapsedStopwatch=0;countdownRemaining=0;updateTimerDisplay();}
function setTimerMode(mode) {
 pauseStudyTimer();timerMode=mode;elapsedStopwatch=0;countdownRemaining=0;
 $("stopwatchMode")?.classList.toggle("active",mode==="stopwatch");
 $("countdownMode")?.classList.toggle("active",mode==="countdown");
 $("countdownInput")?.classList.toggle("hidden",mode!=="countdown");updateTimerDisplay(); }
function addManualStudyTime() {
 const input=$("manualStudyTime"),m=Number(input?.value);
 if(!Number.isFinite(m)||m&lt;=0){alert("Enter valid study minutes.");return;}
 recordStudy(Math.round(m*60));if(input)input.value=""; }
// Notifications and one-hour reminders.
let reminderTimers={},activeReminderId=null,repeatReminderTimer=null;
function sendNotification(title,body) {
 if(!("Notification"in window)||Notification.permission!=="granted")return;
 try{new Notification(title,{body});}catch(e){console.warn(e);} }
async function requestNotificationPermission() {
 if(!("Notification"in window)){alert("Notifications are not supported in this browser.");return;}
 try{
 const p=await Notification.requestPermission();
 if(p==="granted"){alert("Notifications enabled.");if($("notificationBtn"))$("notificationBtn").textContent="Notifications Enabled";}
 else alert("Notification permission was not granted.");
 }catch(e){alert("Could not request notification permission.");} }
function findTask(taskId) {
 for(const list of Object.values(data.tasks)){if(Array.isArray(list)){const t=list.find(x=&gt;x.id===taskId);if(t)return t;}}
 return null; }
function showReminder(task) {
 activeReminderId=task.id;
 if($("reminderText"))$("reminderText").textContent=`It is time to complete: ${task.name}`;
 $("reminder")?.classList.remove("hidden");
 sendNotification("Daily Target Reminder",`Time for: ${task.name}`); }
function scheduleTaskReminder(task) {
 if(!task.time||!task.date)return;
 if(reminderTimers[task.id])clearTimeout(reminderTimers[task.id]);
 const due=new Date(`${task.date}T${task.time}:00`).getTime(),delay=due-Date.now();
 if(delay&lt;=0)return;
 reminderTimers[task.id]=setTimeout(()=&gt;{const t=findTask(task.id);if(t&amp;&amp;!t.completed)showReminder(t);},delay); }
function scheduleAllReminders() {
 Object.values(data.tasks).forEach(list=&gt;{if(Array.isArray(list))list.forEach(t=&gt;{if(!t.completed)scheduleTaskReminder(t);});}); }
function closeReminder(){ $("reminder")?.classList.add("hidden");activeReminderId=null; }
function remindLater() {
 const taskId=activeReminderId;closeReminder();if(!taskId)return;
 if(repeatReminderTimer)clearTimeout(repeatReminderTimer);
 repeatReminderTimer=setTimeout(()=&gt;{
 const t=findTask(taskId);if(t&amp;&amp;!t.completed){showReminder(t);sendNotification("Task Reminder",`${t.name} is still incomplete.`);}Daily Target — script.js replacement Page 6
 },60*60*1000);
}
// All event listeners use the IDs that actually exist in index.html.
function bindEvents() {
 $("openRegularTarget")?.addEventListener("click",openRegularTasks);
 $("editDaily")?.addEventListener("click",openPlanner);
 $("openFixedTargets")?.addEventListener("click",openFixedTargets);
 $("openWeeklyStats")?.addEventListener("click",openWeeklyStats);
 ["closeRegularTasks","closeRegularPlanner","closeFixedTargets","closeWeeklyStats"].forEach(id=&gt;$(id)?.addEventListener("click",closeAllViews));
 $("addTaskBtn")?.addEventListener("click",()=&gt;openTaskModal(todayKey()));
 $("addTaskFromPlanner")?.addEventListener("click",()=&gt;openTaskModal($("plannerDate")?.value||todayKey()));
 $("closeTaskModal")?.addEventListener("click",closeTaskModal);
 $("saveTaskBtn")?.addEventListener("click",saveTask);
 $("plannerDate")?.addEventListener("change",renderPlanner);
 $("saveRegularPlan")?.addEventListener("click",saveRegularPlan);
 $("completeAllRegular")?.addEventListener("click",completeAllRegular);
 $("completeAllRegularFromView")?.addEventListener("click",completeAllRegular);
 $("addFixedTarget")?.addEventListener("click",openTargetModal);
 $("closeModal")?.addEventListener("click",closeTargetModal);
 $("saveTarget")?.addEventListener("click",saveTarget);
 $("regularTasksList")?.addEventListener("change",e=&gt;{const x=e.target;if(x.matches('[data-action="toggle-task"]'))toggleTask(x.dataset.id);});
 $("regularTasksList")?.addEventListener("click",e=&gt;{const x=e.target.closest('[data-action="delete-task"]');if(x)deleteTask(x.dataset.id);});
 $("plannerTasksList")?.addEventListener("change",e=&gt;{const x=e.target;if(x.matches('[data-action="toggle-planner"]'))togglePlannerTask(x.dataset.id);});
 $("plannerTasksList")?.addEventListener("click",e=&gt;{const x=e.target.closest('[data-action="delete-planner"]');if(x)deleteTask(x.dataset.id,$("plannerDate")?.
value||plannerDate);});
 $("fixedTargetsList")?.addEventListener("change",e=&gt;{const x=e.target;if(x.matches('[data-action="toggle-fixed"]'))toggleFixedTarget(x.dataset.id);});
 $("fixedTargetsList")?.addEventListener("click",e=&gt;{const x=e.target.closest('[data-action="delete-fixed"]');if(x)deleteFixedTarget(x.dataset.id);});
 $("stopwatchMode")?.addEventListener("click",()=&gt;setTimerMode("stopwatch"));
 $("countdownMode")?.addEventListener("click",()=&gt;setTimerMode("countdown"));
 $("startStudyTimer")?.addEventListener("click",startStudyTimer);
 $("pauseStudyTimer")?.addEventListener("click",pauseStudyTimer);
 $("resetStudyTimer")?.addEventListener("click",resetStudyTimer);
 $("saveManualStudyTime")?.addEventListener("click",addManualStudyTime);
 $("notificationBtn")?.addEventListener("click",requestNotificationPermission);
 $("reminderComplete")?.addEventListener("click",()=&gt;{
 const t=activeReminderId?findTask(activeReminderId):null;
 if(t&amp;&amp;!t.completed){t.completed=true;updateDayCompletion(t.date);updateMainUI();renderRegularTasks();renderPlanner();}
 closeReminder();
 });
 $("remindLater")?.addEventListener("click",remindLater);
 $("closeTimerEndedReminder")?.addEventListener("click",()=&gt;$("timerEndedReminder")?.classList.add("hidden"));
 $("taskModal")?.addEventListener("click",e=&gt;{if(e.target===$("taskModal"))closeTaskModal();});
 $("modal")?.addEventListener("click",e=&gt;{if(e.target===$("modal"))closeTargetModal();});
 window.addEventListener("resize",()=&gt;{if(!$("weeklyStatsView")?.classList.contains("hidden"))drawStudyChart();});
}
function initApp() {
 loadData();updateStreak();saveData();bindEvents();updateMainUI();
 renderRegularTasks();renderFixedTargets();updateTimerDisplay();scheduleAllReminders();
 if("Notification"in window&amp;&amp;Notification.permission==="granted"&amp;&amp;$("notificationBtn"))$("notificationBtn").textContent="Notifications Enabled";
 console.log("Daily Target initialized successfully.");
}
document.addEventListener("DOMContentLoaded",initApp);
