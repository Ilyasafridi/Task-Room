(function () {
  var PRI = { 1: "High", 2: "Medium", 3: "Low" };
  var VIEWS = [
    { id: "all", name: "All tasks", icon: '<rect x="2" y="2.5" width="12" height="3" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="7" width="12" height="3" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="2" y="11.5" width="8" height="2.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
    { id: "today", name: "Today", icon: '<circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' },
    { id: "upcoming", name: "Upcoming", icon: '<rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 7h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' },
    { id: "inbox", name: "No date", icon: '<path d="M2 9l2-6h8l2 6v4H2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M2 9h3.5l1 1.5h3L11 9h3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
    { id: "analytics", name: "Analytics", icon: '<path d="M2.5 13.5h11M4.5 11V8M8 11V3.5M11.5 11V6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' },
    { id: "done", name: "Completed", icon: '<circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.2 8.2l2 2 3.6-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' }
  ];
  var CHECK = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.4l2.8 2.8L11 4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var TRASH = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var PENCIL = '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 3l2.5 2.5L6 12.5 3 13l.5-3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  var SPARK = '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><path d="M22 4l4.2 11.8L38 20l-11.8 4.2L22 36l-4.2-11.8L6 20l11.8-4.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

  var tasks = [];
  var view = "all", day = null, q = "";
  var backend = null, chains = {};
  var animateNext = true, justId = null, ringReady = false, editId = null;

  function $(id) { return document.getElementById(id); }
  function h(tag, props) {
    var e = document.createElement(tag);
    props = props || {};
    for (var k in props) {
      var v = props[k];
      if (v === false || v == null) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else if (k === "html") e.innerHTML = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    function add(c) {
      if (c == null || c === false) return;
      if (Array.isArray(c)) { c.forEach(add); return; }
      e.append(c.nodeType ? c : document.createTextNode(c));
    }
    for (var i = 2; i < arguments.length; i++) add(arguments[i]);
    return e;
  }

  /* dates */
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmt(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function todayStr() { return fmt(new Date()); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
  var WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var WD_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MO_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function short(s) { var d = parse(s); return WD[d.getDay()] + " " + d.getDate() + " " + MO[d.getMonth()]; }
  function isoWeek(d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var dn = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dn);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  function dayOfYear(d) { return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5); }

  /* storage */
  var LS = "taskroom.tasks.v4";
  function localSave() { try { localStorage.setItem(LS, JSON.stringify(tasks)); } catch (e) {} }
  function localLoad() { try { var v = JSON.parse(localStorage.getItem(LS)); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function seed() { return []; }
  function useLocal() {
    tasks = localLoad() || seed();
    var ok = function () { localSave(); return Promise.resolve(); };
    backend = { add: ok, update: ok, remove: ok };
    $("sync").textContent = "Saved in this browser";
    render();
  }
  function queue(id, fn) {
    var prev = chains[id] || Promise.resolve();
    var next = prev.then(fn).catch(function (err) { toast("Could not save that change" + (err && err.code ? " (" + err.code + ")" : "") + ". You may have view-only access."); });
    chains[id] = next;
    return next;
  }
  function clean(t) {
    return { title: t.title, done: !!t.done, pri: t.pri || 2, due: t.due || "", note: t.note || "", created: t.created || Date.now(), doneAt: t.doneAt || 0 };
  }
  function initDb() {
    var p;
    try { p = window.claude && window.claude.use ? window.claude.use("db") : Promise.resolve(null); } catch (e) { p = Promise.resolve(null); }
    Promise.resolve(p).then(function (db) {
      if (!db) { useLocal(); return; }
      var col = db.collection("tasks");
      $("sync").textContent = "Saved to this page";
      backend = {
        add: function (t) { return col.doc(t.id).set(clean(t)); },
        update: function (id, patch) { return col.doc(id).update(patch); },
        remove: function (id) { return col.doc(id).delete(); }
      };
      col.onSnapshot(function (snap) {
        tasks = snap.docs.map(function (d) { var o = Object.assign({}, d.data() || {}); o.id = d.id; return o; });
        render();
      }, function () { useLocal(); });
    }).catch(function () { useLocal(); });
  }

  /* actions */
  function toast(msg, undo) {
    var el = $("toast");
    el.textContent = msg;
    if (undo) {
      el.append(h("button", { class: "toast-btn", type: "button", text: "Undo", onclick: function () { el.hidden = true; undo(); } }));
    }
    el.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.hidden = true; }, undo ? 6000 : 3200);
  }
  function findTask(id) { for (var i = 0; i < tasks.length; i++) if (tasks[i].id === id) return tasks[i]; return null; }
  function toggle(id) {
    var t = findTask(id);
    if (!t || !backend) return;
    t.done = !t.done;
    t.doneAt = t.done ? Date.now() : 0;
    var patch = { done: t.done, doneAt: t.doneAt };
    justId = id;
    render();
    queue(id, function () { return backend.update(id, patch); });
  }
  function remove(id) {
    if (!backend) return;
    var gone = findTask(id);
    if (!gone) return;
    var copy = JSON.parse(JSON.stringify(gone));
    tasks = tasks.filter(function (t) { return t.id !== id; });
    if (editId === id) editId = null;
    render();
    queue(id, function () { return backend.remove(id); }).then(function () {
      toast("Task deleted", function () {
        tasks.push(copy); justId = copy.id; render();
        queue(copy.id, function () { return backend.add(copy); });
      });
    });
  }
  function addTask(title, pri, due) {
    if (!backend) { toast("Still loading. Try again in a moment."); return; }
    var t = { id: "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: title, done: false, pri: pri, due: due || "", note: "", created: Date.now(), doneAt: 0 };
    tasks.push(t);
    justId = t.id;
    render();
    queue(t.id, function () { return backend.add(t); });
  }
  function saveEdit(id, title, pri, due) {
    var t = findTask(id);
    title = (title || "").trim();
    if (!t || !backend) return;
    if (!title) { toast("A task needs a title."); return; }
    t.title = title; t.pri = pri; t.due = due || "";
    editId = null;
    render();
    var patch = { title: title, pri: pri, due: due || "" };
    queue(id, function () { return backend.update(id, patch); });
  }
  function go(fn) {
    var was = view;
    fn(); animateNext = true;
    if (view === "analytics" && (was !== "analytics" || day === null)) aAnimate = was !== "analytics";
    render();
  }

  /* derived */
  function matches(t) { return !q || (t.title || "").toLowerCase().indexOf(q) !== -1; }
  function inView(t, today) {
    if (day) return t.due === day;
    if (view === "all") return true;
    if (view === "today") return !t.done && t.due && t.due <= today;
    if (view === "upcoming") return !t.done && t.due && t.due > today;
    if (view === "inbox") return !t.done && !t.due;
    return !!t.done;
  }
  function groupLabel(s, today) {
    if (!s) return "No date";
    if (s < today) return "Overdue";
    if (s === today) return "Today";
    if (s === addDays(today, 1)) return "Tomorrow";
    return short(s);
  }
  function cmp(a, b) {
    if (a.pri !== b.pri) return (a.pri || 2) - (b.pri || 2);
    return (a.created || 0) - (b.created || 0);
  }
  function cmpDate(a, b) {
    var da = a.due || "9999-99-99", db = b.due || "9999-99-99";
    if (da !== db) return da < db ? -1 : 1;
    return cmp(a, b);
  }
  function counts(today) {
    var c = { all: tasks.length, today: 0, upcoming: 0, inbox: 0, done: 0 };
    tasks.forEach(function (t) {
      if (t.done) c.done++;
      else if (!t.due) c.inbox++;
      else if (t.due <= today) c.today++;
      else c.upcoming++;
    });
    return c;
  }

  /* render */
  function render() {
    var today = todayStr();
    renderHead(today);
    renderNav(today);
    renderRail(today);
    var showA = view === "analytics" && !day;
    $("add").hidden = showA; $("list").hidden = showA; $("analytics").hidden = !showA;
    document.querySelector(".search").hidden = showA;
    if (showA) renderAnalytics(today); else renderList(today);
    justId = null;
  }
  function renderHead(today) {
    var now = new Date(), hr = now.getHours();
    $("greeting").textContent = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    $("eyebrow").textContent = WD_LONG[now.getDay()] + " " + now.getDate() + " " + MO_LONG[now.getMonth()] + " · Week " + isoWeek(now) + " · Day " + dayOfYear(now);
    $("datetile").replaceChildren(
      h("span", { class: "m", text: MO[now.getMonth()] }),
      h("span", { class: "d", text: String(now.getDate()) }),
      h("span", { class: "w", text: WD[now.getDay()] })
    );
    var yd = dayOfYear(now);
    var ylen = Math.round((new Date(now.getFullYear(), 11, 31) - new Date(now.getFullYear(), 0, 0)) / 864e5);
    $("year-label").textContent = now.getFullYear() + " · day " + yd + "/" + ylen;
    $("year-pct").textContent = Math.round(yd / ylen * 100) + "%";
    var pct = (yd / ylen * 100).toFixed(1) + "%";
    setTimeout(function () { $("year-fill").style.width = pct; }, 80);
    var open = 0, done = 0, over = 0;
    tasks.forEach(function (t) {
      if (t.done) { done++; return; }
      open++;
      if (t.due && t.due < today) over++;
    });
    var s = open + " open, " + done + " done";
    if (over) s += ", " + over + " overdue";
    $("summary").textContent = tasks.length ? s + "." : "A clean slate. Add your first task below.";
  }
  function renderNav(today) {
    var c = counts(today);
    var nav = $("views");
    nav.replaceChildren.apply(nav, VIEWS.map(function (v) {
      return h("button", {
        class: "nav-item", type: "button", "aria-current": (!day && view === v.id) ? "true" : "false",
        onclick: function () { go(function () { view = v.id; day = null; }); }
      }, h("span", { html: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">' + v.icon + "</svg>", style: "display:inline-flex" }), v.name, h("span", { class: "count", text: v.id === "analytics" ? "" : String(c[v.id]) }));
    }));
  }
  function renderRail(today) {
    var total = tasks.length;
    var done = tasks.filter(function (t) { return t.done; }).length;
    var R = 48, C = 2 * Math.PI * R;
    var frac = total ? done / total : 0;
    var ring = $("ring");
    var fresh = !ringReady;
    if (fresh) {
      ring.innerHTML =
        '<svg width="112" height="112" viewBox="0 0 120 120" aria-hidden="true">' +
        '<defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--spark)"/></linearGradient></defs>' +
        '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="10"/>' +
        '<circle id="ring-fg" class="ring-fg" cx="60" cy="60" r="' + R + '" fill="none" stroke="url(#rg)" stroke-width="10" stroke-linecap="round" ' +
        'stroke-dasharray="0 ' + C.toFixed(2) + '" transform="rotate(-90 60 60)"/></svg>' +
        '<div class="ring-num" id="ring-num"></div>';
      ringReady = true;
    }
    function applyRing() { var fg = $("ring-fg"); if (fg) fg.style.strokeDasharray = (C * frac).toFixed(2) + " " + C.toFixed(2); }
    if (fresh) setTimeout(applyRing, 120); else applyRing();
    $("ring-num").textContent = done + "/" + total;
    $("ring-copy").replaceChildren(
      h("b", { text: total === 0 ? "Fresh start" : done === total ? "All done" : Math.round(frac * 100) + "% done" }),
      h("p", { text: total === 0 ? "No tasks yet." : done === total ? "Everything is finished." : (total - done) + " left to finish." })
    );
    var pool = tasks.filter(function (t) { return !t.done; });
    pool.sort(cmp);
    var nx = $("next");
    if (!pool.length) {
      nx.replaceChildren(h("p", { class: "next-meta", text: "Nothing waiting. Add a task above to plan your next move." }));
    } else {
      var t = pool[0];
      nx.replaceChildren(
        h("p", { class: "next-title", text: t.title }),
        h("div", { class: "next-meta" },
          t.pri < 3 ? h("span", { class: "tag p" + t.pri, text: PRI[t.pri] }) : null,
          t.note ? h("span", { class: "chip note", text: t.note }) : null,
          t.due ? h("span", { class: "chip " + (t.due < today ? "note" : "date"), text: t.due < today ? "Overdue" : short(t.due) }) : null
        )
      );
    }
    var wk = $("week"), cells = [];
    for (var i = 0; i < 7; i++) {
      (function (s) {
        var d = parse(s);
        var n = tasks.filter(function (x) { return !x.done && x.due === s; }).length;
        cells.push(h("button", {
          class: "day" + (s === today ? " today" : ""), type: "button", "aria-pressed": day === s ? "true" : "false",
          "aria-label": short(s) + ", " + n + " open",
          onclick: function () { go(function () { day = (day === s) ? null : s; }); }
        }, h("span", { class: "wd", text: WD[d.getDay()] }), h("span", { class: "dn", text: String(d.getDate()) }), h("span", { class: "dc", text: n ? String(n) : "·" })));
      })(addDays(today, i));
    }
    wk.replaceChildren.apply(wk, cells);
  }
  function editRow(t) {
    var title = h("input", { type: "text", class: "edit-title", maxlength: "200", value: t.title, "aria-label": "Task title" });
    var pri = h("select", { "aria-label": "Priority" },
      h("option", { value: "1", text: "High" }), h("option", { value: "2", text: "Medium" }), h("option", { value: "3", text: "Low" }));
    pri.value = String(t.pri || 2);
    var due = h("input", { type: "date", "aria-label": "Due date (optional)", value: t.due || "" });
    var form = h("form", { class: "row editing", novalidate: true },
      h("div", { class: "edit-grid" }, title, pri, due,
        h("button", { class: "mini save", type: "submit", text: "Save" }),
        h("button", { class: "mini ghost", type: "button", text: "Cancel", onclick: function () { editId = null; render(); } })));
    form.addEventListener("submit", function (e) { e.preventDefault(); saveEdit(t.id, title.value, parseInt(pri.value, 10), due.value); });
    form.addEventListener("keydown", function (e) { if (e.key === "Escape") { editId = null; render(); } });
    setTimeout(function () { title.focus(); }, 0);
    return form;
  }
  function renderRow(t, today) {
    if (editId === t.id) return editRow(t);
    var meta = [];
    if (t.pri < 3 && !t.done) meta.push(h("span", { class: "tag p" + t.pri, text: PRI[t.pri] }));
    if (t.note && !t.done) meta.push(h("span", { class: "chip note", text: t.note }));
    if (t.due && (view !== "all" || day)) meta.push(h("span", { class: "chip date", text: short(t.due) }));
    return h("div", { class: "row" + (t.done ? " done" : "") + (t.id === justId ? " just" : "") },
      h("button", {
        class: "check", type: "button", role: "checkbox", "aria-checked": t.done ? "true" : "false",
        "aria-label": (t.done ? "Mark not done: " : "Mark done: ") + t.title,
        html: CHECK, onclick: function () { toggle(t.id); }
      }),
      h("div", { style: "min-width:0" }, h("div", { class: "title", text: t.title }), meta.length ? h("div", { class: "meta" }, meta) : null),
      h("div", { class: "row-actions" },
        h("button", { class: "del", type: "button", "aria-label": "Edit task: " + t.title, title: "Edit", html: PENCIL, onclick: function () { editId = t.id; render(); } }),
        h("button", { class: "del", type: "button", "aria-label": "Delete task: " + t.title, title: "Delete", html: TRASH, onclick: function () { remove(t.id); } }))
    );
  }
  function renderList(today) {
    var list = $("list");
    list.classList.toggle("enter", animateNext);
    animateNext = false;
    var items = tasks.filter(function (t) { return matches(t) && inView(t, today); });
    if (view === "done" && !day) items.sort(function (a, b) { return (b.doneAt || 0) - (a.doneAt || 0); });
    else if (view === "all" && !day) items.sort(function (a, b) { return (a.done === b.done ? 0 : a.done ? 1 : -1) || cmp(a, b); });
    else items.sort(function (a, b) { return (a.done === b.done ? 0 : a.done ? 1 : -1) || cmpDate(a, b); });

    if (!items.length) {
      var msg = day ? ["Nothing on " + short(day), "Pick another day or add a task with this date."] :
        view === "all" ? ["No tasks yet", "Type a task in the bar above and press Enter."] :
        view === "today" ? ["Nothing due today", "Tasks with today's date or earlier show up here."] :
        view === "upcoming" ? ["Nothing scheduled ahead", "Give a task a future date and it will appear here."] :
        view === "inbox" ? ["No tasks without a date", "Undated open tasks wait here until you plan them."] :
        ["Nothing completed yet", "Tick a task and it will be logged here."];
      if (q) msg = ["No matches", "Nothing here matches “" + q + "”."];
      list.replaceChildren(h("div", { class: "empty" }, h("span", { html: SPARK }), h("strong", { text: msg[0] }), msg[1]));
      return;
    }
    var groups = [], idx = {};
    items.forEach(function (t) {
      var key = (view === "all" && !day) ? "" : (view === "done" && !day) ? "" : groupLabel(t.due, today);
      if (!(key in idx)) { idx[key] = groups.length; groups.push({ key: key, rows: [] }); }
      groups[idx[key]].rows.push(t);
    });
    list.replaceChildren.apply(list, groups.map(function (g) {
      return h("div", null,
        g.key ? h("div", { class: "group-title" + (g.key === "Overdue" ? " overdue" : "") }, g.key, h("span", { class: "n", text: String(g.rows.length) })) : null,
        h("div", { class: "rows" }, g.rows.map(function (t) { return renderRow(t, today); }))
      );
    }));
  }

  /* analytics */
  var aAnimate = false;
  function countUp(el, target, suffix, animate) {
    suffix = suffix || "";
    if (!animate) { el.textContent = target + suffix; return; }
    var start = null, dur = 900;
    el.textContent = "0" + suffix;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * e) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function renderAnalytics(today) {
    var A = $("analytics");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var animate = aAnimate && !reduce;
    aAnimate = false;
    var N = 14, days = [], i;
    for (i = N - 1; i >= 0; i--) days.push(addDays(today, -i));
    var cnt = {};
    tasks.forEach(function (t) { if (t.done && t.doneAt) { var k = fmt(new Date(t.doneAt)); cnt[k] = (cnt[k] || 0) + 1; } });
    var series = days.map(function (d) { return cnt[d] || 0; });
    var max = Math.max.apply(null, series.concat([1]));

    var todaySet = tasks.filter(function (t) {
      return t.due === today || (!t.done && t.due && t.due < today) || (t.done && t.doneAt && fmt(new Date(t.doneAt)) === today);
    });
    todaySet.sort(function (a, b) { return (a.done === b.done ? 0 : a.done ? 1 : -1) || cmp(a, b); });
    var todayDone = todaySet.filter(function (t) { return t.done; }).length;
    var total = tasks.length;
    var doneAll = tasks.filter(function (t) { return t.done; }).length;
    var overdue = tasks.filter(function (t) { return !t.done && t.due && t.due < today; }).length;
    var openN = total - doneAll - overdue;
    var rate = total ? Math.round(doneAll / total * 100) : 0;
    var last7 = 0, prev7 = 0;
    series.forEach(function (v, k) { if (k >= 7) last7 += v; else prev7 += v; });
    var delta = last7 - prev7;
    var deltaTxt = prev7 ? (delta >= 0 ? "+" : "") + Math.round(delta / prev7 * 100) + "% vs previous 7 days" : last7 ? "+" + last7 + " vs previous 7 days" : "No completions yet this week";
    var streak = 0, cur = cnt[today] ? today : addDays(today, -1);
    while (cnt[cur] && streak < 365) { streak++; cur = addDays(cur, -1); }

    /* cumulative growth */
    var before = tasks.filter(function (t) { return t.done && t.doneAt && fmt(new Date(t.doneAt)) < days[0]; }).length;
    var cum = [], run = before;
    series.forEach(function (v) { run += v; cum.push(run); });
    var cmax = Math.max.apply(null, cum.concat([1]));
    var W = 600, H = 170, top = 14, bot = 8;
    var pts = cum.map(function (v, k) { return [k / (N - 1) * W, H - bot - v / cmax * (H - top - bot)]; });
    var line = pts.map(function (p, k) { return (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    var area = line + " L" + W + " " + H + " L0 " + H + " Z";
    var grid = [0.25, 0.5, 0.75].map(function (f) { var y = (H - bot - f * (H - top - bot)).toFixed(1); return '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke" stroke-dasharray="3 5"/>'; }).join("");
    var gsvg = h("div", { class: "growth", role: "img", "aria-label": "Cumulative tasks completed over the last 14 days, now " + cum[N - 1] });
    gsvg.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:0.32"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>' +
      grid + '<path class="g-area' + (animate ? " fade" : "") + '" d="' + area + '" fill="url(#ga)"/>' +
      '<path class="g-line' + (animate ? " draw" : "") + '" pathLength="1" d="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
    var endDot = h("span", { class: "g-dot" + (animate ? " pop" : "") });
    endDot.style.left = "100%"; endDot.style.top = (pts[N - 1][1] / H * 100).toFixed(1) + "%";
    gsvg.append(endDot);

    /* bars */
    var bars = [];
    var barWrap = h("div", { class: "bars", role: "img", "aria-label": "Tasks completed per day, last 14 days" }, days.map(function (d, k) {
      var v = series[k];
      var bar = h("div", { class: "bar" + (d === today ? " today" : "") + (v === 0 ? " zero" : "") });
      var pct = v / max * 100;
      bar.style.height = animate ? "0%" : pct + "%";
      bar.style.transitionDelay = (k * 40) + "ms";
      bars.push([bar, pct]);
      var dt = parse(d);
      return h("div", { class: "bar-col", tabindex: "0", "data-tip": short(d) + ": " + v + (v === 1 ? " task" : " tasks") },
        h("div", { class: "bar-track" }, bar),
        h("span", { class: "bar-lbl" + (d === today ? " now" : ""), text: String(dt.getDate()) }));
    }));
    if (animate) setTimeout(function () { bars.forEach(function (b) { b[0].style.height = b[1] + "%"; }); }, 60);

    /* kpis */
    var kpis = [
      { label: "Today's tasks", n: todayDone, suffix: "/" + todaySet.length, sub: todaySet.length ? (todaySet.length - todayDone) + " left today" : "Nothing planned" },
      { label: "Completed today", n: cnt[today] || 0, suffix: "", sub: last7 + " in the last 7 days" },
      { label: "Completion rate", n: rate, suffix: "%", sub: doneAll + " of " + total + " tasks" },
      { label: "Streak", n: streak, suffix: streak === 1 ? " day" : " days", sub: streak ? "Keep it going" : "Finish a task to start one" }
    ];
    var kpiEls = kpis.map(function (k) {
      var num = h("div", { class: "kpi-n" });
      countUp(num, k.n, k.suffix, animate);
      return h("div", { class: "card kpi" }, h("h2", { text: k.label }), num, h("p", { class: "kpi-sub", text: k.sub }));
    });

    /* today list */
    var shown = todaySet.slice(0, 6);
    var todayCard = h("div", { class: "card" }, h("h2", { text: "Today's tasks" }),
      h("div", { class: "tbar" }, h("i", { style: "width:" + (animate ? 0 : (todaySet.length ? todayDone / todaySet.length * 100 : 0)) + "%" })),
      shown.length ? h("ul", { class: "tlist" }, shown.map(function (t) {
        return h("li", { class: t.done ? "done" : "" }, h("span", { class: "tick" + (t.done ? " on" : ""), html: t.done ? CHECK : "" }), h("span", { class: "tt", text: t.title }),
          !t.done && t.due && t.due < today ? h("span", { class: "chip note", text: "Overdue" }) : null);
      })) : h("p", { class: "hint", text: "Nothing planned for today. Add a task with today's date and it shows up here." }),
      todaySet.length > 6 ? h("p", { class: "hint", text: "+" + (todaySet.length - 6) + " more" }) : null);
    if (animate) setTimeout(function () { var f = todayCard.querySelector(".tbar i"); if (f) f.style.width = (todaySet.length ? todayDone / todaySet.length * 100 : 0) + "%"; }, 120);

    /* status mix */
    var mix = [["Done", doneAll, "var(--accent)"], ["Open", openN, "color-mix(in srgb, var(--muted) 55%, var(--surface))"], ["Overdue", overdue, "var(--warn)"]];
    var segs = h("div", { class: "mix", role: "img", "aria-label": doneAll + " done, " + openN + " open, " + overdue + " overdue" }, mix.map(function (m) {
      var s = h("i", { style: "background:" + m[2] + ";flex-grow:" + (animate ? 0.0001 : (m[1] || 0.0001)) });
      s.dataset.g = m[1] || 0.0001;
      return m[1] ? s : null;
    }));
    if (!total) segs.append(h("i", { style: "background:var(--surface-2);flex-grow:1" }));
    if (animate) setTimeout(function () { Array.prototype.forEach.call(segs.querySelectorAll("i[data-g]"), function (s) { s.style.flexGrow = s.dataset.g; }); }, 80);
    var legend = h("ul", { class: "legend" }, mix.map(function (m) {
      return h("li", null, h("span", { class: "sw", style: "background:" + m[2] }), m[0], h("b", { text: String(m[1]) }));
    }));
    var mixCard = h("div", { class: "card" }, h("h2", { text: "Task status" }), segs, legend);

    /* data table */
    var table = h("table", { class: "dtab" },
      h("thead", null, h("tr", null, h("th", { text: "Day" }), h("th", { text: "Completed" }), h("th", { text: "Total so far" }))),
      h("tbody", null, days.map(function (d, k) { return h("tr", null, h("td", { text: short(d) }), h("td", { text: String(series[k]) }), h("td", { text: String(cum[k]) })); })));

    var barsCard = h("div", { class: "card wide" },
      h("h2", { text: "Completed per day" }),
      h("div", { class: "card-top" }, h("div", { class: "big", text: String(last7) }), h("span", { class: "sub", text: "tasks in the last 7 days" })),
      barWrap);
    var growthCard = h("div", { class: "card wide" },
      h("h2", { text: "Growth" }),
      h("div", { class: "card-top" }, h("div", { class: "big", text: String(cum[N - 1]) }), h("span", { class: "sub", text: "completed in total" }),
        h("span", { class: "delta " + (delta > 0 ? "up" : delta < 0 ? "down" : "flat"), text: (delta > 0 ? "▲ " : delta < 0 ? "▼ " : "• ") + deltaTxt })),
      gsvg,
      h("div", { class: "axis" }, h("span", { text: short(days[0]) }), h("span", { text: "Today" })));

    A.replaceChildren(
      h("div", { class: "kpis" }, kpiEls),
      h("div", { class: "panels" }, barsCard, growthCard),
      h("div", { class: "panels" }, todayCard, mixCard),
      h("details", { class: "dtails" }, h("summary", { text: "View the data as a table" }), h("div", { class: "dscroll" }, table))
    );
    Array.prototype.forEach.call(A.children, function (el, k) { el.style.animationDelay = (k * 70) + "ms"; });
  }

  /* setup */
  function setFavicon() {
    try {
      var c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      var x = c.getContext("2d");
      var rr = function (px, py, w, hh, r) { x.beginPath(); x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + hh, r); x.arcTo(px + w, py + hh, px, py + hh, r); x.arcTo(px, py + hh, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath(); };
      x.fillStyle = "#12372E"; rr(0, 0, 64, 64, 16); x.fill();
      x.strokeStyle = "#5CD0AC"; x.lineWidth = 4; rr(14, 14, 36, 36, 11); x.stroke();
      x.lineWidth = 5; x.lineCap = "round"; x.lineJoin = "round";
      x.beginPath(); x.moveTo(23, 33); x.lineTo(30, 40); x.lineTo(42, 26); x.stroke();
      var url = c.toDataURL("image/png");
      Array.prototype.slice.call(document.querySelectorAll("link[rel~='icon'], link[rel='apple-touch-icon']")).forEach(function (l) { l.remove(); });
      ["icon", "apple-touch-icon"].forEach(function (rel) {
        var l = document.createElement("link");
        l.rel = rel; if (rel === "icon") l.type = "image/png";
        l.href = url;
        document.head.appendChild(l);
      });
    } catch (e) {}
  }
  function setup() {
    $("add").addEventListener("submit", function (e) {
      e.preventDefault();
      var title = $("new-title").value.trim();
      if (!title) return;
      addTask(title, parseInt($("new-pri").value, 10), $("new-due").value);
      $("new-title").value = "";
      $("new-title").focus();
    });
    $("search").addEventListener("input", function (e) { q = e.target.value.trim().toLowerCase(); render(); });
    var themeKey = "taskroom.theme";
    try { var st = localStorage.getItem(themeKey); if (st === "dark" || st === "light") document.documentElement.setAttribute("data-theme", st); } catch (e) {}
    $("theme").addEventListener("click", function () {
      var root = document.documentElement;
      var attr = root.getAttribute("data-theme");
      var sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      var next = (attr ? attr === "dark" : sysDark) ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem(themeKey, next); } catch (e) {}
    });
    setFavicon();
    render();
    initDb();
  }
  setup();
})();