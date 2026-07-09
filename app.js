let students = [];
let heats = [];
let currentHeatIndex = 0;
let results = [];
let timerRunning = false;
let startTime = 0;
let elapsedBeforePause = 0;
let rafId = null;
let deferredPrompt = null;

const $ = id => document.getElementById(id);

function loadState() {
  const saved = localStorage.getItem("skatecross_timer_state");
  if (!saved) return;
  try {
    const state = JSON.parse(saved);
    students = state.students || [];
    heats = state.heats || [];
    currentHeatIndex = state.currentHeatIndex || 0;
    results = state.results || [];
    $("studentsInput").value = students.join("\n");
    renderHeat();
    renderRanking();
  } catch {}
}

function saveState() {
  localStorage.setItem("skatecross_timer_state", JSON.stringify({
    students, heats, currentHeatIndex, results
  }));
}

function parseStudents() {
  return $("studentsInput").value
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);
}

function createHeats() {
  students = parseStudents();
  const size = Number($("heatSize").value);
  heats = [];
  for (let i = 0; i < students.length; i += size) {
    heats.push(students.slice(i, i + size));
  }
  currentHeatIndex = 0;
  results = [];
  resetTimer();
  renderHeat();
  renderRanking();
  saveState();
}

function currentHeat() {
  return heats[currentHeatIndex] || [];
}

function renderHeat() {
  $("heatTitle").textContent = heats.length ? `Heat ${currentHeatIndex + 1} de ${heats.length}` : "Sin heats";
  const list = $("racersList");
  list.innerHTML = "";
  currentHeat().forEach(name => {
    const result = results.find(r => r.heat === currentHeatIndex + 1 && r.name === name);
    const div = document.createElement("div");
    div.className = "racer" + (result ? " done" : "");
    div.innerHTML = `
      <div>
        <div class="racer-name">${escapeHtml(name)}</div>
        <div class="racer-time">${result ? formatTime(result.timeMs) : "Pendiente"}</div>
      </div>
      <button data-name="${escapeAttr(name)}">${result ? "Registrado" : "Llegó"}</button>
    `;
    div.querySelector("button").onclick = () => markArrival(name);
    list.appendChild(div);
  });
}

function markArrival(name) {
  if (!timerRunning && elapsedBeforePause === 0) return alert("Primero inicia el cronómetro.");
  const timeMs = getElapsed();
  const heatNumber = currentHeatIndex + 1;
  const existingIndex = results.findIndex(r => r.heat === heatNumber && r.name === name);
  const record = {
    date: new Date().toLocaleString(),
    heat: heatNumber,
    name,
    timeMs
  };
  if (existingIndex >= 0) results[existingIndex] = record;
  else results.push(record);
  renderHeat();
  renderRanking();
  saveState();
}

function startTimer() {
  if (timerRunning) return;
  timerRunning = true;
  startTime = performance.now() - elapsedBeforePause;
  tick();
}

function pauseTimer() {
  if (!timerRunning) return;
  elapsedBeforePause = performance.now() - startTime;
  timerRunning = false;
  cancelAnimationFrame(rafId);
}

function resetTimer() {
  timerRunning = false;
  elapsedBeforePause = 0;
  cancelAnimationFrame(rafId);
  $("timerDisplay").textContent = "00:00.00";
}

function getElapsed() {
  return timerRunning ? performance.now() - startTime : elapsedBeforePause;
}

function tick() {
  $("timerDisplay").textContent = formatTime(getElapsed());
  rafId = requestAnimationFrame(tick);
}

function formatTime(ms) {
  const totalCentis = Math.floor(ms / 10);
  const centis = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")}.${String(centis).padStart(2,"0")}`;
}

function renderRanking() {
  const bestByStudent = new Map();
  results.forEach(r => {
    const current = bestByStudent.get(r.name);
    if (!current || r.timeMs < current.timeMs) bestByStudent.set(r.name, r);
  });
  const sorted = [...bestByStudent.values()].sort((a,b) => a.timeMs - b.timeMs);
  const list = $("rankingList");
  list.innerHTML = sorted.length ? "" : "<p class='hint'>Todavía no hay tiempos registrados.</p>";
  sorted.forEach((r, i) => {
    const div = document.createElement("div");
    div.className = "rank-row";
    div.innerHTML = `<strong>${i + 1}</strong><span>${escapeHtml(r.name)}</span><strong>${formatTime(r.timeMs)}</strong>`;
    list.appendChild(div);
  });
}

function exportCSV() {
  if (!results.length) return alert("No hay resultados para exportar.");
  const rows = [["Fecha","Heat","Alumno","Tiempo"]];
  results
    .slice()
    .sort((a,b) => a.heat - b.heat || a.timeMs - b.timeMs)
    .forEach(r => rows.push([r.date, r.heat, r.name, formatTime(r.timeMs)]));
  const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"','""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], {type: "text/csv;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `resultados_skatecross_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function finishHeat() {
  pauseTimer();
  if (currentHeatIndex < heats.length - 1) {
    currentHeatIndex++;
    resetTimer();
    renderHeat();
    saveState();
  }
}

function clearAll() {
  if (!confirm("¿Borrar alumnos, heats y resultados?")) return;
  students = [];
  heats = [];
  results = [];
  currentHeatIndex = 0;
  $("studentsInput").value = "";
  resetTimer();
  renderHeat();
  renderRanking();
  saveState();
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

$("createHeatsBtn").onclick = createHeats;
$("startBtn").onclick = startTimer;
$("pauseBtn").onclick = pauseTimer;
$("resetBtn").onclick = resetTimer;
$("finishHeatBtn").onclick = finishHeat;
$("exportBtn").onclick = exportCSV;
$("clearBtn").onclick = clearAll;
$("prevHeatBtn").onclick = () => {
  if (currentHeatIndex > 0) {
    currentHeatIndex--;
    resetTimer();
    renderHeat();
    saveState();
  }
};
$("nextHeatBtn").onclick = () => {
  if (currentHeatIndex < heats.length - 1) {
    currentHeatIndex++;
    resetTimer();
    renderHeat();
    saveState();
  }
};

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  $("installBtn").classList.remove("hidden");
});
$("installBtn").onclick = async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  deferredPrompt = null;
  $("installBtn").classList.add("hidden");
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

loadState();
renderHeat();
renderRanking();
