/* Money › What If…  "How much could I have saved if I didn't spend on X?"
   Uses the same transactions as Budget Review (ss_budget_tx). X can be a category, a store, any search words,
   or a made-up habit ($6 a day). Shows: dollars saved, what it would be worth if it had gone into SPY on each
   purchase date, what it grows to if invested from now on, and comparisons built from the user's own numbers. */
(function () {
  "use strict";
  var host = null, B = function () { return window.Budget || {}; };
  var W = { loaded: false, err: "", tx: [], D: null, demo: false, pick: null, range: "all", rate: 7, q: "", habit: { amt: 6, per: "day", yrs: 10 }, spy: null, spyErr: "", showList: false };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $m(x, d) { var n = Math.abs(x), s = n >= 1000 || d === 0 ? Math.round(n).toLocaleString() : n.toFixed(2); return (x < 0 ? "−" : "") + "$" + s; }
  function fv(m, years, r) { var i = r / 100 / 12, n = years * 12; return i ? m * (Math.pow(1 + i, n) - 1) / i : m * n; }
  function mk(d) { return B()._mkey ? B()._mkey(d) : String(d).toUpperCase().split(" ").slice(0, 2).join(" "); }
  function nice(k) { return B()._nice ? B()._nice(k) : k; }
  function cats() { return B()._cats || {}; }
  function ym(d) { return String(d).slice(0, 7); }
  function days(a, b) { return Math.max(1, (Date.parse(b) - Date.parse(a)) / 864e5); }
  function toast(t) { var w = document.querySelector(".bu-toasts"); if (!w) { w = document.createElement("div"); w.className = "bu-toasts"; document.body.appendChild(w); } var d = document.createElement("div"); d.className = "bu-toast"; d.textContent = t; w.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 2200); setTimeout(function () { d.remove(); }, 2700); }

  /* ---------- data ---------- */
  function load() {
    var bd = B()._data ? B()._data() : null;
    if (bd && bd.demo && bd.tx.length) { W.tx = bd.tx; W.D = bd.D; W.demo = true; W.loaded = true; paint(); return; }
    var A = window.stockspotSocial && window.stockspotSocial.budget;
    if (!A) { W.err = "Please log in."; W.loaded = true; paint(); return; }
    Promise.all([A.txList(), A.load().catch(function () { return null; })]).then(function (r) {
      W.tx = (r[0] || []).map(function (t) { t.amt = +t.amt; return t; }); W.D = r[1] || {}; W.loaded = true; paint();
    }).catch(function (e) { W.err = /ss_budget|relation|does not exist|schema/.test(String(e && e.message)) ? "Budget Review isn't set up yet. Open Money → Budget Review → Add data." : "Couldn't load your transactions."; W.loaded = true; paint(); });
  }
  function spend() { var C = cats(); return W.tx.filter(function (t) { var g = C[t.cat] ? C[t.cat][1] : "want"; return t.amt < 0 && (g === "want" || g === "need"); }); }
  function inRange(L) {
    if (W.range === "all" || !L.length) return L;
    var last = W.tx.reduce(function (a, t) { return t.d > a ? t.d : a; }, "0"), cut = new Date(Date.parse(last) - (+W.range) * 30.44 * 864e5).toISOString().slice(0, 10);
    return L.filter(function (t) { return t.d >= cut; });
  }
  function matches() {
    var p = W.pick; if (!p || p.type === "habit") return [];
    var L = spend();
    if (p.type === "cat") L = L.filter(function (t) { return t.cat === p.v; });
    else if (p.type === "store") L = L.filter(function (t) { return mk(t.descr) === p.v; });
    else if (p.type === "q") { var words = p.v.toLowerCase().split(/\s+/).filter(Boolean); L = L.filter(function (t) { var s = t.descr.toLowerCase(); return words.every(function (w) { return s.indexOf(w) > -1; }); }); }
    return inRange(L).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
  }
  function avgMonthly(key) { // user's usual monthly amount for a category (last 3 months with data)
    var ms = {}; W.tx.forEach(function (t) { ms[ym(t.d)] = 1; }); var k = Object.keys(ms).sort().slice(-4, -1); if (!k.length) k = Object.keys(ms).sort().slice(-1);
    var s = 0; W.tx.forEach(function (t) { if (k.indexOf(ym(t.d)) > -1 && t.cat === key) s += Math.abs(t.amt); }); return k.length ? s / k.length : 0;
  }
  function getSpy(from) {
    if (W.spy && W.spy.from <= from) return Promise.resolve(W.spy);
    var So = window.stockspotSocial; if (!So || !So.candles) return Promise.reject(new Error("Sign in to load S&P 500 prices."));
    var start = Date.parse(from) - 10 * 864e5;
    return So.candles({ symbol: "SPY", interval: "1d", start: String(start), end: String(Date.now()) }).then(function (r) {
      var k = (r && r.candles) || []; if (!k.length) throw new Error((r && r.error) || "No S&P 500 prices right now.");
      W.spy = { from: from, k: k.map(function (c) { return { d: new Date(c.t).toISOString().slice(0, 10), c: c.c }; }) }; return W.spy;
    });
  }
  function spyOn(d) { var k = W.spy.k, lo = 0, hi = k.length - 1; if (d <= k[0].d) return k[0].c; while (lo < hi) { var m = (lo + hi) >> 1; if (k[m].d < d) lo = m + 1; else hi = m; } return k[lo].c; }

  /* ---------- render ---------- */
  function mount(el) { host = el; if (B()._css) B()._css(); css(); W.loaded = false; el.innerHTML = '<div class="wi"><header class="wi-hero"><div><p class="bu-eye">Money</p><h1>What if I <span>didn’t buy it?</span></h1><p class="bu-sub">Pick anything you spend on. See what you’d have saved, what it would be worth if you’d invested it instead, and what it turns into if you stop today.</p></div><div class="wi-big"></div></header><div class="wi-body"><p class="bu-note">Loading…</p></div></div>'; if (!W.loaded) load(); else paint(); }
  function paint() {
    if (!host) return; var b = host.querySelector(".wi-body");
    if (!W.loaded) return;
    b.innerHTML = picker() + (W.pick ? (W.pick.type === "habit" ? habitView() : result()) : '<section class="bu-card wi-start"><div class="wi-emo">👆</div><h2>Pick something above to start</h2><p class="bu-lead">Tap a category or store, type anything into the search, or try a made-up habit like “$6 a day”.</p></section>');
    var big = host.querySelector(".wi-big"); big.innerHTML = "";
    if (W.pick) afterPaint();
  }
  function picker() {
    var C = cats(), L = inRange(spend()), byCat = {}, byStore = {};
    L.forEach(function (t) { byCat[t.cat] = (byCat[t.cat] || 0) - t.amt; var k = mk(t.descr); byStore[k] = (byStore[k] || 0) - t.amt; });
    var cl = Object.keys(byCat).sort(function (a, b) { var wa = C[a] && C[a][1] === "want" ? 1 : 0, wb = C[b] && C[b][1] === "want" ? 1 : 0; return (wb - wa) || (byCat[b] - byCat[a]); }).slice(0, 14);
    var sl = Object.keys(byStore).sort(function (a, b) { return byStore[b] - byStore[a]; }).filter(function (k) { return k !== "OTHER"; }).slice(0, 16);
    var on = function (type, v) { return W.pick && W.pick.type === type && W.pick.v === v ? " on" : ""; };
    var noData = !W.tx.length;
    return '<section class="bu-card wi-pick">' +
      (W.demo ? '<p class="bu-demo">🧪 Using Budget Review’s <b>sample data</b>.</p>' : '') +
      (W.err ? '<p class="bu-warn">' + esc(W.err) + '</p>' : '') +
      (noData && !W.err ? '<p class="bu-warn">No transactions yet. Upload your Bank of America file in <button type="button" class="bu-link" data-go-budget>Budget Review → Add data</button>, or try a made-up habit below.</p>' : '') +
      '<div class="wi-row"><form class="wi-search" data-wq><input class="bu-in" name="q" placeholder="🔎 Type anything: Uber, bar, Nike, lottery…" value="' + esc(W.q) + '" autocomplete="off"><button class="bu-btn" type="submit">What if?</button></form>' +
      '<div class="wi-range"><span>Look back</span>' + [["3", "3 mo"], ["6", "6 mo"], ["12", "1 yr"], ["all", "All"]].map(function (r) { return '<button type="button" data-range="' + r[0] + '" class="' + (W.range === r[0] ? "on" : "") + '">' + r[1] + '</button>'; }).join("") + '</div></div>' +
      (cl.length ? '<h4>Categories</h4><div class="wi-chips">' + cl.map(function (c) { return '<button type="button" data-pick="cat|' + esc(c) + '" class="' + on("cat", c) + '">' + (C[c] ? C[c][0] : "") + ' ' + esc(c) + ' <small>' + $m(byCat[c], 0) + '</small></button>'; }).join("") + '</div>' : '') +
      (sl.length ? '<h4>Stores</h4><div class="wi-chips">' + sl.map(function (k) { return '<button type="button" data-pick="store|' + esc(k) + '" class="' + on("store", k) + '">' + esc(nice(k)) + ' <small>' + $m(byStore[k], 0) + '</small></button>'; }).join("") + '</div>' : '') +
      '<h4>Or a made-up habit</h4><div class="wi-habit"><span>What if I spend</span>$<input class="bu-in" type="number" min="0" step="0.5" data-h="amt" value="' + W.habit.amt + '"><span>every</span><select class="bu-in" data-h="per">' + ["day", "week", "month"].map(function (x) { return '<option' + (W.habit.per === x ? " selected" : "") + '>' + x + '</option>'; }).join("") + '</select><span>for</span><input class="bu-in" type="number" min="1" max="50" data-h="yrs" value="' + W.habit.yrs + '"><span>years?</span><button class="bu-btn ghost' + (W.pick && W.pick.type === "habit" ? " on" : "") + '" type="button" data-pick="habit|">Show me</button></div></section>';
  }
  function label() { var p = W.pick; return p.type === "store" ? nice(p.v) : p.type === "q" ? "“" + p.v + "”" : p.v; }
  function result() {
    var L = matches(), tot = L.reduce(function (a, t) { return a - t.amt; }, 0);
    if (!L.length) return '<section class="bu-card"><p class="bu-warn">No purchases match ' + esc(label()) + ' in this time range. Try “All” or different words.</p></section>';
    var first = L[0].d, last = W.tx.reduce(function (a, t) { return t.d > a ? t.d : a; }, "0"), span = days(first, last), mo = Math.max(1, span / 30.44), perMo = tot / mo, r = W.rate;
    var C = cats(), ico = W.pick.type === "cat" && C[W.pick.v] ? C[W.pick.v][0] : "💸";
    var fut = [5, 10, 20, 30].map(function (y) { return '<div class="wi-fut"><small>In ' + y + ' yrs</small><b>' + $m(fv(perMo, y, r), 0) + '</b><em>you’d put in ' + $m(perMo * 12 * y, 0) + '</em></div>'; }).join("");
    return '<div class="wi-kpis">' +
      '<div class="wi-kpi main"><i>' + ico + '</i><small>You spent on ' + esc(label()) + '</small><b data-count="' + tot.toFixed(2) + '">' + $m(tot, 0) + '</b><em>' + L.length + ' purchase' + (L.length > 1 ? "s" : "") + ' since ' + fmtD(first) + ' · about ' + $m(perMo, 0) + '/month</em></div>' +
      '<div class="wi-kpi spy"><small>If you’d put it in the S&P 500 instead 📈</small><b class="wi-spyv">…</b><em class="wi-spyd">Loading SPY prices…</em></div>' +
      '<div class="wi-kpi year"><small>That’s per year</small><b>' + $m(perMo * 12, 0) + '</b><em>at your pace</em></div></div>' +
      '<section class="bu-card"><div class="wi-row between"><h3>If you stop today and invest it instead 🚀</h3><label class="wi-rate">at <select data-rate>' + [4, 5, 6, 7, 8, 10].map(function (x) { return '<option' + (x === r ? " selected" : "") + '>' + x + '</option>'; }).join("") + '</select>% a year</label></div><div class="wi-futs">' + fut + '</div><p class="bu-note">Investing ' + $m(perMo, 0) + ' every month. The return is an assumption for illustration, not a promise; real markets go up and down.</p></section>' +
      '<div class="bu-grid2"><section class="bu-card"><h3>Money spent vs. what it could be worth</h3><div class="wi-chart"></div><div class="bu-legend"><span><i style="background:#fb923c"></i>Spent (adds up)</span><span><i style="background:#10b981"></i>Worth if invested in SPY</span></div></section>' +
      '<section class="bu-card"><h3>That money could have been… 🤯</h3><div class="wi-comps">' + comps(tot, perMo) + '</div></section></div>' +
      '<section class="bu-card"><h3>By month</h3>' + monthBars(L) + '<button type="button" class="bu-link" data-list>' + (W.showList ? "Hide" : "Show") + ' all ' + L.length + ' purchases</button>' + (W.showList ? '<div class="bu-tw" style="margin-top:10px"><table class="bu-t"><thead><tr><th>Date</th><th>Description</th><th class="r">Amount</th></tr></thead><tbody>' + L.slice().reverse().slice(0, 400).map(function (t) { return '<tr><td>' + t.d + '</td><td class="bu-desc">' + esc(t.descr) + '</td><td class="r">' + $m(-t.amt) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '') + '</section>' +
      '<section class="bu-card wi-cta"><div><b>Want to actually keep this money?</b><span>Set a limit for it in Budget Review, or cut it in the Spend scanner.</span></div><button class="bu-btn" type="button" data-go-budget>Open Budget Review →</button></section>';
  }
  function fmtD(d) { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function comps(tot, perMo) {
    var out = [], inc = avgMonthly("Income"), rent = avgMonthly("Housing"), groc = avgMonthly("Groceries"), G = (W.D && W.D.goals) || [];
    if (inc > 0) { var day = inc / 21.7; out.push(["💼", (tot / day).toFixed(1) + " work days", "of your take-home pay (about " + $m(day, 0) + " a work day)"]); }
    if (rent > 0) out.push(["🏠", (tot / rent).toFixed(1) + " months of rent", "your housing is about " + $m(rent, 0) + "/mo"]);
    if (groc > 0) out.push(["🛒", (tot / groc).toFixed(1) + " months of groceries", "you usually spend " + $m(groc, 0) + "/mo"]);
    G.forEach(function (g) {
      if (g.kind === "home" && +g.price) { var t = +g.price * (((g.down == null ? 20 : +g.down) + (g.close == null ? 3 : +g.close)) / 100); out.push(["🏡", (tot / t * 100).toFixed(1) + "% of your second-home goal", "target " + $m(t, 0)]); }
      if (g.kind === "invest" && +g.monthly) out.push(["📈", (tot / +g.monthly).toFixed(1) + " months of investing", "you planned " + $m(+g.monthly, 0) + "/mo"]);
      if (g.kind === "emerg") { var need = 0, C = cats(); var ms = {}; W.tx.forEach(function (x) { ms[ym(x.d)] = 1; }); var k = Object.keys(ms).sort().slice(-3); W.tx.forEach(function (x) { if (k.indexOf(ym(x.d)) > -1 && C[x.cat] && C[x.cat][1] === "need" && x.amt < 0) need -= x.amt; }); need = need / Math.max(1, k.length); var et = (g.months == null ? 6 : +g.months) * need; if (et > 0) out.push(["🛟", (tot / et * 100).toFixed(0) + "% of your emergency fund", "target " + $m(et, 0)]); }
    });
    out.push(["📆", $m(perMo / 30.44, 2) + " a day", "every single day"]);
    out.push(["⏳", $m(fv(perMo, 30, W.rate), 0), "if you invested it monthly for 30 years at " + W.rate + "%"]);
    return out.map(function (c, i) { return '<div class="wi-comp" style="--d:' + i * 70 + 'ms"><i>' + c[0] + '</i><div><b>' + c[1] + '</b><small>' + esc(c[2]) + '</small></div></div>'; }).join("");
  }
  function monthBars(L) {
    var by = {}; L.forEach(function (t) { by[ym(t.d)] = (by[ym(t.d)] || 0) - t.amt; });
    var ks = Object.keys(by).sort().slice(-12), mx = Math.max.apply(null, ks.map(function (k) { return by[k]; }).concat([1]));
    return '<div class="wi-bars">' + ks.map(function (k) { var p = k.split("-"); return '<div><em>' + $m(by[k], 0) + '</em><i style="height:' + (by[k] / mx * 100) + '%"></i><small>' + new Date(+p[0], +p[1] - 1, 1).toLocaleString("en-US", { month: "short" }) + '</small></div>'; }).join("") + '</div>';
  }
  function habitView() {
    var h = W.habit, perMo = h.per === "day" ? h.amt * 30.44 : h.per === "week" ? h.amt * 4.345 : h.amt, y = h.yrs, r = W.rate, put = perMo * 12 * y, worth = fv(perMo, y, r);
    return '<div class="wi-kpis"><div class="wi-kpi main"><i>☕</i><small>' + $m(h.amt) + ' every ' + h.per + ' for ' + y + ' years</small><b>' + $m(put, 0) + '</b><em>spent · ' + $m(perMo, 0) + '/month</em></div><div class="wi-kpi spy"><small>If you invested it instead (' + r + '%/yr)</small><b>' + $m(worth, 0) + '</b><em>' + $m(worth - put, 0) + ' of that is growth</em></div><div class="wi-kpi year"><small>Per year</small><b>' + $m(perMo * 12, 0) + '</b><em>&nbsp;</em></div></div>' +
      '<section class="bu-card"><div class="wi-row between"><h3>Your habit vs. investing it, year by year</h3><label class="wi-rate">at <select data-rate>' + [4, 5, 6, 7, 8, 10].map(function (x) { return '<option' + (x === r ? " selected" : "") + '>' + x + '</option>'; }).join("") + '</select>% a year</label></div><div class="wi-chart"></div><div class="bu-legend"><span><i style="background:#fb923c"></i>Spent</span><span><i style="background:#10b981"></i>Worth if invested</span></div><p class="bu-note">The return is an assumption for illustration, not a promise.</p></section>' +
      '<section class="bu-card"><h3>That money could have been… 🤯</h3><div class="wi-comps">' + comps(put, perMo) + '</div></section>';
  }
  function afterPaint() {
    var ch = host.querySelector(".wi-chart"); if (!ch) return;
    if (W.pick.type === "habit") {
      var h = W.habit, perMo = h.per === "day" ? h.amt * 30.44 : h.per === "week" ? h.amt * 4.345 : h.amt, pts = [];
      for (var m = 0; m <= h.yrs * 12; m++) pts.push([m, perMo * m, fv(perMo, m / 12, W.rate)]);
      drawLines(ch, pts.map(function (p) { return { x: p[0], a: p[1], b: p[2] }; }), function (x) { return "Year " + Math.round(x / 12); });
      return;
    }
    var L = matches(); if (!L.length) return;
    var v = host.querySelector(".wi-spyv"), d = host.querySelector(".wi-spyd");
    getSpy(L[0].d).then(function () {
      var now = W.spy.k[W.spy.k.length - 1].c, worth = 0, spent = 0, series = [];
      L.forEach(function (t) { var a = -t.amt, px = spyOn(t.d); worth += a * now / px; });
      // running series by purchase
      var running = 0, sh = 0; L.forEach(function (t) { running += -t.amt; sh += -t.amt / spyOn(t.d); series.push({ x: Date.parse(t.d), a: running, b: sh * spyOn(t.d) }); });
      series.push({ x: Date.now(), a: running, b: sh * now });
      spent = running;
      if (v) { v.textContent = $m(worth, 0); v.classList.add(worth >= spent ? "up" : "down"); }
      if (d) d.textContent = (worth >= spent ? "+" : "") + $m(worth - spent, 0) + " (" + ((worth / spent - 1) * 100).toFixed(1) + "%) vs. what you spent, at today’s SPY price";
      var big = host.querySelector(".wi-big"); if (big) big.innerHTML = '<small>Could have been</small><b>' + $m(worth, 0) + '</b><span>instead of ' + esc(label()) + '</span>';
      drawLines(ch, series, function (x) { return new Date(x).toLocaleDateString("en-US", { month: "short", year: "2-digit" }); });
    }).catch(function (e) {
      if (v) v.textContent = "–"; if (d) d.textContent = e.message;
      var run = 0; drawLines(ch, L.map(function (t) { run += -t.amt; return { x: Date.parse(t.d), a: run, b: null }; }), function (x) { return new Date(x).toLocaleDateString("en-US", { month: "short", year: "2-digit" }); });
    });
  }
  function drawLines(el, P, fmt) {
    var w = el.clientWidth || 600, h = 260, pad = { l: 8, r: 70, t: 14, b: 26 }, xs = P.map(function (p) { return p.x; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs) || x0 + 1;
    var ym2 = Math.max.apply(null, P.map(function (p) { return Math.max(p.a, p.b || 0); })) * 1.08 || 1;
    var X = function (x) { return pad.l + (x - x0) / ((x1 - x0) || 1) * (w - pad.l - pad.r); }, Y = function (y) { return pad.t + (1 - y / ym2) * (h - pad.t - pad.b); };
    var path = function (k) { return P.filter(function (p) { return p[k] != null; }).map(function (p, i) { return (i ? "L" : "M") + X(p.x).toFixed(1) + " " + Y(p[k]).toFixed(1); }).join(""); };
    var area = function (k) { var pp = P.filter(function (p) { return p[k] != null; }); return pp.length ? path(k) + "L" + X(pp[pp.length - 1].x).toFixed(1) + " " + Y(0) + "L" + X(pp[0].x).toFixed(1) + " " + Y(0) + "Z" : ""; };
    var last = P[P.length - 1], grid = [0.25, 0.5, 0.75, 1].map(function (f) { var y = ym2 * f / 1.08; return '<line x1="' + pad.l + '" x2="' + (w - pad.r) + '" y1="' + Y(y) + '" y2="' + Y(y) + '" class="g"/><text x="' + (w - pad.r + 6) + '" y="' + (Y(y) + 4) + '" class="t">' + $m(y, 0) + '</text>'; }).join("");
    var ticks = [0, 0.5, 1].map(function (f) { var x = x0 + (x1 - x0) * f; return '<text x="' + Math.min(w - pad.r - 30, Math.max(pad.l, X(x) - 20)) + '" y="' + (h - 6) + '" class="t">' + esc(fmt(x)) + '</text>'; }).join("");
    el.innerHTML = '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-label="Spent versus invested value over time">' + grid + ticks +
      '<path d="' + area("a") + '" fill="#fb923c22"/><path d="' + path("a") + '" class="la"/>' + (last.b != null ? '<path d="' + area("b") + '" fill="#10b98122"/><path d="' + path("b") + '" class="lb"/><circle cx="' + X(last.x) + '" cy="' + Y(last.b) + '" r="5" fill="#10b981"/>' : '') + '<circle cx="' + X(last.x) + '" cy="' + Y(last.a) + '" r="5" fill="#fb923c"/></svg>';
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target, el;
    if ((el = t.closest("[data-pick]"))) { var p = el.dataset.pick.split("|"); W.pick = { type: p[0], v: p.slice(1).join("|") }; W.showList = false; paint(); var r = host.querySelector(".wi-kpis"); if (r) r.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if ((el = t.closest("[data-range]"))) { W.range = el.dataset.range; return paint(); }
    if (t.closest("[data-list]")) { W.showList = !W.showList; return paint(); }
    if (t.closest("[data-go-budget]")) { var nb = document.getElementById("navbudget"); if (nb) nb.click(); return; }
  });
  document.addEventListener("change", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target;
    if (t.hasAttribute("data-rate")) { W.rate = +t.value; return paint(); }
    if (t.dataset.h) { W.habit[t.dataset.h] = t.dataset.h === "per" ? t.value : Math.max(0, +t.value || 0); if (W.pick && W.pick.type === "habit") paint(); }
  });
  document.addEventListener("submit", function (e) {
    if (!host || !host.contains(e.target) || !e.target.hasAttribute("data-wq")) return; e.preventDefault();
    var q = String(e.target.q.value || "").trim(); W.q = q; if (!q) return; W.pick = { type: "q", v: q }; W.showList = false; paint();
  });
  var rz = null; window.addEventListener("resize", function () { if (!host || !host.querySelector(".wi") || !W.pick) return; clearTimeout(rz); rz = setTimeout(afterPaint, 150); });

  function css() {
    if (document.getElementById("wi-css")) return;
    var F = '"Instrument Sans",sans-serif';
    var c = '#whatifv{max-width:none!important;width:100%;box-sizing:border-box;padding-left:28px;padding-right:28px}@media(max-width:760px){#whatifv{padding-left:12px;padding-right:12px}}' +
      '.wi{width:100%;padding:8px 0 40px;font-family:' + F + ';color:var(--ink)}.wi label{text-align:left}' +
      '.wi-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:20px;padding:30px 32px;margin-bottom:16px;border-radius:24px;color:#fff;background:radial-gradient(800px 300px at 0% 0%,#fb923c55,transparent),radial-gradient(700px 300px at 100% 100%,#34d39955,transparent),linear-gradient(135deg,#3b0764,#4c1d95 45%,#064e3b);overflow:hidden}' +
      '.wi-hero h1{margin:0;font:800 clamp(2rem,4vw,3.2rem)/1.02 ' + F + ';letter-spacing:-.02em}.wi-hero h1 span{background:linear-gradient(90deg,#fdba74,#6ee7b7);-webkit-background-clip:text;background-clip:text;color:transparent}.wi-hero .bu-sub{color:#ede9fe}.wi-hero .bu-eye{color:#fdba74}' +
      '.wi-big{min-width:220px;padding:14px 18px;border-radius:18px;background:#ffffff14;border:1px solid #ffffff2a;animation:buIn .4s}.wi-big:empty{display:none}.wi-big small{display:block;font-weight:800;font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;color:#bbf7d0}.wi-big b{display:block;font-size:2.2rem;color:#6ee7b7}.wi-big span{color:#ede9fe;font-size:.9rem}' +
      '.wi-row{display:flex;flex-wrap:wrap;gap:12px;align-items:center}.wi-row.between{justify-content:space-between}.wi-search{display:flex;gap:8px;flex:1;min-width:280px}.wi-search .bu-in{flex:1}' +
      '.wi-range{display:flex;gap:6px;align-items:center;font-weight:700;color:var(--mute)}.wi-range button{padding:8px 12px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .85rem ' + F + ';cursor:pointer}.wi-range button.on{background:var(--ink);color:var(--panel);border-color:var(--ink)}' +
      '.wi-pick h4{margin:16px 0 8px;font:800 .72rem ' + F + ';letter-spacing:.12em;text-transform:uppercase;color:var(--mute)}.wi-chips{display:flex;flex-wrap:wrap;gap:8px}.wi-chips button{padding:9px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .9rem ' + F + ';cursor:pointer;transition:transform .12s}.wi-chips button:hover{transform:translateY(-2px);border-color:#a855f7}.wi-chips button small{color:var(--mute);font-weight:600;margin-left:4px}.wi-chips button.on{background:#7c3aed;border-color:#7c3aed;color:#fff}.wi-chips button.on small{color:#ede9fe}' +
      '.wi-habit{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-weight:700}.wi-habit .bu-in{width:90px!important;display:inline-block}.wi-habit select.bu-in{width:110px!important}.wi-habit .bu-btn.on{background:#7c3aed;color:#fff;border-color:#7c3aed}' +
      '.wi-start{text-align:center;padding:40px 20px}.wi-emo{font-size:3rem}' +
      '.wi-kpis{display:grid;grid-template-columns:2fr 2fr 1fr;gap:14px;margin-bottom:16px}.wi-kpi{position:relative;padding:22px;border-radius:22px;border:1px solid var(--line);background:var(--panel);overflow:hidden;animation:buIn .4s both}.wi-kpi i{position:absolute;right:16px;top:12px;font-style:normal;font-size:2.6rem;opacity:.9}.wi-kpi small{display:block;font-weight:800;font-size:.72rem;text-transform:uppercase;letter-spacing:.1em;color:var(--mute);padding-right:50px}.wi-kpi b{display:block;font-size:2.6rem;line-height:1.1;margin-top:6px}.wi-kpi em{display:block;font-style:normal;color:var(--mute);margin-top:4px}' +
      '.wi-kpi.main{background:linear-gradient(135deg,#fb923c26,var(--panel))}.wi-kpi.main b{color:#ea580c}.wi-kpi.spy{background:linear-gradient(135deg,#10b98126,var(--panel))}.wi-kpi.spy b{color:#059669}.wi-kpi.spy b.down{color:#dc2626}' +
      '.wi-rate{display:inline-flex!important;flex-direction:row!important;gap:6px;align-items:center;font-weight:700;color:var(--mute)}.wi-rate select{width:auto!important;font:700 .9rem ' + F + ';border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:3px 6px}' +
      '.wi-futs{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.wi-fut{padding:16px;border-radius:16px;background:linear-gradient(180deg,#10b9811f,transparent);border:1px solid #10b98144}.wi-fut small{display:block;font-weight:800;color:var(--mute)}.wi-fut b{display:block;font-size:1.6rem;color:#059669}.wi-fut em{font-style:normal;font-size:.8rem;color:var(--mute)}' +
      '.wi-chart{width:100%;min-height:260px}.wi-chart svg{display:block}.wi-chart .g{stroke:var(--line);stroke-width:1}.wi-chart .t{fill:var(--mute);font:700 11px ' + F + '}.wi-chart .la{fill:none;stroke:#fb923c;stroke-width:3}.wi-chart .lb{fill:none;stroke:#10b981;stroke-width:3}' +
      '.wi-comps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}.wi-comp{display:flex;gap:12px;align-items:center;padding:14px;border-radius:16px;background:color-mix(in srgb,var(--ink) 4%,transparent);animation:buIn .4s both;animation-delay:var(--d)}.wi-comp i{font-style:normal;font-size:1.9rem}.wi-comp b{display:block;font-size:1.1rem}.wi-comp small{color:var(--mute)}' +
      '.wi-bars{display:flex;gap:10px;align-items:flex-end;height:180px;margin-bottom:10px}.wi-bars div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px}.wi-bars i{width:70%;max-width:44px;border-radius:8px 8px 3px 3px;background:linear-gradient(180deg,#a855f7,#7c3aed);transform-origin:bottom;animation:buGrow .6s both}.wi-bars em{font-style:normal;font-size:.72rem;font-weight:700;color:var(--mute)}.wi-bars small{font-weight:700;font-size:.75rem;color:var(--mute)}' +
      '.wi-cta{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;background:linear-gradient(135deg,#7c3aed14,#10b98114)}.wi-cta b{display:block;font-size:1.1rem}.wi-cta span{color:var(--mute)}' +
      '@media(max-width:900px){.wi-kpis{grid-template-columns:1fr}.wi-futs{grid-template-columns:1fr 1fr}}';
    var st = document.createElement("style"); st.id = "wi-css"; st.textContent = c; document.head.appendChild(st);
  }

  window.WhatIf = { mount: mount, reset: function () { W.loaded = false; } };
})();
