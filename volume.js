/* Review & practice › Volume
   Teaches volume price analysis (VPA): effort vs result, signs of strength/weakness, climaxes, no demand/no supply,
   tests, accumulation/distribution, timeframes (1m, 2m, 5m, 15m, daily, weekly) and the hedge-fund toolkit
   (VWAP, anchored VWAP, volume profile, OBV, RVOL, auctions, blocks). Further reading: Anna Coulling,
   "A Complete Guide to Volume Price Analysis" (ideas rooted in Richard Wyckoff's work). All text here is original. */
(function () {
  "use strict";
  var KEY = "ss-vol-v1", S = load(), host = null, T = { tab: S.tab || "start", sc: "rise", lvl: 2.2, tf: "1d", sym: "", q: null, streak: 0 };
  function load() { try { return Object.assign({ xp: 0, done: {}, best: 0 }, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return { xp: 0, done: {}, best: 0 }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function css(v, d) { var x = getComputedStyle(host || document.body).getPropertyValue(v).trim(); return x || d; }
  function toast(t) { var w = document.querySelector(".vo-toasts"); if (!w) { w = document.createElement("div"); w.className = "vo-toasts"; document.body.appendChild(w); } var d = document.createElement("div"); d.className = "vo-toast"; d.textContent = t; w.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 1900); setTimeout(function () { d.remove(); }, 2400); }
  function confetti() { var c = ["#8b5cf6", "#f59e0b", "#10b981", "#ec4899", "#3b82f6"], w = document.createElement("div"); w.className = "vo-conf"; for (var i = 0; i < 60; i++) { var s = document.createElement("i"); s.style.left = Math.random() * 100 + "%"; s.style.background = c[i % c.length]; s.style.animationDelay = Math.random() * .5 + "s"; w.appendChild(s); } document.body.appendChild(w); setTimeout(function () { w.remove(); }, 2600); }
  var LV = [[0, "Tape Rookie", "🌱"], [60, "Volume Reader", "👀"], [160, "Effort vs Result Pro", "⚖️"], [320, "Smart-Money Tracker", "🕵️"], [550, "Floor Legend", "🏆"]];
  function lvl(x) { var L = LV[0], n = null; LV.forEach(function (l, i) { if (x >= l[0]) { L = l; n = LV[i + 1] || null; } }); return { L: L, n: n }; }
  function xp(n, why) { var b = lvl(S.xp).L[1]; S.xp += n; save(); toast("+" + n + " XP" + (why ? " · " + why : "")); var a = lvl(S.xp); if (a.L[1] !== b) { confetti(); toast(a.L[2] + " Level up: " + a.L[1] + "!"); } paintXp(); }
  function learn(id, n, why) { if (S.done[id]) return; S.done[id] = 1; xp(n || 8, why); }
  function paintXp() { var el = host && host.querySelector(".vo-xp"); if (!el) return; var v = lvl(S.xp), a = v.L[0], b = v.n ? v.n[0] : a + 1; el.innerHTML = '<div class="vo-lv"><span>' + v.L[2] + '</span><div><b>' + v.L[1] + '</b><small>' + S.xp + ' XP' + (v.n ? ' · ' + (b - S.xp) + ' to ' + v.n[1] : '') + '</small></div></div><div class="vo-bar"><i style="width:' + (v.n ? (S.xp - a) / (b - a) * 100 : 100) + '%"></i></div>'; }

  /* ---------- math ---------- */
  function avgArr(a, n, i) { var s = 0, c = 0; for (var j = Math.max(0, i - n); j < i; j++) { s += a[j]; c++; } return c ? s / c : a[i]; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function bars(n, drift, nz, vbase, seed, start) { var r = rng(seed || 3), K = [], p = start || 50; for (var i = 0; i < n; i++) { var o = p, c = o * (1 + drift / 100 + (r() - .5) * nz), h = Math.max(o, c) * (1 + r() * nz * .4), l = Math.min(o, c) * (1 - r() * nz * .4); K.push({ o: o, h: h, l: l, c: c, v: vbase * (0.75 + r() * .5) }); p = c; } return K; }
  function ctx(K, i) { // context for bar i
    var v = K.map(function (k) { return k.v; }), sp = K.map(function (k) { return k.h - k.l; }), k = K[i], spread = k.h - k.l || 1e-9;
    var av = K[i].avgV || avgArr(v, 20, i), as = avgArr(sp, 20, i), prev = K[i - 1] || k, back = K[Math.max(0, i - 10)];
    return { rvol: k.v / (av || 1), sr: spread / (as || spread), up: k.c >= prev.c, cp: (k.c - k.l) / spread, uw: (k.h - Math.max(k.o, k.c)) / spread, lw: (Math.min(k.o, k.c) - k.l) / spread, trend: (prev.c - back.c) / back.c };
  }
  var CL = {
    sc: ["🛑", "Selling climax / stopping volume", "Huge volume after a fall, and price closes off the lows. Panicked sellers are being absorbed by bigger buyers. Often near a bottom, so watch for a low-volume retest.", "bull"],
    bc: ["🔝", "Buying climax", "Huge volume after a big run, but price can’t close strong. Late buyers are piling in while pros sell to them. Often near a top.", "bear"],
    ut: ["📌", "Upthrust: sellers hit the rally", "Price pushed up, then got slammed back down on high volume (long upper wick). Supply is waiting above.", "bear"],
    sv: ["🪝", "Stopping volume: buyers stepped in", "Price dropped, then buyers pulled it back up on high volume (long lower wick). Demand showed up here.", "bull"],
    ab: ["🧽", "Absorption: big volume, little movement", "Lots of shares traded but the candle is small. Someone big is soaking up orders. At lows it’s accumulation, at highs it’s distribution. The next breakout shows who won.", "neutral"],
    st: ["💪", "Strength: effort matches result", "Wide up candle on high volume. Real buyers are pushing price. This is a healthy, validated move.", "bull"],
    wk: ["🔻", "Weakness: real selling", "Wide down candle on high volume. Sellers are in control and the move is validated.", "bear"],
    an: ["🤨", "Anomaly: big move, no fuel", "A big candle on low volume. Effort and result don’t match, so the move is suspect and often reverses or stalls.", "neutral"],
    nd: ["🥱", "No demand", "A small up candle on low volume during an uptrend. Buyers aren’t interested at these prices. An early warning that the rally is tiring.", "bear"],
    ns: ["🤫", "No supply (a test)", "A small down candle on low volume in an uptrend. Sellers have dried up. A bullish sign: the path of least resistance is up.", "bull"]
  };
  function classify(K, i) {
    var x = ctx(K, i);
    if (x.rvol >= 2.5 && x.trend < -0.05 && (x.lw > 0.4 || x.cp > 0.5)) return "sc";
    if (x.rvol >= 2.5 && x.trend > 0.05 && (x.uw > 0.4 || x.cp < 0.5)) return "bc";
    if (x.rvol >= 1.5 && x.uw > 0.5) return "ut";
    if (x.rvol >= 1.5 && x.lw > 0.5) return "sv";
    if (x.rvol >= 1.5 && x.sr < 0.7) return "ab";
    if (x.rvol >= 1.5 && x.sr >= 1.2 && x.up) return "st";
    if (x.rvol >= 1.5 && x.sr >= 1.2 && !x.up) return "wk";
    if (x.rvol < 0.7 && x.sr >= 1.3) return "an";
    if (x.rvol < 0.7 && x.up && x.sr < 0.8 && x.trend > 0) return "nd";
    if (x.rvol < 0.7 && !x.up && x.sr < 0.8 && x.trend > 0) return "ns";
    return null;
  }

  /* ---------- chart ---------- */
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function draw(cv, K, o) {
    o = o || {}; if (!cv || !K || !K.length) return;
    var W = cv.parentElement.clientWidth || 600, H = o.h || 320, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var show = Math.min(K.length, o.show || K.length), s0 = K.length - show, V = K.slice(s0), padR = o.mini ? 6 : 58, top = 10, pH = H * (o.obv ? .56 : .66) - top, vTop = H * (o.obv ? .6 : .7), vH = H * (o.obv ? .22 : .28) - 4, bw = (W - padR) / show;
    var lo = Infinity, hi = -Infinity; V.forEach(function (k) { lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); }); if (o.vwap) for (var q = s0; q < K.length; q++) if (o.vwap[q]) { lo = Math.min(lo, o.vwap[q]); hi = Math.max(hi, o.vwap[q]); }
    var rg = hi - lo || 1; lo -= rg * .05; hi += rg * .05;
    var y = function (p) { return top + (hi - p) / (hi - lo) * pH; }, x = function (i) { return (i - s0) * bw + bw / 2; };
    var mx = 0; V.forEach(function (k, j) { mx = Math.max(mx, k.v, o.avg ? (o.avg[s0 + j] || 0) : 0); });
    var mute = css("--mute", "#888"), line = css("--line", "#ddd"), ink = css("--ink", "#111");
    if (!o.mini) { g.font = "600 11px 'Instrument Sans',sans-serif"; g.fillStyle = mute; g.strokeStyle = line; for (var gi = 0; gi <= 3; gi++) { var gp = lo + (hi - lo) * gi / 3, gy = y(gp); g.globalAlpha = .5; g.beginPath(); g.moveTo(0, gy); g.lineTo(W - padR, gy); g.stroke(); g.globalAlpha = 1; g.fillText(gp.toFixed(gp < 10 ? 2 : gp < 1000 ? 1 : 0), W - padR + 6, gy + 4); } }
    if (o.hi != null && o.hi >= s0) { g.fillStyle = "rgba(139,92,246,.13)"; g.fillRect(x(o.hi) - bw * .7, 0, bw * 1.4, H); }
    V.forEach(function (k, j) {
      var i = s0 + j, X = x(i), up = k.c >= k.o, col = up ? "#16a34a" : "#ef4444", lab = o.lab && o.lab[i];
      var vh = mx ? k.v / mx * vH : 0; g.fillStyle = lab ? (lab === "hot" ? "#8b5cf6" : lab) : up ? "rgba(22,163,74,.45)" : "rgba(239,68,68,.45)"; g.fillRect(X - bw * .36, vTop + vH - vh, Math.max(1, bw * .72), vh);
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(X, y(k.h)); g.lineTo(X, y(k.l)); g.stroke();
      g.fillStyle = col; var yo = y(k.o), yc = y(k.c); g.fillRect(X - bw * .36, Math.min(yo, yc), Math.max(1, bw * .72), Math.max(1, Math.abs(yc - yo)));
    });
    if (o.avg) { g.strokeStyle = "#f59e0b"; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); var st = false; for (var a = s0; a < K.length; a++) { if (!o.avg[a]) continue; var ay = vTop + vH - o.avg[a] / mx * vH; if (!st) { g.moveTo(x(a), ay); st = true; } else g.lineTo(x(a), ay); } g.stroke(); g.setLineDash([]); }
    if (o.vwap) { g.strokeStyle = "#3b82f6"; g.lineWidth = 2; g.beginPath(); var st2 = false; for (var w = s0; w < K.length; w++) { if (!o.vwap[w]) { st2 = false; continue; } if (!st2) { g.moveTo(x(w), y(o.vwap[w])); st2 = true; } else g.lineTo(x(w), y(o.vwap[w])); } g.stroke(); }
    if (o.obv) { var ob = o.obv.slice(s0), omn = Math.min.apply(null, ob), omx = Math.max.apply(null, ob), oT = H * .85, oH = H * .13; g.strokeStyle = "#8b5cf6"; g.lineWidth = 2; g.beginPath(); ob.forEach(function (v, j) { var Y = oT + oH - (v - omn) / ((omx - omn) || 1) * oH; if (!j) g.moveTo(x(s0 + j), Y); else g.lineTo(x(s0 + j), Y); }); g.stroke(); g.fillStyle = mute; g.font = "700 10px 'Instrument Sans',sans-serif"; g.fillText("OBV", 4, oT + 10); }
    if (o.marks) o.marks.forEach(function (m) { if (m.i < s0) return; var X = x(m.i), Y = y(K[m.i].h) - 8; g.fillStyle = m.c || "#8b5cf6"; g.beginPath(); g.arc(X, Y - 8, 9, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.font = "800 10px 'Instrument Sans',sans-serif"; g.textAlign = "center"; g.fillText(m.t, X, Y - 4.5); g.textAlign = "left"; });
    if (o.legend && !o.mini) { g.font = "700 11px 'Instrument Sans',sans-serif"; var lx = 6, items = [["#f59e0b", o.avgLabel || "avg volume"]].concat(o.vwap ? [["#3b82f6", "VWAP"]] : []); items.forEach(function (it) { g.fillStyle = it[0]; g.fillRect(lx, vTop - 12, 14, 3); g.fillStyle = ink; g.fillText(it[1], lx + 18, vTop - 8); lx += g.measureText(it[1]).width + 34; }); }
  }

  /* ---------- content ---------- */
  var TABS = [["start", "🏁", "Start"], ["sim", "🎛️", "Scenario lab"], ["vpa", "📚", "VPA playbook"], ["tf", "⏱️", "Timeframes"], ["desk", "🏦", "Hedge fund desk"], ["read", "📈", "Read any ticker"], ["quiz", "🎮", "Quiz"]];
  // scenario: [id, emoji, name, event-bar builder, [low, normal, high, extreme] meanings, tip]
  var SC = [
    ["rise", "📈", "Price rises", function (p) { return { o: p, h: p * 1.035, l: p * .998, c: p * 1.032 }; }, ["Rally on fumes. Price went up but hardly anyone traded. Few buyers believe it, so it often fades. Don’t chase.", "A routine up day. Nothing special yet; let the next bars confirm.", "Effort matches result: real buyers are pushing. That’s strength. Pullbacks on lighter volume tend to get bought.", "Early in a trend, it’s a power move. After a long run, it may be a buying climax (late buyers in, pros out). Watch the next bar."], "Healthy uptrends: volume swells on up days and shrinks on pullbacks."],
    ["drop", "📉", "Price drops", function (p) { return { o: p, h: p * 1.002, l: p * .965, c: p * .968 }; }, ["Drifting lower on light volume means a lack of buyers, not panic. In an uptrend this is often a harmless pullback (no supply).", "Ordinary selling. Watch where it stops.", "Real selling. Sellers are in control, and breaking support on heavy volume deserves respect.", "Capitulation if it comes after a long fall: weak hands dump, strong hands absorb. Look for the low to hold on lighter volume next."], "A falling price with falling volume is a much smaller worry than a fall on surging volume."],
    ["flat", "➖", "Flat / sideways", function (p) { return { o: p, h: p * 1.006, l: p * .994, c: p * 1.001 }; }, ["Quiet. Interest has dried up. Inside a base, very low volume means the spring is coiling before a move.", "Balance: buyers and sellers agree on price for now.", "Lots of shares but no movement = absorption. A big player is soaking up orders. At lows that’s accumulation; at highs, distribution.", "A huge battle with no progress. It often comes right before a big reversal or breakout."], "Watch which way it breaks after the churn: that tells you who won."],
    ["good", "🎉", "Good news", function (p) { return { o: p * 1.04, h: p * 1.075, l: p * 1.035, c: p * 1.07 }; }, ["Great headline, nobody buying. The market doesn’t care or it was already priced in. The gap may fill.", "A modest reaction. Keep an eye on whether the gap holds.", "Institutions agree with the news and are buying hard. Gaps like this often hold; watch the first pullback to VWAP.", "A big re-rating that can drift higher for days. But if the candle had closed near its low on this volume, smart money would have been selling into the news."], "Judge news by the close, not the open: where it finishes on big volume is what matters."],
    ["bad", "😱", "Bad news", function (p) { return { o: p * .95, h: p * .955, l: p * .91, c: p * .935 }; }, ["The market shrugs. Sellers aren’t in a hurry, and it can bounce.", "Some selling, but not a stampede.", "Funds are heading for the exit. Big holders need days to sell, so more downside is common.", "Panic. The long lower wick here shows buyers absorbing it, which hints at a possible bottom. A close at the lows would mean more pain."], "After panic volume, watch the next few days. Lower highs on fading volume means sellers are done."],
    ["earn", "📊", "Earnings day", function (p) { return { o: p * 1.03, h: p * 1.06, l: p * 1.01, c: p * 1.05 }; }, ["A yawn. Results matched expectations and nobody repositioned.", "Earnings usually bring 2–5× normal volume, so ‘normal’ here actually means low interest.", "Typical earnings energy. Judge the close and the next 3 days, not the volume alone.", "A major repricing. Mark this candle: its high, low and an anchored VWAP from here become key levels for weeks."], "Don’t compare earnings volume to a normal day. Compare it to past earnings days."],
    ["div", "💵", "Dividend (ex-date)", function (p) { return { o: p * .985, h: p * .99, l: p * .98, c: p * .986 }; }, ["The drop is mechanical: the dividend is paid out of the share price on the ex-date. It’s not selling pressure.", "Same thing. The price simply resets by about the dividend amount.", "Dividend-capture traders bought to collect it and are now selling. Volume around ex-dates says little about the trend.", "A special dividend or index funds adjusting. Don’t read it as bearish."], "Never read an ex-dividend gap down as weakness. Check the calendar first."],
    ["econ", "🏛️", "Economic day (CPI, Fed, jobs)", function (p) { return { o: p, h: p * 1.02, l: p * .975, c: p * 1.012 }; }, ["Before a big number, everyone waits and volume dries up. That quiet isn’t weakness.", "A normal macro reaction.", "The whole market is moving, so this volume is about the economy, not your stock. Compare your stock to SPY: stronger or weaker?", "A shock reaction. The first move after the release often reverses. Give it 15–30 minutes to settle."], "On macro days, relative strength vs SPY tells you more than raw volume."],
    ["inside", "📦", "Inside day", function (p) { return { o: p * 1.002, h: p * 1.008, l: p * .996, c: p * 1.004 }; }, ["The classic coil: a tight range inside yesterday on low volume. Energy is building. A break of yesterday’s high or low on rising volume is the signal.", "A pause day. Mark yesterday’s high and low.", "High volume but no range = absorption. A big order is being worked. Expect a bigger move soon, and the breakout direction tells you who won.", "Heavy hidden activity. Get ready: these often lead to the biggest moves."], "Inside day + low volume + tight range = one of the best setups for a breakout trade."],
    ["brk", "🚀", "Breakout above resistance", function (p) { return { o: p * 1.005, h: p * 1.05, l: p * 1.002, c: p * 1.046 }; }, ["High fake-out risk. Breakouts without volume often fall back into the range.", "OK but unconvincing; it wants follow-through tomorrow.", "Confirmed. A common rule of thumb is about 1.5× average volume or more for a real breakout.", "Very strong. If price is already stretched, it can be climactic; the best entries often come on a light-volume retest of the breakout level."], "Real breakout: volume up. Then the retest: volume down. That combination is gold."],
    ["upw", "📌", "Long upper wick at a high", function (p) { return { o: p * 1.005, h: p * 1.05, l: p * .998, c: p * 1.004 }; }, ["A weak poke higher that nobody followed. A mild warning.", "Some selling showed up at the highs.", "Upthrust: price was pushed up, then sellers slammed it back. Supply is waiting above. Bearish.", "A possible buying-climax top. Protect profits."], "A wick on big volume means a fight happened there. Remember that price level."],
    ["lowk", "🪝", "Long lower wick at a low", function (p) { return { o: p * .995, h: p * 1.002, l: p * .95, c: p * .998 }; }, ["A test: price dipped and sellers didn’t show up. No supply, which is bullish if the low holds.", "Some buying at the lows.", "Stopping volume: big buyers absorbed the selling. A potential bottom.", "A selling climax, often the low of the whole move."], "Low volume on a retest of a high-volume low = the classic ‘test’ that confirms a bottom."]
  ];
  var LVL = [[0.5, "Low", "#94a3b8"], [1, "Normal", "#64748b"], [1.8, "High", "#8b5cf6"], [3.2, "Extreme", "#ec4899"]];
  function zone(v) { return v < 0.75 ? 0 : v < 1.4 ? 1 : v < 2.6 ? 2 : 3; }
  var VPA = [
    ["ev", "⚖️", "Effort vs result", "Volume is the effort; the price spread is the result. If they match, the move is real (validation). If they don’t, something’s off (an anomaly), and anomalies are where the money is.", "seqEffort"],
    ["sc", "🛑", "Selling climax", "After a long fall, a burst of huge volume with a long lower wick. Weak holders panic-sell to strong buyers. It often marks the low.", "seqSC"],
    ["bc", "🔝", "Buying climax", "After a long rally, huge volume but the candle can’t hold its highs. Excited buyers are taking shares off the pros’ hands. Often the top.", "seqBC"],
    ["sv", "🪝", "Stopping volume", "Heavy volume on down bars where the candles start closing off their lows. Buyers are absorbing the selling, like brakes on a car.", "seqSV"],
    ["nd", "🥱", "No demand", "A narrow up candle on lower volume than the last two bars, in an uptrend. Buyers aren’t interested, so the rally is tiring.", "seqND"],
    ["ns", "🤫", "No supply / test", "A narrow down candle on very low volume. Sellers have dried up. After a climax, a low-volume test of the low is the green light.", "seqNS"],
    ["ut", "📌", "Upthrust", "Price spikes above resistance, then closes back down on high volume. A trap for breakout buyers, and the pros sold into it.", "seqUT"],
    ["sp", "🌱", "Spring / shakeout", "Price dips below support to scare people out, then snaps back. Better when the snap-back comes on rising volume. A classic accumulation trick.", "seqSP"],
    ["acc", "🧺", "Accumulation", "A sideways range after a fall, with high volume on down moves that go nowhere. Big players quietly fill their bags before the markup.", "seqACC"],
    ["dist", "📤", "Distribution", "A sideways range after a rise, with heavy volume on rallies that don’t make progress. The pros are unloading to the crowd.", "seqDIST"],
    ["tr", "🌊", "Trend volume", "Healthy trends: volume expands in the trend’s direction and shrinks on pullbacks. When rallies come on falling volume, the trend is running out of fuel.", "seqTR"],
    ["sr", "🧱", "Volume at support / resistance", "High volume at a level means it really matters to big players. A break through a high-volume level, on volume, is a big deal.", "seqSR"]
  ];
  function seq(name) {
    var K, p;
    var fin = function (A) { return A; };
    if (name === "seqEffort") { K = bars(16, .1, .012, 1e6, 5); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.04, l: p * .999, c: p * 1.038, v: 2.6e6 }); p *= 1.038; K.push({ o: p, h: p * 1.035, l: p * .998, c: p * 1.032, v: .45e6 }); return K; }
    if (name === "seqSC") { K = bars(18, -.9, .014, 1e6, 7); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.005, l: p * .93, c: p * .99, v: 3.6e6 }); K = K.concat(bars(5, .3, .01, .7e6, 8, p * .99)); return K; }
    if (name === "seqBC") { K = bars(18, .9, .014, 1e6, 9); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.07, l: p * .995, c: p * 1.005, v: 3.6e6 }); K = K.concat(bars(5, -.4, .012, .9e6, 10, p)); return K; }
    if (name === "seqSV") { K = bars(14, -.8, .014, 1e6, 11); p = K[K.length - 1].c; for (var i = 0; i < 3; i++) { K.push({ o: p, h: p * 1.004, l: p * .965, c: p * .99, v: 2.4e6 }); p *= .99; } return K.concat(bars(4, .4, .01, .8e6, 12, p)); }
    if (name === "seqND") { K = bars(18, .7, .012, 1e6, 13); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.008, l: p * .998, c: p * 1.005, v: .4e6 }); return K.concat(bars(4, -.6, .012, 1e6, 14, p)); }
    if (name === "seqNS") { K = bars(18, .6, .012, 1e6, 15); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.002, l: p * .992, c: p * .995, v: .35e6 }); return K.concat(bars(4, .8, .012, 1.2e6, 16, p)); }
    if (name === "seqUT") { K = bars(18, .05, .01, 1e6, 17); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.05, l: p * .995, c: p * .998, v: 2.8e6 }); return K.concat(bars(4, -.6, .012, 1e6, 18, p)); }
    if (name === "seqSP") { K = bars(18, .02, .01, 1e6, 19); p = K[K.length - 1].c; K.push({ o: p, h: p * 1.002, l: p * .95, c: p * .96, v: 1.6e6 }); K.push({ o: p * .96, h: p * 1.02, l: p * .958, c: p * 1.015, v: 2.2e6 }); return K.concat(bars(3, .7, .01, 1.2e6, 20, p * 1.015)); }
    if (name === "seqACC") { K = bars(8, -1.2, .014, 1e6, 21); p = K[K.length - 1].c; var r = rng(22); for (var j = 0; j < 14; j++) { var dn = j % 3 === 0, o = p, c = dn ? p * .985 : p * 1.012; K.push({ o: o, h: Math.max(o, c) * 1.004, l: Math.min(o, c) * .996, c: c, v: dn ? 2e6 : .8e6 }); p = c * (1 + (r() - .5) * .004); } return K; }
    if (name === "seqDIST") { K = bars(8, 1.2, .014, 1e6, 23); p = K[K.length - 1].c; for (var m = 0; m < 14; m++) { var upb = m % 3 === 0, oo = p, cc = upb ? p * 1.015 : p * .988; K.push({ o: oo, h: Math.max(oo, cc) * 1.004, l: Math.min(oo, cc) * .996, c: cc, v: upb ? 2e6 : .8e6 }); p = cc; } return K; }
    if (name === "seqTR") { K = []; p = 50; for (var t = 0; t < 22; t++) { var pull = t % 5 === 4 || t % 5 === 3, o2 = p, c2 = pull ? p * .992 : p * 1.012; K.push({ o: o2, h: Math.max(o2, c2) * 1.003, l: Math.min(o2, c2) * .997, c: c2, v: pull ? .6e6 : 1.5e6 }); p = c2; } return K; }
    if (name === "seqSR") { K = bars(10, .2, .01, 1e6, 25); p = K[K.length - 1].c; for (var u = 0; u < 4; u++) { K.push({ o: p, h: p * 1.012, l: p * .99, c: p * .995, v: 2.2e6 }); } K.push({ o: p, h: p * 1.04, l: p * .998, c: p * 1.036, v: 2.8e6 }); return K.concat(bars(4, .6, .01, 1.1e6, 26, p * 1.036)); }
    return fin(bars(20, 0, .01, 1e6, 1));
  }

  /* ---------- render ---------- */
  function mount(el) {
    host = el; injectCss();
    el.innerHTML = '<div class="vo"><header class="vo-hero"><div><p class="vo-eye">Review & practice · Volume</p><h1>Read the <span>fuel</span> behind every move</h1><p class="vo-sub">Price tells you <b>what</b> happened. Volume tells you <b>how much conviction</b> was behind it. Learn to spot when the big money is buying, selling or faking it, on every timeframe.</p></div><div class="vo-xp"></div></header>' +
      '<nav class="vo-tabs">' + TABS.map(function (t) { return '<button type="button" data-vtab="' + t[0] + '"><i>' + t[1] + '</i>' + t[2] + '</button>'; }).join("") + '</nav><div class="vo-body"></div></div>';
    paintXp(); tab(T.tab);
  }
  function tab(t) { T.tab = t; S.tab = t; save(); [].forEach.call(host.querySelectorAll("[data-vtab]"), function (b) { b.classList.toggle("on", b.dataset.vtab === t); }); var b = host.querySelector(".vo-body"); b.innerHTML = ({ start: pStart, sim: pSim, vpa: pVpa, tf: pTf, desk: pDesk, read: pRead, quiz: pQuiz })[t](); after(t); }
  function after(t) { if (t === "sim") simDraw(); if (t === "vpa") vpaDraw(); if (t === "tf") tfDraw(); if (t === "desk") deskDraw(); if (t === "read") readPaint(); if (t === "quiz") quizNext(); if (t === "start") startDraw(); }

  function pStart() {
    var Q = [["up-hi", "📈", "🔊", "Price up + high volume", "Real buyers. Strength. ✅", "#16a34a"], ["up-lo", "📈", "🔈", "Price up + low volume", "Weak rally. No conviction. Be careful. ⚠️", "#f59e0b"], ["dn-hi", "📉", "🔊", "Price down + high volume", "Real selling, or panic near a bottom. 🚨", "#ef4444"], ["dn-lo", "📉", "🔈", "Price down + low volume", "Harmless pullback. Sellers aren’t pushing. 😌", "#3b82f6"]];
    return '<section class="vo-card vo-big"><h2>The one rule to remember 🧠</h2><p class="vo-lead"><b>Volume = effort. Price movement = result.</b> When effort and result match, believe the move. When they don’t, someone is up to something.</p><div class="vo-quad">' + Q.map(function (q) { return '<button type="button" class="vo-q" data-quad="' + q[0] + '" style="--c:' + q[5] + '"><span class="e">' + q[1] + q[2] + '</span><b>' + q[3] + '</b><span class="m">' + q[4] + '</span></button>'; }).join("") + '</div></section>' +
      '<section class="vo-card"><h2>See it 👀</h2><p class="vo-lead">Same up candle, different volume. Which one would you trust?</p><div class="vo-two"><div><div class="vo-chart"><canvas data-st="a"></canvas></div><p class="vo-cap ok">✅ Big volume: buyers mean it</p></div><div><div class="vo-chart"><canvas data-st="b"></canvas></div><p class="vo-cap warn">⚠️ Tiny volume: suspect move</p></div></div></section>' +
      '<section class="vo-card"><h2>Your path 🗺️</h2><div class="vo-path">' + [["sim", "🎛️", "Scenario lab", "Price up, down, news, earnings… slide the volume"], ["vpa", "📚", "VPA playbook", "Climaxes, no demand, tests, accumulation"], ["tf", "⏱️", "Timeframes", "1m, 2m, 5m, 15m, daily, weekly"], ["desk", "🏦", "Hedge fund desk", "VWAP, volume profile, OBV, auctions"], ["read", "📈", "Read any ticker", "Live charts with auto-labels"], ["quiz", "🎮", "Quiz", "What is the volume telling you?"]].map(function (x) { return '<button type="button" class="vo-step" data-go="' + x[0] + '"><i>' + x[1] + '</i><b>' + x[2] + '</b><small>' + x[3] + '</small></button>'; }).join("") + '</div><p class="vo-note">📖 Want to go deeper? Anna Coulling’s <i>A Complete Guide to Volume Price Analysis</i> is a great read. Her approach builds on Richard Wyckoff’s ideas from the early 1900s.</p></section>';
  }
  function startDraw() {
    var base = bars(14, .2, .012, 1e6, 31), p = base[base.length - 1].c, ev = { o: p, h: p * 1.035, l: p * .999, c: p * 1.032 };
    var A = base.concat([Object.assign({ v: 2.8e6 }, ev)]), Bk = base.concat([Object.assign({ v: .35e6 }, ev)]);
    var av = function (K) { return K.map(function (k, i) { return avgArr(K.map(function (x) { return x.v; }), 20, i); }); };
    draw(host.querySelector('[data-st="a"]'), A, { h: 200, avg: av(A), hi: A.length - 1, mini: true });
    draw(host.querySelector('[data-st="b"]'), Bk, { h: 200, avg: av(Bk), hi: Bk.length - 1, mini: true });
  }

  function pSim() {
    var s = SC.filter(function (x) { return x[0] === T.sc; })[0] || SC[0];
    return '<section class="vo-card"><h2>Scenario lab 🎛️</h2><p class="vo-lead">Pick what happened, then drag the volume slider. Watch the meaning change.</p><div class="vo-chips">' + SC.map(function (x) { return '<button type="button" data-sc="' + x[0] + '" class="' + (x[0] === T.sc ? "on" : "") + '">' + x[1] + ' ' + x[2] + '</button>'; }).join("") + '</div>' +
      '<div class="vo-sim"><div><div class="vo-chart"><canvas data-sim></canvas></div><div class="vo-slide"><label>🔊 Volume on the highlighted day: <b data-lvl>' + T.lvl.toFixed(1) + '× average</b></label><input type="range" min="0.2" max="5" step="0.1" value="' + T.lvl + '" data-vs><div class="vo-zones">' + LVL.map(function (l, i) { return '<span data-z="' + i + '" style="--c:' + l[2] + '">' + l[1] + '</span>'; }).join("") + '</div></div></div><div class="vo-meaning"></div></div></section>';
  }
  function simDraw() {
    var s = SC.filter(function (x) { return x[0] === T.sc; })[0] || SC[0], base = bars(24, T.sc === "drop" || T.sc === "lowk" || T.sc === "bad" ? -.4 : T.sc === "upw" || T.sc === "brk" ? .5 : .1, .011, 1e6, 41), p = base[base.length - 1].c, ev = s[3](p);
    var K = base.concat([Object.assign({ v: T.lvl * 1e6 }, ev)]), avg = K.map(function (k, i) { return avgArr(K.map(function (x) { return x.v; }), 20, i); });
    draw(host.querySelector("[data-sim]"), K, { h: 300, avg: avg, hi: K.length - 1, lab: (function () { var o = {}; o[K.length - 1] = "hot"; return o; })(), legend: true, avgLabel: "20-day average volume" });
    var z = zone(T.lvl), m = host.querySelector(".vo-meaning");
    [].forEach.call(host.querySelectorAll("[data-z]"), function (e) { e.classList.toggle("on", +e.dataset.z === z); });
    m.innerHTML = '<div class="vo-mcard" style="--c:' + LVL[z][2] + '"><small>' + s[1] + ' ' + esc(s[2]) + ' · ' + LVL[z][1] + ' volume</small><p>' + esc(s[4][z]) + '</p></div><div class="vo-tip">💡 ' + esc(s[5]) + '</div><div class="vo-all">' + s[4].map(function (t, i) { return '<div class="' + (i === z ? "on" : "") + '"><b style="color:' + LVL[i][2] + '">' + LVL[i][1] + '</b> ' + esc(t) + '</div>'; }).join("") + '</div>';
    if (!S.done["sim-" + T.sc + "-" + z]) { S.done["sim-" + T.sc + "-" + z] = 1; save(); var n = Object.keys(S.done).filter(function (k) { return k.indexOf("sim-") === 0; }).length; if (n % 4 === 0) xp(10, n + " scenario readings"); }
  }

  function pVpa() {
    return '<section class="vo-card"><h2>The VPA playbook 📚</h2><p class="vo-lead">The patterns pros watch for. Tap a card to flip it; the purple bar is the one that matters.</p><div class="vo-vgrid">' + VPA.map(function (v) { return '<button type="button" class="vo-flip' + (S.done["vpa-" + v[0]] ? " done" : "") + '" data-vpa="' + v[0] + '"><span class="f"><span class="h"><i>' + v[1] + '</i><b>' + esc(v[2]) + '</b></span><span class="vo-chart"><canvas data-vc="' + v[0] + '"></canvas></span><small>tap to learn what it means</small></span><span class="b"><span class="h"><i>' + v[1] + '</i><b>' + esc(v[2]) + '</b></span><span class="t">' + esc(v[3]) + '</span></span></button>'; }).join("") + '</div><p class="vo-note">These ideas come from Wyckoff and are covered in depth in Anna Coulling’s <i>A Complete Guide to Volume Price Analysis</i>.</p></section>';
  }
  function vpaDraw() {
    VPA.forEach(function (v) {
      var cv = host.querySelector('[data-vc="' + v[0] + '"]'); if (!cv) return; var K = seq(v[4]), avg = K.map(function (k, i) { return avgArr(K.map(function (x) { return x.v; }), 20, i); });
      var mxI = 0, mn = 0; K.forEach(function (k, i) { if (k.v > K[mxI].v) mxI = i; if (k.v < K[mn].v) mn = i; });
      var key = /ND|NS/.test(v[4]) ? K.length - 5 : /Effort/.test(v[4]) ? K.length - 1 : /SP/.test(v[4]) ? K.length - 4 : mxI, lab = {}; lab[key] = "hot";
      if (/ACC|DIST|TR/.test(v[4])) lab = {};
      draw(cv, K, { h: 150, mini: true, avg: avg, lab: lab });
    });
  }

  var TF = {
    "1m": ["1-minute", "Scalping & entries", "Very noisy. Every print shows. The first 5–10 minutes and the last 10 minutes dwarf midday.", "Compare each minute to the same minute on prior days (time-of-day relative volume), never to the bar before it.", "A 1-min bar at 3× its normal for that time = a real burst of interest. Look for it at key levels (VWAP, prior day high/low)."],
    "2m": ["2-minute", "Fast day trading", "Still noisy but cleaner than 1-minute. Popular with momentum traders who want a little less chop.", "Volume spikes on the first pullback after the open often mark the day’s real direction.", "Use it to time entries off VWAP and opening-range breaks."],
    "5m": ["5-minute", "The day trader’s workhorse", "Balances noise and detail. Shows the classic U-shape: heavy open, quiet lunch, heavy close.", "A breakout on the 5-min with volume above the open’s average is strong; a midday breakout on lunch volume is suspect.", "Track relative volume (RVOL) by time of day; above 2 means the stock is ‘in play’."],
    "15m": ["15-minute", "Intraday swings", "Smooths the noise. Big volume clusters here often mark where funds were working orders.", "Look for 2–3 heavy bars at the same price: that’s an intraday high-volume node and it will act as support or resistance.", "Great for seeing absorption: big bars that go nowhere."],
    "1d": ["Daily", "Swing trades", "Each bar is a whole day of decisions. Compare to the 50-day average volume.", "Breakouts want 1.5×+ average. Pullbacks want below-average volume. Climaxes stand out at 3×+.", "Earnings, news and index rebalances create spikes, so always ask why the volume came."],
    "1wk": ["Weekly", "Big picture: what are the funds doing?", "Weekly volume shows institutional accumulation and distribution that daily charts hide.", "Rising weekly volume as price bases = accumulation. Rising weekly volume as price stalls at highs = distribution.", "One huge weekly bar after a long decline is often a capitulation week."]
  };
  function pTf() {
    var t = TF[T.tf];
    return '<section class="vo-card"><h2>Volume on every timeframe ⏱️</h2><div class="vo-chips">' + Object.keys(TF).map(function (k) { return '<button type="button" data-tf="' + k + '" class="' + (k === T.tf ? "on" : "") + '">' + TF[k][0] + '</button>'; }).join("") + '</div>' +
      '<div class="vo-tfgrid"><div class="vo-tfinfo"><h3>' + t[0] + ' <small>' + t[1] + '</small></h3><div class="vo-tfrow"><i>🔍</i><div><b>What it looks like</b><p>' + esc(t[2]) + '</p></div></div><div class="vo-tfrow"><i>📏</i><div><b>How to judge “big”</b><p>' + esc(t[3]) + '</p></div></div><div class="vo-tfrow"><i>🎯</i><div><b>How to use it</b><p>' + esc(t[4]) + '</p></div></div></div><div><div class="vo-chart"><canvas data-tfc></canvas></div><p class="vo-note center">' + (/m$/.test(T.tf) ? "A typical trading day: the volume U-shape (example)" : "Example: volume grows as the trend gets going") + '</p></div></div></section>' +
      '<section class="vo-card"><h2>The intraday U-shape ⏰</h2><p class="vo-lead">Most volume happens near the open and the close. That’s why <b>1 million shares at 9:31 is normal</b>, while <b>1 million at 12:30 is a huge deal</b>.</p><div class="vo-day"><canvas data-uday></canvas></div><div class="vo-dayl"><span><b>9:30–10:00</b> 🔔 Opening rush: overnight orders, news reactions, the highest volume of the day</span><span><b>11:30–2:00</b> 🥪 Lunch lull: thin volume, fake breakouts are common</span><span><b>3:00–4:00</b> ⚡ Power hour: funds finishing orders</span><span><b>4:00</b> 🏁 Closing auction: a huge print as index funds and big players trade at the close</span></div><button type="button" class="vo-btn" data-realday>📊 Show the real SPY pattern (last 20 days)</button><p class="vo-note" data-realnote></p></section>';
  }
  function uShape(n) { var a = []; for (var i = 0; i < n; i++) { var x = i / (n - 1); a.push(0.35 + 2.4 * Math.pow(1 - x, 6) + 1.2 * Math.pow(x, 5) + (i === n - 1 ? 1.6 : 0)); } return a; }
  function tfDraw() {
    var cv = host.querySelector("[data-tfc]"), K;
    if (/m$/.test(T.tf)) { var n = { "1m": 78, "2m": 78, "5m": 78, "15m": 26 }[T.tf], u = uShape(n), r = rng(51), p = 100; K = u.map(function (v, i) { var o = p, c = p * (1 + (r() - .5) * .004 * v); p = c; return { o: o, h: Math.max(o, c) * (1 + r() * .001 * v), l: Math.min(o, c) * (1 - r() * .001 * v), c: c, v: v * 1e5 * (0.8 + r() * .4) }; }); }
    else K = seq("seqTR").concat(bars(10, .8, .012, 1.6e6, 52, 60));
    draw(cv, K, { h: 260, mini: true, avg: K.map(function (k, i) { return avgArr(K.map(function (x) { return x.v; }), 20, i); }) });
    dayDraw(uShape(26));
  }
  function dayDraw(vals, labels) {
    var cv = host.querySelector("[data-uday]"); if (!cv) return; var W = cv.parentElement.clientWidth || 600, H = 170, dpr = window.devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); var mx = Math.max.apply(null, vals), bw = W / vals.length;
    vals.forEach(function (v, i) { var h = v / mx * (H - 26), x = i * bw; var grd = g.createLinearGradient(0, H - 20 - h, 0, H - 20); grd.addColorStop(0, i < 3 || i > vals.length - 5 ? "#8b5cf6" : "#c4b5fd"); grd.addColorStop(1, "#ede9fe"); g.fillStyle = grd; rr(g, x + 2, H - 20 - h, bw - 4, h, 4); g.fill(); });
    g.fillStyle = css("--mute", "#888"); g.font = "700 11px 'Instrument Sans',sans-serif"; (labels || ["9:30", "11:00", "12:30", "2:00", "3:30"]).forEach(function (t, i, a) { g.fillText(t, Math.min(W - 34, i / (a.length - 1) * (W - 30)), H - 4); });
  }
  function realDay() {
    var So = window.stockspotSocial, note = host.querySelector("[data-realnote]"); if (!So || !So.candles) { note.textContent = "Sign in to load real prices."; return; }
    note.textContent = "Loading SPY 15-minute bars…";
    So.candles({ symbol: "SPY", interval: "15m", start: String(Date.now() - 32 * 864e5), end: String(Date.now()) }).then(function (r) {
      var K = (r && r.candles) || []; if (!K.length) { note.textContent = (r && r.error) || "No data right now."; return; }
      var by = {}, ny = function (t) { return new Date(t).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", hour12: false }); };
      K.forEach(function (k) { var s = ny(k.t); (by[s] = by[s] || []).push(k.v); });
      var keys = Object.keys(by).filter(function (s) { var h = +s.split(":")[0], m = +s.split(":")[1]; return (h > 9 || (h === 9 && m >= 30)) && h < 16; }).sort(function (a, b) { var A = a.split(":"), B = b.split(":"); return (+A[0] * 60 + +A[1]) - (+B[0] * 60 + +B[1]); });
      var vals = keys.map(function (s) { return by[s].reduce(function (a, b) { return a + b; }, 0) / by[s].length; });
      dayDraw(vals, [keys[0], keys[Math.floor(keys.length / 4)], keys[Math.floor(keys.length / 2)], keys[Math.floor(keys.length * 3 / 4)], keys[keys.length - 1]]);
      var mx = vals.indexOf(Math.max.apply(null, vals)), mn = vals.indexOf(Math.min.apply(null, vals));
      note.innerHTML = "Real SPY average volume per 15 minutes (New York time). Busiest: <b>" + keys[mx] + "</b>. Quietest: <b>" + keys[mn] + "</b>, about " + (vals[mx] / vals[mn]).toFixed(1) + "× less."; learn("realday", 10, "real U-shape");
    }).catch(function () { note.textContent = "Couldn’t load SPY right now."; });
  }

  var DESK = [
    ["vwap", "📏", "VWAP (volume-weighted average price)", "The average price paid today, weighted by volume. Big funds are judged on whether they bought below it or sold above it, so they defend it.", ["Price above VWAP = buyers in control today.", "Price below VWAP = sellers in control.", "First pullback to VWAP in a strong stock is a classic entry.", "VWAP resets each day."]],
    ["avwap", "⚓", "Anchored VWAP", "VWAP started from an important event: earnings, a gap, a major low. It shows the average cost of everyone who bought since then.", ["Price above it = most buyers since the event are in profit (support).", "Below it = most are underwater and may sell on rallies (resistance).", "Pros anchor to earnings days, gaps and 52-week highs/lows."]],
    ["vp", "📊", "Volume profile", "Volume plotted sideways by price instead of time. It shows where the most shares changed hands.", ["POC (point of control) = the price with the most volume, a magnet.", "Value area = where about 70% of volume traded.", "High-volume nodes = support/resistance.", "Low-volume gaps = price moves through them fast."]],
    ["obv", "➕", "OBV (on-balance volume)", "A running total: add the day’s volume on up days, subtract it on down days. It shows whether volume is flowing in or out.", ["OBV making new highs before price = accumulation (bullish).", "Price making highs but OBV not = distribution (warning).", "Divergences matter more than the level."]],
    ["rvol", "🔥", "Relative volume (RVOL)", "Today’s volume divided by normal volume for this time of day. Desks scan for high-RVOL names because that’s where the action and liquidity are.", ["RVOL above 2 = ‘in play’.", "High RVOL + a catalyst = institutions repositioning.", "Low RVOL breakouts are suspect."]],
    ["auct", "🏁", "Opening & closing auctions", "Exchanges run auctions at the open and close. Index funds and many big orders trade in the closing auction, which can be one of the largest prints of the day.", ["A huge closing print doesn’t always mean sentiment; it can be index rebalancing.", "Watch the last 10 minutes: who wins the close often wins tomorrow’s open."]],
    ["algo", "🤖", "How funds hide size", "Big funds slice orders into small pieces with algorithms (VWAP and TWAP algos, iceberg orders) so nobody notices. That steady, unusual volume without big price moves is absorption.", ["Repeated same-size prints at one price = an iceberg order.", "Steady buying all day without a price spike = someone accumulating.", "Use the 15-min chart to see those clusters."]],
    ["dark", "🌑", "Dark pools & block trades", "A large share of US stock volume trades off-exchange (dark pools, internalizers), and big blocks are often reported after the fact. You see the print, not who did it.", ["Huge single prints after hours or at odd prices = block trades.", "Block prices often become levels price respects.", "Don’t read every dark print as bullish or bearish; context matters."]],
    ["special", "📅", "Special volume days", "Some days have huge volume for mechanical reasons, not opinions.", ["Monthly options expiration (third Friday) and quarterly ‘quad witching’.", "Index rebalances (S&P, Russell) at the close.", "Ex-dividend dates and fund distributions.", "Ask why before you trade the spike."]]
  ];
  function pDesk() {
    return '<section class="vo-card"><h2>The hedge fund desk 🏦</h2><p class="vo-lead">How professionals actually use volume. Open a card and play with the chart.</p><div class="vo-desk">' + DESK.map(function (d) { var open = T.desk === d[0]; return '<div class="vo-dk' + (open ? " open" : "") + '"><button type="button" class="vo-dkh" data-desk="' + d[0] + '"><i>' + d[1] + '</i><b>' + esc(d[2]) + '</b><span>' + (open ? "▲" : "▼") + '</span></button>' + (open ? '<div class="vo-dkb"><p>' + esc(d[3]) + '</p><ul>' + d[4].map(function (x) { return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>' + (/vwap|avwap|vp|obv/.test(d[0]) ? '<div class="vo-chart"><canvas data-dk="' + d[0] + '"></canvas></div>' : '') + '</div>' : '') + '</div>'; }).join("") + '</div></section>';
  }
  function deskDraw() {
    if (!T.desk) return; var cv = host.querySelector('[data-dk="' + T.desk + '"]'); if (!cv) { learn("desk-" + T.desk, 6, "desk lesson"); return; }
    var K = bars(60, .15, .014, 1e6, 61);
    if (T.desk === "vwap") { var r = rng(62), p = 100; K = uShape(78).map(function (v) { var o = p, c = p * (1 + (r() - .47) * .004); p = c; return { o: o, h: Math.max(o, c) * 1.001, l: Math.min(o, c) * .999, c: c, v: v * 1e5 }; }); var pv = 0, vv = 0, vw = K.map(function (k) { pv += (k.h + k.l + k.c) / 3 * k.v; vv += k.v; return pv / vv; }); draw(cv, K, { h: 260, vwap: vw, legend: true }); }
    else if (T.desk === "avwap") { var a = 25, pv2 = 0, vv2 = 0, aw = K.map(function (k, i) { if (i < a) return null; pv2 += (k.h + k.l + k.c) / 3 * k.v; vv2 += k.v; return pv2 / vv2; }); K[a].v *= 3; draw(cv, K, { h: 260, vwap: aw, marks: [{ i: a, t: "E", c: "#f59e0b" }], legend: true }); }
    else if (T.desk === "obv") { var o = 0, ob = K.map(function (k, i) { if (i) o += K[i].c >= K[i - 1].c ? k.v : -k.v; return o; }); draw(cv, K, { h: 300, obv: ob }); }
    else if (T.desk === "vp") { volProfile(cv, K); }
    learn("desk-" + T.desk, 6, "desk lesson");
  }
  function volProfile(cv, K) {
    var W = cv.parentElement.clientWidth || 600, H = 280, dpr = window.devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var lo = Math.min.apply(null, K.map(function (k) { return k.l; })), hi = Math.max.apply(null, K.map(function (k) { return k.h; })), N = 24, bins = new Array(N).fill(0);
    K.forEach(function (k) { var b = Math.min(N - 1, Math.floor(((k.h + k.l + k.c) / 3 - lo) / (hi - lo) * N)); bins[b] += k.v; });
    var mx = Math.max.apply(null, bins), poc = bins.indexOf(mx), tot = bins.reduce(function (a, b) { return a + b; }, 0), va = [poc], acc = mx, L = poc, R = poc;
    while (acc < tot * .7) { var up = R + 1 < N ? bins[R + 1] : -1, dn = L - 1 >= 0 ? bins[L - 1] : -1; if (up >= dn) { R++; acc += up; } else { L--; acc += dn; } }
    var cw = W * .62, bh = (H - 10) / N;
    var y = function (p) { return 5 + (hi - p) / (hi - lo) * (H - 10); }, bw = cw / K.length;
    K.forEach(function (k, i) { var X = i * bw + bw / 2, col = k.c >= k.o ? "#16a34a" : "#ef4444"; g.strokeStyle = col; g.beginPath(); g.moveTo(X, y(k.h)); g.lineTo(X, y(k.l)); g.stroke(); g.fillStyle = col; g.fillRect(X - bw * .35, Math.min(y(k.o), y(k.c)), bw * .7, Math.max(1, Math.abs(y(k.o) - y(k.c)))); });
    bins.forEach(function (v, i) { var w = v / mx * (W - cw - 70), yy = H - 5 - (i + 1) * bh; g.fillStyle = i === poc ? "#f59e0b" : i >= L && i <= R ? "rgba(139,92,246,.55)" : "rgba(139,92,246,.2)"; g.fillRect(cw + 10, yy + 1, w, bh - 2); });
    g.fillStyle = "#f59e0b"; g.font = "800 11px 'Instrument Sans',sans-serif"; g.fillText("POC", W - 52, H - 5 - (poc + .5) * bh + 4); g.fillStyle = css("--mute", "#888"); g.fillText("Value area", W - 72, H - 5 - (R + 1) * bh - 4);
    g.strokeStyle = "#f59e0b"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, H - 5 - (poc + .5) * bh); g.lineTo(cw, H - 5 - (poc + .5) * bh); g.stroke(); g.setLineDash([]);
  }

  var RD = { tf: "1d", K: null, err: "", sym: "" };
  var RANGE = { "1m": 5, "2m": 10, "5m": 20, "15m": 40, "1d": 420, "1wk": 1900 }, SHOW = { "1m": 390, "2m": 195, "5m": 156, "15m": 130, "1d": 160, "1wk": 156 };
  function pRead() {
    return '<section class="vo-card"><h2>Read any ticker 📈</h2><p class="vo-lead">Type a stock. We’ll highlight the bars where volume says something and explain what it means.</p><form class="vo-row" data-rf><input class="vo-in" name="s" placeholder="e.g. NVDA, TSLA, SPY" value="' + esc(RD.sym) + '" maxlength="10" autocomplete="off"><button class="vo-btn" type="submit">Read it</button></form><div class="vo-chips">' + Object.keys(TF).map(function (k) { return '<button type="button" data-rtf="' + k + '" class="' + (k === RD.tf ? "on" : "") + '">' + TF[k][0] + '</button>'; }).join("") + '</div><div class="vo-rbody"></div></section>';
  }
  function readLoad() {
    var So = window.stockspotSocial, b = host.querySelector(".vo-rbody"); if (!RD.sym) return;
    if (!So || !So.candles) { b.innerHTML = '<p class="vo-warn">Sign in to load real prices.</p>'; return; }
    b.innerHTML = '<p class="vo-note">Loading ' + esc(RD.sym) + ' (' + TF[RD.tf][0] + ')…</p>';
    So.candles({ symbol: RD.sym, interval: RD.tf, start: String(Date.now() - RANGE[RD.tf] * 864e5), end: String(Date.now()) }).then(function (r) {
      var K = (r && r.candles) || []; if (!K.length) { RD.K = null; b.innerHTML = '<p class="vo-warn">' + esc((r && r.error) || "No data for " + RD.sym) + '</p>'; return; }
      RD.K = K.filter(function (k) { return k.v > 0; }); readPaint(); learn("read-" + RD.tf, 8, "read a " + TF[RD.tf][0] + " chart");
    }).catch(function () { b.innerHTML = '<p class="vo-warn">Couldn’t load that ticker.</p>'; });
  }
  function readPaint() {
    var b = host.querySelector(".vo-rbody"); if (!b) return; var K = RD.K; if (!K) { if (!RD.sym) b.innerHTML = '<p class="vo-note">Tip: try the same stock on 5-minute and daily to see how the story changes.</p>'; return; }
    var intra = /m$/.test(RD.tf), ny = function (t) { return intra ? new Date(t).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : new Date(t).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }); };
    var dayOf = function (t) { return new Date(t).toLocaleDateString("en-US", { timeZone: "America/New_York" }); }, tod = function (t) { return new Date(t).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }); };
    var avg = [], vw = null;
    if (intra) { var by = {}; K.forEach(function (k, i) { var key = tod(k.t), L = by[key] || []; avg[i] = L.length >= 2 ? L.slice(-10).reduce(function (a, c) { return a + c; }, 0) / Math.min(10, L.length) : avgArr(K.map(function (x) { return x.v; }), 20, i); k.avgV = avg[i]; L.push(k.v); by[key] = L; });
      var d0 = "", pv = 0, vv = 0; vw = K.map(function (k) { var d = dayOf(k.t); if (d !== d0) { d0 = d; pv = 0; vv = 0; } pv += (k.h + k.l + k.c) / 3 * k.v; vv += k.v; return pv / vv; }); }
    else { K.forEach(function (k, i) { avg[i] = avgArr(K.map(function (x) { return x.v; }), RD.tf === "1d" ? 50 : 20, i); k.avgV = avg[i]; }); }
    var o = 0, ob = K.map(function (k, i) { if (i) o += K[i].c >= K[i - 1].c ? k.v : -k.v; return o; });
    var show = Math.min(K.length, SHOW[RD.tf]), s0 = K.length - show, found = [];
    for (var i = Math.max(s0, 21); i < K.length; i++) { var c = classify(K, i); if (c) found.push({ i: i, c: c, rv: K[i].v / (avg[i] || 1) }); }
    found = found.sort(function (a, b) { return Math.abs(Math.log(b.rv)) - Math.abs(Math.log(a.rv)); }).slice(0, 12).sort(function (a, b) { return a.i - b.i; });
    var col = { bull: "#16a34a", bear: "#ef4444", neutral: "#8b5cf6" }, lab = {}, marks = found.map(function (f, n) { lab[f.i] = col[CL[f.c][3]]; return { i: f.i, t: String(n + 1), c: col[CL[f.c][3]] }; });
    var last = K[K.length - 1], lrv = last.v / (avg[K.length - 1] || 1), pTr = (K[K.length - 1].c - K[s0].c) / K[s0].c, oTr = ob[K.length - 1] - ob[s0];
    var div = pTr > 0 && oTr < 0 ? "⚠️ Price is up over this view but OBV is down: volume is leaving on rallies (possible distribution)." : pTr < 0 && oTr > 0 ? "👀 Price is down but OBV is up: volume is coming in on up bars (possible accumulation)." : "✅ OBV agrees with price. Volume confirms the trend.";
    b.innerHTML = '<div class="vo-rsum"><div><small>' + esc(RD.sym) + ' · ' + TF[RD.tf][0] + '</small><b>' + last.c.toFixed(2) + '</b></div><div><small>Last bar volume</small><b class="' + (lrv >= 1.5 ? "hi" : lrv < .7 ? "lo" : "") + '">' + lrv.toFixed(1) + '× ' + (intra ? "normal for this time" : "average") + '</b></div><div class="wide"><small>OBV check</small><span>' + div + '</span></div></div>' +
      '<div class="vo-chart"><canvas data-rc></canvas></div><p class="vo-note">Orange dashed = ' + (intra ? "normal volume for that time of day" : (RD.tf === "1d" ? "50-day" : "20-week") + " average volume") + (intra ? " · Blue = VWAP (resets each day)" : "") + ' · Purple line = OBV. Numbers mark the bars explained below.</p>' +
      (found.length ? '<div class="vo-found">' + found.map(function (f, n) { var C = CL[f.c]; return '<button type="button" class="vo-fd" data-fd="' + f.i + '" style="--c:' + col[C[3]] + '"><span class="n">' + (n + 1) + '</span><div><small>' + ny(K[f.i].t) + ' · ' + f.rv.toFixed(1) + '× volume</small><b>' + C[0] + ' ' + esc(C[1]) + '</b><p>' + esc(C[2]) + '</p></div></button>'; }).join("") + '</div>' : '<p class="vo-note">Nothing unusual in this view. Volume has been ordinary.</p>');
    RD.draw = function (hiI) { draw(host.querySelector("[data-rc]"), K, { h: 380, show: show, avg: avg, vwap: vw, obv: ob, lab: lab, marks: marks, hi: hiI, legend: true, avgLabel: intra ? "normal for this time" : "average volume" }); };
    RD.draw(null);
  }

  /* quiz */
  var QK = ["sc", "bc", "ut", "sv", "ab", "st", "wk", "an", "nd", "ns"];
  function makeQ() {
    for (var tries = 0; tries < 80; tries++) {
      var want = QK[Math.floor(Math.random() * QK.length)], seed = Math.floor(Math.random() * 1e6), r = rng(seed), K, p, ev, v;
      var dr = want === "sc" || want === "sv" ? -1 : want === "bc" || want === "nd" || want === "ns" ? .9 : (r() - .5) * .6;
      K = bars(26, dr, .012, 1e6, seed); p = K[K.length - 1].c;
      if (want === "sc") ev = { o: p, h: p * 1.003, l: p * .93, c: p * .985, v: 3.4e6 };
      else if (want === "bc") ev = { o: p, h: p * 1.07, l: p * .995, c: p * 1.01, v: 3.4e6 };
      else if (want === "ut") ev = { o: p, h: p * 1.045, l: p * .997, c: p * 1.002, v: 2.2e6 };
      else if (want === "sv") ev = { o: p, h: p * 1.003, l: p * .955, c: p * 1.0, v: 2.2e6 };
      else if (want === "ab") ev = { o: p, h: p * 1.004, l: p * .996, c: p * 1.001, v: 2.4e6 };
      else if (want === "st") ev = { o: p, h: p * 1.04, l: p * .999, c: p * 1.038, v: 2.4e6 };
      else if (want === "wk") ev = { o: p, h: p * 1.001, l: p * .96, c: p * .962, v: 2.4e6 };
      else if (want === "an") ev = { o: p, h: p * 1.045, l: p * .999, c: p * 1.042, v: .4e6 };
      else if (want === "nd") ev = { o: p, h: p * 1.004, l: p * .999, c: p * 1.003, v: .4e6 };
      else ev = { o: p, h: p * 1.001, l: p * .996, c: p * .997, v: .4e6 };
      K.push(ev);
      if (classify(K, K.length - 1) === want) { var opts = [want]; while (opts.length < 4) { var o = QK[Math.floor(Math.random() * QK.length)]; if (opts.indexOf(o) < 0) opts.push(o); } opts.sort(function () { return Math.random() - .5; }); return { K: K, want: want, opts: opts }; }
    }
    return null;
  }
  function pQuiz() { return '<section class="vo-card"><div class="vo-row between"><h2>What is the volume telling you? 🎮</h2><div class="vo-streak">🔥 <b data-streak>' + T.streak + '</b> streak · best ' + (S.best || 0) + '</div></div><div class="vo-qbody"></div></section>'; }
  function quizNext() {
    var b = host.querySelector(".vo-qbody"); if (!b) return; T.q = makeQ(); if (!T.q) { b.innerHTML = '<p class="vo-warn">Try again.</p>'; return; }
    var lab = {}; lab[T.q.K.length - 1] = "hot";
    b.innerHTML = '<p class="vo-q2">Look at the <b style="color:#8b5cf6">purple</b> bar. What’s happening?</p><div class="vo-chart"><canvas data-qc></canvas></div><div class="vo-opts">' + T.q.opts.map(function (o) { return '<button type="button" data-qa="' + o + '">' + CL[o][0] + ' ' + esc(CL[o][1]) + '</button>'; }).join("") + '</div><div class="vo-qres"></div>';
    draw(b.querySelector("[data-qc]"), T.q.K, { h: 300, avg: T.q.K.map(function (k, i) { return avgArr(T.q.K.map(function (x) { return x.v; }), 20, i); }), lab: lab, hi: T.q.K.length - 1, legend: true });
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target, el;
    if ((el = t.closest("[data-vtab]"))) return tab(el.dataset.vtab);
    if ((el = t.closest("[data-go]"))) { tab(el.dataset.go); host.scrollIntoView({ behavior: "smooth" }); return; }
    if ((el = t.closest("[data-quad]"))) { el.classList.add("pop"); setTimeout(function () { el.classList.remove("pop"); }, 400); learn("quad-" + el.dataset.quad, 5, "core rule"); return; }
    if ((el = t.closest("[data-sc]"))) { T.sc = el.dataset.sc; [].forEach.call(host.querySelectorAll("[data-sc]"), function (b) { b.classList.toggle("on", b === el); }); return simDraw(); }
    if ((el = t.closest("[data-vpa]"))) { el.classList.toggle("flip"); if (!S.done["vpa-" + el.dataset.vpa]) { S.done["vpa-" + el.dataset.vpa] = 1; el.classList.add("done"); xp(8, "VPA pattern"); if (VPA.every(function (v) { return S.done["vpa-" + v[0]]; }) && !S.done.vpaall) { S.done.vpaall = 1; save(); confetti(); xp(30, "whole playbook!"); } } return; }
    if ((el = t.closest("[data-tf]"))) { T.tf = el.dataset.tf; tab("tf"); learn("tf-" + T.tf, 4, TF[T.tf][0]); return; }
    if (t.closest("[data-realday]")) return realDay();
    if ((el = t.closest("[data-desk]"))) { T.desk = T.desk === el.dataset.desk ? null : el.dataset.desk; tab("desk"); return; }
    if ((el = t.closest("[data-rtf]"))) { RD.tf = el.dataset.rtf; [].forEach.call(host.querySelectorAll("[data-rtf]"), function (b) { b.classList.toggle("on", b === el); }); if (RD.sym) readLoad(); return; }
    if ((el = t.closest("[data-fd]"))) { if (RD.draw) RD.draw(+el.dataset.fd); host.querySelector("[data-rc]").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if ((el = t.closest("[data-qa]"))) {
      var q = T.q, ok = el.dataset.qa === q.want; [].forEach.call(host.querySelectorAll("[data-qa]"), function (b) { b.disabled = true; if (b.dataset.qa === q.want) b.classList.add("right"); }); if (!ok) el.classList.add("wrong");
      if (ok) { T.streak++; if (T.streak > (S.best || 0)) { S.best = T.streak; save(); } xp(10 + Math.min(20, T.streak * 2), T.streak > 2 ? T.streak + " in a row!" : "correct"); if (T.streak % 5 === 0) confetti(); } else T.streak = 0;
      host.querySelector("[data-streak]").textContent = T.streak; var x = ctx(q.K, q.K.length - 1);
      host.querySelector(".vo-qres").innerHTML = '<div class="vo-verdict ' + (ok ? "ok" : "no") + '">' + (ok ? "🎉 Correct!" : "😅 Not quite") + '</div><p><b>' + CL[q.want][0] + ' ' + esc(CL[q.want][1]) + ':</b> ' + esc(CL[q.want][2]) + '</p><p class="vo-note">This bar: volume ' + x.rvol.toFixed(1) + '× average · range ' + x.sr.toFixed(1) + '× normal · closed ' + Math.round(x.cp * 100) + '% of the way up its range.</p><button class="vo-btn" type="button" data-qn>Next ➜</button>';
      return;
    }
    if (t.closest("[data-qn]")) return quizNext();
  });
  document.addEventListener("input", function (e) { if (!host || !host.contains(e.target)) return; if (e.target.hasAttribute("data-vs")) { T.lvl = +e.target.value; host.querySelector("[data-lvl]").textContent = T.lvl.toFixed(1) + "× average"; simDraw(); } });
  document.addEventListener("submit", function (e) { if (!host || !host.contains(e.target) || !e.target.hasAttribute("data-rf")) return; e.preventDefault(); RD.sym = String(e.target.s.value || "").toUpperCase().replace(/[^A-Z0-9.\-^]/g, ""); readLoad(); });
  var rz; window.addEventListener("resize", function () { if (!host || !host.querySelector(".vo") || host.hidden) return; clearTimeout(rz); rz = setTimeout(function () { if (T.tab === "quiz" && T.q) { var lab = {}; lab[T.q.K.length - 1] = "hot"; draw(host.querySelector("[data-qc]"), T.q.K, { h: 300, lab: lab, hi: T.q.K.length - 1 }); } else if (T.tab === "read") { if (RD.draw) RD.draw(null); } else after(T.tab); }, 150); });

  function injectCss() {
    if (document.getElementById("vo-css")) return; var F = '"Instrument Sans",sans-serif';
    var c = '#volv{max-width:none!important;width:100%;box-sizing:border-box;padding-left:28px;padding-right:28px}@media(max-width:760px){#volv{padding-left:12px;padding-right:12px}}.vo{width:100%;padding:8px 0 40px;font-family:' + F + ';color:var(--ink)}.vo label{text-align:left}' +
      '.vo-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:20px;padding:30px 32px;border-radius:24px;color:#fff;background:radial-gradient(900px 300px at 0% 0%,#a78bfa66,transparent),radial-gradient(700px 300px at 100% 100%,#f472b655,transparent),linear-gradient(135deg,#1e1b4b,#3b0764 55%,#0f172a);position:relative;overflow:hidden}' +
      '.vo-hero::after{content:"";position:absolute;right:30px;bottom:0;width:340px;height:120px;background:repeating-linear-gradient(90deg,#ffffff1c 0 10px,transparent 10px 18px);-webkit-mask:linear-gradient(0deg,#000,transparent);mask:linear-gradient(0deg,#000,transparent);clip-path:polygon(0 70%,8% 40%,16% 80%,24% 20%,32% 60%,40% 10%,48% 70%,56% 35%,64% 85%,72% 25%,80% 55%,88% 5%,96% 65%,100% 45%,100% 100%,0 100%)}.vo-hero>div{position:relative;z-index:1}' +
      '.vo-eye{margin:0 0 6px;font:800 .72rem ' + F + ';letter-spacing:.18em;text-transform:uppercase;color:#c4b5fd}.vo-hero h1{margin:0;font:800 clamp(2rem,4vw,3.2rem)/1.03 ' + F + '}.vo-hero h1 span{background:linear-gradient(90deg,#c4b5fd,#f9a8d4);-webkit-background-clip:text;background-clip:text;color:transparent}.vo-sub{margin:12px 0 0;max-width:760px;font-size:1.05rem;line-height:1.5;color:#e9d5ff}' +
      '.vo-xp{min-width:250px;background:#ffffff14;border:1px solid #ffffff2a;border-radius:18px;padding:14px 16px}.vo-lv{display:flex;gap:12px;align-items:center}.vo-lv>span{font-size:2rem}.vo-lv b{display:block}.vo-lv small{color:#ddd6fe}.vo-bar{margin-top:10px;height:10px;border-radius:9px;background:#ffffff22;overflow:hidden}.vo-bar i{display:block;height:100%;background:linear-gradient(90deg,#a78bfa,#f472b6);transition:width .6s}' +
      '.vo-tabs{position:sticky;top:0;z-index:5;display:flex;gap:8px;overflow-x:auto;padding:14px 2px;margin:4px 0 6px;background:var(--bg);scrollbar-width:none}.vo-tabs button{flex:none;display:flex;gap:8px;align-items:center;padding:11px 18px;border-radius:999px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .95rem ' + F + ';cursor:pointer;transition:transform .15s}.vo-tabs button i{font-style:normal}.vo-tabs button:hover{transform:translateY(-2px);border-color:#8b5cf6}.vo-tabs button.on{background:#7c3aed;border-color:#7c3aed;color:#fff;box-shadow:0 6px 18px #7c3aed55}' +
      '.vo-body{animation:voIn .3s}@keyframes voIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.vo-card{background:var(--panel);border:1px solid var(--line);border-radius:22px;padding:22px 24px;margin:0 0 16px}.vo-card h2{margin:0 0 6px;font:800 1.4rem ' + F + '}.vo-card h3{margin:0 0 10px;font:800 1.2rem ' + F + '}.vo-card h3 small{font-weight:600;color:var(--mute);font-size:.85rem;margin-left:6px}.vo-lead{margin:0 0 14px;color:var(--mute);line-height:1.55;font-size:1.03rem}.vo-lead b{color:var(--ink)}.vo-big .vo-lead{font-size:1.25rem;color:var(--ink)}.vo-note{color:var(--mute);font-size:.88rem;line-height:1.5}.vo-note.center{text-align:center}' +
      '.vo-quad{display:grid;grid-template-columns:1fr 1fr;gap:12px}.vo-q{display:flex;flex-direction:column;gap:6px;align-items:flex-start;text-align:left;padding:20px;border-radius:20px;border:2px solid color-mix(in srgb,var(--c) 50%,transparent);background:color-mix(in srgb,var(--c) 9%,var(--panel));color:var(--ink);cursor:pointer;transition:transform .15s}.vo-q:hover{transform:translateY(-3px)}.vo-q.pop{animation:voPop .4s}.vo-q .e{font-size:2rem}.vo-q b{font-size:1.15rem}.vo-q .m{color:var(--mute);font-weight:600}@keyframes voPop{50%{transform:scale(1.05)}}' +
      '.vo-two{display:grid;grid-template-columns:1fr 1fr;gap:16px}.vo-cap{text-align:center;font-weight:800;margin:6px 0 0}.vo-cap.ok{color:#16a34a}.vo-cap.warn{color:#d97706}.vo-chart{width:100%}.vo-chart canvas{display:block;border-radius:14px;background:color-mix(in srgb,var(--ink) 2.5%,transparent)}' +
      '.vo-path{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}.vo-step{display:flex;flex-direction:column;gap:4px;align-items:flex-start;text-align:left;padding:16px;border-radius:18px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);cursor:pointer;transition:transform .15s}.vo-step:hover{transform:translateY(-3px);border-color:#8b5cf6;box-shadow:0 10px 24px #7c3aed22}.vo-step i{font-style:normal;font-size:1.8rem}.vo-step small{color:var(--mute)}' +
      '.vo-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.vo-chips button{padding:9px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .9rem ' + F + ';cursor:pointer}.vo-chips button:hover{border-color:#8b5cf6}.vo-chips button.on{background:#7c3aed;color:#fff;border-color:#7c3aed}' +
      '.vo-sim{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);gap:18px;align-items:start}.vo-slide{margin-top:12px}.vo-slide label{display:block;font-weight:700;margin-bottom:6px}.vo-slide b{color:#7c3aed}.vo-slide input{width:100%;accent-color:#8b5cf6}.vo-zones{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:4px}.vo-zones span{text-align:center;font-weight:700;font-size:.8rem;padding:4px;border-radius:8px;color:var(--mute)}.vo-zones span.on{background:var(--c);color:#fff}' +
      '.vo-mcard{padding:18px;border-radius:18px;background:color-mix(in srgb,var(--c) 14%,var(--panel));border:2px solid var(--c);animation:voIn .25s}.vo-mcard small{font-weight:800;text-transform:uppercase;letter-spacing:.06em;font-size:.72rem;color:var(--mute)}.vo-mcard p{margin:6px 0 0;font-size:1.15rem;font-weight:600;line-height:1.45}.vo-tip{margin:12px 0;padding:12px 14px;border-radius:14px;background:#f59e0b18;font-weight:600}.vo-all div{padding:8px 10px;border-radius:10px;font-size:.88rem;color:var(--mute);line-height:1.4}.vo-all div.on{background:color-mix(in srgb,var(--ink) 5%,transparent);color:var(--ink)}' +
      '.vo-vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}.vo-flip{position:relative;height:270px;border:0;padding:0;background:none;cursor:pointer;perspective:1000px;color:var(--ink);text-align:left}.vo-flip>span{position:absolute;inset:0;display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:18px;border:1.5px solid var(--line);background:var(--panel);backface-visibility:hidden;transition:transform .55s cubic-bezier(.2,.8,.2,1)}.vo-flip .h{display:flex;gap:8px;align-items:center}.vo-flip .h i{font-style:normal;font-size:1.5rem}.vo-flip .h b{font-size:1.05rem}.vo-flip small{color:var(--mute);margin-top:auto}.vo-flip .b{transform:rotateY(180deg);background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff;border:0}.vo-flip .b .t{line-height:1.55;font-size:1rem}.vo-flip.flip .f{transform:rotateY(-180deg)}.vo-flip.flip .b{transform:rotateY(0)}.vo-flip.done .f{border-color:#8b5cf6}.vo-flip.done .f::after{content:"✓ learned";position:absolute;top:14px;right:14px;font:800 .7rem ' + F + ';color:#7c3aed}' +
      '.vo-tfgrid{display:grid;grid-template-columns:minmax(300px,1fr) minmax(0,1.4fr);gap:18px}.vo-tfrow{display:grid;grid-template-columns:36px 1fr;gap:10px;margin-bottom:12px}.vo-tfrow i{font-style:normal;font-size:1.5rem}.vo-tfrow p{margin:3px 0 0;color:var(--mute);line-height:1.5}.vo-day{width:100%}.vo-day canvas{display:block}.vo-dayl{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin:12px 0}.vo-dayl span{padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#8b5cf6 7%,var(--panel));font-size:.9rem;line-height:1.4}' +
      '.vo-btn{padding:11px 20px;border:0;border-radius:12px;background:#7c3aed;color:#fff;font:800 .95rem ' + F + ';cursor:pointer;transition:transform .15s}.vo-btn:hover{transform:translateY(-2px)}.vo-in{box-sizing:border-box;padding:11px 14px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:700 1rem ' + F + ';width:240px}.vo-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.vo-row.between{justify-content:space-between}.vo-warn{padding:12px 14px;border-radius:12px;background:#ef44441a;border-left:4px solid #ef4444;font-weight:600}' +
      '.vo-desk{display:flex;flex-direction:column;gap:10px}.vo-dk{border:1.5px solid var(--line);border-radius:18px;overflow:hidden}.vo-dk.open{border-color:#8b5cf6}.vo-dkh{display:flex;width:100%;gap:12px;align-items:center;padding:16px 18px;border:0;background:var(--panel);color:var(--ink);font:800 1.05rem ' + F + ';cursor:pointer;text-align:left}.vo-dkh i{font-style:normal;font-size:1.5rem}.vo-dkh span{margin-left:auto;color:var(--mute)}.vo-dkb{padding:0 18px 18px;animation:voIn .25s}.vo-dkb p{margin:0 0 8px;line-height:1.55}.vo-dkb ul{margin:0 0 12px;padding-left:20px;line-height:1.7}' +
      '.vo-rsum{display:grid;grid-template-columns:auto auto 1fr;gap:12px;margin:6px 0 12px}.vo-rsum div{padding:12px 16px;border-radius:14px;background:color-mix(in srgb,var(--ink) 4%,transparent)}.vo-rsum small{display:block;font-weight:800;font-size:.7rem;text-transform:uppercase;letter-spacing:.08em;color:var(--mute)}.vo-rsum b{font-size:1.4rem}.vo-rsum b.hi{color:#7c3aed}.vo-rsum b.lo{color:var(--mute)}.vo-rsum span{font-weight:600;line-height:1.4}' +
      '.vo-found{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px;margin-top:12px}.vo-fd{display:grid;grid-template-columns:32px 1fr;gap:10px;text-align:left;padding:12px;border-radius:16px;border:1.5px solid color-mix(in srgb,var(--c) 45%,transparent);background:color-mix(in srgb,var(--c) 6%,var(--panel));color:var(--ink);cursor:pointer;font-family:' + F + '}.vo-fd .n{width:28px;height:28px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;font-weight:800}.vo-fd small{color:var(--mute);font-weight:700}.vo-fd b{display:block;margin:2px 0}.vo-fd p{margin:0;color:var(--mute);font-size:.86rem;line-height:1.4}' +
      '.vo-streak{font-weight:700;padding:8px 14px;border-radius:99px;background:#f59e0b22}.vo-q2{font:800 1.15rem ' + F + ';margin:4px 0 10px}.vo-opts{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:12px}.vo-opts button{padding:14px;border-radius:16px;border:2px solid var(--line);background:var(--panel);color:var(--ink);font:700 .98rem ' + F + ';cursor:pointer;text-align:left}.vo-opts button:hover:not(:disabled){border-color:#8b5cf6;transform:translateY(-2px)}.vo-opts button:disabled{cursor:default;color:var(--ink)}.vo-opts button:disabled:not(.right):not(.wrong){opacity:.45}.vo-opts button.right{background:#16a34a;border-color:#16a34a;color:#fff}.vo-opts button.wrong{background:#ef4444;border-color:#ef4444;color:#fff;animation:voShake .4s}@keyframes voShake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}' +
      '.vo-qres{margin-top:14px}.vo-qres p{line-height:1.55}.vo-verdict{font:800 1.4rem ' + F + '}.vo-verdict.ok{color:#16a34a}.vo-verdict.no{color:#ef4444}' +
      '.vo-toasts{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}.vo-toast{padding:12px 16px;border-radius:14px;background:#3b0764;color:#fff;font:800 .95rem ' + F + ';box-shadow:0 10px 30px #0005;animation:voIn .3s}.vo-toast.out{opacity:0;transition:.4s}.vo-conf{position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden}.vo-conf i{position:absolute;top:-12px;width:9px;height:14px;border-radius:2px;animation:voFall 2.2s ease-in forwards}@keyframes voFall{to{top:105%;transform:rotate(720deg) translateX(40px)}}' +
      '@media(max-width:900px){.vo-sim,.vo-tfgrid,.vo-two{grid-template-columns:1fr}.vo-rsum{grid-template-columns:1fr 1fr}.vo-rsum .wide{grid-column:1/3}}@media(max-width:600px){.vo-quad,.vo-opts{grid-template-columns:1fr}}';
    var st = document.createElement("style"); st.id = "vo-css"; st.textContent = c; document.head.appendChild(st);
  }
  window.VolumeLab = { mount: mount, _classify: classify, _makeQ: makeQ };
})();
