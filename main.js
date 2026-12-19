(() => {
    "use strict";
    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
    const STORAGE_KEY = "taskflow_tasks_v1";
    const SESSION_KEY = "taskflow_session_v1";
    const CATS = ["Work", "Personal", "Education", "Health", "Projects", "Other"];
    const todayISO = () => {
        const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        return d.toISOString().slice(0, 10);
    };
    const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));
    const starterTasks = [
        { id: makeId(), title: "Renew Annual Cloud Storage Plan", description: "Compare family tier pricing and archive 2025 photo backups.", category: "Personal", priority: "Low", status: "To Do", date: "2026-12-15" },
        { id: makeId(), title: "Schedule Dental Checkup", description: "Book a morning slot before the holiday travel week.", category: "Health", priority: "Low", status: "To Do", date: "2026-12-16" },
        { id: makeId(), title: "Prepare Weekly Stakeholder Sync", description: "Summarize sprint velocity, blockers, and upcoming release notes.", category: "Work", priority: "High", status: "Completed", date: "2026-12-17" },
        { id: makeId(), title: "Finalize Q4 Product Roadmap", description: "Align engineering milestones with customer feedback and Q1 launch targets.", category: "Work", priority: "High", status: "In Progress", date: "2026-12-18" },
        { id: makeId(), title: "Morning Mobility Session", description: "Make time for a short movement and stretching break.", category: "Health", priority: "Medium", status: "Completed", date: "2026-12-18" },
        { id: makeId(), title: "Design System Token Audit", description: "Verify contrast ratios and spacing consistency across dashboard components.", category: "Projects", priority: "High", status: "To Do", date: "2026-12-19" },
        { id: makeId(), title: "Complete TypeScript Generics Module", description: "Finish the lessons and build a type-safe form validation exercise.", category: "Education", priority: "Medium", status: "In Progress", date: "2026-12-21" },
        { id: makeId(), title: "Prototype Kanban Drag Interactions", description: "Refine drop-zone states and keyboard reordering support.", category: "Projects", priority: "Medium", status: "In Progress", date: "2026-12-22" }
    ];
    let storageKey = STORAGE_KEY, tasks = [], hello = "Welcome";
    const PREFS_KEY = "taskflow_prefs_v1", THEME_KEY = "taskflow_theme";
    let prefs = (() => { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"); } catch { return {}; } })();
    function savePrefs() { prefs = { nav: activeNav, view: currentView, sort: $("#sortTasks").value }; try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { } }
    function applyTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem(THEME_KEY, t); } catch { } $$(".theme-toggle").forEach(b => b.innerHTML = t === "dark" ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>'); }
    let editingId = null;
    let currentView = "grid";
    let activeNav = "Dashboard";
    let toastTimer;

    function loadTasks() {
        try {
            const saved = localStorage.getItem(storageKey);
            if (saved !== null) return JSON.parse(saved);
        } catch (e) { console.warn("Could not read saved tasks", e); }
        localStorage.setItem(storageKey, JSON.stringify(starterTasks));
        return [...starterTasks];
    }
    function saveTasks() { localStorage.setItem(storageKey, JSON.stringify(tasks)); }
    function showToast(message) {
        const toast = $("#toast"); toast.textContent = message; toast.classList.add("show");
        clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
    }
    function escapeHTML(value = "") {
        return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
    }
    function isOverdue(task) { return task.status !== "Completed" && task.date < todayISO(); }
    function initials(name) { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join("") || "AM"; }
    function currentUser() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; } }

    function showApp(user) {
        storageKey = user.guest ? STORAGE_KEY + "_guest" : STORAGE_KEY; tasks = loadTasks();
        $("#loginPage").classList.add("hidden"); $("#appPage").classList.remove("hidden");
        const name = user.name || "Alex Morgan";
        $("#profileName").textContent = name; $("#profileEmail").textContent = user.email;
        $("#profileAvatar").textContent = initials(name); $("#topAvatar").textContent = initials(name);
        const hour = new Date().getHours();
        hello = `${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, ${name.split(" ")[0]}!`;
        currentView = ["list", "grid", "kanban"].includes(prefs.view) ? prefs.view : "grid";
        $$(".view-switch button").forEach(b => b.classList.toggle("active", b.dataset.view === currentView));
        $("#sortTasks").value = prefs.sort || "dateAsc";
        goNav($$(".nav-item").some(b => b.dataset.nav === prefs.nav) ? prefs.nav : "Dashboard");
    }
    function showLogin() {
        $("#appPage").classList.add("hidden"); $("#loginPage").classList.remove("hidden");
    }
    function openModal(task = null) {
        editingId = task?.id || null;
        $("#modalTitle").textContent = task ? "Edit Task" : "Create New Task";
        $("#saveTaskBtn").innerHTML = task ? '<i class="fa-solid fa-check"></i> Update Task' : '<i class="fa-solid fa-plus"></i> Save Task';
        $("#taskTitle").value = task?.title || "";
        $("#taskDescription").value = task?.description || "";
        $("#taskCategory").value = task?.category || "Work";
        $("#taskPriority").value = task?.priority || "Medium";
        $("#taskDate").value = task?.date || todayISO();
        $("#taskStatus").value = task?.status || "To Do";
        $("#taskModal").classList.add("open");
        setTimeout(() => $("#taskTitle").focus(), 50);
    }
    function closeModal() { $("#taskModal").classList.remove("open"); $("#taskForm").reset(); editingId = null; }
    function priorityClass(priority) { return priority === "High" ? "b-red" : priority === "Medium" ? "b-yellow" : "b-green"; }
    function categoryClass(category) { return ({ Work: "b-blue", Personal: "b-purple", Education: "b-green", Health: "b-green", Projects: "b-yellow", Other: "b-gray" })[category] || "b-gray"; }
    function statusClass(status) { return status === "Completed" ? "b-green" : status === "In Progress" ? "b-blue" : "b-gray"; }
    function dateLabel(date) { return new Date(date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
    function cardHTML(task) {
        const progress = task.status === "Completed" ? 100 : task.status === "In Progress" ? 50 : 0;
        return `<article draggable="true" class="task-card ${task.status === "Completed" ? "is-complete" : ""}" data-id="${escapeHTML(task.id)}">
      <div class="task-title"><input type="checkbox" class="complete-toggle" aria-label="Mark task completed" ${task.status === "Completed" ? "checked" : ""}><h3>${escapeHTML(task.title)}</h3></div>
      <p class="task-desc">${escapeHTML(task.description || "No description provided.")}</p>
      <div class="badges"><span class="badge ${categoryClass(task.category)}">${escapeHTML(task.category)}</span><span class="badge ${priorityClass(task.priority)}">${escapeHTML(task.priority)}</span><span class="badge ${statusClass(task.status)}">${escapeHTML(task.status)}</span></div>
      <div class="progress-info"><span>Progress</span><span>${progress}%</span></div>
      <div class="progress ${task.status === "Completed" ? "done" : ""}"><span style="width:${progress}%"></span></div>
      <div class="task-footer"><span class="due ${isOverdue(task) ? "overdue" : ""}"><i class="fa-regular fa-calendar"></i> ${dateLabel(task.date)}${isOverdue(task) ? " · Overdue" : ""}</span>
      <div class="task-actions"><button class="edit-task" aria-label="Edit task" title="Edit"><i class="fa-solid fa-pen"></i></button><button class="delete-task" aria-label="Delete task" title="Delete"><i class="fa-solid fa-trash"></i></button></div></div>
    </article>`;
    }
    function getFilteredTasks() {
        let result = [...tasks];
        const keyword = ($("#filterKeyword").value || $("#searchInput").value).trim().toLowerCase();
        const category = $("#filterCategory").value, priority = $("#filterPriority").value, status = $("#filterStatus").value;
        if (keyword) result = result.filter(t => (t.title + " " + t.description).toLowerCase().includes(keyword));
        if (category) result = result.filter(t => t.category === category);
        if (priority) result = result.filter(t => t.priority === priority);
        if (status === "Overdue") result = result.filter(isOverdue); else if (status === "Not Completed") result = result.filter(t => t.status !== "Completed"); else if (status) result = result.filter(t => t.status === status);
        if (activeNav === "Today") result = result.filter(t => isOverdue(t) || t.date === todayISO());
        if (activeNav === "Not Completed") result = result.filter(t => t.status !== "Completed");
        if (activeNav === "Upcoming") result = result.filter(t => t.date > todayISO() && t.status !== "Completed");
        if (activeNav === "Completed") result = result.filter(t => t.status === "Completed");
        const sort = $("#sortTasks").value;
        if (sort === "dateAsc") result.sort((a, b) => a.date.localeCompare(b.date));
        if (sort === "dateDesc") result.sort((a, b) => b.date.localeCompare(a.date));
        if (sort === "priority") { const rank = { High: 0, Medium: 1, Low: 2 }; result.sort((a, b) => rank[a.priority] - rank[b.priority]); }
        if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title));
        return result;
    }
    function renderStats() {
        const completed = tasks.filter(t => t.status === "Completed").length;
        const progress = tasks.filter(t => t.status === "In Progress").length;
        const overdue = tasks.filter(isOverdue).length;
        $("#totalCount").textContent = tasks.length; $("#completedCount").textContent = completed;
        $("#progressCount").textContent = progress; $("#overdueCount").textContent = overdue;
        $("#sideTotal").textContent = tasks.length;
        $("#sideToday").textContent = tasks.filter(t => t.status !== "Completed" && t.date <= todayISO()).length;
        $("#sideCompleted").textContent = completed;
        $("#sidePending").textContent = tasks.filter(t => t.status !== "Completed").length; $("#sideUpcoming").textContent = tasks.filter(t => t.status !== "Completed" && t.date > todayISO()).length;
        const counts = {}; tasks.forEach(t => counts[t.category] = (counts[t.category] || 0) + 1);
        $("#categoryList").innerHTML = ["Work", "Personal", "Education", "Health", "Projects", "Other"].map(c => `<button class="cat-row" data-cat="${c}"><span class="dot ${c}"></span><span>${c}</span><small>${counts[c] || 0}</small></button>`).join("");
    }
    const NAV = {
        "My Tasks": { sub: "Everything on your plate, in one place.", empty: ["No tasks yet", "Create your first task to get started."] },
        "Today": { sub: "Overdue work and everything due today.", empty: ["Nothing due today", "Enjoy the free time or plan something new."] },
        "Not Completed": { sub: "Everything that still needs to be done.", empty: ["All done!", "You have no unfinished tasks."] },
        "Upcoming": { sub: "What's coming up, grouped by day.", empty: ["Nothing upcoming", "You have no future deadlines."] },
        "Completed": { sub: "Everything you've finished. Nice work.", empty: ["Nothing completed yet", "Finished tasks will show up here."] }
    };
    function groupsFor(list) {
        const t = todayISO();
        if (activeNav === "Today") return [["Overdue", list.filter(isOverdue), "red"], ["Due today", list.filter(x => x.date === t && x.status !== "Completed"), ""], ["Done today", list.filter(x => x.date === t && x.status === "Completed"), ""]].filter(g => g[1].length);
        return [...new Set(list.map(x => x.date))].sort().map(d => {
            const diff = Math.round((new Date(d) - new Date(t)) / 864e5);
            const label = new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
            return [(diff === 1 ? "Tomorrow, " : "") + label, list.filter(x => x.date === d), ""];
        });
    }
    function renderDash() {
        const open = tasks.filter(x => x.status !== "Completed").sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
        $("#dashList").innerHTML = open.length ? open.map(x => `<div class="mini-row" data-id="${escapeHTML(x.id)}"><div><b>${escapeHTML(x.title)}</b><small class="${isOverdue(x) ? "overdue" : ""}">${isOverdue(x) ? "Overdue · " : ""}${dateLabel(x.date)} · ${escapeHTML(x.category)}</small></div><span class="badge ${priorityClass(x.priority)}">${escapeHTML(x.priority)}</span></div>`).join("") : '<p class="mini-empty">All caught up. No open tasks.</p>';
        $("#dashCats").innerHTML = CATS.map(c => { const all = tasks.filter(x => x.category === c), done = all.filter(x => x.status === "Completed").length; return `<div class="cp"><div class="cp-top"><span><i class="dot ${c}" style="display:inline-block"></i>${c}</span><small>${done}/${all.length}</small></div><div class="progress"><span style="width:${all.length ? done / all.length * 100 : 0}%"></span></div></div>`; }).join("");
    }
    function goNav(name) {
        activeNav = name;
        $$(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.nav === name));
        $("#filterCategory").value = ""; $("#filterPriority").value = ""; $("#filterStatus").value = "";
        render(); savePrefs(); window.scrollTo({ top: 0 });
    }
    function runLoader(ms, done) {
        const L = $("#loader"), rows = $$(".ld-row"), msgs = ["Loading your tasks", "Sorting priorities", "Almost ready"], t0 = performance.now();
        L.classList.remove("hidden", "fade"); rows.forEach(r => r.classList.remove("done"));
        (function tick(now) {
            const p = Math.min(1, (now - t0) / ms), pct = Math.round((1 - Math.pow(1 - p, 2)) * 100);
            $("#ldNum").textContent = pct; $("#ldBar").style.width = pct + "%";
            rows.forEach((r, i) => r.classList.toggle("done", p >= (i + 1) * 0.3));
            $("#ldMsg").textContent = p >= 1 ? "Ready" : msgs[Math.min(2, Math.floor(p * 3))];
            if (p < 1) return requestAnimationFrame(tick);
            setTimeout(() => { done(); L.classList.add("fade"); setTimeout(() => { L.classList.add("hidden"); L.classList.remove("fade"); }, 400); }, 300);
        })(t0);
    }
    function render() {
        renderStats();
        const dash = activeNav === "Dashboard", info = NAV[activeNav] || {};
        $("#greeting").textContent = dash ? hello : activeNav;
        $("#welcomeText").textContent = dash ? `You have ${tasks.filter(t => t.status !== "Completed").length} active tasks. Keep moving forward today.` : info.sub;
        $("#dashView").classList.toggle("hidden", !dash);
        $("#taskToolbar").classList.toggle("hidden", dash);
        const container = $("#tasksContainer"), kanban = $("#kanbanContainer");
        if (dash) { container.classList.add("hidden"); kanban.classList.add("hidden"); renderDash(); return; }
        const filtered = getFilteredTasks();
        $("#listTitle").innerHTML = `${escapeHTML(activeNav)} <span class="count-pill">${filtered.length}</span>`;
        if (currentView === "kanban") {
            container.classList.add("hidden"); kanban.classList.remove("hidden");
            kanban.innerHTML = ["To Do", "In Progress", "Completed"].map(status => {
                const group = filtered.filter(t => t.status === status);
                return `<div class="kanban-col" data-status="${status}"><div class="kanban-head"><span>${status}</span><span>${group.length}</span></div>${group.map(cardHTML).join("") || '<p style="font-size:10px;color:#8994a6;padding:10px 2px">No tasks here</p>'}</div>`;
            }).join("");
        } else {
            kanban.classList.add("hidden"); container.classList.remove("hidden");
            container.classList.toggle("list-view", currentView === "list");
            const groups = (activeNav === "Today" || activeNav === "Upcoming") ? groupsFor(filtered) : null, e = info.empty || ["No tasks found", "Try changing your filters."];
            container.innerHTML = !filtered.length ? `<div class="empty-state"><i class="fa-regular fa-clipboard"></i><h3>${e[0]}</h3><p>${e[1]}</p></div>` : groups ? groups.map(g => `<h3 class="group-title ${g[2]}">${g[0]}<span class="count-pill">${g[1].length}</span></h3>${g[1].map(cardHTML).join("")}`).join("") : filtered.map(cardHTML).join("");
        }
    }
    function updateTask(id, changes) {
        tasks = tasks.map(t => t.id === id ? { ...t, ...changes } : t); saveTasks(); render();
    }
    function handleCardAction(event) {
        const card = event.target.closest(".task-card"); if (!card) return;
        const task = tasks.find(t => t.id === card.dataset.id); if (!task) return;
        if (event.target.closest(".edit-task")) openModal(task);
        if (event.target.closest(".delete-task")) {
            if (confirm(`Delete "${task.title}"?`)) { tasks = tasks.filter(t => t.id !== task.id); saveTasks(); render(); showToast("Task deleted"); }
        }
        if (event.target.matches(".complete-toggle")) {
            updateTask(task.id, { status: event.target.checked ? "Completed" : "To Do" });
            showToast(event.target.checked ? "Task completed" : "Task moved to To Do");
        }
    }

    function enter(user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
        runLoader(1300, () => showApp(user));
    }
    $("#loginForm").addEventListener("submit", event => {
        event.preventDefault();
        const email = $("#loginEmail").value.trim().toLowerCase(), password = $("#loginPassword").value;
        $("#loginError").textContent = "";
        if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6) { $("#loginError").textContent = "Enter a valid email and a password with at least 6 characters."; return; }
        const name = email.split("@")[0].split(/[._-]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(" ") || "User";
        enter({ name, email });
    });
    $("#guestBtn").addEventListener("click", () => enter({ name: "Guest", email: "Guest mode", guest: true }));
    $("#togglePassword").addEventListener("click", () => {
        const input = $("#loginPassword"); input.type = input.type === "password" ? "text" : "password";
        $("#togglePassword").innerHTML = input.type === "password" ? '<i class="fa-regular fa-eye"></i>' : '<i class="fa-regular fa-eye-slash"></i>';
    });
    $("#logoutBtn").addEventListener("click", () => {
        if (currentUser()?.guest) localStorage.removeItem(storageKey); localStorage.removeItem(SESSION_KEY); showLogin(); $("#loginPassword").value = ""; showToast("You have signed out");
    });
    $("#openCreate").addEventListener("click", () => openModal());
    $("#closeModal").addEventListener("click", closeModal);
    $("#cancelModal").addEventListener("click", closeModal);
    $("#taskModal").addEventListener("click", e => { if (e.target === $("#taskModal")) closeModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
    $("#taskForm").addEventListener("submit", event => {
        event.preventDefault();
        const task = {
            id: editingId || makeId(),
            title: $("#taskTitle").value.trim(),
            description: $("#taskDescription").value.trim(),
            category: $("#taskCategory").value,
            priority: $("#taskPriority").value,
            date: $("#taskDate").value,
            status: $("#taskStatus").value
        };
        if (!task.title || !task.date) { showToast("Please complete the required fields"); return; }
        if (editingId) { tasks = tasks.map(t => t.id === editingId ? task : t); showToast("Task updated successfully"); }
        else { tasks.unshift(task); showToast("New task created successfully"); }
        saveTasks(); closeModal(); render();
    });
    ["filterKeyword", "filterCategory", "filterPriority", "filterStatus", "sortTasks", "searchInput"].forEach(id => {
        $("#" + id).addEventListener(id === "filterKeyword" || id === "searchInput" ? "input" : "change", () => {
            if (id === "searchInput") { $("#filterKeyword").value = ""; if (activeNav === "Dashboard") goNav("My Tasks"); }
            if (id === "filterKeyword") $("#searchInput").value = "";
            render();
        });
    });
    $$(".view-switch button").forEach(button => button.addEventListener("click", () => {
        currentView = button.dataset.view; savePrefs();
        $$(".view-switch button").forEach(b => b.classList.toggle("active", b === button));
        render();
    }));
    $$(".nav-item").forEach(button => button.addEventListener("click", () => goNav(button.dataset.nav)));
    $("#categoryList").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (b) { goNav("My Tasks"); $("#filterCategory").value = b.dataset.cat; render(); } });
    $("#dashView").addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (b) goNav(b.dataset.go); });
    $("#tasksContainer").addEventListener("click", handleCardAction);
    $("#kanbanContainer").addEventListener("click", handleCardAction);
    $("#notificationBtn").addEventListener("click", () => {
        const count = tasks.filter(isOverdue).length; goNav("Today");
        showToast(count ? `You have ${count} overdue task${count === 1 ? "" : "s"}.` : "You're all caught up!");
    });
    $("#addCategory").addEventListener("click", () => openModal());
    // Loading screen, then restore the current browser session if one exists.
    $("#sortTasks").addEventListener("change", savePrefs);
    $$(".stat[data-stat]").forEach(c => c.addEventListener("click", () => {
        const k = c.dataset.stat; if (k === "done") return goNav("Completed");
        goNav("My Tasks"); $("#filterStatus").value = k === "progress" ? "In Progress" : k === "overdue" ? "Overdue" : ""; render();
    }));
    $("#dashView").addEventListener("click", e => { const r = e.target.closest(".mini-row"); const t = r && tasks.find(x => x.id === r.dataset.id); if (t) openModal(t); });
    const kb = $("#kanbanContainer");
    kb.addEventListener("dragstart", e => { const c = e.target.closest(".task-card"); if (c) e.dataTransfer.setData("text/plain", c.dataset.id); });
    kb.addEventListener("dragover", e => { if (e.target.closest(".kanban-col")) e.preventDefault(); });
    kb.addEventListener("drop", e => { const col = e.target.closest(".kanban-col"), id = e.dataTransfer.getData("text/plain"); if (!col || !id) return; e.preventDefault(); updateTask(id, { status: col.dataset.status }); showToast("Moved to " + col.dataset.status); });
    $$(".theme-toggle").forEach(b => b.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark")));
    applyTheme(document.documentElement.dataset.theme || "light");
    const user = currentUser();
    runLoader(2400, () => { if (user) showApp(user); else showLogin(); });
})();