/* Money › My Monthly Plan
   Ideas borrowed from the best budget apps:
   - Monarch-style buckets: 🔒 Must pay (fixed) · 🗓️ Once in a while (non-monthly) · 🎯 Can minimize (flexible)
   - PocketGuard-style single number: 💚 Safe to spend = income − must pay − set aside − savings
   - Rocket Money / Copilot-style bill calendar with due dates, paid vs left to pay, and calendar reminders (.ics)
   - YNAB-style targets: yearly bills become a monthly set-aside
   Shares data with Budget Review (ss_budget.data.plan, ss_budget_tx). */
(function () {
  "use strict";
  var host = null, B = function () { return window.Budget || {}; };
  var V = { cal: null, edit: null, open: null };
  var MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $m(x, d) { var n = Math.abs(x), s = n >= 1000 || d === 0 ? Math.round(n).toLocaleString() : n.toFixed(2); return (x < 0 ? "−" : "") + "$" + s; }
  function D() { var d = B()._data ? B()._data() : null; return d || { tx: [], D: {} }; }
  function cats() { return B()._cats || {}; }
  function mk(s) { return B()._mkey ? B()._mkey(s) : s; }
  function nice(k) { return B()._nice ? B()._nice(k) : k; }
  function save() { if (B()._save) B()._save(); }
  function ym(d) { return String(d).slice(0, 7); }
  function pad(n) { return ("0" + n).slice(-2); }
  function todayISO() { var t = new Date(); return t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate()); }
  function toast(t) { var w = document.querySelector(".bu-toasts"); if (!w) { w = document.createElement("div"); w.className = "bu-toasts"; document.body.appendChild(w); } var d = document.createElement("div"); d.className = "bu-toast"; d.textContent = t; w.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 2200); setTimeout(function () { d.remove(); }, 2700); }

  /* ---------- plan data ---------- */
  var DEF_BUCKET = { "Housing": "fixed", "Utilities": "fixed", "Phone & internet": "fixed", "Insurance": "fixed", "Education & loans": "fixed", "Subscriptions": "fixed",
    "Travel": "once", "Taxes": "once", "Giving": "once" };
  function P() { var d = D().D || {}; d.plan = d.plan || {}; var p = d.plan; p.buckets = p.buckets || {}; p.paid = p.paid || {}; if (p.save == null) p.save = 0; return p; }
  function bucket(c) { var p = P(); return p.buckets[c] || DEF_BUCKET[c] || "flex"; }
  function avg() { return B()._avg ? B()._avg() : { income: 0, cats: {} }; }
  function spendCats() { var C = cats(), a = avg(); return Object.keys(a.cats).filter(function (c) { return C[c] && /need|want/.test(C[c][1]) && a.cats[c] >= 1; }).sort(function (x, y) { return a.cats[y] - a.cats[x]; }); }
  function seedBills() {
    var p = P(); if (p.bills) return p.bills;
    var rec = B()._recurring ? B()._recurring() : [], out = [];
    rec.forEach(function (r) { var b = bucket(r.cat); if (b === "flex" && r.cat !== "Subscriptions") return;
      var day = +String(r.lastDate).slice(8, 10) || 1, yearly = r.monthly < r.last * 0.5;
      out.push({ id: "b" + Math.random().toString(36).slice(2, 8), name: r.name, amt: Math.round(r.last * 100) / 100, day: day, every: yearly ? "year" : "month", month: yearly ? +String(r.lastDate).slice(5, 7) : null, cat: r.cat, key: r.key }); });
    p.bills = out.sort(function (a, b) { return a.day - b.day; }); save(); return p.bills;
  }
  function monthlyOf(b) { return b.every === "year" ? b.amt / 12 : b.every === "quarter" ? b.amt / 3 : b.amt; }
  function totals() {
    var a = avg(), p = P(), bills = seedBills(), byCat = {};
    bills.forEach(function (b) { if (b.cat) byCat[b.cat] = 1; });
    var fixed = 0, once = 0, flex = 0;
    bills.forEach(function (b) { if (b.every === "month") fixed += b.amt; else once += monthlyOf(b); });
    spendCats().forEach(function (c) { var bk = bucket(c), v = a.cats[c]; if (bk === "flex") flex += v; else if (!byCat[c]) { if (bk === "fixed") fixed += v; else once += v; } });
    var income = p.income != null ? +p.income : a.income, saveAmt = +p.save || 0, safe = income - fixed - once - saveAmt;
    return { income: income, autoIncome: a.income, fixed: fixed, once: once, flex: flex, save: saveAmt, safe: safe };
  }
  function viewMonth() { if (!V.cal) { var t = new Date(); V.cal = t.getFullYear() + "-" + pad(t.getMonth() + 1); } return V.cal; }
  function dueIn(b, mo) { // due date of bill b in month mo (YYYY-MM) or null
    var y = +mo.slice(0, 4), m = +mo.slice(5, 7);
    if (b.every === "year" && b.month && b.month !== m) return null;
    if (b.every === "quarter" && b.month && ((m - b.month) % 3 + 3) % 3 !== 0) return null;
    var last = new Date(y, m, 0).getDate(); return mo + "-" + pad(Math.min(b.day || 1, last));
  }
  function status(b, mo) {
    var due = dueIn(b, mo); if (!due) return null;
    var p = P(), manual = p.paid[mo] && p.paid[mo][b.id], tx = null;
    if (b.key) tx = D().tx.filter(function (t) { return t.amt < 0 && ym(t.d) === mo && mk(t.descr) === b.key; })[0];
    var today = todayISO(), days = Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
    if (manual || tx) return { due: due, s: "paid", label: "✅ Paid" + (tx ? " " + fmtD(tx.d) : ""), days: days };
    if (days < 0) return { due: due, s: "late", label: "🔴 " + (-days) + " day" + (-days === 1 ? "" : "s") + " late?", days: days };
    if (days === 0) return { due: due, s: "soon", label: "⏰ Due today", days: 0 };
    if (days <= 5) return { due: due, s: "soon", label: "⏰ Due in " + days + " day" + (days === 1 ? "" : "s"), days: days };
    return { due: due, s: "up", label: "Due " + fmtD(due), days: days };
  }
  function fmtD(d) { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }

  /* ---------- render ---------- */
  function mount(el) {
    host = el; if (B()._css) B()._css(); css();
    el.innerHTML = '<div class="pl"><div class="pl-body"><p class="bu-note">Loading your plan…</p></div></div>';
    if (B()._ensure) B()._ensure(paint); else el.querySelector(".pl-body").innerHTML = '<p class="bu-warn">Budget Review didn’t load. Click the browser’s refresh button.</p>';
  }
  function paint() {
    if (!host) return; var b = host.querySelector(".pl-body"); if (!b) return;
    var d = D();
    if (!d.tx.length) { b.innerHTML = '<header class="bu-hero pl-hero"><div class="bu-hl"><p class="bu-eye">Money · My Monthly Plan</p><h1>Know what you <span>need</span> each month</h1><p class="bu-sub">Add your bank transactions in Budget Review first. Then come back: we’ll split your spending into must-pay, once-in-a-while and can-minimize, build your bill calendar, and show what’s safe to spend.</p><div class="bu-row"><button class="bu-btn gold big" type="button" data-pl="go-budget">📥 Go to Budget Review</button></div></div></header>' + (B()._err && B()._err() ? '<p class="bu-warn">' + esc(B()._err()) + '</p>' : ''); return; }
    var T = totals();
    b.innerHTML = (d.demo ? '<div class="bu-demo">🧪 Using Budget Review’s <b>sample data</b>. Changes aren’t saved.</div>' : '') + hero(T) + board(T) + billsView() + onceView(T);
    count();
  }
  function hero(T) {
    var mo = viewMonth(), spent = flexSpent(mo), left = T.safe - spent, now = new Date(), last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), daysLeft = Math.max(1, last - now.getDate() + 1), isNow = mo === todayISO().slice(0, 7);
    var pctUsed = T.safe > 0 ? Math.min(100, spent / T.safe * 100) : 100;
    return '<header class="bu-hero pl-hero"><div class="bu-hl"><p class="bu-eye">💚 Safe to spend each month</p><h1 class="bu-save"><b data-plc="' + T.safe.toFixed(2) + '" class="' + (T.safe < 0 ? "neg" : "") + '">' + $m(0, 0) + '</b><span>on the flexible stuff</span></h1>' +
      '<div class="pl-eq"><span class="in" data-pl="edit-income" title="Click to change">💵 ' + $m(T.income, 0) + '<small>coming in ✏️</small></span><i>−</i><span class="fx">🔒 ' + $m(T.fixed, 0) + '<small>must pay</small></span><i>−</i><span class="on">🗓️ ' + $m(T.once, 0) + '<small>set aside</small></span><i>−</i><span class="sv" data-pl="edit-save" title="Click to change">📈 ' + $m(T.save, 0) + '<small>savings ✏️</small></span><i>=</i><span class="sf">💚 ' + $m(T.safe, 0) + '<small>safe to spend</small></span></div>' +
      (V.edit === "income" || V.edit === "save" ? '<div class="pl-inline"><label>' + (V.edit === "income" ? "Money coming in each month (after taxes)" : "Save or invest each month") + ' $<input class="bu-in" type="number" min="0" step="50" data-plin="' + V.edit + '" value="' + Math.round(V.edit === "income" ? T.income : T.save) + '" autofocus></label><button class="bu-btn" type="button" data-pl="edit-done">Done</button>' + (V.edit === "income" ? '<button class="bu-btn ghost" type="button" data-pl="income-auto">Use my bank average (' + $m(T.autoIncome, 0) + ')</button>' : '') + '</div>' : '') +
      (isNow && T.safe > 0 ? '<div class="pl-month"><div class="bu-mbar"><i style="width:' + pctUsed + '%;background:' + (pctUsed > 90 ? "linear-gradient(90deg,#f97316,#ef4444)" : "") + '"></i></div><small>This month: <b>' + $m(spent, 0) + '</b> of ' + $m(T.safe, 0) + ' used · ' + (left >= 0 ? '<b>' + $m(left / daysLeft, 0) + ' a day</b> left for ' + daysLeft + ' days' : '<b>' + $m(-left, 0) + ' over</b>') + '</small></div>' : '') +
      (T.safe < 0 ? '<p class="bu-sub">😬 Your must-pays and savings are more than what comes in. Move things to “Can minimize” or lower savings for now.</p>' : T.flex > T.safe ? '<p class="bu-sub">Heads up: you usually spend <b>' + $m(T.flex, 0) + '</b> on flexible stuff, <b>' + $m(T.flex - T.safe, 0) + '</b> more than this. Trim it in Budget Review ✂️</p>' : '<p class="bu-sub">🎉 You usually spend <b>' + $m(T.flex, 0) + '</b> on flexible stuff, so you’re <b>' + $m(T.safe - T.flex, 0) + '</b> under. Nice!</p>') +
      '</div><div class="pl-donut">' + donut(T) + '</div></header>';
  }
  function donut(T) {
    var parts = [["#0ea5e9", T.fixed, "Must pay"], ["#a855f7", T.once, "Set aside"], ["#16a34a", T.save, "Savings"], ["#facc15", Math.max(0, T.safe), "Safe to spend"]], tot = parts.reduce(function (a, p) { return a + p[1]; }, 0) || 1, R = 62, C = 2 * Math.PI * R, a = 0;
    return '<svg viewBox="0 0 160 160" aria-label="Where your income goes">' + parts.map(function (p) { var f = p[1] / tot, s = '<circle cx="80" cy="80" r="' + R + '" fill="none" stroke="' + p[0] + '" stroke-width="22" stroke-dasharray="' + (f * C) + ' ' + C + '" stroke-dashoffset="' + (-a * C) + '" transform="rotate(-90 80 80)"><title>' + p[2] + ' ' + $m(p[1], 0) + '</title></circle>'; a += f; return s; }).join("") + '<text x="80" y="78" text-anchor="middle" class="pl-dt">' + (T.income ? Math.round(Math.max(0, T.safe) / T.income * 100) : 0) + '%</text><text x="80" y="96" text-anchor="middle" class="pl-ds">is yours to spend</text></svg>' +
      '<div class="pl-leg">' + parts.map(function (p) { return '<span><i style="background:' + p[0] + '"></i>' + p[2] + '</span>'; }).join("") + '</div>';
  }
  function flexSpent(mo) { var C = cats(); return D().tx.reduce(function (a, t) { if (ym(t.d) !== mo || !C[t.cat] || !/need|want/.test(C[t.cat][1]) || bucket(t.cat) !== "flex") return a; return a - t.amt; }, 0); }
  function board(T) {
    var a = avg(), C = cats(), L = spendCats(), cols = [["fixed", "🔒", "Must pay", "Bills you can’t skip: rent, phone, insurance…", "#0ea5e9"], ["once", "🗓️", "Once in a while", "Not every month: travel, gifts, yearly bills. We set a little aside monthly.", "#a855f7"], ["flex", "🎯", "Can minimize", "Changes month to month. This is where you save.", "#f59e0b"]];
    return '<section class="bu-card"><div class="bu-row between"><div><h2>What do you really need? 🤔</h2><p class="bu-note">Tap a card to move it, or drag it to another box. Amounts are your usual month.</p></div></div><div class="pl-board">' +
      cols.map(function (c) { var items = L.filter(function (x) { return bucket(x) === c[0]; }), tot = items.reduce(function (s, x) { return s + a.cats[x]; }, 0);
        return '<div class="pl-col" data-drop-b="' + c[0] + '" style="--c:' + c[4] + '"><div class="pl-colh"><span>' + c[1] + '</span><div><b>' + c[2] + '</b><small>' + c[3] + '</small></div><em>' + $m(tot, 0) + '<small>/mo</small></em></div><div class="pl-cards">' +
          (items.length ? items.map(function (x) { var open = V.open === x; return '<div class="pl-card' + (open ? " open" : "") + '" draggable="true" data-card="' + esc(x) + '"><span class="e">' + C[x][0] + '</span><b>' + esc(x) + '</b><em>' + $m(a.cats[x], 0) + '</em>' + (open ? '<div class="pl-move">' + cols.filter(function (o) { return o[0] !== c[0]; }).map(function (o) { return '<button type="button" data-mv="' + esc(x) + '|' + o[0] + '">' + o[1] + ' ' + o[2] + '</button>'; }).join("") + '</div>' : '') + '</div>'; }).join("") : '<p class="pl-empty">Drop cards here</p>') + '</div></div>'; }).join("") +
      '</div><p class="bu-note">🎯 Want to shrink “Can minimize”? Swipe through it in <button type="button" class="bu-link" data-pl="go-budget">Budget Review</button>.</p></section>';
  }
  function billsView() {
    var bills = seedBills(), mo = viewMonth(), y = +mo.slice(0, 4), m = +mo.slice(5, 7), first = new Date(y, m - 1, 1).getDay(), last = new Date(y, m, 0).getDate(), today = todayISO();
    var st = bills.map(function (b) { return { b: b, s: status(b, mo) }; }).filter(function (x) { return x.s; }).sort(function (a, b) { return a.s.due < b.s.due ? -1 : 1; });
    var tot = st.reduce(function (a, x) { return a + x.b.amt; }, 0), paid = st.filter(function (x) { return x.s.s === "paid"; }).reduce(function (a, x) { return a + x.b.amt; }, 0);
    var byDay = {}; st.forEach(function (x) { var d = +x.s.due.slice(8); (byDay[d] = byDay[d] || []).push(x); });
    var cells = ""; for (var i = 0; i < first; i++) cells += '<div class="pl-day blank"></div>';
    for (var d = 1; d <= last; d++) { var iso = mo + "-" + pad(d); cells += '<div class="pl-day' + (iso === today ? " today" : "") + '"><small>' + d + '</small>' + (byDay[d] || []).map(function (x) { return '<button type="button" class="pl-chip ' + x.s.s + '" data-pl="edit-bill" data-id="' + x.b.id + '" title="' + esc(x.b.name + " " + $m(x.b.amt)) + '">' + esc(x.b.name) + ' <b>' + $m(x.b.amt, 0) + '</b></button>'; }).join("") + '</div>'; }
    var next = st.filter(function (x) { return x.s.s !== "paid" && x.s.days >= 0; })[0];
    return '<section class="bu-card"><div class="bu-row between"><div><h2>Bills & due dates 📅</h2><p class="bu-note">We filled these in from your bank. Click any bill to fix the amount or due day, or add your own.</p></div><div class="bu-row"><button class="bu-btn" type="button" data-pl="add-bill">＋ Add a bill</button><button class="bu-btn gold" type="button" data-pl="ics">📅 Add to my calendar</button></div></div>' +
      (V.icsHelp ? '<div class="pl-help"><b>✅ Downloaded “my-bills.ics”.</b> To add the reminders:<ol><li><b>Outlook (Windows):</b> open your Downloads folder and double-click <b>my-bills.ics</b>, then click <b>Import</b> or <b>Save &amp; Close</b>.</li><li><b>Google Calendar:</b> open <a href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noopener">Google Calendar → Import</a>, click <b>Select file from your computer</b>, pick my-bills.ics, then click <b>Import</b>.</li><li><b>iPhone:</b> email the file to yourself, tap it, then tap <b>Add All</b>.</li></ol><p class="bu-note">Each bill repeats on its due day with a reminder 3 days before. If you change bills later, download again.</p><button class="bu-link" type="button" data-pl="ics-close">Got it</button></div>' : '') +
      (V.edit && V.edit.indexOf("bill:") === 0 ? billForm(bills.filter(function (x) { return "bill:" + x.id === V.edit; })[0]) : V.edit === "newbill" ? billForm(null) : '') +
      '<div class="pl-bills"><div class="pl-cal"><div class="pl-calh"><button type="button" data-pl="cal-prev" aria-label="Previous month">‹</button><b>' + MON[m - 1] + ' ' + y + '</b><button type="button" data-pl="cal-next" aria-label="Next month">›</button></div><div class="pl-dow">' + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (x) { return '<span>' + x + '</span>'; }).join("") + '</div><div class="pl-grid">' + cells + '</div></div>' +
      '<div class="pl-list"><div class="pl-paidbar"><div class="bu-mbar"><i style="width:' + (tot ? paid / tot * 100 : 0) + '%"></i></div><small><b>' + $m(paid, 0) + '</b> paid · <b>' + $m(tot - paid, 0) + '</b> left to pay in ' + MON[m - 1] + '</small></div>' +
      (next ? '<div class="pl-next">⏭️ Next up: <b>' + esc(next.b.name) + '</b> ' + $m(next.b.amt) + ' · ' + next.s.label.replace(/^⏰ /, "") + '</div>' : '') +
      (st.length ? st.map(function (x) { return '<div class="pl-bill ' + x.s.s + '"><div class="pl-bday"><small>' + MON[m - 1].slice(0, 3) + '</small><b>' + (+x.s.due.slice(8)) + '</b></div><div class="pl-binfo" data-pl="edit-bill" data-id="' + x.b.id + '"><b>' + esc(x.b.name) + (x.b.every !== "month" ? ' <span class="pl-tag">' + (x.b.every === "year" ? "yearly" : "every 3 mo") + '</span>' : '') + '</b><small>' + x.s.label + '</small></div><em>' + $m(x.b.amt) + '</em>' + (x.s.s === "paid" ? (P().paid[mo] && P().paid[mo][x.b.id] ? '<button type="button" class="pl-mark on" data-pl="unpaid" data-id="' + x.b.id + '" title="Undo">✓</button>' : '<span class="pl-mark on">✓</span>') : '<button type="button" class="pl-mark" data-pl="paid" data-id="' + x.b.id + '">Mark paid</button>') + '</div>'; }).join("") : '<p class="bu-note">No bills this month. Click “＋ Add a bill”.</p>') + '</div></div></section>';
  }
  function billForm(b) {
    var C = cats(), n = !b; b = b || { name: "", amt: "", day: new Date().getDate(), every: "month", month: new Date().getMonth() + 1, cat: "Housing" };
    return '<div class="pl-form"><h3>' + (n ? "＋ New bill" : "✏️ Edit " + esc(b.name)) + '</h3><div class="pl-fgrid"><label>Name<input class="bu-in" data-bf="name" value="' + esc(b.name) + '" placeholder="e.g. Car payment" maxlength="40"></label><label>Amount $<input class="bu-in" type="number" step="0.01" min="0" data-bf="amt" value="' + esc(b.amt) + '"></label>' +
      '<label>Due day<select class="bu-in" data-bf="day">' + Array.from({ length: 31 }, function (_, i) { return '<option' + (i + 1 === +b.day ? " selected" : "") + '>' + (i + 1) + '</option>'; }).join("") + '</select></label>' +
      '<label>How often<select class="bu-in" data-bf="every">' + [["month", "Every month"], ["quarter", "Every 3 months"], ["year", "Once a year"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === b.every ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select></label>' +
      '<label>Month (if not monthly)<select class="bu-in" data-bf="month">' + MON.map(function (x, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === +(b.month || 1) ? " selected" : "") + '>' + x + '</option>'; }).join("") + '</select></label>' +
      '<label>Type<select class="bu-in" data-bf="cat">' + Object.keys(C).filter(function (c) { return /need|want/.test(C[c][1]); }).map(function (c) { return '<option' + (c === b.cat ? " selected" : "") + '>' + esc(c) + '</option>'; }).join("") + '</select></label></div>' +
      '<div class="bu-row"><button class="bu-btn" type="button" data-pl="bill-save" data-id="' + (n ? "" : b.id) + '">💾 Save</button><button class="bu-btn ghost" type="button" data-pl="edit-done">Cancel</button>' + (n ? '' : '<button class="bu-link danger" type="button" data-pl="bill-del" data-id="' + b.id + '">Delete this bill</button>') + '</div></div>';
  }
  function onceView(T) {
    var bills = seedBills().filter(function (b) { return b.every !== "month"; }), a = avg(), C = cats(), oc = spendCats().filter(function (c) { return bucket(c) === "once"; });
    if (!bills.length && !oc.length) return '<section class="bu-card"><h2>Once-in-a-while costs 🗓️</h2><p class="bu-note">Nothing here yet. Add yearly bills (car registration, Amazon Prime, insurance) with “＋ Add a bill” and set them to “Once a year”. We’ll tell you how much to put aside each month.</p></section>';
    return '<section class="bu-card"><h2>Once-in-a-while costs 🗓️</h2><p class="bu-note">Put this much aside each month so these never surprise you.</p><div class="pl-once">' +
      bills.map(function (b) { return '<div class="pl-oc"><span>🧾</span><div><b>' + esc(b.name) + '</b><small>' + $m(b.amt, 0) + ' ' + (b.every === "year" ? "once a year in " + MON[(b.month || 1) - 1] : "every 3 months") + '</small></div><em>' + $m(monthlyOf(b), 0) + '<small>/mo</small></em></div>'; }).join("") +
      oc.map(function (c) { return '<div class="pl-oc"><span>' + C[c][0] + '</span><div><b>' + esc(c) + '</b><small>about ' + $m(a.cats[c] * 12, 0) + ' a year</small></div><em>' + $m(a.cats[c], 0) + '<small>/mo</small></em></div>'; }).join("") +
      '</div><p class="pl-total">Set aside <b>' + $m(T.once, 0) + '</b> a month · <b>' + $m(T.once * 12, 0) + '</b> a year</p></section>';
  }
  function count() {
    var el = host.querySelector("[data-plc]"); if (!el) return; var to = +el.dataset.plc, from = V.last || 0, t0 = performance.now();
    (function step(now) { var f = Math.min(1, (now - t0) / 650), e = 1 - Math.pow(1 - f, 3); el.textContent = $m(from + (to - from) * e, 0); if (f < 1) requestAnimationFrame(step); })(t0);
    V.last = to;
  }

  /* ---------- calendar file ---------- */
  function ics() {
    var bills = seedBills(); if (!bills.length) { toast("Add a bill first"); return; }
    var now = new Date(), stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""), L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Revatour//My Bills//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:My bills (Revatour)"];
    bills.forEach(function (b) {
      var y = now.getFullYear(), m = b.every === "month" ? now.getMonth() + 1 : (b.month || now.getMonth() + 1), d = Math.min(b.day || 1, 28);
      var rule = b.day > 28 ? "FREQ=MONTHLY;BYMONTHDAY=-1" : "FREQ=MONTHLY;BYMONTHDAY=" + b.day;
      if (b.every === "year") rule = "FREQ=YEARLY;BYMONTH=" + m + ";BYMONTHDAY=" + Math.min(b.day, 28);
      if (b.every === "quarter") rule = "FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=" + Math.min(b.day, 28);
      var start = y + pad(m) + pad(d), nextDay = new Date(y, m - 1, d + 1), end = nextDay.getFullYear() + pad(nextDay.getMonth() + 1) + pad(nextDay.getDate());
      var txt = function (s) { return String(s).replace(/[\\;,]/g, function (c) { return "\\" + c; }).replace(/\n/g, "\\n"); };
      L.push("BEGIN:VEVENT", "UID:" + b.id + "@revatour.com", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + start, "DTEND;VALUE=DATE:" + end, "RRULE:" + rule,
        "SUMMARY:" + txt("💸 Pay " + b.name + " (" + $m(b.amt) + ")"), "DESCRIPTION:" + txt("Bill reminder from Revatour · My Monthly Plan." + (b.day > 28 ? " Due near the end of the month." : "")),
        "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + txt(b.name + " is due in 3 days"), "TRIGGER:-P3D", "END:VALARM", "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    var blob = new Blob([L.join("\r\n")], { type: "text/calendar" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "my-bills.ics"; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    V.icsHelp = true; paint(); toast("📅 Calendar file downloaded");
  }

  /* ---------- events ---------- */
  function setBucket(c, b) { P().buckets[c] = b; V.open = null; save(); paint(); toast({ fixed: "🔒", once: "🗓️", flex: "🎯" }[b] + " " + c + " moved"); }
  document.addEventListener("click", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target, el;
    if ((el = t.closest("[data-mv]"))) { var p = el.dataset.mv.split("|"); return setBucket(p[0], p[1]); }
    if ((el = t.closest("[data-card]"))) { V.open = V.open === el.dataset.card ? null : el.dataset.card; return paint(); }
    el = t.closest("[data-pl]"); if (!el) return; var a = el.dataset.pl, id = el.dataset.id;
    if (a === "go-budget") { var nb = document.getElementById("navbudget"); if (nb) nb.click(); return; }
    if (a === "edit-income" || a === "edit-save") { V.edit = a.slice(5); paint(); var i = host.querySelector("[data-plin]"); if (i) { i.focus(); i.select(); } return; }
    if (a === "edit-done") { V.edit = null; return paint(); }
    if (a === "income-auto") { delete P().income; save(); V.edit = null; return paint(); }
    if (a === "cal-prev" || a === "cal-next") { var mo = viewMonth(), y = +mo.slice(0, 4), m = +mo.slice(5, 7) + (a === "cal-next" ? 1 : -1); if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } V.cal = y + "-" + pad(m); return paint(); }
    if (a === "add-bill") { V.edit = "newbill"; paint(); var f = host.querySelector(".pl-form"); if (f) f.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (a === "edit-bill") { V.edit = "bill:" + id; paint(); var f2 = host.querySelector(".pl-form"); if (f2) f2.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (a === "bill-save") {
      var g = function (k) { var x = host.querySelector('[data-bf="' + k + '"]'); return x ? x.value : ""; }, name = g("name").trim(), amt = +g("amt");
      if (!name || !(amt > 0)) { toast("Add a name and an amount"); return; }
      var bills = seedBills(), b = id ? bills.filter(function (x) { return x.id === id; })[0] : null;
      if (!b) { b = { id: "b" + Math.random().toString(36).slice(2, 8) }; bills.push(b); }
      b.name = name.slice(0, 40); b.amt = Math.round(amt * 100) / 100; b.day = +g("day"); b.every = g("every"); b.month = b.every === "month" ? null : +g("month"); b.cat = g("cat");
      bills.sort(function (x, y) { return x.day - y.day; }); V.edit = null; save(); toast("💾 " + b.name + " saved"); return paint();
    }
    if (a === "bill-del") { var P2 = P(); P2.bills = seedBills().filter(function (x) { return x.id !== id; }); V.edit = null; save(); toast("🗑️ Bill removed"); return paint(); }
    if (a === "paid" || a === "unpaid") { var p3 = P(), mo2 = viewMonth(); p3.paid[mo2] = p3.paid[mo2] || {}; if (a === "paid") { p3.paid[mo2][id] = 1; toast("✅ Marked paid"); } else delete p3.paid[mo2][id]; save(); return paint(); }
    if (a === "ics") return ics();
    if (a === "ics-close") { V.icsHelp = false; return paint(); }
  });
  document.addEventListener("change", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target;
    if (t.dataset.plin) { var v = Math.max(0, +t.value || 0); if (t.dataset.plin === "income") P().income = v; else P().save = v; save(); return paint(); }
  });
  document.addEventListener("keydown", function (e) { if (host && e.target.dataset && e.target.dataset.plin && e.key === "Enter") { e.target.blur(); V.edit = null; paint(); } });
  // drag & drop between boxes
  document.addEventListener("dragstart", function (e) { var c = e.target.closest && e.target.closest("[data-card]"); if (!c || !host || !host.contains(c)) return; e.dataTransfer.setData("text/plain", c.dataset.card); e.dataTransfer.effectAllowed = "move"; c.classList.add("dragging"); });
  document.addEventListener("dragend", function (e) { var c = e.target.closest && e.target.closest("[data-card]"); if (c) c.classList.remove("dragging"); [].forEach.call(document.querySelectorAll(".pl-col.hot"), function (x) { x.classList.remove("hot"); }); });
  document.addEventListener("dragover", function (e) { var col = e.target.closest && e.target.closest("[data-drop-b]"); if (!col || !host || !host.contains(col)) return; e.preventDefault(); col.classList.add("hot"); });
  document.addEventListener("dragleave", function (e) { var col = e.target.closest && e.target.closest("[data-drop-b]"); if (col && !col.contains(e.relatedTarget)) col.classList.remove("hot"); });
  document.addEventListener("drop", function (e) { var col = e.target.closest && e.target.closest("[data-drop-b]"); if (!col || !host || !host.contains(col)) return; e.preventDefault(); col.classList.remove("hot"); var c = e.dataTransfer.getData("text/plain"); if (c && cats()[c]) setBucket(c, col.dataset.dropB); });

  function css() {
    if (document.getElementById("pl-css")) return;
    var F = '"Instrument Sans",sans-serif';
    var c = '#mplanv{max-width:none!important;width:100%;box-sizing:border-box;padding-left:28px;padding-right:28px}@media(max-width:760px){#mplanv{padding-left:12px;padding-right:12px}}.pl{width:100%;padding:8px 0 40px;font-family:' + F + ';color:var(--ink)}.pl label{text-align:left}' +
      '.pl-hero{background:radial-gradient(900px 300px at 0% 0%,#facc1544,transparent),radial-gradient(700px 300px at 100% 100%,#38bdf855,transparent),linear-gradient(135deg,#0c4a6e,#065f46 60%,#14532d)!important}.pl-hero .bu-save b.neg{background:linear-gradient(90deg,#fca5a5,#fdba74);-webkit-background-clip:text;background-clip:text}' +
      '.pl-eq{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 6px}.pl-eq span{display:flex;flex-direction:column;padding:8px 12px;border-radius:14px;background:#ffffff18;border:1px solid #ffffff2a;font-weight:800;font-size:1.05rem}.pl-eq span small{font-weight:600;font-size:.72rem;color:#d1fae5}.pl-eq span[data-pl]{cursor:pointer}.pl-eq span[data-pl]:hover{background:#ffffff2a}.pl-eq .sf{background:#facc1533;border-color:#facc1588}.pl-eq i{font-style:normal;font-weight:900;font-size:1.3rem;color:#a7f3d0}' +
      '.pl-inline{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:8px 0;padding:12px;border-radius:14px;background:#ffffff18}.pl-inline label{display:flex!important;flex-direction:row!important;align-items:center;gap:6px;font-weight:700;color:#fff}.pl-inline .bu-in{width:130px}.pl-month{margin-top:12px;max-width:560px}.pl-month small{display:block;margin-top:6px;color:#d1fae5}.pl-month b{color:#fff}' +
      '.pl-donut{display:flex;flex-direction:column;align-items:center;gap:8px}.pl-donut svg{width:190px;height:190px}.pl-dt{font:800 28px ' + F + ';fill:#fff}.pl-ds{font:700 10px ' + F + ';fill:#bbf7d0}.pl-leg{display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;font-size:.78rem;font-weight:700;color:#d1fae5}.pl-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}' +
      '.pl-board{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:10px}.pl-col{border-radius:20px;border:2px dashed color-mix(in srgb,var(--c) 40%,transparent);background:color-mix(in srgb,var(--c) 6%,var(--panel));padding:14px;min-height:200px;transition:background .15s,transform .15s}.pl-col.hot{background:color-mix(in srgb,var(--c) 18%,var(--panel));transform:scale(1.01)}' +
      '.pl-colh{display:grid;grid-template-columns:36px 1fr auto;gap:8px;align-items:center;margin-bottom:10px}.pl-colh>span{font-size:1.7rem}.pl-colh b{display:block;font-size:1.1rem}.pl-colh small{display:block;color:var(--mute);font-size:.78rem;line-height:1.35}.pl-colh em{font-style:normal;font-weight:900;font-size:1.3rem;color:color-mix(in srgb,var(--c) 75%,var(--ink))}.pl-colh em small{display:inline;font-size:.75rem}' +
      '.pl-cards{display:flex;flex-direction:column;gap:8px}.pl-card{display:grid;grid-template-columns:30px 1fr auto;gap:8px;align-items:center;padding:10px 12px;border-radius:14px;background:var(--panel);border:1.5px solid var(--line);cursor:grab;user-select:none;transition:transform .12s,box-shadow .12s}.pl-card:hover{transform:translateY(-2px);box-shadow:0 6px 16px #0001}.pl-card.dragging{opacity:.4}.pl-card .e{font-size:1.3rem}.pl-card em{font-style:normal;font-weight:800}.pl-card.open{border-color:var(--c)}' +
      '.pl-move{grid-column:1/4;display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.pl-move button{flex:1;padding:8px;border-radius:10px;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);font:700 .82rem ' + F + ';cursor:pointer}.pl-move button:hover{border-color:#10b981}.pl-empty{color:var(--mute);text-align:center;padding:20px 0;font-weight:600}' +
      '.pl-bills{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(320px,1fr);gap:18px;margin-top:12px}.pl-calh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.pl-calh b{font-size:1.15rem}.pl-calh button{width:36px;height:36px;border-radius:50%;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font-size:1.2rem;cursor:pointer}' +
      '.pl-dow,.pl-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.pl-dow span{text-align:center;font-size:.72rem;font-weight:800;color:var(--mute);text-transform:uppercase}.pl-day{min-height:78px;padding:4px;border-radius:10px;background:color-mix(in srgb,var(--ink) 3%,transparent);display:flex;flex-direction:column;gap:3px;overflow:hidden}.pl-day.blank{background:none}.pl-day small{font-weight:800;font-size:.75rem;color:var(--mute)}.pl-day.today{outline:2px solid #10b981;background:#10b98114}.pl-day.today small{color:#059669}' +
      '.pl-chip{display:block;width:100%;text-align:left;padding:3px 5px;border-radius:6px;border:0;font:700 .68rem ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;background:#0ea5e922;color:var(--ink)}.pl-chip.paid{background:#10b98126;text-decoration:line-through;opacity:.75}.pl-chip.soon{background:#f59e0b33}.pl-chip.late{background:#ef444433}' +
      '.pl-paidbar small{display:block;margin:6px 0 10px;color:var(--mute)}.pl-paidbar .bu-mbar{background:var(--line)}.pl-next{padding:10px 12px;border-radius:12px;background:#f59e0b1a;font-weight:600;margin-bottom:10px}' +
      '.pl-bill{display:grid;grid-template-columns:48px 1fr auto auto;gap:10px;align-items:center;padding:10px;border-radius:14px;border:1.5px solid var(--line);margin-bottom:8px}.pl-bill.paid{opacity:.7;background:#10b9810d}.pl-bill.soon{border-color:#f59e0b88;background:#f59e0b0d}.pl-bill.late{border-color:#ef444488;background:#ef44440d}' +
      '.pl-bday{text-align:center;border-radius:10px;background:color-mix(in srgb,var(--ink) 5%,transparent);padding:4px 0}.pl-bday small{display:block;font-size:.65rem;font-weight:800;text-transform:uppercase;color:#dc2626}.pl-bday b{font-size:1.2rem}.pl-binfo{cursor:pointer;min-width:0}.pl-binfo b{display:block}.pl-binfo small{color:var(--mute)}.pl-bill em{font-style:normal;font-weight:800}.pl-tag{font-size:.65rem;padding:2px 6px;border-radius:6px;background:#a855f722;color:#7c3aed}' +
      '.pl-mark{padding:7px 10px;border-radius:10px;border:1.5px solid #10b981;background:var(--panel);color:#059669;font:800 .78rem ' + F + ';cursor:pointer;white-space:nowrap}.pl-mark.on{background:#10b981;color:#fff;display:inline-grid;place-items:center;width:34px;height:34px;padding:0;border-radius:50%}' +
      '.pl-form{margin:12px 0;padding:16px;border-radius:18px;border:2px solid #10b98166;background:#10b9810a;animation:buIn .25s}.pl-form h3{margin:0 0 10px}.pl-fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}.pl-fgrid label{display:flex;flex-direction:column;gap:4px;font-weight:700;font-size:.85rem}.pl-fgrid .bu-in{width:100%}' +
      '.pl-help{margin:12px 0;padding:14px 16px;border-radius:16px;background:#facc1522;border:1.5px solid #eab30866}.pl-help ol{margin:8px 0;padding-left:22px;line-height:1.7}.pl-help a{color:#059669;font-weight:800}' +
      '.pl-once{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px;margin-top:10px}.pl-oc{display:grid;grid-template-columns:34px 1fr auto;gap:10px;align-items:center;padding:12px;border-radius:14px;background:#a855f710;border:1px solid #a855f733}.pl-oc>span{font-size:1.4rem}.pl-oc small{display:block;color:var(--mute)}.pl-oc em{font-style:normal;font-weight:800;color:#7c3aed}.pl-oc em small{display:inline}.pl-total{margin:12px 0 0;font-weight:600}' +
      '@media(max-width:1000px){.pl-board{grid-template-columns:1fr}.pl-bills{grid-template-columns:1fr}}@media(max-width:600px){.pl-day{min-height:54px}.pl-chip b{display:none}}';
    var st = document.createElement("style"); st.id = "pl-css"; st.textContent = c; document.head.appendChild(st);
  }

  window.Plan = { mount: mount };
})();
