// Порядок фаз светофора и их длительность (в секундах)
const PHASES = [
  { lamps: ["red"],           label: "Стой",        duration: 5 },
  { lamps: ["red", "yellow"], label: "Приготовься", duration: 2 },
  { lamps: ["green"],         label: "Иди",         duration: 5 },
  { lamps: ["yellow"],        label: "Внимание",    duration: 2 },
];

const lamps = {
  red: document.querySelector(".lamp.red"),
  yellow: document.querySelector(".lamp.yellow"),
  green: document.querySelector(".lamp.green"),
};
const statusEl = document.getElementById("status");
const timerEl = document.getElementById("timer");
const nightBtn = document.getElementById("nightBtn");

let phaseIndex = 0;
let secondsLeft = 0;
let tickId = null;
let nightId = null;

function setLamps(onList) {
  Object.entries(lamps).forEach(([color, el]) => {
    el.classList.toggle("on", onList.includes(color));
  });
}

function showPhase() {
  const phase = PHASES[phaseIndex];
  setLamps(phase.lamps);
  statusEl.textContent = phase.label;
  secondsLeft = phase.duration;
  timerEl.textContent = tickId ? `Осталось: ${secondsLeft} с` : "";
}

function nextPhase() {
  phaseIndex = (phaseIndex + 1) % PHASES.length;
  showPhase();
}

function tick() {
  secondsLeft--;
  if (secondsLeft <= 0) {
    nextPhase();
  } else {
    timerEl.textContent = `Осталось: ${secondsLeft} с`;
  }
}

function stopNight() {
  clearInterval(nightId);
  nightId = null;
  nightBtn.classList.remove("active");
}

function start() {
  stopNight();
  if (tickId) return;
  tickId = setInterval(tick, 1000);
  showPhase();
}

function stop() {
  clearInterval(tickId);
  tickId = null;
  timerEl.textContent = "Пауза";
}

function startNight() {
  stop();
  if (nightId) { stopNight(); showPhase(); timerEl.textContent = ""; return; }
  nightBtn.classList.add("active");
  statusEl.textContent = "Ночной режим";
  timerEl.textContent = "";
  let on = false;
  setLamps([]);
  nightId = setInterval(() => {
    on = !on;
    setLamps(on ? ["yellow"] : []);
  }, 600);
}

document.getElementById("startBtn").addEventListener("click", start);
document.getElementById("stopBtn").addEventListener("click", stop);
document.getElementById("nextBtn").addEventListener("click", () => {
  stopNight();
  nextPhase();
});
nightBtn.addEventListener("click", startNight);

start();
