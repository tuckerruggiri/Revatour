/* Strategies page + revamped Practice charts.
   window.Strategies.mount(el)          → Strategies hub: Library (every strategy), Ideas (add your own, build with AI)
   window.Strategies.mountPractice(el)  → Practice charts: Replay Trainer game + the original 4-chart explorer
   Each strategy opens to: 🎬 Watch it · 📋 Breakdown · 🎚️ Adjust · 🎮 Practice · 📜 Script.
   Examples come from the made-up practice stocks (practice-data.js). VMC Cipher B is a real JavaScript port of the
   thinkorswim study, so its signals are computed live (on fake charts or real tickers). Saved in this browser + account. */
(function () {
  "use strict";
  var X = window.GuruKit, PD = window.PracticeData, KEY = "ss-strat-v1";
  var S = load();
  function load() { var d = { tab: "lib", sel: null, sub: "watch", custom: [], stats: {}, best: 0, mg: { t1: .7, t2: 1.8, s1: 70, s2: 15, c: .02, be: true, trail: true, acct: 25000 }, cb: {}, ts: 0 }; try { return Object.assign(d, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return d; } }
  function save() { S.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready()) window.StockPrefs.set("strategies", S); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^### (.*)$/gm, "<h4>$1</h4>").replace(/^## (.*)$/gm, "<h3>$1</h3>").replace(/^\s*[-•] (.*)$/gm, "<li>$1</li>").replace(/\n{2,}/g, "<br><br>").replace(/\n/g, "<br>"); }
  function toast(t) { if (X) X.toast(t); }
  function f2(x) { return x == null || isNaN(x) ? "–" : (+x).toFixed(2); }
  function rr(x) { return (x >= 0 ? "+" : "") + x.toFixed(2) + "R"; }
  function ai(prompt, onText) {
    if (!window.claude || !window.claude.use) return Promise.reject(new Error("the AI isn't ready yet. Click the browser's refresh button (the circular arrow at the top left) and try again."));
    return window.claude.use("sample").then(function (sample) { return sample(prompt, { cache: false, modelTier: "default", onText: function (x) { onText && onText(x.text); } }); })
      .catch(function (e) { var w = (e && e.why) || ""; throw new Error(/log in/.test(w) ? "you're not logged in. Log out, log back in, then try again." : (e && e.message) || "the AI didn't answer. Try again in a minute."); });
  }

  var GRN = "#16a34a", RED = "#ef4444", GOLD = "#f59e0b", BLU = "#2563eb", PUR = "#a855f7", LIME = "#22c55e", PINK = "#ec4899";
  var MG_TXT = "Entry 2 cents past the trigger candle on the next candle. Stop 2 cents past the other end of the trigger. R = the trigger candle's range. T1 0.7R (sell 70%, stop to breakeven), T2 1.8R (sell 15%), last 15% trails the previous candle's close.";

  /* ================= the strategies ================= */
  var BUILT = [
    { id: "sl1l", code: "SL-1-RV 2' (L)", name: "Turn & trigger long", dir: "L", tf: "2 min", emo: "🟢", ex: "SL-1-RV 2' (L)", script: null,
      sum: "After a stock keeps making lower lows, a candle finally breaks a high (the turn). Wait for a red candle, then a small trigger candle with a higher low. Go long when the next candle breaks the trigger high.",
      steps: ["A red candle makes the low.", "A green candle breaks its high: NEW HIGH (the turn). The turn candle can't be the trigger.", "A red candle comes after the turn (it can be the trigger itself).", "TRIGGER: a hammer, doji or inside bar with a higher low, at least $0.10 tall. Never an inverted hammer.", "ENTRY: the next candle breaks the trigger high (+2 cents)."],
      filters: ["Longs only below VWAP, with at least 2.5 average 2-min candles of room up to VWAP.", "No trade within about 1R of VWAP.", "Gappers above $10, 2.5%+ gap, 300K+ average volume."],
      avoid: ["Never long when the stock is very extended above VWAP and making lower highs.", "After a long, no new long on that stock until price trades back below that long's trigger candle.", "No inverted-hammer triggers for longs."],
      quiz: [["Which candle can NOT be the trigger?", ["The turn (new-high) candle", "The red candle after the turn", "An inside bar after the red candle", "A doji with a higher low"], 0, "The turn candle starts the setup; it can never be the trigger."], ["Minimum trigger size?", ["$0.05", "$0.09", "$0.10 high to low", "$1.00"], 2, "Every trigger candle must be at least $0.10 tall, never $0.09."], ["Where do longs happen?", ["Only above VWAP", "Only below VWAP with room up to it", "Anywhere", "Only at VWAP"], 1, "Longs only below VWAP, with at least 2.5 average candles of room up to VWAP."], ["Which trigger is NOT allowed for a long?", ["Hammer", "Doji", "Inside bar", "Inverted hammer"], 3, "Never enter long on or above an inverted hammer."]] },
    { id: "sl1s", code: "SL-1-RV 2' (S)", name: "Turn & trigger short", dir: "S", tf: "2 min", emo: "🔴", ex: "SL-1-RV 2' (S)",
      sum: "After candles keep breaking each other's highs, the first new low is the turn. Wait for a green candle, then a small trigger candle. Short when the next candle breaks the trigger low.",
      steps: ["Candles keep breaking each other's highs (that's the high).", "First NEW LOW after that run (the turn). Its high can't be above the high of the candle it broke.", "A green candle comes after the new low.", "TRIGGER: inverted hammer, doji or inside bar (green or red), never the turn candle, at least $0.10 tall. Never a normal hammer.", "ENTRY: the next candle breaks the trigger low (−2 cents)."],
      filters: ["Shorts only when price is above VWAP.", "No trade within about 1R of VWAP.", "Some of the best shorts happen far above VWAP."],
      avoid: ["After a short, never short again until price trades back above that short's trigger candle.", "Never short under a normal hammer.", "Note: your bot now runs long-only; this is for manual trading."],
      quiz: [["What starts the short setup?", ["First new low after a run of higher highs", "Any red candle", "A gap down", "Touching VWAP"], 0, "The turn is the first new low after candles kept breaking each other's highs."], ["What comes after the new low?", ["A green candle", "Two red candles", "A gap", "Nothing"], 0, "After the new low, look for a green candle, then the trigger."], ["When can you short this stock again?", ["Right away", "After price trades back above the last short's trigger candle", "Next day only", "Never"], 1, "Re-shorting after the move already happened is dangerous."]] },
    { id: "fp9a", code: "FP9-A", name: "First pullback holds the 9 EMA", dir: "L", tf: "2 min", emo: "📈", ex: "FP9-A",
      sum: "A strong gapper pulls back for the first time and holds the 9 EMA. A small candle at the EMA is the trigger; long when the next candle breaks its high.",
      steps: ["Stock is trending up after the open.", "First pullback touches the 9 EMA and holds.", "Small candle at the 9 EMA = TRIGGER.", "ENTRY: next candle breaks the trigger high (+2 cents)."], filters: ["Gappers above $10 with a real catalyst.", "Prefer the FIRST pullback of the day."], avoid: ["Third or fourth pullbacks (weaker).", "Big candle closing below the 9 EMA."],
      quiz: [["What does the 'A' in FP9-A mean here?", ["Pullback holds the 9 EMA", "Pullback holds VWAP", "Short version", "Afternoon"], 0, "FP9-A = first pullback holds the 9 EMA."]] },
    { id: "fp9v", code: "FP9-V", name: "Pullback holds VWAP", dir: "L", tf: "2 min", emo: "🟣", ex: "FP9-V",
      sum: "A deeper pullback slices through the 9 EMA but holds VWAP. Small candle at VWAP is the trigger; long when the next candle breaks its high.",
      steps: ["Stock is trending up.", "Pullback comes down to VWAP and holds.", "Small candle at VWAP = TRIGGER.", "ENTRY: next candle breaks the trigger high (+2 cents)."], filters: ["VWAP must hold on a closing basis."], avoid: ["Price closes and stays below VWAP."],
      quiz: [["FP9-V uses which line as support?", ["9 EMA", "VWAP", "200 MA", "Prior close"], 1, "V = VWAP."]] },
    { id: "fp9s", code: "FP9-S", name: "First bounce fails at the 9 EMA", dir: "S", tf: "2 min", emo: "📉", ex: "FP9-S",
      sum: "The short version: a fading stock bounces into the 9 EMA and fails. Small candle at the EMA is the trigger; short when the next candle breaks its low.",
      steps: ["Stock is trending down.", "First bounce reaches the 9 EMA and fails.", "Small candle at the EMA = TRIGGER.", "ENTRY: next candle breaks the trigger low (−2 cents)."], filters: ["First bounce of the day is best."], avoid: ["Bounce closes strongly above the 9 EMA."],
      quiz: [["FP9-S is…", ["A long at VWAP", "A short when the first bounce fails at the 9 EMA", "A 15-minute setup", "An options trade"], 1, "S = short."]] },
    { id: "sl15", code: "SL-15 (IB)", name: "Inside bar on the 200 MA", dir: "L", tf: "15 min", emo: "🧱", ex: "SL-15 (IB)",
      sum: "On the 15-minute chart, a gapper pulls back into the 200 MA. A small inside bar holds the 200 MA with room up to VWAP. Long above the inside bar's high.",
      steps: ["Stock gapped up, then pulls back into the 200 MA.", "Small inside bar sits on the 200 MA and holds it = TRIGGER.", "ENTRY: next candle breaks the inside-bar high. Stop under its low.", "VWAP is 2R+ above (room to run)."], filters: ["15-minute chart only.", "Needs 2R+ of room up to VWAP."], avoid: ["Inside bar closes below the 200 MA."],
      quiz: [["SL-15 (IB) trigger is…", ["An inside bar holding the 200 MA", "A gap", "A doji at VWAP", "A red candle"], 0, "IB = inside bar, on the 200 MA."]] },
    { id: "mes", code: "MES 9:30", name: "Futures open: 9:29 body lines", dir: "L/S", tf: "1 min /MES", emo: "⏰", demo: "mes",
      sum: "On the 1-minute /MES chart, mark the open and close (the body) of the 9:29 candle and stretch both lines to 10:00. Trade the continuation of the opening move, then the snap back to the pre-open price.",
      steps: ["At 9:29, mark the 9:29 candle's OPEN and CLOSE.", "Project both lines across the chart until 10:00.", "Trade #1: continuation of the opening move.", "Trade #2: reversion back to the pre-open price (the lines)."], filters: ["1-minute /MES chart, 9:30–10:00 only."], avoid: ["Chasing after 10:00 when the lines expire."],
      quiz: [["Which candle do you mark?", ["9:30", "9:29", "9:45", "The prior day's close"], 1, "Mark the body of the 9:29 candle."], ["Until when do the lines matter?", ["9:35", "10:00", "Noon", "All day"], 1, "Project them until 10:00."]] },
    { id: "cipher", code: "VMC Cipher B", name: "WaveTrend + divergences", dir: "L/S", tf: "5 min and up", emo: "🌊", demo: "cipher", script: "cipherb",
      sum: "A lower study (port of VuManChu Cipher B). Read it strongest signal first: GOLD dot, then lime/pink divergence dots, then big green/red dots, then small dots. Use it as CONFIRMATION of setups you already see on price, VWAP and volume.",
      steps: ["🟡 GOLD dot = best buy: price made a new low, the wave made a higher low, the earlier low was deeply oversold and RSI was under 30. Selling is running out.", "🟢 Lime dot = bullish divergence (wave turning up while price still falls). 🩷 Pink = bearish divergence (price new high, wave doesn't): watch for a top.", "🟢/🔴 Big dots = the two blue lines crossed while oversold (green) or overbought (red). Common: a heads-up, not an entry.", "• Small dots = any cross of the two lines. Mostly noise."],
      layers: [["🟩🟥", "Money flow cloud", "Green = buyers in control, red = sellers. A buy dot with the cloud turning green beats one in deep red."], ["🟨", "Yellow area", "The wave's momentum. Flipping from below zero to above = momentum turned up."], ["🟧🟪", "Stoch RSI lines", "Curling up from the bottom backs up a buy signal."]],
      filters: ["Look for signals that AGREE: gold/lime dot + money flow turning green + Stoch RSI curling up = high-quality long.", "Pink dot + red cloud at a top = short or exit warning.", "Check the timeframe: divergences on a 1-minute chart are much noisier than on 5, 15-minute or daily."],
      avoid: ["Don't use it as a standalone system: confirm entries you already see on price, VWAP and volume.", "Don't chase small dots."],
      quiz: [["Strongest buy signal?", ["Small green dot", "Big green dot", "Gold dot", "Yellow area"], 2, "Gold = bull divergence + deep oversold + RSI under 30."], ["A pink dot means…", ["Price new high, wave lower high: watch for a top", "Buy now", "Money flow green", "Nothing"], 0, "Bearish divergence."], ["Big green dots are…", ["Entries by themselves", "A heads-up: lines crossed while oversold", "Gold signals", "Volume spikes"], 1, "They show up often; treat them as a heads-up."], ["Green cloud means…", ["Sellers in control", "Buyers in control (money flow)", "Overbought", "Divergence"], 1, "Money flow above zero = buying."], ["Where are divergences noisiest?", ["Daily", "15-minute", "1-minute", "Weekly"], 2, "The original was tuned for higher timeframes."], ["Best way to use Cipher B?", ["Standalone system", "Confirmation of setups on price, VWAP, volume", "Ignore it", "Only on weekends"], 1, "Confirmation, not your setup."]] }
  ];
  function all() { return BUILT.concat((S.custom || []).map(function (c) { return Object.assign({ custom: true, emo: "💡" }, c); })); }
  function byId(id) { return all().filter(function (s) { return s.id === id; })[0]; }

  /* ================= examples from practice data ================= */
  var EXC = {};
  function examples(st) {
    if (!PD || !st.ex) return [];
    if (EXC[st.id]) return EXC[st.id];
    var out = [];
    PD.STOCKS.forEach(function (stk, si) { PD.get(si).S.forEach(function (s) { if ((s.label || s.name) === st.ex) out.push({ si: si, s: s }); }); });
    return (EXC[st.id] = out);
  }
  function exWindow(st, e) { // 2-min (or 15-min) bars around the setup, with 9 EMA / VWAP / 200 MA arrays
    var d = PD.get(e.si), s = e.s, tf15 = st.tf === "15 min";
    if (tf15) {
      var B = PD.agg(d.M, 15), map = function (i2) { return Math.floor(i2 * 2 / 15); }, day = Math.floor(s.trig / 195), a = day * 26, b = Math.min(B.length - 1, a + 25);
      var K = B.slice(a, b + 1), V = [], MA = []; K.forEach(function (_, k) { var i2 = Math.min(974, Math.floor(((a + k + 1) * 15 - 1) / 2)); V.push(d.V[i2]); MA.push(d.MA[i2]); });
      return { K: K, a: a, lines: [[V, "#a855f7", "VWAP"], [MA, "#f59e0b", "200 MA"]], idx: function (i2) { return map(i2) - a; }, s: s, sym: d.sym };
    }
    var day0 = Math.floor(s.trig / 195) * 195, a2 = Math.max(day0, s.span[0] - 28), b2 = Math.min(day0 + 194, (s.end || s.span[1]) + 16);
    return { K: d.C.slice(a2, b2 + 1), a: a2, lines: [[d.E.slice(a2, b2 + 1), "#0ea5e9", "9 EMA"], [d.V.slice(a2, b2 + 1), "#a855f7", "VWAP"]], idx: function (i2) { return i2 - a2; }, s: s, sym: d.sym };
  }
  function plan(w, mg) { // entry, stop, targets from the trigger candle with the user's settings
    var s = w.s, t = w.K[w.idx(s.trig)], L = s.s > 0, rg = t.h - t.l, c = mg.c;
    var en = L ? t.h + c : t.l - c, sp = L ? t.l - c : t.h + c, base = L ? t.h : t.l, dir = L ? 1 : -1;
    return { L: L, dir: dir, en: en, sp: sp, rg: rg, risk: Math.abs(en - sp), t1: base + dir * rg * mg.t1, t2: base + dir * rg * mg.t2 };
  }
  function sim(w, mg) { // walk forward bar by bar: conservative (stop checked before targets inside a bar)
    var s = w.s, p = plan(w, mg), K = w.K, i = w.idx(s.trig) + 1, left = 1, pnl = 0, stop = p.sp, h1 = false, h2 = false, exitI = null, ev = [];
    if (!K[i]) return null;
    var filled = p.L ? K[i].h >= p.en : K[i].l <= p.en; if (!filled) return { pnl: 0, nofill: true, p: p, ev: [] };
    for (var j = i; j < K.length; j++) {
      var k = K[j], hitStop = p.L ? k.l <= stop : k.h >= stop;
      if (hitStop) { pnl += left * (stop - p.en) * p.dir; ev.push([j, stop === p.sp ? "Stop" : stop === p.en ? "Breakeven" : "Trail exit", stop]); left = 0; exitI = j; break; }
      if (!h1 && (p.L ? k.h >= p.t1 : k.l <= p.t1)) { var q = mg.s1 / 100; pnl += q * (p.t1 - p.en) * p.dir; left -= q; h1 = true; ev.push([j, "T1", p.t1]); if (mg.be) stop = p.en; }
      if (h1 && !h2 && (p.L ? k.h >= p.t2 : k.l <= p.t2)) { var q2 = Math.min(left, mg.s2 / 100); pnl += q2 * (p.t2 - p.en) * p.dir; left -= q2; h2 = true; ev.push([j, "T2", p.t2]); }
      if (h2 && mg.trail && left > 0) stop = p.L ? Math.max(stop, k.c) : Math.min(stop, k.c);
      if (left <= 1e-9) { exitI = j; break; }
    }
    if (left > 0) { var last = K[K.length - 1]; pnl += left * (last.c - p.en) * p.dir; ev.push([K.length - 1, "End of window", last.c]); exitI = K.length - 1; }
    return { pnl: pnl / p.risk, p: p, ev: ev, exitI: exitI };
  }

  /* ================= VMC Cipher B (JS port of the thinkorswim study) ================= */
  var CBD = { ch: 9, avg: 12, ma: 3, ob: 53, os: -53, os3: -75, divOB: 45, divOS: -65, mfP: 60, hidden: false };
  function cbCfg() { return Object.assign({}, CBD, S.cb || {}); }
  function emaA(a, n) { var k = 2 / (n + 1), o = [], p = null; for (var i = 0; i < a.length; i++) { var v = a[i]; if (v == null || isNaN(v)) { o.push(p); continue; } p = p == null ? v : p + k * (v - p); o.push(p); } return o; }
  function smaA(a, n) { var o = [], s = 0, c = 0, q = []; for (var i = 0; i < a.length; i++) { var v = a[i]; q.push(v); if (v != null) { s += v; c++; } if (q.length > n) { var r = q.shift(); if (r != null) { s -= r; c--; } } o.push(c === n ? s / n : null); } return o; }
  function wild(a, n) { var o = [], p = null; for (var i = 0; i < a.length; i++) { p = p == null ? a[i] : p + (a[i] - p) / n; o.push(p); } return o; }
  function rsiA(src, n) { var ch = src.map(function (v, i) { return i ? v - src[i - 1] : 0; }), up = wild(ch.map(function (x) { return Math.max(x, 0); }), n), dn = wild(ch.map(function (x) { return Math.max(-x, 0); }), n); return up.map(function (u, i) { var d = dn[i]; return d === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / d); }); }
  function cipher(K, cf) {
    var ap = K.map(function (k) { return (k.h + k.l + k.c) / 3; }), esa = emaA(ap, cf.ch), de = emaA(ap.map(function (v, i) { return Math.abs(v - esa[i]); }), cf.ch);
    var ci = ap.map(function (v, i) { return de[i] === 0 ? 0 : (v - esa[i]) / (0.015 * de[i]); }), wt1 = emaA(ci, cf.avg), wt2 = smaA(wt1, cf.ma), vw = wt1.map(function (v, i) { return wt2[i] == null ? null : v - wt2[i]; });
    var mf = smaA(K.map(function (k) { var r = k.h - k.l; return r === 0 ? 0 : (k.c - k.o) / r * 150; }), cf.mfP).map(function (v) { return v == null ? null : v - 2.5; });
    var rsi = rsiA(K.map(function (k) { return k.c; }), 14), rs = rsiA(K.map(function (k) { return Math.log(k.c); }), 14), raw = rs.map(function (v, i) { if (i < 13) return null; var w = rs.slice(i - 13, i + 1), hi = Math.max.apply(null, w), lo = Math.min.apply(null, w); return hi - lo === 0 ? 0 : 100 * (v - lo) / (hi - lo); });
    var sk = smaA(raw, 3), sd = smaA(sk, 3), sig = [];
    var lt = null, lth = null, lb = null, lbl = null, rsiAtBot = null;
    for (var i = 1; i < K.length; i++) {
      var a = wt1[i], b = wt2[i], pa = wt1[i - 1], pb = wt2[i - 1];
      if (b != null && pb != null) { var up = pa <= pb && a > b, dn = pa >= pb && a < b; if (up) sig.push({ i: i, t: b <= cf.os ? "buy" : "up", v: b }); if (dn) sig.push({ i: i, t: b >= cf.ob ? "sell" : "dn", v: b }); }
      if (i >= 4 && wt2[i - 4] != null) {
        var s0 = wt2[i], s1 = wt2[i - 1], s2 = wt2[i - 2], s3 = wt2[i - 3], s4 = wt2[i - 4];
        var fTop = s4 < s2 && s3 < s2 && s2 > s1 && s2 > s0 && s2 >= cf.divOB, fBot = s4 > s2 && s3 > s2 && s2 < s1 && s2 < s0 && s2 <= cf.divOS;
        if (fTop) { if (lt != null && K[i - 2].h > lth && s2 < lt) sig.push({ i: i - 2, ci: i, t: "bear", v: s2 }); else if (cf.hidden && lt != null && K[i - 2].h < lth && s2 > lt) sig.push({ i: i - 2, ci: i, t: "hbear", v: s2 }); lt = s2; lth = K[i - 2].h; }
        if (fBot) {
          var bull = lb != null && K[i - 2].l < lbl && s2 > lb;
          if (bull) { var gold = lb <= cf.os3 && s0 > cf.os3 && lb - s0 <= -5 && rsiAtBot != null && rsiAtBot < 30; sig.push({ i: i - 2, ci: i, t: gold ? "gold" : "bull", v: s2 }); }
          else if (cf.hidden && lb != null && K[i - 2].l > lbl && s2 < lb) sig.push({ i: i - 2, ci: i, t: "hbull", v: s2 });
          lb = s2; lbl = K[i - 2].l; rsiAtBot = rsi[i - 2];
        }
      }
    }
    return { wt1: wt1, wt2: wt2, vw: vw, mf: mf, rsi: rsi, sk: sk, sd: sd, sig: sig };
  }
  var SIGC = { gold: [GOLD, "GOLD BUY", 5], bull: [LIME, "Bull div", 4], bear: [PINK, "Bear div", 4], buy: [GRN, "Buy dot", 3], sell: [RED, "Sell dot", 3], hbull: ["#86efac", "Hidden bull", 2], hbear: ["#f9a8d4", "Hidden bear", 2], up: ["#4ade80", "", 1], dn: ["#f87171", "", 1] };
  function cbDemo(seed) {
    var r = X.rng(seed), p = 50 + r() * 50, K = X.synth([[40, -7 - r() * 3, .006, 1.2], [14, 3 + r() * 2, .005, 1], [22, -3.5, .0035, .7], [55, 10 + r() * 4, .005, 1.1], [12, -2.5, .004, .9], [22, 3.2, .003, .7], [45, -7 - r() * 3, .006, 1.2], [20, 3, .005, 1]], seed, p);
    return K;
  }
  function drawCB(cv, K, C, o) {
    if (!cv) return; o = o || {}; var W = cv.parentElement.clientWidth || 600, H = o.h || 260, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var n = K.length, show = Math.min(n, o.show || n), s0 = n - show, cut = o.upto != null ? Math.min(n, o.upto) : n, padL = 6, padR = 64, cw = W - padL - padR, bw = cw / show, cf = cbCfg();
    var lo = -110, hi = 110, y = function (v) { return 8 + (hi - Math.max(lo, Math.min(hi, v))) / (hi - lo) * (H - 16); }, x = function (i) { return padL + (i - s0) * bw + bw / 2; };
    var mute = getComputedStyle(cv).getPropertyValue("--mute") || "#888";
    function area(arr, colUp, colDn, al) { for (var i = Math.max(s0, 1); i < cut; i++) { var v = arr[i]; if (v == null) continue; g.fillStyle = v >= 0 ? colUp : colDn; g.globalAlpha = al; var y0 = y(0), y1 = y(v); g.fillRect(x(i) - bw / 2, Math.min(y0, y1), bw + .5, Math.abs(y1 - y0)); } g.globalAlpha = 1; }
    function line(arr, col, w, from) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); var st = false; for (var i = s0; i < cut; i++) { var v = arr[i]; if (v == null) { st = false; continue; } if (!st) { g.moveTo(x(i), y(v)); st = true; } else g.lineTo(x(i), y(v)); } g.stroke(); }
    [[cf.ob, "OB"], [60, ""], [cf.os, "OS"], [-60, ""], [cf.os3, "OS3"], [0, "0"]].forEach(function (l) { g.strokeStyle = "#94a3b8"; g.globalAlpha = l[1] === "0" ? .7 : .45; g.setLineDash(l[1] === "0" ? [] : [4, 4]); g.beginPath(); g.moveTo(padL, y(l[0])); g.lineTo(W - padR, y(l[0])); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; if (l[1]) { g.fillStyle = "#94a3b8"; g.font = "700 10px sans-serif"; g.fillText(l[1] + " " + l[0], W - padR + 4, y(l[0]) + 3); } });
    if (o.layers !== false) {
      if (S.cbmf !== false) area(C.mf, "rgb(60,210,120)", "rgb(255,70,90)", .28);
      area(C.wt1, "rgb(73,148,236)", "rgb(73,148,236)", .45); area(C.wt2, "rgb(45,55,150)", "rgb(45,55,150)", .55);
      if (S.cbvw !== false) area(C.vw.map(function (v) { return v == null ? null : v * 2.5; }), "#facc15", "#facc15", .75);
      if (S.cbst !== false) { line(C.sk, "rgb(255,160,50)", 2); line(C.sd, "rgb(140,90,180)", 1.2); }
    }
    line(C.wt1, "rgb(120,180,255)", 1.4); line(C.wt2, "rgb(70,80,190)", 1.4);
    C.sig.forEach(function (s) { if (s.i < s0 || s.i >= cut || (o.only && o.only.indexOf(s.t) < 0)) return; var c = SIGC[s.t]; if (c[2] === 1 && S.cbsmall === false) return; var r = c[2] >= 4 ? 6.5 : c[2] === 3 ? 5 : c[2] === 2 ? 4 : 2.5; g.beginPath(); g.arc(x(s.i), y(s.v), r, 0, 6.3); g.fillStyle = c[0]; g.fill(); if (c[2] >= 3) { g.lineWidth = 1.5; g.strokeStyle = "#111"; g.stroke(); } });
    if (o.hover != null && o.hover >= s0 && o.hover < cut) { g.strokeStyle = "#94a3b8"; g.globalAlpha = .6; g.beginPath(); g.moveTo(x(o.hover), 0); g.lineTo(x(o.hover), H); g.stroke(); g.globalAlpha = 1; }
  }
  function cbPriceMarks(C, filt) { return C.sig.filter(function (s) { return SIGC[s.t][2] >= 4 && (!filt || filt.indexOf(s.t) > -1); }).map(function (s) { var c = SIGC[s.t], up = s.t === "gold" || s.t === "bull" || s.t === "buy" || s.t === "hbull"; return { i: s.i, txt: c[1], col: c[0], pos: up ? "below" : "above" }; }); }

  /* ================= MES 9:30 demo ================= */
  function mesDemo(seed) {
    var r = X.rng(seed), p = 5400 + Math.round(r() * 300), up = r() > .5 ? 1 : -1, K = X.synth([[9, .02 * up, .00025, .5], [1, .01 * up, .0002, .6]], seed, p);
    K = K.concat(X.synth([[1, .12 * up, .0006, 3.5], [7, .3 * up, .0005, 2.2], [3, -.05 * up, .0004, 1.4], [14, -.42 * up, .0005, 1.6], [6, .05 * up, .0003, 1]], seed + 7, K[K.length - 1].c));
    return { K: K, b929: K[9], pre: K[8].c, up: up };
  }

  /* ================= rendering: hub ================= */
  var host = null, T = { ex: 0, play: null, q: null, cbK: null, cbC: null, cbSym: null, cbSeed: 3, hov: null };
  function stopPlay() { if (T.play) { clearInterval(T.play); T.play = null; } }
  function mount(el) {
    host = el; addCss();
    if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready() && !mount.pulled) { mount.pulled = 1; window.StockPrefs.get("strategies").then(function (r) { if (r && r.ts > (S.ts || 0)) { S = Object.assign(S, r); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} paint(); } }); }
    if (!el._sgBound) { el._sgBound = 1; el.addEventListener("click", onClick); el.addEventListener("input", onInput); el.addEventListener("change", onChange); window.addEventListener("resize", function () { if (host && !host.hidden) redraw(); }); }
    paint();
  }
  function paint() {
    stopPlay(); if (!host) return; var st = S.sel && byId(S.sel);
    host.innerHTML = '<div class="sg"><header class="sg-hero"><div><p class="sg-eye">Strategies</p><h1>My trading playbook</h1><p>Every setup you trade, in one place: watch it play out, break it down, adjust the numbers, practice it, and grab the chart script.</p></div><div class="sg-hstats"><div><b>' + all().length + '</b><small>strategies</small></div><div><b>' + practicedPct() + '</b><small>practice accuracy</small></div><div><b>' + (S.best || 0) + '</b><small>best streak</small></div></div></header>' +
      '<nav class="sg-tabs">' + [["lib", "📚 Library"], ["ideas", "💡 Ideas"]].map(function (t) { return '<button data-sgt="' + t[0] + '" class="' + (S.tab === t[0] && !st ? "on" : "") + '">' + t[1] + '</button>'; }).join("") + '<button data-sgpr>🎮 Practice charts</button><button data-sgts>📜 Tradescripts</button></nav><div class="sg-body"></div></div>';
    var b = host.querySelector(".sg-body");
    if (st) return detail(b, st);
    if (S.tab === "ideas") return ideas(b);
    library(b);
  }
  function practicedPct() { var a = 0, b = 0; Object.keys(S.stats || {}).forEach(function (k) { a += S.stats[k].ok || 0; b += S.stats[k].n || 0; }); return b ? Math.round(a / b * 100) + "%" : "–"; }
  function library(b) {
    b.innerHTML = '<div class="sg-grid">' + all().map(function (s, k) {
      var n = examples(s).length, stt = S.stats[s.id] || {};
      return '<button class="sg-card" data-sgo="' + s.id + '" style="--d:' + k * 40 + 'ms"><div class="sg-ctop"><span class="sg-emo">' + s.emo + '</span><span class="sg-dir ' + (s.dir === "L" ? "l" : s.dir === "S" ? "s" : "b") + '">' + (s.dir === "L" ? "LONG" : s.dir === "S" ? "SHORT" : "BOTH") + '</span></div><b class="sg-code">' + esc(s.code) + '</b><span class="sg-name">' + esc(s.name) + '</span><canvas class="sg-spark" data-spark="' + s.id + '"></canvas><span class="sg-meta">⏱ ' + esc(s.tf) + (n ? ' · ' + n + ' examples' : s.demo ? ' · live demo' : s.custom ? ' · your idea' : '') + (stt.n ? ' · 🎯 ' + Math.round(stt.ok / stt.n * 100) + '%' : '') + '</span></button>';
    }).join("") + '<button class="sg-card sg-new" data-sgt="ideas"><span class="sg-emo">➕</span><b class="sg-code">Add a strategy</b><span class="sg-name">Describe it, let AI build the card, or send it to Claude</span></button></div>';
    all().forEach(function (s) { sparkFor(s, b.querySelector('[data-spark="' + s.id + '"]')); });
  }
  function sparkFor(s, cv) {
    if (!cv || !X) return; var K, o = { h: 70, vol: false, axis: false };
    if (s.demo === "cipher") K = cbDemo(3).slice(-70);
    else if (s.demo === "mes") K = mesDemo(5).K;
    else { var ex = examples(s)[0]; if (!ex) { K = X.synth([[30, s.dir === "S" ? -4 : 4, .01, 1]], s.code.length, 20); } else { var w = exWindow(s, ex); K = w.K; o.marks = [{ i: w.idx(ex.s.trig), col: s.dir === "S" ? RED : GRN }]; } }
    X.drawK(cv, K, o);
  }

  /* ----- strategy detail ----- */
  var SUBS = [["watch", "🎬 Watch it"], ["break", "📋 Breakdown"], ["adj", "🎚️ Adjust"], ["prac", "🎮 Practice"], ["script", "📜 Script"]];
  function detail(b, st) {
    var sub = S.sub || "watch";
    b.innerHTML = '<div class="sg-dh"><button class="sg-back" data-sgback>← All strategies</button><span class="sg-emo big">' + st.emo + '</span><div><h2>' + esc(st.code) + ' <small>' + esc(st.name) + '</small></h2><p class="sg-p">' + esc(st.sum) + '</p></div><div class="sg-chips"><span class="sg-dir ' + (st.dir === "L" ? "l" : st.dir === "S" ? "s" : "b") + '">' + (st.dir === "L" ? "LONG" : st.dir === "S" ? "SHORT" : "LONG & SHORT") + '</span><span class="sg-chip">⏱ ' + esc(st.tf) + '</span></div></div>' +
      '<nav class="sg-sub">' + SUBS.map(function (t) { return '<button data-sgs="' + t[0] + '" class="' + (sub === t[0] ? "on" : "") + '">' + t[1] + '</button>'; }).join("") + '</nav><div class="sg-sb"></div>';
    var sb = b.querySelector(".sg-sb");
    ({ watch: watch, break: breakdown, adj: adjust, prac: practice, script: scriptTab }[sub] || watch)(sb, st);
  }
  /* 🎬 Watch */
  function watch(sb, st) {
    if (st.demo === "cipher") return cbView(sb, st, "watch");
    if (st.demo === "mes") return mesView(sb, st);
    var exs = examples(st);
    if (!exs.length) { sb.innerHTML = '<div class="sg-box"><p>No practice example of this strategy is planted on the practice charts yet. Ask Claude: <i>"Plant ' + esc(st.code) + ' examples in my practice charts."</i></p>' + stepsHtml(st) + '</div>'; return; }
    T.ex = Math.min(T.ex, exs.length - 1);
    sb.innerHTML = '<div class="sg-box"><div class="sg-row"><span class="sg-lab">Example</span>' + exs.slice(0, 12).map(function (_, k) { return '<button class="sg-b' + (k === T.ex ? " on" : "") + '" data-sgex="' + k + '">' + (k + 1) + '</button>'; }).join("") + '<span class="sg-gap"></span><button class="sg-b pr" data-sgplay>▶ Play it</button><label class="sg-lab">Speed <input type="range" min="1" max="10" value="' + (S.spd || 5) + '" data-sgspd></label></div>' +
      '<div class="sg-two"><div><div class="sg-chart"><canvas data-sgc></canvas></div><p class="sg-note sg-out"></p></div><ol class="sg-steps">' + stepTexts(exs[T.ex].s).map(function (t, k) { return '<li data-sgst="' + k + '">' + esc(t) + '</li>'; }).join("") + '</ol></div></div>';
    drawEx(st, exs[T.ex], null, true);
  }
  function stepTexts(s) { return s.steps.map(function (x) { return x.t.replace(/^\d+\s+/, ""); }); }
  function drawEx(st, e, upto, final) {
    var w = exWindow(st, e), s = w.s, o = { h: 400, ma: w.lines, upto: upto }, mg = S.mg, res = sim(w, mg), marks = [];
    s.steps.forEach(function (x, k) { var i = w.idx(x.i); if (i >= 0 && i < w.K.length) marks.push({ i: i, txt: String(k + 1), col: x.trig ? GOLD : x.entry ? GRN : x.bad ? RED : BLU, pos: s.s > 0 ? "below" : "above" }); });
    o.marks = marks; o.zones = [{ a: w.idx(s.trig), b: w.idx(s.trig), col: GOLD, txt: "" }];
    if (final && res && !res.nofill) { var p = res.p; o.lines = [{ p: p.en, col: BLU, txt: "Entry" }, { p: p.sp, col: RED, txt: "Stop" }, { p: p.t1, col: GRN, txt: "T1 " + mg.t1 + "R" }, { p: p.t2, col: GRN, txt: "T2 " + mg.t2 + "R" }]; res.ev.forEach(function (v) { o.marks.push({ i: v[0], txt: v[1], col: /Stop/.test(v[1]) ? RED : /Trail|End|Break/.test(v[1]) ? PUR : GRN, pos: s.s > 0 ? "above" : "below" }); }); }
    X.drawK(host.querySelector("[data-sgc]"), w.K, o);
    var out = host.querySelector(".sg-out"); if (out) out.innerHTML = final ? (s.kind === "decoy" ? "🚫 " + esc(s.why || "Not a valid setup.") : res && !res.nofill ? "Result with your settings: <b class='" + (res.pnl >= 0 ? "sg-g" : "sg-r") + "'>" + rr(res.pnl) + "</b> · entry " + f2(res.p.en) + " · stop " + f2(res.p.sp) + " · " + w.sym + " (practice stock)" : "The next candle never broke the trigger: no entry.") : "Watching… candle " + upto + " of " + w.K.length;
    var cur = upto == null ? 99 : upto; host.querySelectorAll("[data-sgst]").forEach(function (li, k) { var i = w.idx(s.steps[k].i); li.classList.toggle("on", final || i < cur); });
  }
  function playEx() {
    var st = byId(S.sel), e = examples(st)[T.ex], w = exWindow(st, e), n = w.K.length, i = Math.max(4, w.idx(w.s.span[0]) - 6); stopPlay();
    T.play = setInterval(function () { i++; if (i >= n) { stopPlay(); drawEx(st, e, null, true); return; } drawEx(st, e, i, false); }, 520 - (S.spd || 5) * 45);
  }
  function stepsHtml(st) { return '<ol class="sg-steps static">' + st.steps.map(function (t) { return '<li class="on">' + esc(t) + '</li>'; }).join("") + '</ol>'; }

  /* 📋 Breakdown */
  function breakdown(sb, st) {
    var cards = st.steps.map(function (t, k) { return '<div class="sg-step" style="--d:' + k * 70 + 'ms"><i>' + (k + 1) + '</i><span>' + esc(t) + '</span></div>'; }).join('<div class="sg-arrow">➜</div>');
    sb.innerHTML = '<div class="sg-box"><h3>Step by step</h3><div class="sg-flow">' + cards + '</div></div>' +
      (st.layers ? '<div class="sg-box"><h3>The background layers</h3><div class="sg-grid3">' + st.layers.map(function (l) { return '<div class="sg-tile"><span class="sg-emo">' + l[0] + '</span><b>' + esc(l[1]) + '</b><span>' + esc(l[2]) + '</span></div>'; }).join("") + '</div></div>' : "") +
      '<div class="sg-grid2"><div class="sg-box ok"><h3>✅ When to take it</h3><ul>' + (st.filters || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div><div class="sg-box no"><h3>🚫 When to skip it</h3><ul>' + (st.avoid || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul></div></div>' +
      (st.demo === "cipher" ? "" : '<div class="sg-box"><h3>🧮 Trade management (your cadence)</h3><div class="sg-tl">' + [["🎯", "Entry", "2¢ past the trigger, next candle"], ["🛑", "Stop", "2¢ past the other end of the trigger"], ["1️⃣", "T1 " + S.mg.t1 + "R", "Sell " + S.mg.s1 + "%, stop → breakeven"], ["2️⃣", "T2 " + S.mg.t2 + "R", "Sell " + S.mg.s2 + "%"], ["🏃", "Runner", "Trail the previous candle's close"]].map(function (x) { return '<div><i>' + x[0] + '</i><b>' + x[1] + '</b><small>' + x[2] + '</small></div>'; }).join("") + '</div><p class="sg-note">R = the trigger candle\'s range, measured from the trigger high (long) / low (short). The 2 cents only goes on entry and stop, never the targets. Change these in 🎚️ Adjust.</p></div>');
  }

  /* 🎚️ Adjust */
  function adjust(sb, st) {
    if (st.demo === "cipher") return cbView(sb, st, "adj");
    if (st.demo === "mes") { sb.innerHTML = '<div class="sg-box"><p>Use 🎬 Watch it and press 🎲 for new opening sessions. Settings for this one are simple: the 9:29 body lines until 10:00.</p></div>'; return; }
    var mg = S.mg;
    function sl(k, lb, mn, mx, stp, sf) { return '<label class="sg-sl">' + lb + ' <b data-sgv="' + k + '">' + mg[k] + (sf || "") + '</b><input type="range" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + mg[k] + '" data-sgm="' + k + '" data-sf="' + (sf || "") + '"></label>'; }
    sb.innerHTML = '<div class="sg-box"><h3>Your numbers</h3><p class="sg-note">Move a slider and every example below is re-traded with your settings. Heads up: the practice stocks were built to show each setup clearly, so most examples work. This is for feeling how targets and scaling change your R, not a real backtest.</p><div class="sg-sls">' + sl("t1", "T1 target", .3, 2, .1, "R") + sl("t2", "T2 target", 1, 5, .1, "R") + sl("s1", "Sell at T1", 0, 100, 5, "%") + sl("s2", "Sell at T2", 0, 100, 5, "%") + sl("c", "Entry/stop offset", 0, .1, .01, "$") + '</div><div class="sg-row"><label class="sg-ck"><input type="checkbox" data-sgm="be"' + (mg.be ? " checked" : "") + '> Move stop to breakeven at T1</label><label class="sg-ck"><input type="checkbox" data-sgm="trail"' + (mg.trail ? " checked" : "") + '> Trail the runner after T2</label><button class="sg-b" data-sgreset>↺ Reset to my cadence</button></div></div>' +
      '<div class="sg-box"><h3>How it would have played on the practice examples</h3><div class="sg-res"></div><div class="sg-chart"><canvas data-sgeq></canvas></div><div class="sg-exs"></div></div>' +
      '<div class="sg-box"><h3>💵 Share size calculator</h3><div class="sg-sls"><label class="sg-sl">Account ($)<input class="sg-in" type="number" data-sgm="acct" value="' + mg.acct + '"></label><label class="sg-sl">Trigger range ($)<input class="sg-in" type="number" step=".01" id="sgRange" value="0.20"></label></div><div class="sg-calc"></div><p class="sg-note">Your plan: daily goal = 1% of the account split into 3 trades, so 1R = 1% ÷ 3. Risk per share = trigger range + 2 offsets.</p></div>';
    adjRun(st);
  }
  function adjRun(st) {
    var res = host.querySelector(".sg-res"); if (!res) return; var mg = S.mg, rows = [], eq = [0];
    examples(st).forEach(function (e, k) { if (e.s.kind === "decoy") return; var r = sim(exWindow(st, e), mg); if (!r || r.nofill) return; rows.push([k, r.pnl]); eq.push(eq[eq.length - 1] + r.pnl); });
    var n = rows.length, w = rows.filter(function (r) { return r[1] > 0; }).length, tot = eq[eq.length - 1];
    res.innerHTML = '<div class="sg-stats"><div><small>Trades</small><b>' + n + '</b></div><div><small>Win rate</small><b>' + (n ? Math.round(w / n * 100) : 0) + '%</b></div><div><small>Total</small><b class="' + (tot >= 0 ? "sg-g" : "sg-r") + '">' + rr(tot) + '</b></div><div><small>Average</small><b>' + (n ? rr(tot / n) : "–") + '</b></div></div>';
    X.drawK(host.querySelector("[data-sgeq]"), eq.map(function (v, i) { var p = i ? eq[i - 1] : 0; return { o: p, c: v, h: Math.max(p, v), l: Math.min(p, v), v: 1 }; }), { h: 200, vol: false, lines: [{ p: 0, col: "#94a3b8", txt: "0R" }] });
    host.querySelector(".sg-exs").innerHTML = rows.map(function (r) { return '<button class="sg-pill ' + (r[1] >= 0 ? "g" : "r") + '" data-sgjump="' + r[0] + '">#' + (r[0] + 1) + ' ' + rr(r[1]) + '</button>'; }).join("");
    var ac = +mg.acct || 0, rng = parseFloat((host.querySelector("#sgRange") || {}).value) || .2, oneR = ac * .01 / 3, risk = rng + 2 * mg.c, sh = Math.floor(oneR / risk), calc = host.querySelector(".sg-calc");
    if (calc) calc.innerHTML = '<div class="sg-stats"><div><small>1R in dollars</small><b>$' + oneR.toFixed(2) + '</b></div><div><small>Risk per share</small><b>$' + risk.toFixed(2) + '</b></div><div><small>Shares</small><b>' + sh.toLocaleString() + '</b></div><div><small>Reduced size (0.7R)</small><b>' + Math.floor(oneR * .7 / risk).toLocaleString() + '</b></div></div>';
  }

  /* 🎮 Practice */
  function practice(sb, st) {
    var exs = examples(st).filter(function (e) { return e.s.kind !== "decoy"; }), modes = [];
    if (exs.length) modes.push(["find", "👆 Find the trigger"]);
    if (st.demo === "cipher") modes.push(["cbq", "🌊 Name that signal"]);
    if (st.quiz && st.quiz.length) modes.push(["rules", "🧠 Rules quiz"]);
    var m = T.pm && modes.some(function (x) { return x[0] === T.pm; }) ? T.pm : (modes[0] || [""])[0]; T.pm = m;
    var sts = S.stats[st.id] || { n: 0, ok: 0 };
    sb.innerHTML = '<div class="sg-box"><div class="sg-row">' + modes.map(function (x) { return '<button class="sg-b' + (x[0] === m ? " on" : "") + '" data-sgpm="' + x[0] + '">' + x[1] + '</button>'; }).join("") + '<span class="sg-gap"></span><span class="sg-chip">🎯 ' + sts.ok + ' / ' + sts.n + ' right · 🔥 ' + (T.streak || 0) + '</span></div><div class="sg-q"></div></div>';
    nextQ(st);
  }
  function score(st, ok) { var s = S.stats[st.id] = S.stats[st.id] || { n: 0, ok: 0 }; s.n++; if (ok) s.ok++; T.streak = ok ? (T.streak || 0) + 1 : 0; if (T.streak > (S.best || 0)) S.best = T.streak; save(); toast(ok ? (T.streak >= 3 ? "🔥 " + T.streak + " in a row!" : "✅ Correct!") : "❌ Not quite"); if (ok && T.streak === 5 && X) X.confetti(); }
  function nextQ(st) {
    var q = host.querySelector(".sg-q"), m = T.pm; if (!q) return; T.q = null;
    if (m === "find") {
      var exs = examples(st).filter(function (e) { return e.s.kind !== "decoy"; }), e = exs[Math.floor(Math.random() * exs.length)], w = exWindow(st, e), ti = w.idx(e.s.trig), upto = Math.min(w.K.length, ti + 4);
      T.q = { m: m, w: w, e: e, ti: ti, upto: upto, done: false };
      q.innerHTML = '<p class="sg-qq">👆 Click the <b>trigger candle</b> (the one you\'d enter off on the next candle).</p><div class="sg-chart click"><canvas data-sgqc></canvas></div><div class="sg-qr"></div>';
      X.drawK(host.querySelector("[data-sgqc]"), w.K, { h: 380, ma: w.lines, upto: upto }); return;
    }
    if (m === "cbq") {
      var tries = 0, K, C, sg; do { var seed = Math.floor(Math.random() * 9000) + 1; K = cbDemo(seed); C = cipher(K, cbCfg()); var pool = C.sig.filter(function (s) { return SIGC[s.t][2] >= 3 && s.i > 60 && s.i < K.length - 3; }); sg = pool[Math.floor(Math.random() * pool.length)]; } while (!sg && ++tries < 30);
      if (!sg) { q.innerHTML = "<p>Couldn't build a chart, press again.</p>"; return; }
      var opts = ["gold", "bull", "bear", "buy", "sell"]; T.q = { m: m, K: K, C: C, sg: sg, done: false, opts: opts };
      q.innerHTML = '<p class="sg-qq">🌊 What is the big dot on the <b>last bar</b> of the wave panel?</p><div class="sg-chart"><canvas data-sgqp></canvas></div><div class="sg-chart"><canvas data-sgqw></canvas></div><div class="sg-opts">' + opts.map(function (o, k) { return '<button data-sga="' + k + '"><i style="background:' + SIGC[o][0] + '"></i>' + SIGC[o][1] + '</button>'; }).join("") + '</div><div class="sg-qr"></div>';
      var up = (sg.ci || sg.i) + 1; X.drawK(host.querySelector("[data-sgqp]"), K, { h: 240, upto: up, show: Math.min(K.length, 120) }); drawCB(host.querySelector("[data-sgqw]"), K, C, { h: 200, upto: up, show: Math.min(K.length, 120), only: [sg.t, "up", "dn"] }); return;
    }
    var qs = st.quiz || [], it = qs[Math.floor(Math.random() * qs.length)]; if (!it) { q.innerHTML = "<p>No quiz questions yet.</p>"; return; }
    T.q = { m: "rules", it: it, done: false };
    q.innerHTML = '<p class="sg-qq">' + esc(it[0]) + '</p><div class="sg-opts">' + it[1].map(function (o, k) { return '<button data-sga="' + k + '">' + esc(o) + '</button>'; }).join("") + '</div><div class="sg-qr"></div>';
  }
  function answer(st, k, btn) {
    var Q = T.q; if (!Q || Q.done) return; Q.done = true; var ok, why;
    if (Q.m === "rules") { ok = k === Q.it[2]; why = Q.it[3]; host.querySelectorAll("[data-sga]").forEach(function (b, j) { b.disabled = true; if (j === Q.it[2]) b.classList.add("right"); }); }
    else { ok = Q.opts[k] === Q.sg.t; why = { gold: "Gold: bull divergence where the earlier wave low was deeply oversold (below OS3) and RSI was under 30.", bull: "Lime: price made a lower low but the wave made a higher low.", bear: "Pink: price made a higher high but the wave made a lower high.", buy: "Big green: the lines crossed up while oversold.", sell: "Big red: the lines crossed down while overbought." }[Q.sg.t]; host.querySelectorAll("[data-sga]").forEach(function (b, j) { b.disabled = true; if (Q.opts[j] === Q.sg.t) b.classList.add("right"); }); }
    if (!ok && btn) btn.classList.add("wrong"); score(byId(S.sel), ok);
    host.querySelector(".sg-qr").innerHTML = '<p class="sg-v ' + (ok ? "ok" : "no") + '">' + (ok ? "✅ Correct!" : "❌ Not quite") + '</p><p>' + esc(why) + '</p><button class="sg-b pr" data-sgnext>Next →</button>';
  }
  function clickFind(e) {
    var Q = T.q; if (!Q || Q.done || Q.m !== "find") return; var cv = host.querySelector("[data-sgqc]"), r = cv.getBoundingClientRect(), n = Q.w.K.length, bw = (r.width - 70) / n, i = Math.floor((e.clientX - r.left - 6) / bw);
    if (i < 0 || i >= Q.upto) return; Q.done = true; var ok = Math.abs(i - Q.ti) === 0, st = byId(S.sel); score(st, ok);
    var s = Q.e.s, res = sim(Q.w, S.mg), o = { h: 380, ma: Q.w.lines, zones: [{ a: Q.ti, b: Q.ti, col: GOLD }, { a: i, b: i, col: ok ? GRN : RED }], marks: [{ i: Q.ti, txt: "Trigger", col: GOLD, pos: s.s > 0 ? "below" : "above" }].concat(ok ? [] : [{ i: i, txt: "Your pick", col: RED, pos: s.s > 0 ? "above" : "below" }]) };
    if (res && !res.nofill) o.lines = [{ p: res.p.en, col: BLU, txt: "Entry" }, { p: res.p.sp, col: RED, txt: "Stop" }, { p: res.p.t1, col: GRN, txt: "T1" }];
    X.drawK(cv, Q.w.K, o);
    host.querySelector(".sg-qr").innerHTML = '<p class="sg-v ' + (ok ? "ok" : "no") + '">' + (ok ? "✅ Nailed it!" : "❌ The trigger was the gold candle") + '</p><ol class="sg-steps static">' + stepTexts(s).map(function (t) { return '<li class="on">' + esc(t) + '</li>'; }).join("") + '</ol>' + (res && !res.nofill ? '<p>This one played out: <b class="' + (res.pnl >= 0 ? "sg-g" : "sg-r") + '">' + rr(res.pnl) + '</b> with your settings.</p>' : "") + '<button class="sg-b pr" data-sgnext>Next →</button>';
  }

  /* 📜 Script */
  function scriptTab(sb, st) {
    var TS = window.TradeScripts, list = TS ? TS.forStrategy(st.id, st.code) : [];
    sb.innerHTML = '<div class="sg-box">' + (list.length ? list.map(function (x) { return '<div class="sg-scr"><div class="sg-row"><b>' + esc(x.name) + '</b><span class="sg-chip">' + esc(x.platform) + '</span><span class="sg-gap"></span><button class="sg-b pr" data-sgcopy="' + x.id + '">📋 Copy code</button><button class="sg-b" data-sgts="' + x.id + '">Open in Tradescripts →</button></div><pre class="sg-pre">' + esc(String(x.code).slice(0, 1800)) + (String(x.code).length > 1800 ? "\n…" : "") + '</pre></div>'; }).join("") :
      '<p>No chart script saved for <b>' + esc(st.code) + '</b> yet.</p><p class="sg-note">Ask Claude: <i>"Write a thinkorswim script for ' + esc(st.code) + ' and save it in Tradescripts."</i> Or paste one yourself.</p><button class="sg-b pr" data-sgts="new:' + st.id + '">➕ Add a script in Tradescripts</button>') + '</div>';
  }

  /* ----- Cipher B view (watch + adjust) ----- */
  function cbView(sb, st, mode) {
    var cf = cbCfg();
    function sl(k, lb, mn, mx, stp) { return '<label class="sg-sl">' + lb + ' <b data-cbv="' + k + '">' + cf[k] + '</b><input type="range" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + cf[k] + '" data-cb="' + k + '"></label>'; }
    sb.innerHTML = '<div class="sg-box"><div class="sg-row"><button class="sg-b" data-cbnew>🎲 New practice chart</button><input class="sg-in sm" id="cbSym" placeholder="Real ticker e.g. SPY" value="' + esc(T.cbSym || "") + '"><select class="sg-in sm" id="cbTf"><option value="5m">5 min</option><option value="15m">15 min</option><option value="1d">Daily</option></select><button class="sg-b" data-cbload>📈 Load real chart</button><span class="sg-gap"></span><button class="sg-b pr" data-cbplay>▶ Play it</button></div><p class="sg-note cbmsg"></p>' +
      '<div class="sg-legend">' + ["gold", "bull", "bear", "buy", "sell"].map(function (t) { return '<span><i style="background:' + SIGC[t][0] + '"></i>' + SIGC[t][1] + '</span>'; }).join("") + '<span><i style="background:rgb(60,210,120)"></i>Money flow</span><span><i style="background:#facc15"></i>Momentum</span><span><i style="background:rgb(255,160,50)"></i>Stoch RSI</span></div>' +
      '<div class="sg-chart"><canvas data-cbp></canvas></div><div class="sg-chart hov"><canvas data-cbw></canvas></div><div class="sg-read"></div></div>' +
      (mode === "adj" ? '<div class="sg-box"><h3>🎚️ Adjust the study (same inputs as thinkorswim)</h3><div class="sg-sls">' + sl("ch", "Channel length", 3, 30, 1) + sl("avg", "Average length", 3, 40, 1) + sl("ma", "Signal MA", 2, 8, 1) + sl("ob", "Overbought", 30, 90, 1) + sl("os", "Oversold", -90, -30, 1) + sl("os3", "Deep oversold (gold)", -100, -50, 1) + sl("divOB", "Divergence top level", 0, 80, 1) + sl("divOS", "Divergence bottom level", -90, 0, 1) + sl("mfP", "Money flow period", 10, 120, 5) + '</div><div class="sg-row"><label class="sg-ck"><input type="checkbox" data-cbk="cbmf"' + (S.cbmf !== false ? " checked" : "") + '> Money flow</label><label class="sg-ck"><input type="checkbox" data-cbk="cbvw"' + (S.cbvw !== false ? " checked" : "") + '> Yellow momentum</label><label class="sg-ck"><input type="checkbox" data-cbk="cbst"' + (S.cbst !== false ? " checked" : "") + '> Stoch RSI</label><label class="sg-ck"><input type="checkbox" data-cbk="cbsmall"' + (S.cbsmall !== false ? " checked" : "") + '> Small dots</label><label class="sg-ck"><input type="checkbox" data-cb="hidden"' + (cf.hidden ? " checked" : "") + '> Hidden divergences</label><button class="sg-b" data-cbreset>↺ Defaults</button></div><div class="sg-cbstats"></div></div>' :
        '<div class="sg-box"><h3>Read it strongest signal first</h3><div class="sg-rank">' + st.steps.map(function (t, k) { return '<div><b>' + (k + 1) + '</b><span>' + esc(t) + '</span></div>'; }).join("") + '</div></div>');
    if (!T.cbK) { T.cbK = pickCbDemo(); }
    cbRun();
  }
  function pickCbDemo() { for (var t = 0; t < 40; t++) { var K = cbDemo(T.cbSeed + t), C = cipher(K, cbCfg()); var kinds = {}; C.sig.forEach(function (s) { kinds[s.t] = 1; }); if ((kinds.bull || kinds.gold) && kinds.bear) { T.cbSeed += t + 1; return K; } } T.cbSeed++; return cbDemo(T.cbSeed); }
  function cbRun(upto) {
    var K = T.cbK; if (!K) return; var C = T.cbC = cipher(K, cbCfg()), show = Math.min(K.length, 220), pc = host.querySelector("[data-cbp]");
    X.drawK(pc, K, { h: 300, show: show, upto: upto, marks: cbPriceMarks(C) });
    drawCB(host.querySelector("[data-cbw]"), K, C, { h: 240, show: show, upto: upto, hover: T.hov });
    var st = host.querySelector(".sg-cbstats");
    if (st) { var cnt = {}; C.sig.forEach(function (s) { cnt[s.t] = (cnt[s.t] || 0) + 1; }); var fwd = function (t) { var a = C.sig.filter(function (s) { return s.t === t && s.ci != null ? s.ci + 10 < K.length : s.t === t && s.i + 10 < K.length; }); if (!a.length) return "–"; var m = a.map(function (s) { var i = s.ci || s.i; return K[i + 10].c / K[i].c - 1; }); var av = m.reduce(function (x, y) { return x + y; }, 0) / m.length; return (av >= 0 ? "+" : "") + (av * 100).toFixed(2) + "%"; };
      st.innerHTML = '<div class="sg-stats">' + ["gold", "bull", "bear", "buy", "sell"].map(function (t) { return '<div><small><i class="dot" style="background:' + SIGC[t][0] + '"></i>' + SIGC[t][1] + '</small><b>' + (cnt[t] || 0) + '</b><em>10 bars later: ' + fwd(t) + '</em></div>'; }).join("") + '</div><p class="sg-note">"10 bars later" = average price change 10 bars after each signal on THIS chart. One chart proves nothing; load a few real tickers.</p>'; }
    cbReadout(T.hov != null ? T.hov : K.length - 1);
  }
  function cbReadout(i) {
    var C = T.cbC, K = T.cbK, r = host.querySelector(".sg-read"); if (!C || !r || !K[i]) return; var cf = cbCfg(), w = C.wt2[i], mf = C.mf[i];
    var sigs = C.sig.filter(function (s) { return s.i === i && SIGC[s.t][2] >= 2; }).map(function (s) { return '<span class="sg-pill" style="background:' + SIGC[s.t][0] + ';color:#111">' + SIGC[s.t][1] + '</span>'; }).join("");
    r.innerHTML = '<span class="sg-pill ' + (w <= cf.os ? "g" : w >= cf.ob ? "r" : "") + '">WT2 ' + (w == null ? "–" : w.toFixed(1)) + (w <= cf.os ? " · OVERSOLD" : w >= cf.ob ? " · OVERBOUGHT" : "") + '</span><span class="sg-pill ' + (mf > 0 ? "g" : "r") + '">Money flow: ' + (mf == null ? "–" : mf > 0 ? "BUYING" : "SELLING") + '</span><span class="sg-pill">RSI ' + (C.rsi[i] || 0).toFixed(0) + '</span><span class="sg-pill">Stoch K ' + (C.sk[i] == null ? "–" : C.sk[i].toFixed(0)) + '</span><span class="sg-pill">Close ' + f2(K[i].c) + '</span>' + sigs + '<span class="sg-note" style="margin:0">Hover the wave panel to read any bar.</span>';
  }
  function cbPlay() { var K = T.cbK, n = K.length, i = Math.max(40, n - 200); stopPlay(); T.play = setInterval(function () { i += 2; if (i >= n) { stopPlay(); cbRun(); return; } cbRun(i); }, 60); }
  function cbLoad() {
    var sym = (host.querySelector("#cbSym").value || "").trim().toUpperCase(), tf = host.querySelector("#cbTf").value, msg = host.querySelector(".cbmsg"); if (!/^[A-Z.=^-]{1,10}$/.test(sym)) { msg.textContent = "Type a ticker first, like SPY or NVDA."; return; }
    msg.textContent = "Loading " + sym + "…"; T.cbSym = sym;
    X.candles(sym, tf, tf === "1d" ? 500 : tf === "15m" ? 30 : 8, false).then(function (r) { var K = r && r.candles; if (!K || K.length < 80) { msg.textContent = (r && r.error) || "Couldn't load " + sym + " (are you signed in?)"; return; } T.cbK = K; T.hov = null; msg.textContent = "✓ " + sym + " · " + host.querySelector("#cbTf").selectedOptions[0].text + " · real prices"; cbRun(); });
  }

  /* ----- MES 9:30 view ----- */
  function mesView(sb, st) {
    var m = T.mes || (T.mes = mesDemo(Math.floor(Math.random() * 999) + 1));
    sb.innerHTML = '<div class="sg-box"><div class="sg-row"><button class="sg-b" data-mesnew>🎲 New opening</button><button class="sg-b pr" data-mesplay>▶ Play the open</button></div><div class="sg-two"><div class="sg-chart"><canvas data-mesc></canvas></div><ol class="sg-steps">' + st.steps.map(function (t, k) { return '<li data-sgst="' + k + '">' + esc(t) + '</li>'; }).join("") + '</ol></div><p class="sg-note">Made-up /MES opening. Times on the chart run 9:20 → 10:00.</p></div>';
    mesDraw();
  }
  function mesDraw(upto) {
    var m = T.mes, b = m.b929, K = m.K, hiI = 0; K.forEach(function (k, i) { if (i > 9 && (m.up > 0 ? k.h > K[hiI].h : k.l < K[hiI].l || hiI === 0)) hiI = i; });
    var o = { h: 380, upto: upto, lines: [{ p: b.o, col: BLU, txt: "9:29 open" }, { p: b.c, col: PUR, txt: "9:29 close" }], zones: [{ a: 9, b: 9, col: GOLD, txt: "9:29" }], marks: [{ i: 10, txt: "9:30 bell", col: BLU, pos: m.up > 0 ? "below" : "above" }, { i: hiI, txt: "Opening move peaks", col: GOLD, pos: m.up > 0 ? "above" : "below" }, { i: K.length - 6, txt: "Back to pre-open price", col: GRN, pos: m.up > 0 ? "below" : "above" }] };
    X.drawK(host.querySelector("[data-mesc]"), K, o); var cur = upto == null ? 99 : upto; host.querySelectorAll("[data-sgst]").forEach(function (li, k) { li.classList.toggle("on", cur > [9, 10, 13, 25][k]); });
  }

  /* ----- 💡 Ideas ----- */
  function ideas(b) {
    var d = S.draft || { code: "", dir: "L", tf: "2 min", rules: "" };
    b.innerHTML = '<div class="sg-grid2"><div class="sg-box"><h3>💡 Add a strategy idea</h3><p class="sg-note">Describe it in your own words. Then either let AI build the full strategy card right now, or copy it and paste it to Claude to plant it in the practice charts and write its script.</p>' +
      '<label class="sg-f">Short code name (like your others: FP9-A, SL1 RV)<input class="sg-in" id="idCode" value="' + esc(d.code) + '" placeholder="e.g. ORB-5 (L)"></label><div class="sg-row"><label class="sg-f">Direction<select class="sg-in" id="idDir">' + [["L", "Long"], ["S", "Short"], ["L/S", "Both"]].map(function (o) { return '<option value="' + o[0] + '"' + (d.dir === o[0] ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select></label><label class="sg-f">Timeframe<input class="sg-in" id="idTf" value="' + esc(d.tf) + '"></label></div>' +
      '<label class="sg-f">The rules, in plain words<textarea class="sg-in" id="idRules" rows="7" placeholder="e.g. Opening range breakout: mark the high and low of the first 5 minutes. Go long when a 2-min candle closes above the high with volume…">' + esc(d.rules) + '</textarea></label>' +
      '<div class="sg-row"><button class="sg-b pr" data-idai>✨ Build it with AI</button><button class="sg-b" data-idcopy>📋 Copy for Claude</button><button class="sg-b" data-idsave>💾 Save as an idea</button></div><div class="sg-out2"></div></div>' +
      '<div class="sg-box"><h3>📒 My ideas & custom strategies</h3>' + ((S.ideas || []).length || (S.custom || []).length ? (S.custom || []).map(function (c) { return '<div class="sg-idea"><span class="sg-emo">💡</span><div><b>' + esc(c.code) + '</b><small>' + esc(c.name || "") + ' · ready in your Library</small></div><button class="sg-b" data-sgo="' + c.id + '">Open</button><button class="sg-b" data-iddel="c:' + c.id + '">🗑️</button></div>'; }).join("") + (S.ideas || []).map(function (c, k) { return '<div class="sg-idea"><span class="sg-emo">📝</span><div><b>' + esc(c.code || "Untitled") + '</b><small>' + esc((c.rules || "").slice(0, 90)) + '…</small></div><button class="sg-b" data-idload="' + k + '">Edit</button><button class="sg-b" data-iddel="i:' + k + '">🗑️</button></div>'; }).join("") : '<p class="sg-note">Nothing yet. Your first idea will show up here.</p>') + '</div></div>';
  }
  function draft() { var d = { code: (host.querySelector("#idCode") || {}).value || "", dir: (host.querySelector("#idDir") || {}).value || "L", tf: (host.querySelector("#idTf") || {}).value || "", rules: (host.querySelector("#idRules") || {}).value || "" }; S.draft = d; return d; }
  function claudeText(d) { return "Add this strategy to my Revatour Strategies page (library card, Watch it chart, Breakdown, Adjust, Practice), plant examples in my Practice charts, and write a thinkorswim script for it in Tradescripts.\n\nName: " + d.code + "\nDirection: " + d.dir + "\nTimeframe: " + d.tf + "\nRules:\n" + d.rules; }
  function buildAI() {
    var d = draft(), out = host.querySelector(".sg-out2"); save(); if (d.rules.trim().length < 20) { out.innerHTML = '<p class="sg-r">Write a few sentences about the rules first.</p>'; return; }
    out.innerHTML = '<p class="sg-note">✨ Building your strategy card…</p>';
    ai("You turn a day trader's plain-English setup into a clear strategy card. Use simple English. Keep his name for it. Return ONLY one JSON object, no text around it: {\"code\":\"short code name\",\"name\":\"3-6 word nickname\",\"dir\":\"L|S|L/S\",\"tf\":\"timeframe\",\"sum\":\"2 sentences\",\"steps\":[\"4 to 6 ordered steps; mark the TRIGGER and the ENTRY steps in caps\"],\"filters\":[\"2-4 when to take it\"],\"avoid\":[\"2-4 when to skip it\"],\"quiz\":[[\"question\",[\"a\",\"b\",\"c\",\"d\"],0,\"why\"]] (4 questions, index of right answer)}. If the rules are vague, make reasonable assumptions and say so in the summary.\n\nName: " + d.code + "\nDirection: " + d.dir + "\nTimeframe: " + d.tf + "\nRules: " + d.rules)
      .then(function (r) {
        var t = (r && r.text) || "", j = null; try { j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch (e) {}
        if (!j || !j.steps) { out.innerHTML = '<p class="sg-r">The AI answer wasn\'t in the right shape. Press ✨ again.</p>'; return; }
        j.id = "c" + Date.now().toString(36); j.code = j.code || d.code || "My setup"; j.dir = j.dir || d.dir; j.tf = j.tf || d.tf; j.rules = d.rules; T.pending = j;
        out.innerHTML = '<div class="sg-prev"><h4>' + esc(j.code) + ' · ' + esc(j.name || "") + '</h4><p>' + esc(j.sum || "") + '</p><ol>' + j.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ol><div class="sg-row"><button class="sg-b pr" data-idadd>➕ Add to my Library</button><button class="sg-b" data-idai>↻ Try again</button></div></div>';
      }).catch(function (e) { out.innerHTML = '<p class="sg-r">Couldn\'t reach the AI: ' + esc(e.message) + '</p>'; });
  }

  /* ----- events ----- */
  function onClick(e) {
    var t = e.target, el, st = S.sel && byId(S.sel);
    if ((el = t.closest("[data-sgt]"))) { S.tab = el.dataset.sgt; S.sel = null; save(); return paint(); }
    if ((el = t.closest("[data-sgo]"))) { S.sel = el.dataset.sgo; S.sub = "watch"; T.ex = 0; T.pm = null; T.cbK = null; save(); paint(); host.scrollIntoView({ behavior: "smooth" }); return; }
    if (t.closest("[data-sgback]")) { S.sel = null; save(); return paint(); }
    if ((el = t.closest("[data-sgs]"))) { S.sub = el.dataset.sgs; save(); return paint(); }
    if (t.closest("[data-sgpr]")) { var n = document.getElementById("navprac"); if (n) n.click(); return; }
    if ((el = t.closest("[data-sgts]"))) { var v = el.dataset.sgts; if (window.TradeScripts) window.TradeScripts.request(v === "" ? null : v); var nb = document.getElementById("navts"); if (nb) nb.click(); return; }
    if ((el = t.closest("[data-sgcopy]"))) { var sc = window.TradeScripts && window.TradeScripts.get(el.dataset.sgcopy); if (sc) copy(sc.code, "📋 Script copied"); return; }
    if ((el = t.closest("[data-sgex]"))) { T.ex = +el.dataset.sgex; stopPlay(); return watch(host.querySelector(".sg-sb"), st); }
    if (t.closest("[data-sgplay]")) return playEx();
    if ((el = t.closest("[data-sgjump]"))) { T.ex = +el.dataset.sgjump; S.sub = "watch"; return paint(); }
    if (t.closest("[data-sgreset]")) { S.mg = Object.assign(S.mg, { t1: .7, t2: 1.8, s1: 70, s2: 15, c: .02, be: true, trail: true }); save(); return paint(); }
    if ((el = t.closest("[data-sgpm]"))) { T.pm = el.dataset.sgpm; return practice(host.querySelector(".sg-sb"), st); }
    if ((el = t.closest("[data-sga]"))) return answer(st, +el.dataset.sga, el);
    if (t.closest("[data-sgnext]")) return nextQ(st);
    if (t.closest("[data-sgqc]")) return clickFind(e);
    if (t.closest("[data-cbnew]")) { T.cbK = pickCbDemo(); T.hov = null; T.cbSym = null; var m = host.querySelector(".cbmsg"); if (m) m.textContent = "Made-up chart #" + T.cbSeed; return cbRun(); }
    if (t.closest("[data-cbload]")) return cbLoad();
    if (t.closest("[data-cbplay]")) return cbPlay();
    if (t.closest("[data-cbreset]")) { S.cb = {}; ["cbmf", "cbvw", "cbst", "cbsmall"].forEach(function (k) { delete S[k]; }); save(); return paint(); }
    if (t.closest("[data-mesnew]")) { T.mes = mesDemo(Math.floor(Math.random() * 999) + 1); return mesDraw(); }
    if (t.closest("[data-mesplay]")) { stopPlay(); var i = 3; T.play = setInterval(function () { i++; if (i > T.mes.K.length) { stopPlay(); return mesDraw(); } mesDraw(i); }, 260); return; }
    if (t.closest("[data-idai]")) return buildAI();
    if (t.closest("[data-idcopy]")) { var d = draft(); save(); return copy(claudeText(d), "📋 Copied. Paste it to Claude in chat."); }
    if (t.closest("[data-idsave]")) { var d2 = draft(); if (!d2.code && !d2.rules) return toast("Write something first"); S.ideas = S.ideas || []; S.ideas.unshift(d2); S.draft = null; save(); toast("💾 Idea saved"); return paint(); }
    if (t.closest("[data-idadd]")) { if (!T.pending) return; S.custom = S.custom || []; S.custom.push(T.pending); S.draft = null; T.pending = null; save(); toast("➕ Added to your Library"); if (X) X.confetti(); S.tab = "lib"; return paint(); }
    if ((el = t.closest("[data-idload]"))) { S.draft = S.ideas[+el.dataset.idload]; save(); return paint(); }
    if ((el = t.closest("[data-iddel]"))) { var p = el.dataset.iddel.split(":"); if (!confirmInline(el)) return; if (p[0] === "c") S.custom = S.custom.filter(function (c) { return c.id !== p[1]; }); else S.ideas.splice(+p[1], 1); save(); return paint(); }
  }
  function confirmInline(el) { if (el.dataset.sure) return true; el.dataset.sure = 1; el.textContent = "Sure? Tap again"; setTimeout(function () { if (el.isConnected) { delete el.dataset.sure; el.textContent = "🗑️"; } }, 2500); return false; }
  function copy(txt, msg) { (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(msg); }, function () { var ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast(msg); } catch (e) {} ta.remove(); }); }
  function onInput(e) {
    var t = e.target, st = S.sel && byId(S.sel);
    if (t.dataset.sgm) { var k = t.dataset.sgm; S.mg[k] = t.type === "checkbox" ? t.checked : +t.value; var b = host.querySelector('[data-sgv="' + k + '"]'); if (b) b.textContent = t.value + (t.dataset.sf || ""); save(); return adjRun(st); }
    if (t.id === "sgRange") return adjRun(st);
    if (t.dataset.sgspd != null) { S.spd = +t.value; save(); return; }
    if (t.dataset.cb) { S.cb = S.cb || {}; S.cb[t.dataset.cb] = t.type === "checkbox" ? t.checked : +t.value; var v = host.querySelector('[data-cbv="' + t.dataset.cb + '"]'); if (v) v.textContent = t.value; save(); return cbRun(); }
    if (t.dataset.cbk) { S[t.dataset.cbk] = t.checked; save(); return cbRun(); }
  }
  function onChange(e) { var t = e.target; if (t.type === "checkbox" && (t.dataset.sgm || t.dataset.cb || t.dataset.cbk)) onInput(e); }
  document.addEventListener("pointermove", function (e) { if (!host || host.hidden) return; var cv = e.target.closest && e.target.closest("[data-cbw]"); if (!cv || !T.cbK || T.play) return; var r = cv.getBoundingClientRect(), K = T.cbK, show = Math.min(K.length, 220), bw = (r.width - 70) / show, i = K.length - show + Math.floor((e.clientX - r.left - 6) / bw); if (i < 0 || i >= K.length || i === T.hov) return; T.hov = i; drawCB(cv, K, T.cbC, { h: 240, show: show, hover: i }); cbReadout(i); });
  function redraw() { if (!S.sel) { if (S.tab === "lib") all().forEach(function (s) { sparkFor(s, host.querySelector('[data-spark="' + s.id + '"]')); }); return; } var st = byId(S.sel), sub = S.sub; if (st.demo === "cipher" && (sub === "watch" || sub === "adj")) return cbRun(); if (st.demo === "mes" && sub === "watch") return mesDraw(); if (sub === "watch") { var e = examples(st)[T.ex]; if (e) drawEx(st, e, null, true); } if (sub === "adj") adjRun(st); }

  /* ================= Practice charts (revamped) ================= */
  var PR = { root: null, tab: "train", r: null, play: null, filt: "all" };
  function mountPractice(el) {
    addCss(); PR.root = el;
    if (!el._sgp) {
      el._sgp = 1;
      el.innerHTML = '<div class="sg"><header class="sg-hero pr"><div><p class="sg-eye">Strategies › Practice charts</p><h1>Practice charts</h1><p>Candles play forward like a live market. When a setup might be forming, the chart freezes and you make the call. Or explore every planted setup on the 1, 2, 5 and 15-minute charts.</p></div><div class="sg-hstats"><div><b class="pr-acc">' + practicedPct() + '</b><small>accuracy</small></div><div><b class="pr-stk">0</b><small>streak</small></div><div><b>' + (S.best || 0) + '</b><small>best</small></div></div></header>' +
        '<nav class="sg-tabs"><button data-prt="train" class="on">🎮 Replay Trainer</button><button data-prt="explore">🔍 Chart Explorer (4 charts)</button><button data-prs>📚 Strategies</button></nav><div class="pr-train"></div><div class="pr-explore" hidden></div></div>';
      el.addEventListener("click", prClick); el.addEventListener("input", function (e) { if (e.target.dataset.prspd != null) { S.spd = +e.target.value; save(); } });
      window.addEventListener("resize", function () { if (PR.r && !el.hidden && PR.tab === "train") prDraw(); });
    }
    prTab(PR.tab);
  }
  function prTab(t) {
    PR.tab = t; var r = PR.root; r.querySelectorAll("[data-prt]").forEach(function (b) { b.classList.toggle("on", b.dataset.prt === t); });
    var tr = r.querySelector(".pr-train"), ex = r.querySelector(".pr-explore"); tr.hidden = t !== "train"; ex.hidden = t !== "explore";
    if (t === "explore") { if (window.PracticeChart) window.PracticeChart.mount(ex); else ex.textContent = "The chart explorer could not load."; return; }
    if (!tr.innerHTML) prTrainHtml(tr);
  }
  var PSTRATS = function () { return BUILT.filter(function (s) { return examples(s).length; }); };
  function prTrainHtml(tr) {
    tr.innerHTML = '<div class="sg-box"><div class="sg-row"><span class="sg-lab">Strategy</span><button class="sg-b on" data-prf="all">All</button>' + PSTRATS().map(function (s) { return '<button class="sg-b" data-prf="' + s.id + '">' + esc(s.code) + '</button>'; }).join("") + '<span class="sg-gap"></span><label class="sg-lab">Speed <input type="range" min="1" max="10" value="' + (S.spd || 5) + '" data-prspd></label><button class="sg-b pr" data-prgo>▶ Start a round</button></div>' +
      '<div class="sg-chart"><canvas data-prc></canvas></div><div class="pr-ask"></div><div class="pr-res"><p class="sg-note">Press <b>▶ Start a round</b>. Candles will play. When it freezes: Long, Short or No trade?</p></div></div>';
  }
  function prRound() {
    var pool = []; PSTRATS().forEach(function (s) { if (PR.filt !== "all" && PR.filt !== s.id) return; examples(s).forEach(function (e) { pool.push([s, e]); }); });
    var pick = pool[Math.floor(Math.random() * pool.length)], st = pick[0], e = pick[1], w = exWindow(st, e), ti = w.idx(e.s.trig);
    var none = Math.random() < .2 && e.s.kind !== "decoy", stopAt = ti;
    if (none) { var d = PD.get(e.si), busy = {}; d.S.forEach(function (s) { for (var k = s.span[0] - 4; k <= (s.end || s.span[1]) + 4; k++) busy[k] = 1; }); var cands = []; for (var k = 8; k < w.K.length - 4; k++) if (!busy[w.a + k] && st.tf !== "15 min") cands.push(k); if (cands.length) stopAt = cands[Math.floor(Math.random() * cands.length)]; else none = false; }
    var ans = none || e.s.kind === "decoy" ? "none" : e.s.s > 0 ? "long" : "short";
    PR.r = { st: st, e: e, w: w, ti: ti, stopAt: stopAt, ans: ans, upto: Math.max(6, Math.min(stopAt - 14, w.idx(e.s.span[0]) - 8)), phase: "play", none: none };
    PR.root.querySelector(".pr-ask").innerHTML = ""; PR.root.querySelector(".pr-res").innerHTML = '<p class="sg-note">▶ Watching the tape…</p>'; prAnimate();
  }
  function prAnimate() {
    if (PR.play) clearInterval(PR.play); var R = PR.r;
    PR.play = setInterval(function () {
      R.upto++; prDraw();
      if (R.phase === "play" && R.upto > R.stopAt) { clearInterval(PR.play); PR.play = null; R.phase = "ask"; prAsk(); }
      else if (R.phase === "after" && R.upto >= R.w.K.length) { clearInterval(PR.play); PR.play = null; prDraw(true); }
    }, 480 - (S.spd || 5) * 40);
  }
  function prDraw(final) { var R = PR.r; if (!R) return; var o = { h: 420, ma: R.w.lines, upto: R.upto }; if (R.phase !== "play") { o.zones = [{ a: R.stopAt, b: R.stopAt, col: GOLD }]; } if (R.phase === "after" && R.res && !R.res.nofill && R.ans !== "none") { var p = R.res.p; o.lines = [{ p: p.en, col: BLU, txt: "Entry" }, { p: p.sp, col: RED, txt: "Stop" }, { p: p.t1, col: GRN, txt: "T1" }, { p: p.t2, col: GRN, txt: "T2" }]; o.marks = R.res.ev.filter(function (v) { return v[0] < R.upto; }).map(function (v) { return { i: v[0], txt: v[1], col: /Stop/.test(v[1]) ? RED : GRN, pos: R.e.s.s > 0 ? "above" : "below" }; }); } X.drawK(PR.root.querySelector("[data-prc]"), R.w.K, o); }
  function prAsk() { PR.root.querySelector(".pr-ask").innerHTML = '<div class="pr-q"><b>⏸️ The highlighted candle just closed. What do you do on the next candle?</b><div class="sg-opts three"><button data-pra="long">🟢 Go LONG above it</button><button data-pra="short">🔴 Go SHORT below it</button><button data-pra="none">⚪ No trade</button></div></div>'; }
  function prAnswer(a, btn) {
    var R = PR.r; if (!R || R.phase !== "ask") return; var ok = a === R.ans; R.phase = "after"; R.res = R.ans === "none" ? null : sim(R.w, S.mg);
    PR.root.querySelectorAll("[data-pra]").forEach(function (b) { b.disabled = true; if (b.dataset.pra === R.ans) b.classList.add("right"); }); if (!ok) btn.classList.add("wrong");
    var s = S.stats[R.st.id] = S.stats[R.st.id] || { n: 0, ok: 0 }; s.n++; if (ok) s.ok++; PR.stk = ok ? (PR.stk || 0) + 1 : 0; if (PR.stk > (S.best || 0)) S.best = PR.stk; save();
    PR.root.querySelector(".pr-stk").textContent = PR.stk; PR.root.querySelector(".pr-acc").textContent = practicedPct(); if (ok && PR.stk === 5 && X) X.confetti();
    var why = R.none ? "Nothing was setting up here. Patience is a position." : R.e.s.kind === "decoy" ? (R.e.s.why || "It looked like a setup, but a rule failed.") : "This was <b>" + esc(R.st.code) + "</b>: " + stepTexts(R.e.s).map(esc).join(" → ");
    PR.root.querySelector(".pr-res").innerHTML = '<p class="sg-v ' + (ok ? "ok" : "no") + '">' + (ok ? "✅ Correct!" : "❌ The right call was " + { long: "LONG", short: "SHORT", none: "NO TRADE" }[R.ans]) + '</p><p>' + why + '</p>' + (R.res && !R.res.nofill ? '<p>Result with your settings: <b class="' + (R.res.pnl >= 0 ? "sg-g" : "sg-r") + '">' + rr(R.res.pnl) + '</b></p>' : "") + '<button class="sg-b pr" data-prgo>▶ Next round</button> <button class="sg-b" data-prsee="' + R.st.id + '">Study ' + esc(R.st.code) + ' →</button>';
    prAnimate();
  }
  function prClick(e) {
    var t = e.target, el;
    if ((el = t.closest("[data-prt]"))) return prTab(el.dataset.prt);
    if (t.closest("[data-prs]")) { var n = document.getElementById("navstrat"); if (n) n.click(); return; }
    if ((el = t.closest("[data-prf]"))) { PR.filt = el.dataset.prf; PR.root.querySelectorAll("[data-prf]").forEach(function (b) { b.classList.toggle("on", b === el); }); return; }
    if (t.closest("[data-prgo]")) return prRound();
    if ((el = t.closest("[data-pra]"))) return prAnswer(el.dataset.pra, el);
    if ((el = t.closest("[data-prsee]"))) { S.sel = el.dataset.prsee; S.sub = "watch"; save(); var nb = document.getElementById("navstrat"); if (nb) nb.click(); }
  }

  /* ================= styles ================= */
  function addCss() {
    if (document.getElementById("sg-css")) return;
    var c = '#stratv,#pracv{max-width:none!important;width:100%;box-sizing:border-box;padding-left:24px;padding-right:24px}@media(max-width:760px){#stratv,#pracv{padding-left:12px;padding-right:12px}}' +
      '.sg{font-family:"Instrument Sans",sans-serif;color:var(--ink)}.sg-hero{display:flex;gap:20px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;padding:26px 28px;border-radius:24px;color:#fff;background:radial-gradient(900px 260px at 0% 0%,#0ea5e966,transparent),radial-gradient(700px 260px at 100% 100%,#a855f755,transparent),linear-gradient(135deg,#0b1220,#111827 60%,#0f172a);margin-bottom:14px}.sg-hero.pr{background:radial-gradient(900px 260px at 0% 0%,#16a34a55,transparent),radial-gradient(700px 260px at 100% 100%,#f59e0b44,transparent),linear-gradient(135deg,#0b1a12,#111827)}.sg-hero h1{margin:2px 0 6px;font-size:2.1rem}.sg-hero p{margin:0;max-width:760px;line-height:1.5;color:#e5e7eb}.sg-eye{font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:.75rem;color:#7dd3fc!important}.sg-hstats{display:flex;gap:10px}.sg-hstats div{padding:12px 16px;border-radius:16px;background:#ffffff14;text-align:center;min-width:90px}.sg-hstats b{display:block;font-size:1.5rem}.sg-hstats small{color:#cbd5e1;font-weight:700}' +
      '.sg-tabs,.sg-sub{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px;position:sticky;top:0;z-index:4;background:var(--bg);padding:8px 0}.sg-tabs button,.sg-sub button{border:1.5px solid var(--line);background:var(--panel);color:var(--ink);padding:10px 16px;border-radius:14px;font:700 .95rem "Instrument Sans",sans-serif;cursor:pointer;transition:transform .12s}.sg-tabs button:hover,.sg-sub button:hover{transform:translateY(-2px)}.sg-tabs button.on,.sg-sub button.on{background:var(--ink);color:var(--panel);border-color:var(--ink)}' +
      '.sg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}.sg-card{display:flex;flex-direction:column;gap:6px;align-items:flex-start;text-align:left;padding:16px;border-radius:20px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);cursor:pointer;transition:transform .15s,box-shadow .15s;animation:sgIn .4s both;animation-delay:var(--d)}.sg-card:hover{transform:translateY(-4px);box-shadow:0 12px 30px #0000001f;border-color:#0ea5e9}.sg-ctop{display:flex;justify-content:space-between;width:100%}.sg-emo{font-size:1.8rem;line-height:1}.sg-emo.big{font-size:2.8rem}.sg-code{font-size:1.25rem}.sg-name{color:var(--mute);font-weight:600}.sg-meta{font-size:.82rem;color:var(--mute);font-weight:700}.sg-spark{width:100%!important;height:70px}.sg-new{border-style:dashed;justify-content:center;min-height:200px}' +
      '.sg-dir{font:800 .72rem "Instrument Sans",sans-serif;letter-spacing:.06em;padding:5px 9px;border-radius:99px;color:#fff;background:#64748b}.sg-dir.l{background:#16a34a}.sg-dir.s{background:#ef4444}.sg-dir.b{background:#7c3aed}.sg-chip{padding:6px 11px;border-radius:99px;background:color-mix(in srgb,var(--ink) 7%,transparent);font-weight:700;font-size:.85rem}.sg-chips{display:flex;gap:8px;align-items:center}' +
      '.sg-dh{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.sg-dh>div:nth-child(3){flex:1 1 400px}.sg-dh h2{margin:0;font-size:1.6rem}.sg-dh h2 small{color:var(--mute);font-size:1rem;margin-left:6px}.sg-p{margin:4px 0 0;color:var(--mute);line-height:1.5;max-width:110ch}.sg-back{border:none;background:none;color:var(--ink);font:700 .95rem sans-serif;cursor:pointer;padding:8px 0}' +
      '.sg-box{background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:18px 20px;margin-bottom:14px}.sg-box h3{margin:0 0 10px}.sg-box.ok{border-left:5px solid #16a34a}.sg-box.no{border-left:5px solid #ef4444}.sg-box ul{margin:0;padding-left:20px;line-height:1.7}.sg-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.sg-gap{flex:1}.sg-lab{font-size:.78rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:var(--mute);display:inline-flex;gap:6px;align-items:center}' +
      '.sg-b{border:1.5px solid var(--line);background:var(--panel);color:var(--ink);border-radius:12px;padding:8px 13px;font:700 .9rem "Instrument Sans",sans-serif;cursor:pointer}.sg-b:hover{border-color:#0ea5e9}.sg-b.on{background:#0ea5e9;border-color:#0ea5e9;color:#fff}.sg-b.pr{background:#16a34a;border-color:#16a34a;color:#fff}.sg-in{box-sizing:border-box;width:100%;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:600 .95rem "Instrument Sans",sans-serif}.sg-in.sm{width:auto;min-width:120px}textarea.sg-in{resize:vertical;line-height:1.5}' +
      '.sg-two{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(260px,1fr);gap:16px;align-items:start}.sg-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}.sg-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}@media(max-width:900px){.sg-two,.sg-grid2,.sg-grid3{grid-template-columns:1fr}}.sg-chart{width:100%;margin-bottom:6px}.sg-chart canvas{display:block}.sg-chart.click canvas{cursor:crosshair}.sg-chart.hov canvas{cursor:col-resize}' +
      '.sg-steps{margin:0;padding:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:8px}.sg-steps li{counter-increment:s;display:flex;gap:10px;padding:11px 13px;border-radius:14px;border:1.5px solid var(--line);line-height:1.45;opacity:.45;transition:all .3s}.sg-steps li::before{content:counter(s);flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;background:color-mix(in srgb,var(--ink) 10%,transparent)}.sg-steps li.on{opacity:1;border-color:#16a34a;background:color-mix(in srgb,#16a34a 7%,var(--panel))}.sg-steps li.on::before{background:#16a34a;color:#fff}.sg-steps.static li{opacity:1}' +
      '.sg-flow{display:flex;gap:8px;align-items:stretch;flex-wrap:wrap}.sg-step{flex:1 1 180px;display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:16px;border:1.5px solid var(--line);background:color-mix(in srgb,#0ea5e9 5%,var(--panel));line-height:1.45;animation:sgIn .4s both;animation-delay:var(--d)}.sg-step i{font-style:normal;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#0ea5e9;color:#fff;font-weight:800}.sg-arrow{display:grid;place-items:center;color:var(--mute);font-size:1.3rem}.sg-tile{display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:16px;border:1.5px solid var(--line);line-height:1.45}.sg-tile span:last-child{color:var(--mute)}' +
      '.sg-tl{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}.sg-tl div{display:flex;flex-direction:column;gap:4px;padding:12px;border-radius:14px;background:color-mix(in srgb,var(--ink) 5%,transparent)}.sg-tl i{font-style:normal;font-size:1.4rem}.sg-tl small{color:var(--mute)}@media(max-width:900px){.sg-tl{grid-template-columns:1fr 1fr}}' +
      '.sg-sls{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-bottom:10px}.sg-sl{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:.88rem}.sg-sl input[type=range]{width:100%;accent-color:#0ea5e9}.sg-ck{display:inline-flex;gap:6px;align-items:center;font-weight:700;font-size:.9rem;cursor:pointer}.sg-ck input{width:auto;accent-color:#16a34a}' +
      '.sg-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:10px}.sg-stats div{padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--ink) 5%,transparent);display:flex;flex-direction:column;gap:2px}.sg-stats small{color:var(--mute);font-weight:700}.sg-stats b{font-size:1.3rem}.sg-stats em{font-style:normal;font-size:.8rem;color:var(--mute)}.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}.sg-g{color:#16a34a}.sg-r{color:#ef4444}' +
      '.sg-pill{display:inline-block;padding:6px 10px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);font:700 .82rem "Instrument Sans",sans-serif;margin:2px;color:var(--ink);cursor:default}.sg-pill.g{border-color:#16a34a;color:#16a34a}.sg-pill.r{border-color:#ef4444;color:#ef4444}button.sg-pill{cursor:pointer}.sg-exs{display:flex;flex-wrap:wrap;gap:4px}.sg-read{display:flex;flex-wrap:wrap;gap:4px;align-items:center}' +
      '.sg-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:.85rem;font-weight:700;color:var(--mute);margin:4px 0 8px}.sg-legend i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:5px;vertical-align:-1px}.sg-rank{display:flex;flex-direction:column;gap:8px}.sg-rank div{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:14px;border:1.5px solid var(--line);line-height:1.45}.sg-rank b{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#f59e0b;color:#111}' +
      '.sg-qq{font-size:1.1rem;font-weight:700;margin:4px 0 10px}.sg-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin:8px 0}.sg-opts button{display:flex;gap:8px;align-items:center;justify-content:center;padding:14px;border-radius:14px;border:2px solid var(--line);background:var(--panel);color:var(--ink);font:700 1rem "Instrument Sans",sans-serif;cursor:pointer;transition:transform .12s}.sg-opts button:hover:not(:disabled){transform:translateY(-2px);border-color:#0ea5e9}.sg-opts button i{width:14px;height:14px;border-radius:50%}.sg-opts button.right{background:#16a34a;border-color:#16a34a;color:#fff}.sg-opts button.wrong{background:#ef4444;border-color:#ef4444;color:#fff}.sg-opts button:disabled:not(.right):not(.wrong){opacity:.5}.sg-opts button.right,.sg-opts button.wrong{opacity:1!important}.sg-v{font-size:1.2rem;font-weight:800;margin:6px 0}.sg-v.ok{color:#16a34a}.sg-v.no{color:#ef4444}' +
      '.pr-q{padding:14px 16px;border-radius:16px;border:2px solid #f59e0b;background:color-mix(in srgb,#f59e0b 9%,var(--panel));margin:8px 0;animation:sgIn .3s}.sg-note{color:var(--mute);font-size:.88rem;line-height:1.5}.sg-f{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:.9rem;margin-bottom:10px;flex:1}.sg-idea{display:flex;gap:10px;align-items:center;padding:10px 12px;border-radius:14px;border:1.5px solid var(--line);margin-bottom:8px}.sg-idea div{flex:1;display:flex;flex-direction:column}.sg-idea small{color:var(--mute)}.sg-prev{padding:14px;border-radius:14px;border:2px solid #16a34a;background:color-mix(in srgb,#16a34a 6%,var(--panel));line-height:1.5}.sg-prev h4{margin:0 0 6px}' +
      '.sg-pre{max-height:320px;overflow:auto;padding:12px;border-radius:12px;background:#0b1020;color:#e2e8f0;font:12px/1.5 ui-monospace,Consolas,monospace;white-space:pre}.sg-scr{margin-bottom:12px}@keyframes sgIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}';
    var s = document.createElement("style"); s.id = "sg-css"; s.textContent = c; document.head.appendChild(s);
  }

  window.Strategies = { mount: mount, mountPractice: mountPractice, open: function (id) { S.sel = id; S.sub = "watch"; save(); }, list: function () { return all().map(function (s) { return { id: s.id, code: s.code }; }); }, _cipher: cipher, _sim: sim, _examples: examples, _exWindow: exWindow, _S: function () { return S; } };
})();
