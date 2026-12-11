const $ = (id) => document.getElementById(id);
const THEMES = ["dawn", "kyoto", "matcha", "midnight", "aurora", "ocean"];
const THEME_NAMES = {
  dawn: "Dawn",
  kyoto: "Kyoto",
  matcha: "Matcha",
  midnight: "Midnight",
  aurora: "Aurora",
  ocean: "Ocean"
};
const DEFAULT_SHORTCUTS = [
  { title: "Mail", url: "https://mail.google.com", emoji: "✉️" },
  { title: "Calendar", url: "https://calendar.google.com", emoji: "📅" },
  { title: "GitHub", url: "https://github.com", emoji: "💻" },
  { title: "YouTube", url: "https://youtube.com", emoji: "▶️" }
];

function localDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const DEF = {
  theme: "dawn",
  clock12h: false,
  searchEngine: "https://www.google.com/search?q=",
  lastDate: localDateKey(),
  tasks: [],
  pendingCarryOver: [],
  shortcuts: DEFAULT_SHORTCUTS.map((x) => ({ ...x })),
  pad: ""
};

let breatheIv = null;
let toastTimer = null;
let padSaveTimer = null;
let stateCache = null;

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
}

function playCalmChime() {
  try {
    const ctx = new AudioContext();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  } catch {}
}

function updateClock(clock12h = stateCache?.clock12h) {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: Boolean(clock12h)
  });
  const h = now.getHours();
  $("greet").textContent = h < 12
    ? "Good morning — focus on what matters."
    : h < 17
      ? "Good afternoon — keep your momentum."
      : "Good evening — wrap up calmly.";
  $("dateLbl").textContent = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

let writeQueue = Promise.resolve();
function saveState(nextState) {
  stateCache = nextState;
  writeQueue = writeQueue.then(() => chrome.storage.local.set({ mcState: nextState }));
  return writeQueue;
}

async function getState() {
  const { mcState } = await chrome.storage.local.get("mcState");
  const s = {
    ...DEF,
    ...(mcState || {}),
    tasks: Array.isArray(mcState?.tasks) ? mcState.tasks.map((t) => ({ ...t })) : [],
    pendingCarryOver: Array.isArray(mcState?.pendingCarryOver) ? mcState.pendingCarryOver.map((t) => ({ ...t })) : [],
    shortcuts: Array.isArray(mcState?.shortcuts) ? mcState.shortcuts.map((sc) => ({ ...sc })) : DEFAULT_SHORTCUTS.map((x) => ({ ...x }))
  };
  const today = localDateKey();
  if (s.lastDate !== today) {
    const unfinished = s.tasks.filter((t) => !t.done);
    s.tasks = [];
    s.pendingCarryOver = unfinished;
    s.lastDate = today;
    await saveState(s);
  }
  stateCache = s;
  return s;
}

async function render(fromStorageEvent = false) {
  const s = await getState();
  document.body.dataset.theme = THEMES.includes(s.theme) ? s.theme : "dawn";
  $("clockFmtBtn").textContent = s.clock12h ? "12h" : "24h";
  if (s.searchEngine) $("searchEngine").value = s.searchEngine;
  updateClock(s.clock12h);

  // Do not clobber active typing in scratchpad
  if (document.activeElement !== $("padArea")) {
    $("padArea").value = s.pad || "";
  }

  // Carry-over banner
  if (s.pendingCarryOver.length > 0) {
    $("carryBanner").style.display = "flex";
    $("carryText").textContent = `Carry over ${s.pendingCarryOver.length} unfinished task${s.pendingCarryOver.length > 1 ? "s" : ""} from yesterday?`;
  } else {
    $("carryBanner").style.display = "none";
  }

  // If user is inline-editing a task and a storage event comes in, skip rebuilding taskList
  const editingTask = $("taskList").querySelector("input.task-edit-inp");
  if (!(fromStorageEvent && editingTask)) {
    const tl = $("taskList");
    tl.textContent = "";
    s.tasks.forEach((t, i) => {
      const row = document.createElement("div");
      row.className = "task-row" + (t.done ? " done" : "");

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = Boolean(t.done);
      cb.addEventListener("change", async () => {
        const cur = await getState();
        if (cur.tasks[i]) cur.tasks[i].done = cb.checked;
        await saveState(cur);
        render();
      });

      const sp = document.createElement("span");
      sp.textContent = t.text;
      sp.title = "Click Edit or double-click to edit";

      const startInlineEdit = () => {
        const editInp = document.createElement("input");
        editInp.className = "inp task-edit-inp";
        editInp.value = t.text;
        editInp.style.padding = "4px 8px";
        let committed = false;
        const commit = async (save) => {
          if (committed) return;
          committed = true;
          const nextTxt = editInp.value.trim();
          if (save && nextTxt) {
            const cur = await getState();
            if (cur.tasks[i]) cur.tasks[i].text = nextTxt;
            await saveState(cur);
          }
          render();
        };
        editInp.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") commit(true);
          else if (ev.key === "Escape") commit(false);
        });
        editInp.addEventListener("blur", () => commit(true));
        row.replaceChild(editInp, sp);
        editInp.focus();
        editInp.select();
      };

      sp.addEventListener("dblclick", startInlineEdit);

      const editBtn = document.createElement("button");
      editBtn.className = "btn btn-mini";
      editBtn.textContent = "✎";
      editBtn.title = "Edit priority";
      editBtn.addEventListener("click", startInlineEdit);

      const del = document.createElement("button");
      del.className = "btn btn-mini";
      del.textContent = "×";
      del.title = "Delete priority";
      del.addEventListener("click", async () => {
        const cur = await getState();
        cur.tasks.splice(i, 1);
        await saveState(cur);
        render();
      });

      row.append(cb, sp, editBtn, del);
      tl.appendChild(row);
    });
  }

  $("addTaskRow").style.display = s.tasks.length >= 3 ? "none" : "flex";
  $("clearDoneBtn").style.display = s.tasks.some((t) => t.done) ? "inline-flex" : "none";
  $("clearAllTasksBtn").style.display = s.tasks.length > 0 ? "inline-flex" : "none";

  const dock = $("dock");
  dock.textContent = "";
  s.shortcuts.forEach((sc, idx) => {
    const wrap = document.createElement("span");
    wrap.className = "dock-item dock-pill";
    const a = document.createElement("a");
    a.href = sc.url;
    a.style.cssText = "color:inherit;text-decoration:none;display:inline-flex;align-items:center;gap:6px;";
    a.textContent = `${sc.emoji || "🔗"} ${sc.title}`;
    a.title = idx < 9 ? `Press ${idx + 1} to open` : sc.url;
    const del = document.createElement("button");
    del.className = "dock-del";
    del.textContent = "×";
    del.title = `Remove ${sc.title}`;
    del.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const cur = await getState();
      cur.shortcuts.splice(idx, 1);
      await saveState(cur);
      render();
    });
    wrap.append(a, del);
    dock.appendChild(wrap);
  });
}

async function addTask() {
  const txt = $("taskInput").value.trim();
  if (!txt) return;
  const s = await getState();
  if (s.tasks.length >= 3) {
    toast("Top 3 slots full — finish or clear one first");
    return;
  }
  s.tasks.push({ text: txt, done: false });
  await saveState(s);
  $("taskInput").value = "";
  await render();
}

$("addTaskBtn").addEventListener("click", addTask);
$("taskInput").addEventListener("keydown", (e) => { if (e.key === "Enter") addTask(); });

$("carryYesBtn").addEventListener("click", async () => {
  const s = await getState();
  const room = Math.max(0, 3 - s.tasks.length);
  const toAdd = s.pendingCarryOver.slice(0, room).map((t) => ({ text: t.text, done: false }));
  s.tasks.push(...toAdd);
  s.pendingCarryOver = [];
  await saveState(s);
  toast(`Carried over ${toAdd.length} task${toAdd.length !== 1 ? "s" : ""}`);
  render();
});

$("carryNoBtn").addEventListener("click", async () => {
  const s = await getState();
  s.pendingCarryOver = [];
  await saveState(s);
  render();
});

$("clearDoneBtn").addEventListener("click", async () => {
  const s = await getState();
  s.tasks = s.tasks.filter((t) => !t.done);
  await saveState(s);
  toast("Cleared completed tasks");
  render();
});

$("clearAllTasksBtn").addEventListener("click", async () => {
  const s = await getState();
  s.tasks = [];
  await saveState(s);
  toast("Cleared all tasks");
  render();
});

$("themeBtn").addEventListener("click", async () => {
  const s = await getState();
  s.theme = THEMES[(THEMES.indexOf(s.theme) + 1) % THEMES.length];
  await saveState(s);
  toast(`Theme: ${THEME_NAMES[s.theme] || s.theme}`);
  render();
});

async function toggleClockFormat() {
  const s = await getState();
  s.clock12h = !s.clock12h;
  await saveState(s);
  toast(s.clock12h ? "12-hour clock" : "24-hour clock");
  render();
}
$("clock").addEventListener("click", toggleClockFormat);
$("clockFmtBtn").addEventListener("click", toggleClockFormat);

$("searchEngine").addEventListener("change", async (e) => {
  const s = await getState();
  s.searchEngine = e.target.value;
  await saveState(s);
});

$("searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("searchInput").value.trim();
  if (!q) return;
  if (/^https?:\/\//i.test(q)) {
    location.href = q;
    return;
  }
  if (/^[a-z0-9-]+(\.[a-z]{2,})+(\/.*)?$/i.test(q) && !q.includes(" ")) {
    location.href = "https://" + q;
    return;
  }
  const engine = $("searchEngine").value || "https://www.google.com/search?q=";
  location.href = engine + encodeURIComponent(q);
});

$("addLinkBtn").addEventListener("click", () => {
  $("scEmojiInp").value = "✨";
  $("scNameInp").value = "";
  $("scUrlInp").value = "";
  $("linkModal").classList.add("open");
  $("scNameInp").focus();
});

document.querySelectorAll("#emojiPicks [data-emoji]").forEach((btn) => {
  btn.addEventListener("click", () => {
    $("scEmojiInp").value = btn.dataset.emoji;
  });
});

function closeLinkModal() {
  $("linkModal").classList.remove("open");
}

$("cancelLinkBtn").addEventListener("click", closeLinkModal);

async function saveShortcut() {
  const title = $("scNameInp").value.trim();
  let url = $("scUrlInp").value.trim();
  const emoji = $("scEmojiInp").value.trim() || "✨";
  if (!title || !url) {
    toast("Enter both a name and URL");
    return;
  }
  if (/^(javascript|data|vbscript):/i.test(url)) {
    toast("Only http/https URLs allowed");
    return;
  }
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  const s = await getState();
  s.shortcuts.push({ title, url, emoji });
  await saveState(s);
  closeLinkModal();
  toast(`Added ${title}`);
  render();
}

$("saveLinkBtn").addEventListener("click", saveShortcut);
[$("scNameInp"), $("scUrlInp"), $("scEmojiInp")].forEach((inp) => {
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      saveShortcut();
    }
  });
});

$("restoreDockBtn").addEventListener("click", async () => {
  const s = await getState();
  s.shortcuts = DEFAULT_SHORTCUTS.map((x) => ({ ...x }));
  await saveState(s);
  toast("Default shortcuts restored");
  render();
});

$("padBtn").addEventListener("click", () => {
  const open = $("padDrawer").classList.toggle("open");
  if (open) $("padArea").focus();
});
$("closePadBtn").addEventListener("click", () => $("padDrawer").classList.remove("open"));
$("clearPadBtn").addEventListener("click", async () => {
  clearTimeout(padSaveTimer);
  $("padArea").value = "";
  const s = await getState();
  s.pad = "";
  await saveState(s);
  toast("Scratchpad cleared");
});

$("padArea").addEventListener("input", (e) => {
  const val = e.target.value;
  clearTimeout(padSaveTimer);
  padSaveTimer = setTimeout(async () => {
    const s = await getState();
    s.pad = val;
    await saveState(s);
  }, 180);
});

function stopBreathing(completed = false) {
  clearInterval(breatheIv);
  breatheIv = null;
  $("breatheModal").classList.remove("open");
  if (completed) {
    playCalmChime();
    toast("60s breathing reset complete");
  }
}

$("breatheBtn").addEventListener("click", () => {
  clearInterval(breatheIv);
  let left = 60;
  const phases = ["Inhale", "Hold", "Exhale", "Rest"];
  const updateBreathe = () => {
    const elapsed = 60 - left;
    const phase = phases[Math.floor(elapsed / 4) % 4];
    const phaseSec = 4 - (elapsed % 4);
    $("orbTxt").textContent = `${phase} (${phaseSec})`;
    $("breatheCount").textContent = `${left}s remaining`;
  };
  updateBreathe();
  $("breatheModal").classList.add("open");
  breatheIv = setInterval(() => {
    left--;
    if (left <= 0) { stopBreathing(true); return; }
    updateBreathe();
  }, 1000);
});
$("closeBreatheBtn").addEventListener("click", () => stopBreathing(false));

$("linkModal").addEventListener("click", (e) => {
  if (e.target === $("linkModal")) closeLinkModal();
});
$("breatheModal").addEventListener("click", (e) => {
  if (e.target === $("breatheModal")) stopBreathing(false);
});

document.addEventListener("keydown", async (e) => {
  if (e.key === "Escape") {
    if ($("linkModal").classList.contains("open")) { closeLinkModal(); return; }
    if ($("breatheModal").classList.contains("open")) { stopBreathing(false); return; }
    if ($("padDrawer").classList.contains("open")) { $("padDrawer").classList.remove("open"); return; }
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  if ($("linkModal").classList.contains("open") || $("breatheModal").classList.contains("open")) return;
  if (/^[1-9]$/.test(e.key)) {
    const s = await getState();
    const sc = s.shortcuts[Number(e.key) - 1];
    if (sc) location.href = sc.url;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.mcState) render(true);
});

updateClock();
setInterval(() => updateClock(), 1000);
render();
