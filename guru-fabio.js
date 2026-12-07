/* Gurus › Fabio Valentini: Nasdaq futures (NQ) order-flow scalping with auction market theory.
   Tabs: Start, 3-Step Model, Profile Lab, Two Models (setups), Rules & Risk (+ compounding sim), Quiz, Live NQ Map.
   The live map estimates a volume profile from 5-minute bars (real footprint/delta needs a futures data feed). */
(function () {
  "use strict";
  var X = window.GuruKit; if (!X) return;
  var esc = X.esc, pct = X.pct, money = X.money, synth = X.synth, rng = X.rng, avg = X.avg, profile = X.profile, drawK = X.drawK;
  var RED = "#ef4444", GRN = "#16a34a", GOLD = "#f59e0b", BLU = "#2563eb", PUR = "#a855f7";
  var NZ = .00055;

  /* ---------- synthetic sessions (1-minute style bars) ---------- */
  function day(type, seed) {
    var p0 = 21000, sp = type === "balance" ? [[35, .3, NZ, 1], [35, -.45, NZ, 1.1], [35, .38, NZ, 1], [35, -.32, NZ, 1.1], [35, .25, NZ, 1], [35, -.12, NZ, .9]]
      : type === "trendup" ? [[40, .2, NZ, 1], [40, -.22, NZ, 1], [16, 1.05, NZ * 1.2, 2.6], [30, .15, NZ, 1.1], [14, -.3, NZ, 1], [40, .45, NZ, 1.2], [30, -.12, NZ, .9]]
      : type === "trenddown" ? [[40, -.2, NZ, 1], [40, .22, NZ, 1], [16, -1.05, NZ * 1.2, 2.6], [30, -.15, NZ, 1.1], [14, .3, NZ, 1], [40, -.45, NZ, 1.2], [30, .12, NZ, .9]]
      : [[40, .25, NZ, 1], [40, -.35, NZ, 1], [40, .3, NZ, 1], [16, .38, NZ, .9], [12, -.62, NZ * 1.1, 1.8], [10, .14, NZ, 1], [40, -.08, NZ, 1.1]];
    return synth(sp, seed || 3, p0);
  }
  function bubbles(K, upto, mult) {
    var V = K.slice(0, upto || K.length), a = avg(V.map(function (k) { return k.v; })), mx = Math.max.apply(null, V.map(function (k) { return k.v; })), out = [];
    V.forEach(function (k, i) { if (k.v >= a * (mult || 2)) out.push({ i: i, p: k.c, r: 4 + 10 * (k.v / mx), col: k.c >= k.o ? GRN : RED }); });
    return out;
  }
  function trendChart() {
    var K = synth([[50, .25, NZ, 1], [50, -.25, NZ, 1], [14, -1.3, NZ * 1.2, 2.2], [45, .2, NZ, 1], [45, -.2, NZ, 1], [12, .85, NZ * 1.1, 2.6], [10, -.32, NZ * .8, .9], [1, .08, NZ * .3, 3.2], [28, .55, NZ, 1.4]], 21, 21300);
    var A = profile(K.slice(0, 100), 30), s = 204, e = 216, lp = K[s].c + (K[e - 1].c - K[s].c) * .45, en = K.length - 29;
    return { K: K, o: { h: 360, vol: true, profile: profile(K, 44), bands: [{ p1: A.vah, p2: A.val, col: GOLD, txt: "Earlier balance (value area)" }], lines: [{ p: A.poc, col: GOLD, txt: "Target: old POC" }, { p: lp, col: PUR, txt: "LVN" }, { p: lp * (1 - .0009), col: RED, txt: "Stop" }],
      marks: [{ i: 160, txt: "Lower balance", col: BLU, pos: "below" }, { i: 210, txt: "Displacement up (imbalance)", col: GRN }, { i: en, txt: "Pullback into LVN + big buyers → long", col: PUR, pos: "below" }], bubbles: [{ i: en, p: K[en].l, r: 11, col: GRN, txt: "aggression" }] } };
  }
  function mrChart() {
    var K = synth([[40, .25, NZ, 1], [40, -.35, NZ, 1], [40, .3, NZ, 1], [14, .42, NZ, .8], [12, -.64, NZ * 1.1, 1.7], [7, .14, NZ * .8, .9], [1, -.04, NZ * .3, 3], [30, -.18, NZ, 1.1]], 9, 21000);
    var B = profile(K.slice(0, 120), 30), en = 153;
    return { K: K, o: { h: 360, vol: true, profile: profile(K, 44), bands: [{ p1: B.vah, p2: B.val, col: BLU, txt: "Balance (value area)" }], lines: [{ p: B.poc, col: GOLD, txt: "Target: POC" }, { p: K[en].h * (1 + .0008), col: RED, txt: "Stop" }],
      marks: [{ i: 128, txt: "Breakout above value…", col: GOLD }, { i: 140, txt: "…fails, back inside (reclaim)", col: RED, pos: "below" }, { i: en, txt: "Pullback + big sellers → short", col: PUR }], bubbles: [{ i: en, p: K[en].h, r: 11, col: RED, txt: "aggression" }] } };
  }

  /* ---------- 3-step model tab ---------- */
  var TRI = [["state", "⚖️", "1. Market state", "Is the market balanced (rotating) or imbalanced (trending away)?"], ["loc", "📍", "2. Location", "Is price at a level that matters, like a low-volume node (LVN) or the POC?"], ["agg", "🔥", "3. Aggression", "Are big orders hitting the market right now, in my direction?"]];
  function pModel(G) {
    var on = G.S.tri || {};
    return '<section class="gu-card gu-big"><h2>His whole method is 3 questions 🧭</h2><p class="gu-lead">Tap a box when the answer is YES. He only trades when <b>all three</b> light up.</p><div class="gx-tri">' + TRI.map(function (t) { return '<button type="button" data-ftri="' + t[0] + '" class="' + (on[t[0]] ? "on" : "") + '"><i>' + t[1] + '</i><b>' + t[2] + '</b><span>' + t[3] + '</span></button>'; }).join("") + '</div><div class="gx-tril"></div></section>' +
      '<section class="gu-card"><h2>⚖️ 1. Balance vs imbalance</h2><p class="gu-lead">Markets spend most of their time <b>balanced</b>: going sideways around a fair price. Then something pushes them out and they <b>trend</b> to find a new fair price (imbalance).</p><div class="gx-two"><div><b>⚖️ Balance day</b><div class="gu-chart"><canvas data-fm="bal"></canvas></div><p class="gu-note">Rotates up and down around the middle. Play: fade failed breakouts back to the middle.</p></div><div><b>🚀 Imbalance (trend) day</b><div class="gu-chart"><canvas data-fm="trend"></canvas></div><p class="gu-note">Breaks away and keeps going. Play: join the move on a pullback.</p></div></div></section>' +
      '<section class="gu-card"><h2>📍 2. Location: the volume profile</h2><p class="gu-lead">The bars on the right show <b>how much traded at each price</b>. That map tells him where the important levels are.</p><div class="gx-legend"><span><i style="background:#f59e0b"></i>POC: price with the most volume (the magnet)</span><span><i style="background:#3b82f6"></i>Value area: where ~70% of volume traded</span><span><i style="background:#a855f7"></i>LVN: thin spots where price moved fast</span></div><div class="gu-chart"><canvas data-fm="loc"></canvas></div></section>' +
      '<section class="gu-card"><h2>🔥 3. Aggression: who is hitting the market?</h2><p class="gu-lead">On his order-flow (footprint) chart, <b>big circles are big market orders</b>. Green = buyers paying up. Red = sellers dumping. At his level, he waits to SEE that aggression before he clicks. <b>No aggression = no trade.</b></p><div class="gu-chart"><canvas data-fm="agg"></canvas></div><p class="gu-note">He also watches cumulative delta (CVD): the running total of aggressive buying minus selling. Rising CVD = buyers in control.</p></section>';
  }
  function modelDraw(G) {
    var on = G.S.tri || {}, n = ["state", "loc", "agg"].filter(function (k) { return on[k]; }).length, l = G.q(".gx-tril");
    if (l) l.innerHTML = n === 3 ? '<div class="gx-light go"><i>🟢</i><span>All 3 line up: state, location, aggression. This is a trade. Small risk, stop just beyond the aggressive order, target the POC.</span></div>' : n === 2 ? '<div class="gx-light wait"><i>🟡</i><span>2 of 3. Close, but he waits. ' + (on.agg ? "" : "No aggression = no trade.") + '</span></div>' : '<div class="gx-light no"><i>🔴</i><span>No trade. He sits on his hands until the picture is clear.</span></div>';
    var b = day("balance", 5), t = day("trendup", 6), loc = day("trendup", 8);
    drawK(G.q('[data-fm="bal"]'), b, { h: 240, vol: false }); drawK(G.q('[data-fm="trend"]'), t, { h: 240, vol: false });
    var P = profile(loc, 44); drawK(G.q('[data-fm="loc"]'), loc, { h: 340, profile: P, lines: [{ p: P.poc, col: GOLD, txt: "POC" }, { p: P.vah, col: BLU, txt: "VAH" }, { p: P.val, col: BLU, txt: "VAL" }].concat(P.lvn.slice(0, 2).map(function (x) { return { p: x, col: PUR, txt: "LVN", w: 1 }; })) });
    var ag = day("failed", 12); drawK(G.q('[data-fm="agg"]'), ag, { h: 300, bubbles: bubbles(ag, null, 1.8) });
  }

  /* ---------- profile lab ---------- */
  function pLab(G) {
    var ty = G.S.fday || "trendup", tm = G.S.ftime || 100;
    return '<section class="gu-card"><h2>Profile Lab 🧪</h2><p class="gu-lead">Pick a kind of day, then drag the time slider to <b>watch the volume profile build</b> bar by bar. The lab reads the market state the way Fabio would.</p>' +
      '<div class="gu-seg" style="margin-bottom:12px">' + [["balance", "⚖️ Balance day"], ["trendup", "🚀 Trend up"], ["trenddown", "📉 Trend down"], ["failed", "🪤 Failed breakout"]].map(function (d) { return '<button type="button" data-fday="' + d[0] + '" class="' + (d[0] === ty ? "on" : "") + '">' + d[1] + '</button>'; }).join("") + '</div>' +
      '<div class="gu-ctl"><label>Time of day <b data-fto>' + tm + '%</b><input type="range" min="15" max="100" step="1" value="' + tm + '" data-ftime></label><label>&nbsp;<button type="button" class="gu-btn" data-fplay>▶ Play the session</button></label></div>' +
      '<div class="gx-legend"><span><i style="background:#f59e0b"></i>POC</span><span><i style="background:#3b82f6"></i>Value area</span><span><i style="background:#a855f7"></i>LVN</span><span><i style="background:#16a34a;border-radius:50%"></i>Big buy orders</span><span><i style="background:#ef4444;border-radius:50%"></i>Big sell orders</span></div>' +
      '<div class="gu-chart"><canvas data-flab></canvas></div><div class="gx-flout"></div></section>';
  }
  function labDraw(G, tmOverride) {
    var ty = G.S.fday || "trendup", K = day(ty, 31), tm = tmOverride || G.S.ftime || 100, up = Math.max(20, Math.round(K.length * tm / 100)), V = K.slice(0, up), P = profile(V, 40), last = V[V.length - 1].c;
    drawK(G.q("[data-flab]"), K, { h: 380, upto: up, profile: P, lines: [{ p: P.poc, col: GOLD, txt: "POC" }, { p: P.vah, col: BLU, txt: "VAH" }, { p: P.val, col: BLU, txt: "VAL" }].concat(P.lvn.slice(0, 3).map(function (x) { return { p: x, col: PUR, txt: "LVN", w: 1 }; })), bubbles: bubbles(K, up, 1.6) });
    var inV = last <= P.vah && last >= P.val, above = last > P.vah, o = G.q(".gx-flout"); if (!o) return;
    var near = P.lvn.slice().sort(function (a, b) { return Math.abs(a - last) - Math.abs(b - last); })[0];
    var st = inV ? ["wait", "⚖️", "<b>Balance.</b> Price is inside value (between VAH and VAL). His play: wait for a breakout that FAILS and comes back inside, then target the POC (" + P.poc.toFixed(2) + ")."] : ["go", above ? "🚀" : "📉", "<b>Imbalance " + (above ? "up" : "down") + ".</b> Price left value and is holding " + (above ? "above" : "below") + " it. His play: wait for a pullback into an LVN on the impulse leg" + (near ? " (nearest LVN ≈ " + near.toFixed(2) + ")" : "") + " AND big " + (above ? "buy" : "sell") + " orders, then go with the trend."];
    o.innerHTML = '<div class="gx-light ' + st[0] + '"><i>' + st[1] + '</i><span>' + st[2] + '</span></div>';
    if (tm >= 100) G.learn("flab-" + ty, 8, "studied a " + ty + " day");
  }

  /* ---------- compounding simulator ---------- */
  function simCard(G) {
    var d = G.S.fsim || { start: 10000, risk: .5, win: 45, rr: 2.5, n: 200 };
    function f(k, lb) { return '<label>' + lb + '<input class="gu-in" type="number" step="any" data-fs="' + k + '" value="' + d[k] + '"></label>'; }
    return '<section class="gu-card"><h2>Compounding simulator 🎲</h2><p class="gu-lead">His edge isn\'t one big win. It\'s <b>lots of small, careful trades</b> with tiny risk and good reward-to-risk, compounding. Each line below is one possible future (25 of them).</p><div class="gu-calc">' + f("start", "Starting account ($)") + f("risk", "Risk per trade (%)") + f("win", "Win rate (%)") + f("rr", "Average win (R)") + f("n", "Number of trades") + '</div><div class="gu-row" style="margin:12px 0"><button type="button" class="gu-btn" data-froll>🎲 Roll the dice again</button></div><div class="gu-chart"><canvas data-fsim></canvas></div><div class="gx-simout"></div></section>';
  }
  function simRun(G) {
    var cv = G.q("[data-fsim]"); if (!cv) return; var d = {}; ["start", "risk", "win", "rr", "n"].forEach(function (k) { var e = G.q('[data-fs="' + k + '"]'); d[k] = e ? parseFloat(e.value) : NaN; });
    if (!(d.start > 0 && d.risk > 0 && d.win >= 0 && d.win <= 100 && d.rr > 0 && d.n >= 1)) return; d.n = Math.min(2000, Math.round(d.n)); G.S.fsim = d; G.save();
    var paths = [], r = rng(Math.floor(Math.random() * 1e9));
    for (var p = 0; p < 25; p++) { var e2 = d.start, ln = [e2]; for (var i = 0; i < d.n; i++) { var risk = e2 * d.risk / 100; e2 += r() < d.win / 100 ? risk * d.rr : -risk; ln.push(e2); } paths.push(ln); }
    var W = cv.parentElement.clientWidth || 600, H = 300, dpr = window.devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var lo = Infinity, hi = -Infinity; paths.forEach(function (l) { l.forEach(function (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }); });
    var y = function (v) { return 12 + (hi - v) / (hi - lo || 1) * (H - 30); }, x = function (i) { return 8 + i / d.n * (W - 80); };
    g.strokeStyle = "#9ca3af"; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(8, y(d.start)); g.lineTo(W - 72, y(d.start)); g.stroke(); g.setLineDash([]);
    var ends = paths.map(function (l) { return l[l.length - 1]; }).sort(function (a, b) { return a - b; }), med = ends[12];
    paths.forEach(function (l) { var end = l[l.length - 1]; g.strokeStyle = end >= d.start ? "#16a34a" : "#ef4444"; g.globalAlpha = .45; g.lineWidth = 1.5; g.beginPath(); l.forEach(function (v, i) { if (!i) g.moveTo(x(i), y(v)); else g.lineTo(x(i), y(v)); }); g.stroke(); });
    g.globalAlpha = 1; g.font = "700 11px 'Instrument Sans',sans-serif"; g.fillStyle = "#6b7280"; [hi, d.start, lo].forEach(function (v) { g.fillText(money(v), W - 68, y(v) + 4); });
    var ev = d.win / 100 * d.rr - (1 - d.win / 100), o = G.q(".gx-simout");
    o.innerHTML = '<div class="gu-stats"><div><small>Typical ending</small><b>' + money(med) + '</b><em>' + pct(med / d.start - 1, 0) + '</em></div><div><small>Best of 25</small><b>' + money(ends[24]) + '</b></div><div><small>Worst of 25</small><b>' + money(ends[0]) + '</b></div><div><small>Edge per trade</small><b>' + (ev >= 0 ? "+" : "") + ev.toFixed(2) + 'R</b></div></div><p class="' + (ev > 0 ? "gu-ok" : "gu-warn") + '">' + (ev > 0 ? "🟢 Positive edge. Even winning only " + d.win + "% of the time, " + d.rr + "R winners grow the account. Small risk keeps the bad streaks survivable." : "🔴 Negative edge: more trades just lose faster. Improve the win rate or the reward-to-risk.") + '</p>';
    G.learn("fsim", 8, "ran the simulator");
  }

  /* ---------- quiz ---------- */
  var TPL = [
    [["Imbalanced up: broke out of yesterday's value and holding above", "Pullback into the LVN on the impulse leg", "Big buy orders hitting, delta rising", "New York session"], 0, "All three line up in the NY session. That's his trend model: long at the LVN, stop 1–2 ticks under the aggressive print, target the POC above."],
    [["Imbalanced up: holding above value", "Pullback into the LVN", "Nothing: small orders, delta flat", "New York session"], 1, "No aggression = no trade. He needs to SEE big buyers at his level."],
    [["Imbalanced up", "Middle of nowhere, between levels", "Big buy orders", "New York session"], 1, "No location. Aggression in the middle of nowhere isn't his setup. He waits for price to reach an LVN or POC."],
    [["Balanced: rotating inside value; a breakout above VAH just failed and came back inside", "Pullback into the LVN of the reclaim leg", "Big sell orders hitting", "London session"], 0, "That's his mean-reversion model: failed breakout, reclaim, pullback with aggression toward the snap-back. Target: the POC."],
    [["Imbalanced up", "Pullback into the LVN", "Big buy orders", "London open"], 1, "Everything else is fine, but he avoids the London open for the trend model. Trend trades are for the New York session."],
    [["Unclear: choppy, no clean balance and no trend", "At the POC", "Some buying", "New York session"], 1, "Step 1 fails: the state is unclear. No state, no trade."],
    [["Balanced", "Right at the POC (middle of value)", "Big buy orders", "New York session"], 1, "In balance, the POC is the TARGET, not an entry. There's no edge buying the middle."],
    [["Imbalanced down: broke below value and holding below", "Bounce up into the LVN on the impulse leg", "Big sell orders hitting, delta falling", "New York session"], 0, "Mirror image of the long: short at the LVN with seller aggression, tiny stop above the print, target the POC below."]
  ];
  function tradeQ(seed) { var t = TPL[seed % TPL.length]; return { q: "🚦 Would Fabio take this trade?", ctx: [["⚖️ State", t[0][0]], ["📍 Location", t[0][1]], ["🔥 Aggression", t[0][2]], ["⏰ Session", t[0][3]]].map(function (x) { return '<div><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></div>'; }).join(""), opts: ["✅ Take the trade", "⏸️ Wait / no trade"], right: t[1], why: t[2] }; }
  function stateQ(seed) {
    var r = rng(seed), ty = ["balance", "trendup", "trenddown", "balance"][Math.floor(r() * 4)], K = day(ty, seed % 97 + 1), P = profile(K, 40), bal = ty === "balance";
    return { q: "⚖️ Look at this session. Balanced or imbalanced?", K: K, o: { h: 300, vol: false }, o2: { h: 300, vol: false, profile: P, lines: [{ p: P.poc, col: GOLD, txt: "POC" }] }, opts: ["⚖️ Balance (rotating)", "🚀 Imbalance (trending)"], right: bal ? 0 : 1, why: bal ? "Price rotates up and down around one fair price. The profile is one fat bell shape around the POC." : "Price broke away from its first area and found a new one. The profile has two humps with a thin LVN between them: that's a trend day." };
  }

  /* ---------- live NQ map ---------- */
  var ETF = null;
  function et(t) { ETF = ETF || new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }); var p = {}; ETF.formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; }); return { d: p.year + "-" + p.month + "-" + p.day, m: (+p.hour % 24) * 60 + +p.minute }; }
  function pMap() {
    return '<section class="gu-card"><h2>Live NQ Map 🗺️</h2><p class="gu-lead">Builds yesterday\'s New York session volume profile for Nasdaq futures from real 5-minute bars, then tells you where price is right now: <b>inside value (balance)</b> or <b>outside it (imbalance)</b>, and the nearest levels Fabio would care about.</p><div class="gu-row"><button type="button" class="gu-btn big" data-fmap>🗺️ Load the NQ map</button><span class="gu-note gx-mapmsg"></span></div><div class="gx-mapout"></div><div class="gu-chart"><canvas data-fmapc></canvas></div><p class="gu-note">⚠️ This is an estimate from 5-minute candles. Real order flow (footprint, delta, big prints) needs a futures platform with tick data. Use this as your map, then watch for aggression on your platform.</p></section>';
  }
  var MAP = null;
  function mapLoad(G) {
    var msg = G.q(".gx-mapmsg"); if (msg) msg.textContent = "Loading…";
    function go(sym) { return X.candles(sym, "5m", 6, sym !== "QQQ").then(function (r) { return { sym: sym, K: (r && r.candles) || [], err: r && r.error }; }); }
    go("NQ=F").then(function (a) { return a.K.length > 60 ? a : go("QQQ"); }).then(function (a) {
      if (a.K.length < 30) { if (msg) msg.textContent = a.err || "Couldn't load prices. Are you signed in?"; return; }
      var K = a.K, rth = {}; K.forEach(function (k, i) { var e = et(k.t); k._d = e.d; k._m = e.m; if (e.m >= 570 && e.m < 960) (rth[e.d] = rth[e.d] || []).push(i); });
      var days = Object.keys(rth).filter(function (d) { return rth[d].length >= 30; }).sort(), lastD = et(K[K.length - 1].t), cur = lastD.m >= 570 && lastD.d === days[days.length - 1];
      var prev = cur ? days[days.length - 2] : days[days.length - 1]; if (!prev) { if (msg) msg.textContent = "Not enough session data yet."; return; }
      var pi = rth[prev], PK = pi.map(function (i) { return K[i]; }), P = profile(PK, 44), today = K.slice(pi[pi.length - 1] + 1), last = K[K.length - 1].c;
      var TP = today.length >= 6 ? profile(today, 30) : null, state = last > P.vah ? "up" : last < P.val ? "down" : "bal";
      var above = P.lvn.filter(function (x) { return x > last; }).sort(function (a, b) { return a - b; })[0], below = P.lvn.filter(function (x) { return x < last; }).sort(function (a, b) { return b - a; })[0];
      var show = PK.concat(today); MAP = { K: show, o: { h: 400, profile: P, show: show.length, lines: [{ p: P.poc, col: GOLD, txt: "Yday POC" }, { p: P.vah, col: BLU, txt: "Yday VAH" }, { p: P.val, col: BLU, txt: "Yday VAL" }].concat(P.lvn.slice(0, 4).map(function (x) { return { p: x, col: PUR, txt: "LVN", w: 1 }; })).concat(TP ? [{ p: TP.poc, col: "#ec4899", txt: "Today POC" }] : []), zones: [{ a: PK.length, b: show.length - 1, col: "#64748b", txt: cur ? "Today" : "Since yesterday's close" }] } };
      drawK(G.q("[data-fmapc]"), MAP.K, MAP.o);
      var L = state === "bal" ? ["wait", "⚖️", "<b>Balance:</b> price is inside yesterday's value. Watch the edges (VAH " + P.vah.toFixed(2) + " / VAL " + P.val.toFixed(2) + ") for a breakout that FAILS and comes back in. Target: POC " + P.poc.toFixed(2) + "."] : ["go", state === "up" ? "🚀" : "📉", "<b>Imbalance " + state + ":</b> price is " + (state === "up" ? "above" : "below") + " yesterday's value. Trend model: wait for a pullback into an LVN with aggression in the trend direction (NY session)."];
      G.q(".gx-mapout").innerHTML = '<div class="gu-stats"><div><small>' + esc(a.sym === "QQQ" ? "QQQ (NQ proxy)" : "NQ futures") + '</small><b>' + last.toFixed(2) + '</b></div><div><small>Yday POC</small><b>' + P.poc.toFixed(2) + '</b></div><div><small>Value area</small><b>' + P.val.toFixed(2) + ' – ' + P.vah.toFixed(2) + '</b></div><div><small>Nearest LVN above</small><b>' + (above ? above.toFixed(2) : "–") + '</b></div><div><small>Nearest LVN below</small><b>' + (below ? below.toFixed(2) : "–") + '</b></div></div><div class="gx-light ' + L[0] + '"><i>' + L[1] + '</i><span>' + L[2] + '</span></div>';
      if (msg) msg.textContent = "✓ Updated " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + (a.sym === "QQQ" ? " · futures data wasn't available, using QQQ" : "");
      G.learn("fmap", 15, "read the live map");
    });
  }

  var P = X.make({
    id: "fabio", key: "ss-guru-fabio-v1", name: "Fabio Valentini", color: "#7c3aed",
    eye: "Gurus · Order-flow scalping",
    sub: "An Italian scalper who trades Nasdaq futures (NQ), known for top finishes in the Robbins World Cup trading championship. He reads the auction: <b>is the market balanced or trending, is price at a level that matters, and are big players hitting the market right now?</b> Tiny risk, many trades, compounding.",
    heroBg: "radial-gradient(1000px 300px at 0% 0%,#8b5cf655,transparent),radial-gradient(800px 300px at 100% 100%,#f59e0b33,transparent),linear-gradient(135deg,#1a0b33,#26104a 55%,#141026)",
    nameGrad: "linear-gradient(90deg,#c4b5fd,#fde047)", flipBg: "linear-gradient(135deg,#7c3aed,#4338ca)",
    levels: [[0, "Rookie", "🌱"], [80, "Auction Reader", "⚖️"], [200, "Profile Pro", "📊"], [400, "Flow Hunter", "🔥"], [700, "World Cup Mindset", "🏆"]],
    start: {
      title: "The big idea 💡", lead: "The market is an <b>auction</b>. Most of the time it's <b>balanced</b>, going sideways around a fair price. Sometimes it gets pushed out of balance and <b>trends</b> to find a new fair price. Fabio maps where volume traded (the <b>volume profile</b>) and only clicks when he sees <b>big aggressive orders</b> at a level that matters. Small risk, many trades.",
      pathTitle: "His 5-step trade",
      path: [["1", "Market state", "Balanced or imbalanced?", "model"], ["2", "Location", "At an LVN or the POC?", "lab"], ["3", "Aggression", "Big orders hitting now?", "model"], ["4", "Tiny stop", "1–2 ticks past the big print", "rules"], ["5", "Target the POC", "Take it all off there", "setups"]],
      facts: [["📈", "Trades NQ futures", "Nasdaq-100 futures.", "Futures trade nearly 24 hours with deep liquidity, and you can see order flow (every aggressive order)."], ["⚖️", "Balance vs imbalance", "Step one, every time.", "Balance = fade the edges back to the middle. Imbalance = join the trend on a pullback."], ["📊", "Volume profile", "His map of the day.", "POC (most volume) acts like a magnet. LVNs (thin volume) are where price moves fast or reacts."], ["🔥", "No aggression, no trade", "His hard rule.", "He needs to see big market orders at his level. Otherwise it's just a guess."], ["🤏", "0.25–0.5% risk", "Per trade.", "Tiny losses let him take hundreds of trades without one ever hurting him."], ["🏆", "Robbins World Cup", "Real-money contest.", "Public, audited results with real money are rare. That's why traders study him."]],
      plan: [["model", "🧭", "Learn the 3 steps", "State, location, aggression"], ["lab", "🧪", "Build a profile", "Watch POC & LVNs form"], ["setups", "🎯", "Two models", "Trend & mean reversion"], ["quiz", "🎮", "Trade or wait?", "Test your eye"], ["map", "🗺️", "Live NQ map", "Today's real levels"]]
    },
    setupsTitle: "His two models 🎯", setupsLead: "Same three steps, two situations. Tap ▶ to replay, then tap each step.",
    setups: [
      { id: "trend", emo: "🚀", name: "Trend model (imbalance)", one: "The market breaks out of balance. Join it on a pullback into the thin spot (LVN) when big orders show up.", chart: trendChart,
        steps: ["<b>State:</b> price displaces out of balance with momentum (imbalance).", "<b>Location:</b> the fast move leaves an <b>LVN</b> (thin volume). Set an alert just before it.", "<b>Aggression:</b> when price pulls back into the LVN, wait for big orders in the trend direction.", "Enter. Stop just past the aggressive print, plus 1–2 ticks.", "If cumulative delta pushes hard your way, move the stop to break-even early.", "Target: the previous balance's <b>POC</b>. Take the full position off there.", "Best in the New York session. Avoid the London open for this one."],
        warn: ["No big orders show up at the LVN.", "It's the London open.", "Price is between levels (no location)."] },
      { id: "mr", emo: "🪤", name: "Mean-reversion model (balance)", one: "Price tries to break out of balance, fails, and snaps back inside. Ride it back to the middle.", chart: mrChart,
        steps: ["<b>State:</b> the market is balanced (rotating). Yesterday's profile is the reference.", "A breakout beyond value <b>fails</b> and price reclaims back inside.", "<b>Location:</b> wait for a pullback into the LVN of the reclaim leg.", "<b>Aggression:</b> big orders pushing back toward the middle.", "Stop just past the aggressive print (1–2 ticks). Never widen it.", "Target: the balance <b>POC</b>. Don't get greedy for the far side of the range.", "Fits London or slow, compressed sessions."],
        warn: ["The breakout is holding (that's imbalance, not a failure).", "No clear reclaim back inside value."] }
    ],
    rulesTitle: "His golden rules 🛡️",
    rules: [["🧭", "State → Location → Aggression", "All three must line up. Miss one, no trade."], ["🔥", "No aggression, no trade", "He needs to SEE big buyers or sellers hitting the market at his level."], ["🤏", "Tiny risk", "0.25%–0.5% of the account per trade."], ["📏", "Stop beyond the aggressive print", "1–2 ticks past the big order that triggered the trade. Never widen it."], ["🛟", "Break-even early", "If cumulative delta shows strong pressure his way, he moves the stop to break-even fast."], ["🎯", "Target the POC", "Take the full position off at the balance's point of control. Trail only on rare big trend days."], ["⏰", "Session matters", "Trend model in the New York session; avoid the London open for it. Mean reversion fits London or slow days."], ["🔔", "Alerts, not blind limits", "Set alerts just before the LVN and wait to see aggression, instead of resting orders blindly."], ["📈", "Many small trades", "Reward-to-risk around 1:2.5 to 1:5, repeated hundreds of times, compounds."]],
    calc: {
      title: "Futures position sizer 🧮", lead: "Futures are sized in <b>contracts</b>. One NQ point = <b>$20</b> per contract. One micro (MNQ) point = <b>$2</b>. A tick is 0.25 points.",
      fields: [["acct", "Account size ($)", 50000], ["rp", "Risk per trade (%)", .5], ["ct", "Contract", "mnq", [["mnq", "MNQ micro ($2 / point)"], ["nq", "NQ full ($20 / point)"]]], ["pts", "Stop distance (points)", 8], ["rr", "Reward-to-risk target", 2.5]],
      run: function (G) {
        var o = G.q(".gu-calcout"); if (!o) return; var A = G.cv("acct"), rp = G.cv("rp"), ct = G.cv("ct"), pts = G.cv("pts"), rr = G.cv("rr"); G.save();
        if (!(A > 0 && rp > 0 && pts > 0 && rr > 0)) { o.innerHTML = '<p class="gu-warn">Fill in every box with a number above zero.</p>'; return; }
        var pv = ct === "nq" ? 20 : 2, dol = A * rp / 100, per = pts * pv, n = Math.floor(dol / per), ticks = Math.round(pts / .25);
        o.innerHTML = '<div class="gu-stats"><div><small>Contracts</small><b>' + n + '</b><em>' + (ct === "nq" ? "NQ" : "MNQ") + '</em></div><div><small>Risk per contract</small><b>' + money(per) + '</b><em>' + pts + ' pts = ' + ticks + ' ticks</em></div><div><small>Total risk</small><b>' + money(n * per) + '</b><em>budget ' + money(dol) + '</em></div><div><small>Target</small><b>' + (pts * rr).toFixed(2) + ' pts</b><em>+' + money(n * per * rr) + '</em></div></div>' +
          (n < 1 ? '<p class="gu-warn">🚨 Even 1 contract risks more than your budget. Use the micro (MNQ), tighten the stop, or skip the trade.</p>' : '<p class="gu-ok">🟢 A stop-out costs ' + money(n * per) + ' (' + (n * per / A * 100).toFixed(2) + '% of the account). Very Fabio.</p>');
      }
    },
    rulesExtra: simCard, rulesAfter: simRun,
    quizTitle: "Trade or wait? 🎮", quizModes: [["trade", "🚦 Trade or wait?"], ["state", "⚖️ Balance or imbalance?"], ["rules", "🧠 Rules"]],
    quizGen: { trade: tradeQ, state: stateQ },
    mcq: [["His 3 steps, in order:", ["Market state → Location → Aggression", "Aggression → News → Hope", "RSI → MACD → Luck", "Location → Nothing → Click"], 0, "State, then location, then aggression."], ["What is 'balance'?", ["Price rotating around a fair value", "A trend day", "A gap", "A trading halt"], 0, "Sideways rotation around fair value."], ["An LVN (low volume node) is…", ["A price where little traded, so price moves through it fast or reacts there", "The busiest price of the day", "The opening price", "A news event"], 0, "Thin spots on the profile."], ["POC stands for…", ["Point of Control: the price with the most volume", "Price of Close", "Profit on Cash", "Point of Contact"], 0, "The volume magnet of the session."], ["If there's no aggression at his level…", ["He trades anyway", "No trade", "He doubles size", "He flips short"], 1, "No aggression = no trade."], ["How much does he risk per trade?", ["0.25–0.5% of the account", "10%", "50%", "All in"], 0, "Tiny risk so he can take many trades."], ["Where does his stop go?", ["1–2 ticks beyond the aggressive print", "10% away", "No stop", "At the open"], 0, "Just past the big order that triggered the trade."], ["Where does he take profit?", ["At the balance POC", "Never", "Wherever it feels right", "At the open"], 0, "The POC, full position. Trailing only on rare big trend days."], ["When does he use the trend model?", ["New York session (avoid the London open)", "London open only", "Overnight only", "Never"], 0, "NY session for trend trades."], ["What does he trade?", ["Nasdaq futures (NQ)", "Penny stocks", "Bonds", "Only options"], 0, "NQ futures."], ["His typical reward-to-risk is about…", ["1:2.5 to 1:5", "1:0.5", "1:1", "100:1"], 0, "Around 2.5 to 5 times the risk."], ["If cumulative delta pushes hard in his favor…", ["Move the stop to break-even early", "Widen the stop", "Add 5× size", "Close everything"], 0, "Protect the trade fast."]],
    scan: { title: "", lead: "", filters: [["all", "", function () { return true; }]], cols: [], analyze: function () { return null; }, summary: function () { return ""; }, sort: function () { return 0; }, detail: function () { return {}; } },
    tabs: [["start", "🏁", "Start", "start"], ["model", "🧭", "3-Step Model", pModel, modelDraw], ["lab", "🧪", "Profile Lab", pLab, function (G) { labDraw(G); }], ["setups", "🎯", "Two Models", "setups"], ["rules", "🛡️", "Rules & Risk", "rules"], ["quiz", "🎮", "Quiz", "quiz"], ["map", "🗺️", "Live NQ Map", pMap, function (G) { if (MAP) drawK(G.q("[data-fmapc]"), MAP.K, MAP.o); }]],
    click: function (t, G) {
      var el;
      if ((el = t.closest("[data-ftri]"))) { var on = G.S.tri = G.S.tri || {}; on[el.dataset.ftri] = !on[el.dataset.ftri]; el.classList.toggle("on", !!on[el.dataset.ftri]); G.save(); modelDraw(G); if (on.state && on.loc && on.agg) G.learn("tri", 10, "all 3 steps"); return; }
      if ((el = t.closest("[data-fday]"))) { G.S.fday = el.dataset.fday; G.save(); G.qa("[data-fday]").forEach(function (b) { b.classList.toggle("on", b === el); }); labDraw(G); return; }
      if (t.closest("[data-fplay]")) { G.stop(); var v = 15, sl = G.q("[data-ftime]"), tm = setInterval(function () { v += 1; if (sl) sl.value = v; var b = G.q("[data-fto]"); if (b) b.textContent = v + "%"; labDraw(G, v); if (v >= 100) { clearInterval(tm); G.S.ftime = 100; G.save(); } }, 45); G.T.anim.push(tm); return; }
      if (t.closest("[data-froll]")) return simRun(G);
      if (t.closest("[data-fmap]")) return mapLoad(G);
    },
    input: function (t, G) {
      if (t.hasAttribute("data-ftime")) { G.S.ftime = +t.value; G.save(); var b = G.q("[data-fto]"); if (b) b.textContent = t.value + "%"; labDraw(G); }
      if (t.dataset.fs) simRun(G);
    }
  });
  window.GuruFabio = { mount: P.mount, _day: day };
})();
