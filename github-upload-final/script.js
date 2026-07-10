const TOTAL_HOURS = 24;
const STORAGE_PREFIX = "hourTracker_";

const numberWords = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
  "twenty-one",
  "twenty-two",
  "twenty-three",
  "twenty-four",
];

const hourGrid = document.querySelector("#hourGrid");
const completedCount = document.querySelector("#completedCount");
const percentageText = document.querySelector("#percentageText");
const progressFill = document.querySelector("#progressFill");
const todayDate = document.querySelector("#todayDate");
const currentTime = document.querySelector("#currentTime");
const popup = document.querySelector("#successPopup");
const popupTitle = document.querySelector("#popupTitle");
const popupHours = document.querySelector("#popupHours");
const allDoneMessage = document.querySelector("#allDoneMessage");

let activeDateKey = getTodayKey();
let completedHours = loadTodayState();
let midnightTimer = null;
let popupTimer = null;

function getLocalDateString(date = new Date()) {
  // Build the key from local date parts so midnight follows the user's timezone.
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getTodayKey() {
  return `${STORAGE_PREFIX}${getLocalDateString()}`;
}

function loadTodayState() {
  const saved = localStorage.getItem(activeDateKey);

  if (!saved) {
    return [];
  }

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed)
      ? parsed.filter((hour) => Number.isInteger(hour) && hour >= 1 && hour <= TOTAL_HOURS)
      : [];
  } catch {
    return [];
  }
}

function saveTodayState() {
  localStorage.setItem(activeDateKey, JSON.stringify(completedHours));
}

function removeOldTrackerDays() {
  // Only today's tracker survives; old days can never leak back into the UI.
  Object.keys(localStorage).forEach((key) => {
    if (key.startsWith(STORAGE_PREFIX) && key !== activeDateKey) {
      localStorage.removeItem(key);
    }
  });
}

function buildHourCards() {
  const fragment = document.createDocumentFragment();

  for (let hour = 1; hour <= TOTAL_HOURS; hour += 1) {
    const label = document.createElement("label");
    label.className = "hour-card";
    label.style.setProperty("--card-index", hour);
    label.dataset.hour = String(hour);

    label.innerHTML = `
      <input class="hour-input" type="checkbox" aria-label="Hour ${hour}" />
      <span class="fake-checkbox" aria-hidden="true"></span>
      <span class="hour-label">
        <span class="hour-title">Hour ${hour}</span>
        <span class="hour-status">Pending</span>
      </span>
    `;

    fragment.appendChild(label);
  }

  hourGrid.appendChild(fragment);
}

function syncHourCards() {
  document.querySelectorAll(".hour-card").forEach((card) => {
    const hour = Number(card.dataset.hour);
    const input = card.querySelector(".hour-input");
    const status = card.querySelector(".hour-status");
    const isComplete = completedHours.includes(hour);

    card.classList.toggle("is-complete", isComplete);
    input.checked = isComplete;
    input.disabled = isComplete;
    status.textContent = isComplete ? "Done" : "Pending";
  });
}

function updateProgress() {
  const completed = completedHours.length;
  const percentage = Math.round((completed / TOTAL_HOURS) * 100);

  completedCount.textContent = String(completed);
  percentageText.textContent = `${percentage}%`;
  progressFill.style.width = `${percentage}%`;
}

function updateDateTime() {
  const now = new Date();

  todayDate.textContent = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  currentTime.textContent = now.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function refreshForNewDayIfNeeded() {
  const todayKey = getTodayKey();

  if (todayKey === activeDateKey) {
    return;
  }

  activeDateKey = todayKey;
  completedHours = loadTodayState();
  removeOldTrackerDays();
  syncHourCards();
  updateProgress();
}

function scheduleMidnightReset() {
  clearTimeout(midnightTimer);

  // Schedule the exact next local midnight, then keep checking every second as backup.
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const delay = nextMidnight.getTime() - now.getTime();

  midnightTimer = window.setTimeout(() => {
    refreshForNewDayIfNeeded();
    scheduleMidnightReset();
  }, delay);
}

function completeHour(card) {
  const hour = Number(card.dataset.hour);

  if (completedHours.includes(hour)) {
    return;
  }

  completedHours.push(hour);
  completedHours.sort((a, b) => a - b);
  saveTodayState();

  card.classList.add("just-checked");
  window.setTimeout(() => card.classList.remove("just-checked"), 540);

  syncHourCards();
  updateProgress();
  showSuccessPopup(hour);
}

function showSuccessPopup(hour) {
  const word = numberWords[hour];
  const label = hour === 1 ? "1 Hour." : `${hour} Hours.`;

  clearTimeout(popupTimer);
  popupTitle.textContent = `You have successfully completed ${word} ${hour === 1 ? "hour" : "hours"}.`;
  popupHours.textContent = label;
  allDoneMessage.hidden = completedHours.length !== TOTAL_HOURS;
  popup.classList.add("is-open");
  popup.setAttribute("aria-hidden", "false");

  popupTimer = window.setTimeout(closePopup, 5000);
}

function closePopup() {
  clearTimeout(popupTimer);
  popup.classList.remove("is-open");
  popup.setAttribute("aria-hidden", "true");
}

hourGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".hour-card");

  if (!card) {
    return;
  }

  event.preventDefault();
  completeHour(card);
});

popup.addEventListener("click", (event) => {
  if (event.target.matches("[data-close-popup]")) {
    closePopup();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closePopup();
  }
});

buildHourCards();
removeOldTrackerDays();
syncHourCards();
updateProgress();
updateDateTime();
scheduleMidnightReset();

window.setInterval(() => {
  updateDateTime();
  refreshForNewDayIfNeeded();
}, 1000);
