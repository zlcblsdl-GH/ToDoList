const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

function getState() {
  try {
    const raw = localStorage.getItem("todolist_state");
    return raw ? JSON.parse(raw) : { tasks: [] };
  } catch {
    return { tasks: [] };
  }
}

function setInputs({ title, due, priority, tags }) {
  $("#taskInput").value = title ?? "";
  $("#dueInput").value = due ?? "";
  $("#priorityInput").value = priority ?? "none";
  $("#tagsInput").value = (tags ?? []).join(", ");
}

function waitFor(pred, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    function tick() {
      if (pred()) return resolve();
      if (performance.now() - t0 > timeout) return reject(new Error("timeout"));
      requestAnimationFrame(tick);
    }
    tick();
  });
}

const resultsEl = $("#testResults");
const summaryEl = $("#summary");
const results = [];

function log(name, ok, detail = "") {
  results.push({ name, ok, detail });
  const line = document.createElement("div");
  line.textContent = `${ok ? "✅" : "❌"} ${name}${detail ? " - " + detail : ""}`;
  line.style.color = ok ? "var(--success)" : "var(--danger)";
  resultsEl.appendChild(line);
}

async function run(name, fn) {
  try {
    await fn();
    log(name, true);
  } catch (e) {
    log(name, false, e.message || String(e));
  }
}

function finish() {
  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;
  summaryEl.textContent = `通过：${passed}，失败：${failed}，总计：${results.length}`;
}

async function deleteAll() {
  const btns = $$(".actions .secondary:last-child");
  btns.forEach(b => b.click());
  await waitFor(() => getState().tasks.length === 0);
}

function firstItem() {
  return $("#taskList .item");
}

async function tests() {
  await run("添加任务", async () => {
    setInputs({ title: "任务A", due: "2025-12-31", priority: "high", tags: ["工作","重要"] });
    $("#addBtn").click();
    await waitFor(() => getState().tasks.length === 1);
    const st = getState();
    if (st.tasks[0].title !== "任务A") throw new Error("标题不匹配");
    if (st.tasks[0].priority !== "high") throw new Error("优先级不匹配");
    if (!st.tasks[0].tags.includes("工作")) throw new Error("标签未保存");
    if (!firstItem()) throw new Error("列表未渲染");
  });

  await run("完成状态切换", async () => {
    const cb = $("#taskList .item .checkbox");
    cb.click();
    await waitFor(() => getState().tasks[0].completed === true);
    const text = $("#taskList .item .text");
    if (!text.classList.contains("done")) throw new Error("未显示完成样式");
  });

  await run("过滤未完成/已完成", async () => {
    const activeBtn = $$('.filters .tab').find(b => b.dataset.filter === "active");
    activeBtn.click();
    await waitFor(() => {
      const st = getState();
      return st.filter === "active" && st.tasks.filter(t => !t.completed).length === 0;
    }, 3000);
    const completedBtn = $$('.filters .tab').find(b => b.dataset.filter === "completed");
    completedBtn.click();
    await waitFor(() => {
      const st = getState();
      return st.filter === "completed" && st.tasks.filter(t => t.completed).length === 1;
    }, 3000);
    $$('.filters .tab').find(b => b.dataset.filter === "all").click();
  });

  await run("搜索标签与标题", async () => {
    $("#searchInput").value = "工作";
    $("#searchInput").dispatchEvent(new Event("input"));
    await waitFor(() => {
      const st = getState();
      const q = "工作";
      const match = st.tasks.filter(t => (t.tags||[]).some(tag => tag.includes(q)) || (t.title||"").includes(q));
      return st.search === q && match.length === 1;
    }, 3000);
    $("#searchInput").value = "不存在";
    $("#searchInput").dispatchEvent(new Event("input"));
    await waitFor(() => {
      const st = getState();
      const q = "不存在";
      const match = st.tasks.filter(t => (t.tags||[]).some(tag => tag.includes(q)) || (t.title||"").includes(q));
      return st.search === q && match.length === 0;
    }, 3000);
    $("#searchInput").value = "";
    $("#searchInput").dispatchEvent(new Event("input"));
  });

  await run("排序按优先级", async () => {
    await deleteAll();
    setInputs({ title: "低", priority: "low" }); $("#addBtn").click();
    setInputs({ title: "高", priority: "high" }); $("#addBtn").click();
    setInputs({ title: "中", priority: "medium" }); $("#addBtn").click();
    await waitFor(() => getState().tasks.length === 3);
    $("#sortSelect").value = "priority";
    $("#sortSelect").dispatchEvent(new Event("change"));
    await waitFor(() => {
      const st = getState();
      const rank = { high: 3, medium: 2, low: 1, none: 0 };
      const sorted = [...st.tasks].sort((a,b) => (rank[b.priority]||0) - (rank[a.priority]||0));
      const ok = sorted[0].title === "高";
      return st.sort === "priority" && ok;
    }, 3000);
    const firstDom = $("#taskList .item .text").textContent;
    if (firstDom !== "高") throw new Error("优先级排序错误");
  });

  await run("批量完成与清除", async () => {
    $("#completeAllBtn").click();
    await waitFor(() => getState().tasks.length > 0 && getState().tasks.every(t => t.completed), 3000);
    $("#clearCompletedBtn").click();
    await waitFor(() => getState().tasks.length === 0, 3000);
  });

  finish();
}

window.addEventListener("load", tests);
