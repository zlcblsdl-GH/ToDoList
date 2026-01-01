const state = {
  tasks: [],
  filter: "all",
  sort: "created",
  search: "",
  theme: "light",
  dragId: null
};

const els = {
  app: document.getElementById("app"),
  taskInput: document.getElementById("taskInput"),
  dueInput: document.getElementById("dueInput"),
  priorityInput: document.getElementById("priorityInput"),
  tagsInput: document.getElementById("tagsInput"),
  addBtn: document.getElementById("addBtn"),
  themeToggle: document.getElementById("themeToggle"),
  filters: Array.from(document.querySelectorAll(".filters .tab")),
  sortSelect: document.getElementById("sortSelect"),
  searchInput: document.getElementById("searchInput"),
  completeAllBtn: document.getElementById("completeAllBtn"),
  clearCompletedBtn: document.getElementById("clearCompletedBtn"),
  progressText: document.getElementById("progressText"),
  progressBar: document.getElementById("progressBar"),
  taskList: document.getElementById("taskList"),
  statusText: document.getElementById("statusText")
};

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function persist() {
  localStorage.setItem("todolist_state", JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem("todolist_state");
  if (!raw) return;
  try {
    const s = JSON.parse(raw);
    state.tasks = Array.isArray(s.tasks) ? s.tasks : [];
    state.filter = s.filter || "all";
    state.sort = s.sort || "created";
    state.search = s.search || "";
    state.theme = s.theme || "light";
  } catch {}
}

function setTheme(t) {
  state.theme = t;
  document.documentElement.setAttribute("data-theme", t);
  persist();
}

function toggleTheme() {
  setTheme(state.theme === "dark" ? "light" : "dark");
}

function normalizedTags(text) {
  return text.split(",").map(v => v.trim()).filter(Boolean);
}

function addTask() {
  const title = (els.taskInput.value || "").trim();
  if (!title) return;
  const due = els.dueInput.value || null;
  const priority = els.priorityInput.value || "none";
  const tags = normalizedTags(els.tagsInput.value || "");
  const t = {
    id: uid(),
    title,
    completed: false,
    createdAt: Date.now(),
    due,
    priority,
    tags,
    order: state.tasks.length ? Math.max(...state.tasks.map(x => x.order || 0)) + 1 : 1
  };
  state.tasks.push(t);
  els.taskInput.value = "";
  els.dueInput.value = "";
  els.priorityInput.value = "none";
  els.tagsInput.value = "";
  persist();
  render();
}

function updateTask(id, updates) {
  const i = state.tasks.findIndex(t => t.id === id);
  if (i === -1) return;
  state.tasks[i] = { ...state.tasks[i], ...updates };
  persist();
  render();
}

function removeTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  persist();
  render();
}

function toggleComplete(id) {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  t.completed = !t.completed;
  persist();
  render();
}

function setFilter(f) {
  state.filter = f;
  persist();
  render();
}

function setSort(s) {
  state.sort = s;
  persist();
  render();
}

function setSearch(q) {
  state.search = q;
  persist();
  render();
}

function sortTasks(list) {
  const copy = [...list];
  if (state.sort === "created") copy.sort((a,b) => (a.order ?? a.createdAt) - (b.order ?? b.createdAt));
  else if (state.sort === "due") copy.sort((a,b) => (a.due ? new Date(a.due).getTime() : Infinity) - (b.due ? new Date(b.due).getTime() : Infinity));
  else if (state.sort === "priority") {
    const rank = { high: 3, medium: 2, low: 1, none: 0 };
    copy.sort((a,b) => (rank[b.priority] ?? 0) - (rank[a.priority] ?? 0));
  } else if (state.sort === "title") copy.sort((a,b) => a.title.localeCompare(b.title));
  return copy;
}

function filterTasks(list) {
  let r = list;
  if (state.filter === "active") r = r.filter(t => !t.completed);
  else if (state.filter === "completed") r = r.filter(t => t.completed);
  const q = state.search.trim().toLowerCase();
  if (q) {
    r = r.filter(t => {
      const tagHit = (t.tags || []).some(tag => tag.toLowerCase().includes(q));
      const prioHit = (t.priority || "").toLowerCase().includes(q);
      const titleHit = (t.title || "").toLowerCase().includes(q);
      return tagHit || prioHit || titleHit;
    });
  }
  return r;
}

function progress() {
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.completed).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  els.progressText.textContent = `进度：${done}/${total}（${pct}%）`;
  els.progressBar.style.width = `${pct}%`;
}

function status() {
  const now = new Date();
  const s = now.toLocaleString("zh-CN", { hour12: false });
  const total = state.tasks.length;
  const overdue = state.tasks.filter(t => t.due && !t.completed && new Date(t.due).getTime() < Date.now()).length;
  els.statusText.textContent = `任务总数：${total}，已过期：${overdue}，时间：${s}`;
}

function makeItem(t) {
  const li = document.createElement("li");
  li.className = "item";
  li.dataset.id = t.id;
  li.draggable = true;

  const drag = document.createElement("div");
  drag.className = "drag";
  drag.title = "拖拽排序";
  drag.textContent = "⋮⋮";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "checkbox";
  checkbox.checked = !!t.completed;

  const title = document.createElement("div");
  title.className = "title";

  const text = document.createElement("span");
  text.className = "text" + (t.completed ? " done" : "");
  text.textContent = t.title;

  title.appendChild(text);

  const meta = document.createElement("div");
  meta.className = "meta";

  const prio = document.createElement("span");
  prio.className = "prio " + (t.priority || "none");

  meta.appendChild(prio);

  if (t.due) {
    const due = document.createElement("span");
    const d = new Date(t.due);
    const fmt = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    due.className = "chip";
    due.textContent = fmt;
    meta.appendChild(due);
  }

  (t.tags || []).slice(0,5).forEach(tag => {
    const el = document.createElement("span");
    el.className = "chip";
    el.textContent = tag;
    meta.appendChild(el);
  });

  const actions = document.createElement("div");
  actions.className = "actions";

  const editBtn = document.createElement("button");
  editBtn.className = "secondary";
  editBtn.textContent = "编辑";

  const delBtn = document.createElement("button");
  delBtn.className = "secondary";
  delBtn.textContent = "删除";

  actions.appendChild(editBtn);
  actions.appendChild(delBtn);

  li.appendChild(drag);
  li.appendChild(checkbox);
  li.appendChild(title);
  li.appendChild(meta);
  li.appendChild(actions);

  checkbox.addEventListener("change", () => toggleComplete(t.id));

  editBtn.addEventListener("click", () => startEdit(t.id));
  delBtn.addEventListener("click", () => removeTask(t.id));

  li.addEventListener("dragstart", e => {
    state.dragId = t.id;
    e.dataTransfer.effectAllowed = "move";
  });
  li.addEventListener("dragover", e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  });
  li.addEventListener("drop", () => {
    if (!state.dragId || state.dragId === t.id) return;
    reorder(state.dragId, t.id);
    state.dragId = null;
  });

  return li;
}

function startEdit(id) {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  const li = els.taskList.querySelector(`li[data-id="${id}"]`);
  if (!li) return;
  const title = li.querySelector(".title");
  title.innerHTML = "";
  const input = document.createElement("input");
  input.className = "edit-input";
  input.value = t.title;
  title.appendChild(input);
  input.focus();
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      const nv = input.value.trim();
      if (nv) updateTask(id, { title: nv });
    } else if (e.key === "Escape") {
      render();
    }
  });
  input.addEventListener("blur", () => {
    const nv = input.value.trim();
    if (nv && nv !== t.title) updateTask(id, { title: nv });
    else render();
  });
}

function reorder(srcId, dstId) {
  const src = state.tasks.find(t => t.id === srcId);
  const dst = state.tasks.find(t => t.id === dstId);
  if (!src || !dst) return;
  const arr = sortTasks(state.tasks);
  const srcIdx = arr.findIndex(t => t.id === srcId);
  const dstIdx = arr.findIndex(t => t.id === dstId);
  arr.splice(dstIdx, 0, arr.splice(srcIdx, 1)[0]);
  arr.forEach((t, i) => {
    const ref = state.tasks.find(x => x.id === t.id);
    if (ref) ref.order = i + 1;
  });
  persist();
  render();
}

function render() {
  const filtered = filterTasks(state.tasks);
  const sorted = sortTasks(filtered);
  els.taskList.innerHTML = "";
  sorted.forEach(t => els.taskList.appendChild(makeItem(t)));
  progress();
  status();
  els.filters.forEach(b => {
    b.classList.toggle("active", b.dataset.filter === state.filter);
  });
  els.searchInput.value = state.search;
  els.sortSelect.value = state.sort;
}

function completeAll() {
  state.tasks.forEach(t => t.completed = true);
  persist();
  render();
}

function clearCompleted() {
  state.tasks = state.tasks.filter(t => !t.completed);
  persist();
  render();
}

function bindEvents() {
  els.addBtn.addEventListener("click", addTask);
  els.taskInput.addEventListener("keydown", e => {
    if (e.key === "Enter") addTask();
  });
  els.themeToggle.addEventListener("click", toggleTheme);
  els.filters.forEach(b => b.addEventListener("click", () => setFilter(b.dataset.filter)));
  els.sortSelect.addEventListener("change", () => setSort(els.sortSelect.value));
  els.searchInput.addEventListener("input", () => setSearch(els.searchInput.value));
  els.completeAllBtn.addEventListener("click", completeAll);
  els.clearCompletedBtn.addEventListener("click", clearCompleted);
  document.addEventListener("keydown", e => {
    if (e.ctrlKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      els.searchInput.focus();
    }
  });
}

function boot() {
  load();
  document.documentElement.setAttribute("data-theme", state.theme);
  bindEvents();
  render();
}

boot();
