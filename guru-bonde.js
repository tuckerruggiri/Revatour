/* Gurus › Pradeep Bonde (Stockbee): Momentum Bursts, Episodic Pivots, Anticipation setups and market breadth.
   Tabs: Start, Setups, Burst Lab (2LYNCH builder + Market Monitor), Rules & Risk, Quiz, Scanner (real daily prices). */
(function () {
  "use strict";
  var X = window.GuruKit; if (!X) return;
  var esc = X.esc, pct = X.pct, money = X.money, big = X.big, synth = X.synth, bar = X.bar, rng = X.rng, avg = X.avg;
  var RED = "#ef4444", GRN = "#16a34a", GOLD = "#f59e0b", BLU = "#2563eb", PUR = "#a855f7";

  function burstChart() {
    var K = synth([[50, 35, .018, 1], [16, 1, .006, .55]], 9, 30);
    bar(K, { gap: 0, chg: -1, up: .4, dn: .4, v: .5 });
    bar(K, { gap: .5, chg: 6, up: .3, dn: .6, v: 1.6 }); var b = K.length - 1;
    bar(K, { gap: 1, chg: 3.5, up: .6, dn: .5, v: 1.4 }); bar(K, { gap: .5, chg: 4, up: .8, dn: .6, v: 1.3 }); bar(K, { gap: .8, chg: 2.5, up: 1, dn: .6, v: 1.1 }); bar(K, { gap: .2, chg: 1, up: 1.6, dn: .8, v: .9 }); bar(K, { gap: -.4, chg: -1.8, up: .6, dn: 1, v: .8 }); bar(K, { gap: -.2, chg: -1, up: .7, dn: .8, v: .7 });
    var en = K[b].c;
    return { K: K, o: { show: 60, vol: true, volHi: [b], zones: [{ a: 50, b: 65, col: BLU, txt: "C: quiet, tight base" }], lines: [{ p: K[b].l, col: RED, txt: "Stop: day's low" }, { p: en * 1.08, col: GRN, txt: "+8%" }, { p: en * 1.2, col: GOLD, txt: "+20%" }],
      marks: [{ i: b - 1, txt: "N: small day before", col: PUR, pos: "below" }, { i: b, txt: "4%+ burst on more volume", col: GRN }, { i: b + 4, txt: "Day 3–5: sell into strength", col: GOLD }] } };
  }
  function epChart() {
    var K = synth([[70, -12, .02, .6]], 33, 22);
    bar(K, { gap: 16, chg: 5, up: .8, dn: 2, v: 7 }); var e = K.length - 1;
    var T = synth([[6, 9, .02, 2], [5, -5, .015, 1.2], [10, 14, .018, 1.4], [6, -4, .015, .9], [8, 10, .015, 1.2]], 8, K[e].c); K = K.concat(T);
    return { K: K, o: { show: 110, vol: true, volHi: [e], zones: [{ a: 0, b: e - 1, col: "#94a3b8", txt: "Months of being ignored" }], lines: [{ p: K[e].l, col: RED, txt: "Stop: gap-day low" }],
      marks: [{ i: e, txt: "NEWS → big gap on huge volume", col: GRN }, { i: e + 20, txt: "The story changed: a new trend", col: GOLD, pos: "below" }] } };
  }
  function antChart() {
    var K = synth([[45, 30, .018, 1], [14, .5, .005, .45], [1, 7, .004, 1.8, { hc: true }], [8, 12, .015, 1.2]], 61, 40);
    var r = K.slice(45, 59), hi = Math.max.apply(null, r.map(function (k) { return k.h; })), lo = Math.min.apply(null, r.map(function (k) { return k.l; }));
    return { K: K, o: { show: 68, vol: true, zones: [{ a: 45, b: 58, col: PUR, txt: "Tight range, volume drying up" }], lines: [{ p: hi, col: GOLD, txt: "Range high" }, { p: lo, col: RED, txt: "Stop: range low" }],
      marks: [{ i: 52, txt: "Buy early, inside the range", col: PUR, pos: "below" }, { i: 59, txt: "The burst comes later", col: GRN }] } };
  }

  /* ---------- Burst lab: build a candle, see 2LYNCH light up ---------- */
  var LD = { chg: 5, vol: 1.8, ups: 0, yday: "narrow", close: 85, path: "smooth", base: "tight", young: 1 };
  function lab(G) { return Object.assign({}, LD, G.S.blab || {}); }
  function pLab(G) {
    var s = lab(G);
    function rg(k, lb, mn, mx, st, sf) { return '<label>' + lb + ' <b data-bo="' + k + '">' + s[k] + (sf || "") + '</b><input type="range" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + s[k] + '" data-bl="' + k + '" data-sf="' + (sf || "") + '"></label>'; }
    function sl(k, lb, opts) { return '<label>' + lb + '<select class="gu-in" data-bl="' + k + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(s[k]) === String(o[0]) ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select></label>'; }
    return '<section class="gu-card"><h2>Burst Builder 🧪</h2><p class="gu-lead">Shape today\'s candle and the days before it. Watch the chart redraw and his <b>2LYNCH</b> checklist light up. Get every letter green to earn XP.</p>' +
      '<div class="gu-ctl">' + rg("chg", "Today's move", 0, 12, .5, "%") + rg("vol", "Volume vs yesterday", .5, 4, .1, "×") + rg("close", "Close location in today's range", 0, 100, 5, "%") + '</div>' +
      '<div class="gu-ctl">' + sl("ups", "Up days in a row before today", [[0, "0 (rested)"], [1, "1"], [2, "2 in a row"], [3, "3 in a row"]]) + sl("yday", "Yesterday was…", [["narrow", "A small, narrow day"], ["red", "A red (down) day"], ["wide", "A big green day"]]) + sl("path", "How it trended to here", [["smooth", "Smooth, orderly steps"], ["choppy", "Choppy, wild swings"]]) + sl("base", "The base before", [["tight", "Tight and quiet"], ["loose", "Loose and noisy"]]) + sl("young", "Breakout number in this trend", [[1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th+ (late)"]]) + '</div>' +
      '<div class="gx-letters"></div><div class="gx-bout"></div><div class="gu-chart"><canvas data-blc></canvas></div></section>' +
      '<section class="gu-card"><h2>Market Monitor 🌡️</h2><p class="gu-lead">Before trading he asks one question: <b>are breakouts working right now?</b> His Market Monitor tracks breadth, like how many stocks jumped 4%+ today versus how many fell 4%+. Play with it:</p>' +
      '<div class="gu-ctl"><label>Stocks up 4%+ today <b data-mo="up">' + (G.S.mup || 350) + '</b><input type="range" min="0" max="1200" step="10" value="' + (G.S.mup || 350) + '" data-mm="up"></label><label>Stocks down 4%+ today <b data-mo="dn">' + (G.S.mdn || 120) + '</b><input type="range" min="0" max="1200" step="10" value="' + (G.S.mdn || 120) + '" data-mm="dn"></label></div><div class="gx-mm"></div><div class="gx-mmlive"></div><p class="gu-note">The cut-offs here are a simple way to picture it, not his exact formula. The idea is the same: lots of 4% gainers and few 4% losers = breakouts follow through.</p></section>';
  }
  function letters(s) {
    return [["4%", s.chg >= 4, "Up 4%+"], ["V", s.vol > 1, "More volume"], ["2", s.ups < 2, "Not up 2 days"], ["L", s.path === "smooth", "Linear trend"], ["Y", s.young <= 3, "Young trend"], ["N", s.yday !== "wide", "Narrow/neg. day before"], ["C", s.base === "tight", "Calm base"], ["H", s.close >= 70, "Close near high"]];
  }
  function labDraw(G) {
    var s = lab(G), L = letters(s), ok = L.filter(function (x) { return x[1]; }).length;
    var lw = G.q(".gx-letters"); if (!lw) return;
    lw.innerHTML = L.map(function (x) { return '<div class="' + (x[1] ? "ok" : "") + '"><b>' + x[0] + '</b><small>' + x[2] + '</small></div>'; }).join("");
    var verdict = ok === 8 ? [GRN, "A+ Momentum Burst", "Everything lines up. Buy near the close, stop under today's low, look to sell into strength over the next 3–5 days."] : (s.chg >= 4 && s.vol > 1 && ok >= 6) ? [GOLD, "Valid burst, not perfect", "It's a real 4% breakout on volume, but some letters are red. Smaller size or skip."] : [RED, "Not his setup", s.chg < 4 ? "Under 4%: not a momentum burst." : s.vol <= 1 ? "Volume didn't expand. Real bursts come with more volume than yesterday." : "Too many red letters. He'd pass."];
    G.q(".gx-bout").innerHTML = '<div class="gx-grade" style="--gc:' + verdict[0] + '"><b class="gl">' + ok + '/8</b><span><b>' + verdict[1] + '.</b> ' + verdict[2] + '</span></div>';
    if (ok === 8 && G.learn("blab-a", 20, "built an A+ burst")) G.confetti();
    // draw it
    var nz = s.path === "smooth" ? .012 : .035, K = synth([[45, 28, nz, 1]], 4, 25);
    K = K.concat(synth([[14, 1, s.base === "tight" ? .005 : .03, s.base === "tight" ? .5 : 1.1]], 12, K[K.length - 1].c));
    for (var u = 0; u < s.ups; u++) bar(K, { gap: .5, chg: 2.5, up: .5, dn: .5, v: .9 });
    bar(K, s.yday === "narrow" ? { gap: .1, chg: .3, up: .4, dn: .4, v: .6 } : s.yday === "red" ? { gap: 0, chg: -1.5, up: .4, dn: .5, v: .7 } : { gap: 1, chg: 4.5, up: .3, dn: .4, v: 1.3 });
    var pv = K[K.length - 1].v / 1e6, cl = s.close / 100, ch = s.chg / 100, p0 = K[K.length - 1].c, c = p0 * (1 + ch), o = p0 * (1 + Math.min(.01, ch * .2)), lo = Math.min(o, c) * .992, rng0 = (c - lo) / Math.max(.05, cl), hi = Math.max(c, lo + rng0);
    K.push({ o: o, c: c, h: hi, l: lo, v: pv * s.vol * 1e6 });
    X.drawK(G.q("[data-blc]"), K, { h: 320, show: 50, volHi: [K.length - 1, K.length - 2], marks: [{ i: K.length - 1, txt: "Today " + pct(ch), col: s.chg >= 4 ? GRN : RED }, { i: K.length - 2, txt: "Yesterday", col: PUR, pos: "below" }], lines: [{ p: lo, col: RED, txt: "Stop" }] });
  }
  function mmDraw(G) {
    var up = +G.S.mup || 350, dn = +G.S.mdn || 120, r = dn ? up / dn : up, o = G.q(".gx-mm"); if (!o) return;
    var L = up >= 300 && r >= 2 ? ["go", "🟢", "Breakouts are working. This is when he presses: more trades, normal size."] : dn > up ? ["no", "🔴", "More stocks are crashing than bursting. Breakouts tend to fail. Trade small or sit out."] : ["wait", "🟡", "Mixed. Be picky: only the cleanest A+ setups."];
    o.innerHTML = '<div class="gx-light ' + L[0] + '"><i>' + L[1] + '</i><span>Ratio ' + r.toFixed(1) + ' : 1 up vs down. ' + L[2] + '</span></div>';
    var rows = G.scanRows(), lv = G.q(".gx-mmlive");
    if (lv) lv.innerHTML = rows.length ? '<p class="gu-note">📡 From your last scan of ' + rows.length + ' stocks: <b>' + rows.filter(function (x) { return x.a.chg >= .04; }).length + '</b> up 4%+ and <b>' + rows.filter(function (x) { return x.a.chg <= -.04; }).length + '</b> down 4%+ today.</p>' : '<p class="gu-note">Run the Scanner tab to see a live mini version from real prices.</p>';
  }

  /* ---------- quiz ---------- */
  function burstQ(seed) {
    var r = rng(seed), type = Math.floor(r() * 6), K = synth([[45, 25, .014, 1], [12, 1, .006, .55]], seed, 20 + r() * 60), why;
    if (type === 1) { bar(K, { gap: .5, chg: 3, up: .4, dn: .4, v: 1.1 }); bar(K, { gap: .5, chg: 3, up: .4, dn: .4, v: 1.2 }); } else bar(K, { gap: 0, chg: type === 5 ? 3.5 : .3, up: .4, dn: .4, v: .6 });
    if (type === 5) { K = synth([[45, 25, .014, 1], [12, 2, .035, 1.2]], seed, 30); bar(K, { gap: .2, chg: .4, up: .5, dn: .5, v: .8 }); }
    var p = K[K.length - 1], chg = type === 4 ? 2 : 5 + r() * 3, vm = type === 3 ? .7 : 1.6 + r(), o = p.c * 1.003, c = o * (1 + chg / 100);
    var bk = type === 2 ? { o: o, c: c, h: c * 1.04, l: o * .995, v: p.v * vm } : { o: o, c: c, h: c * 1.003, l: o * .995, v: p.v * vm };
    K.push(bk);
    why = ["Up 4%+, more volume than yesterday, rested before, quiet base, closed near the high. That's a textbook Momentum Burst.", "It was already up 2 days in a row before this breakout. The '2' in 2LYNCH says skip it: you're late.", "It closed far from its high (big upper wick). The 'H' in 2LYNCH wants a close near the high.", "Volume was LOWER than yesterday. A real burst comes with more volume.", "Only about +2%. A Momentum Burst needs 4%+.", "The base before it was loose and noisy, not tight and quiet. 'C' (calm consolidation) fails."][type];
    var n = K.length - 1;
    return { q: "🚀 The last candle is today. Is this a valid Momentum Burst?", K: K, o: { h: 300, show: 45, volHi: [n, n - 1] }, o2: { h: 300, show: 45, volHi: [n, n - 1], marks: [{ i: n, txt: type ? "✗ see why" : "✓ Burst", col: type ? RED : GRN }] }, opts: ["✅ Yes, buy it", "🚫 No, skip"], right: type ? 1 : 0, why: why };
  }
  function epQ(seed) {
    var r = rng(seed), bad = Math.floor(r() * 5), s = { gap: Math.round(11 + r() * 25), vol: +(3 + r() * 6).toFixed(1), cat: "Earnings crushed estimates and raised guidance", prior: "Ignored for months, flat and forgotten" }, why = "A real catalyst, a big gap, huge volume, and a stock nobody cared about. That's an Episodic Pivot.";
    if (bad === 1) { s.gap = Math.round(2 + r() * 4); why = "A " + s.gap + "% gap is too small to be a game changer. EPs are big gaps (think 10%+)."; }
    if (bad === 2) { s.vol = +(0.6 + r() * .6).toFixed(1); why = "Volume is about normal. An EP has huge volume: big money is repricing the stock."; }
    if (bad === 3) { s.cat = "No news at all"; why = "No catalyst. The 'episode' is the news that changes the story. Without it, it's just a gap."; }
    if (bad === 4) { s.cat = "Moving in sympathy with a competitor's news"; why = "Sympathy moves usually fade. He wants the company's OWN news."; }
    return { q: "⚡ Episodic Pivot or not?", ctx: [["Gap up", "+" + s.gap + "%"], ["Volume vs average", s.vol + "×"], ["Catalyst", s.cat], ["Before the news", s.prior]].map(function (x) { return '<div><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></div>'; }).join(""), opts: ["⚡ Yes, it's an EP", "🚫 No"], right: bad ? 1 : 0, why: why };
  }

  /* ---------- scanner ---------- */
  function analyze(K) {
    var n = K.length, t = n - 1; if (n < 60) return null;
    var p = K[t - 1], k = K[t], chg = k.c / p.c - 1, vr = p.v ? k.v / p.v : null, rg = k.h - k.l, cl = rg > 0 ? (k.c - k.l) / rg : .5;
    var av50 = avg(K.slice(t - 50, t).map(function (x) { return x.v || 0; }));
    var up2 = K[t - 1].c > K[t - 2].c && K[t - 2].c > K[t - 3].c;
    var rr = function (x) { return (x.h - x.l) / x.c; }, ar20 = avg(K.slice(t - 21, t - 1).map(rr)), narrowN = p.c < p.o || p.c < K[t - 2].c || rr(p) < .75 * ar20;
    var bb = K.slice(t - 11, t), btight = (Math.max.apply(null, bb.map(function (x) { return x.h; })) - Math.min.apply(null, bb.map(function (x) { return x.l; }))) / p.c <= .14;
    var prior = 0; for (var i = t - 40; i < t; i++) if (K[i].c / K[i - 1].c - 1 >= .04 && K[i].v > K[i - 1].v) prior++;
    var burst = chg >= .04 && vr > 1 && k.v >= 1e5, ep = k.o / p.c - 1 >= .1 && av50 && k.v >= 2 * av50;
    var r5 = K.slice(t - 4), rng5 = (Math.max.apply(null, r5.map(function (x) { return x.h; })) - Math.min.apply(null, r5.map(function (x) { return x.l; }))) / k.c, hi60 = Math.max.apply(null, K.slice(t - 60).map(function (x) { return x.h; }));
    var s50 = avg(K.slice(t - 49).map(function (x) { return x.c; })), antic = !burst && !ep && k.c > s50 && rng5 <= .05 && k.c >= .9 * hi60 && avg(r5.map(function (x) { return x.v; })) < av50;
    var m5 = k.c / K[t - 5].c - 1;
    var L = { two: !up2, n: narrowN, h: cl >= .7, c: btight, y: prior <= 2 };
    var st = ep ? "ep" : burst ? "burst" : antic ? "antic" : Math.abs(m5) >= .2 ? "mover" : "none";
    return { st: st, chg: chg, vr: vr, cl: cl, m5: m5, c: k.c, L: L, score: (L.two ? 1 : 0) + (L.n ? 1 : 0) + (L.h ? 1 : 0) + (L.c ? 1 : 0) + (L.y ? 1 : 0), gap: k.o / p.c - 1, vavg: av50 ? k.v / av50 : null, low: k.l };
  }
  var TAG = { ep: ["⚡ Episodic Pivot", "break"], burst: ["🚀 Momentum Burst", "trend"], antic: ["🔮 Anticipation", "vcp"], mover: ["📈 20%+ in 5 days", "near"], none: ["–", ""] };

  var P = X.make({
    id: "bonde", key: "ss-guru-bonde-v1", name: "Pradeep Bonde", color: "#0891b2",
    eye: "Gurus · Swing momentum (Stockbee)",
    sub: "Known online as Stockbee. A full-time trader and coach famous for simple, repeatable swing setups: <b>Momentum Bursts</b> (stocks that pop 4%+ and run for a few days) and <b>Episodic Pivots</b> (big gaps on news that change a stock's story). His motto in practice: simple scans, done every day.",
    heroBg: "radial-gradient(1000px 300px at 0% 0%,#06b6d455,transparent),radial-gradient(800px 300px at 100% 100%,#f59e0b33,transparent),linear-gradient(135deg,#062a33,#083b47 55%,#0b1f26)",
    nameGrad: "linear-gradient(90deg,#67e8f9,#fde047)", flipBg: "linear-gradient(135deg,#0891b2,#0f766e)",
    levels: [[0, "Rookie", "🌱"], [80, "Breadth Reader", "🌡️"], [200, "Burst Hunter", "🚀"], [400, "EP Catcher", "⚡"], [700, "Stockbee Pro", "🐝"]],
    start: {
      title: "The big idea 💡", lead: "Stocks don't move smoothly. They sit quietly, then <b>burst</b> for a few days, then rest again. Bonde buys right as a burst starts (a 4%+ day on more volume, out of a quiet range), rides it for <b>3–5 days</b>, and sells into strength. When news changes a company's story, the stock can gap up and start a much longer move: that's an <b>Episodic Pivot</b>.",
      pathTitle: "His 5-step routine",
      path: [["1", "Check the market", "Is breadth strong? (Market Monitor)", "lab"], ["2", "Run simple scans", "4% breakouts, big gaps", "scan"], ["3", "Filter with 2LYNCH", "Keep only the clean ones", "lab"], ["4", "Buy, stop at the low", "Small risk per trade", "rules"], ["5", "Sell in 3–5 days", "Into strength, 8–20%", "rules"]],
      facts: [["🚀", "4% + more volume", "That's a Momentum Burst day.", "A big move on rising volume means real buyers showed up, not just noise."], ["⏱️", "3–5 day holds", "Bursts are short.", "Most bursts run a few days and stall. Sell into the strength, don't marry it."], ["🎯", "8–20% targets", "Typical burst gains.", "Small, fast wins repeated many times add up."], ["⚡", "Episodic Pivots", "Big gap + news + huge volume.", "When the story changes (earnings, contract, approval), big funds reprice the stock over weeks."], ["🔤", "2LYNCH", "His checklist.", "2 = not up 2 days in a row, L = linear, Y = young trend, N = narrow/negative day before, C = calm consolidation, H = close near the high."], ["🌡️", "Market Monitor", "Breadth first.", "When many stocks burst 4%+ and few drop 4%+, breakouts follow through. When it flips, he trades less."]],
      plan: [["setups", "🎯", "Learn 3 setups", "Burst, EP, Anticipation"], ["lab", "🧪", "Build a burst", "Light up 2LYNCH"], ["rules", "🛡️", "Size it", "Stop at the low"], ["quiz", "🎮", "Prove it", "Burst or bust?"], ["scan", "🔎", "Scan today", "Real 4% bursts & EPs"]]
    },
    setupsTitle: "His 3 setups 🎯", setupsLead: "Tap ▶ to replay each chart, then tap each step to learn it.",
    setups: [
      { id: "burst", emo: "🚀", name: "Momentum Burst", one: "A quiet stock jumps 4%+ on more volume. Ride the burst for 3–5 days.", chart: burstChart,
        steps: ["Find a stock up <b>4%+ today</b> with <b>more volume than yesterday</b>.", "It should break out of a <b>quiet, tight range</b> (low volume, small candles).", "It should NOT have been up 2 days in a row before today.", "Yesterday was a small or red day (the calm before the burst).", "It closes <b>near the high</b> of the day.", "Buy near the close. Stop under the day's low. Sell into strength in 3–5 days."],
        warn: ["It already ran 2+ days in a row.", "Weak close (long wick on top).", "Volume didn't expand.", "The market's breadth is weak."] },
      { id: "ep", emo: "⚡", name: "Episodic Pivot", one: "News changes the story. The stock gaps up big on huge volume and a new trend begins.", chart: epChart,
        steps: ["Something big happens: <b>earnings blowout, new contract, approval</b>, a new product.", "The stock <b>gaps up big</b> (think 10%+).", "Volume is <b>huge</b>, several times normal.", "Best when the stock was <b>ignored for months</b> before (nobody owns it yet).", "Buy the gap day. Stop under the gap day's low.", "Unlike bursts, EPs can run for weeks or months. Give them room."],
        warn: ["No real news (just hype or a sympathy move).", "Volume is normal.", "The stock already tripled before the news."] },
      { id: "ant", emo: "🔮", name: "Anticipation", one: "Get in before the burst: a tight, quiet range near the highs.", chart: antChart,
        steps: ["The stock is near its highs after a strong move.", "Candles get <b>small and tight</b> for several days.", "Volume <b>dries up</b> (sellers are gone).", "Buy inside the range for a lower-risk entry.", "Stop under the range low. If it bursts, you're already in."],
        warn: ["The range is wide and sloppy.", "Volume is rising on down days."] }
    ],
    rulesTitle: "His golden rules 🛡️",
    rules: [["🌡️", "Check the market first", "His Market Monitor (breadth) tells him if breakouts are working. Strong = press. Weak = sit tight."], ["🚀", "4% on more volume", "A burst day: up 4%+ with volume higher than the day before."], ["2️⃣", "Not up 2 days in a row", "If it already ran the 2 days before the breakout, you're late. Skip it."], ["😴", "Buy from quiet", "The best bursts come out of a narrow, low-volume consolidation."], ["🏁", "Close near the high", "The breakout day should finish near its top. Weak closes fail more often."], ["⏱️", "Hold 3–5 days", "Bursts usually last 3–5 days. Aim for roughly 8–20%, then sell into strength."], ["🛑", "Stop at the day's low", "A common way to manage it: if price breaks the breakout day's low, get out."], ["⚡", "EPs get more room", "A big news gap on huge volume can start a long move. Hold those longer than bursts."], ["🔁", "Same scans, every day", "He reviews big movers daily (20%+ in 5 days) and on weekends (50%+ in 2 months)."]],
    calc: {
      title: "Burst position sizer 🧮", lead: "Enter where you buy (near the close of the burst day) and your stop (usually that day's low). It shows your size and what +8% and +20% look like.",
      fields: [["acct", "Account size ($)", 25000], ["rp", "Risk per trade (%)", .5], ["en", "Entry ($)", 52.4], ["sp", "Stop: day's low ($)", 49.9]],
      run: function (G) {
        var o = G.q(".gu-calcout"); if (!o) return; var A = G.cv("acct"), rp = G.cv("rp"), en = G.cv("en"), sp = G.cv("sp"); G.save();
        if (!(A > 0 && rp > 0 && en > 0 && sp > 0 && sp < en)) { o.innerHTML = '<p class="gu-warn">Enter an account, a risk %, an entry, and a stop below the entry.</p>'; return; }
        var rps = en - sp, dol = A * rp / 100, sh = Math.floor(dol / rps), pos = sh * en, cap = pos > A;
        if (cap) { sh = Math.floor(A / en); pos = sh * en; }
        var t1 = en * 1.08, t2 = en * 1.2, sd = rps / en;
        o.innerHTML = '<div class="gu-stats"><div><small>Shares</small><b>' + sh.toLocaleString() + '</b>' + (cap ? '<em>capped by account size</em>' : "") + '</div><div><small>Position</small><b>' + money(pos) + '</b><em>' + (pos / A * 100).toFixed(0) + '% of account</em></div><div><small>Max loss</small><b>' + money(sh * rps) + '</b><em>' + (sd * 100).toFixed(1) + '% stop</em></div><div><small>+8% target</small><b>' + money(t1) + '</b><em>+' + money(sh * (t1 - en)) + ' · ' + ((t1 - en) / rps).toFixed(1) + 'R</em></div><div><small>+20% target</small><b>' + money(t2) + '</b><em>+' + money(sh * (t2 - en)) + ' · ' + ((t2 - en) / rps).toFixed(1) + 'R</em></div></div>' +
          '<p class="' + (sd <= .07 ? "gu-ok" : "gu-mid") + '">' + (sd <= .07 ? "🟢 " + (sd * 100).toFixed(1) + "% stop. Small risk, and +8% already pays " + ((t1 - en) / rps).toFixed(1) + "R." : "🟠 " + (sd * 100).toFixed(1) + "% stop is wide for a 3–5 day trade. Bursts from a tight base give tighter stops.") + '</p>';
      }
    },
    quizTitle: "Burst or bust? 🎮", quizModes: [["burst", "🚀 Valid burst?"], ["ep", "⚡ EP or not?"], ["rules", "🧠 Rules"]],
    quizGen: { burst: burstQ, ep: epQ },
    mcq: [["A Momentum Burst day is a stock up at least…", ["1%", "4%", "25%", "100%"], 1, "4% or more in a day."], ["On a burst day, volume should be…", ["Lower than yesterday", "Higher than yesterday", "Zero", "It doesn't matter"], 1, "More volume than the day before: real buyers showed up."], ["How long do bursts usually last?", ["3–5 days", "1 hour", "6 months", "10 years"], 0, "Typically 3–5 days, so he sells into strength."], ["Typical burst profit target?", ["0.5%", "8–20%", "300%", "1,000%"], 1, "Roughly 8–20%."], ["In 2LYNCH, the '2' means…", ["Buy 2 shares", "Not up 2 days in a row before the breakout", "Enter at 2 PM", "2% stop"], 1, "If it already ran 2 days, you're chasing."], ["In 2LYNCH, 'H' means…", ["Close near the high", "High volume", "Hold forever", "Hedge it"], 0, "A strong close near the day's high."], ["An Episodic Pivot is…", ["A big gap on real news with huge volume", "A slow drift up", "A dividend date", "A stock split"], 0, "News changes the story; big money reprices the stock."], ["The 'N' in 2LYNCH says the day before should be…", ["A huge green day", "Negative or a narrow range", "A gap up", "A holiday"], 1, "Quiet or red the day before = fresh energy for the burst."], ["What does he check first each morning?", ["Market breadth (his Market Monitor)", "Horoscopes", "Crypto prices", "Celebrity tweets"], 0, "If breakouts aren't working, he trades less."], ["For a long consolidation (over a month) he also wants…", ["A catalyst plus volume ~1.5–2× the 50-day average", "Nothing extra", "A dividend", "Lower volume"], 0, "Long bases need a reason and a volume surge."], ["His daily review looks at stocks that…", ["Moved 20%+ up or down over 5 days", "Pay dividends", "Are the cheapest", "Just IPO'd"], 0, "Big movers show where the action is."]],
    scan: {
      title: "Burst & EP Scanner 🔎", lead: "Checks real daily prices for today's 4% Momentum Bursts, Episodic Pivot gaps, and Anticipation setups. It also counts how many scanned stocks are up or down 4%+ (a mini Market Monitor).",
      movers: true, minPrice: 5, iv: "1d", days: 160, minBars: 60, universe: function () { return (window.Gurus && window.Gurus._universe) || []; },
      analyze: analyze,
      filters: [["all", "All", function () { return true; }], ["burst", "🚀 Bursts", function (a) { return a.st === "burst"; }], ["ep", "⚡ EPs", function (a) { return a.st === "ep"; }], ["antic", "🔮 Anticipation", function (a) { return a.st === "antic"; }], ["mover", "📈 Big 5-day movers", function (a) { return Math.abs(a.m5) >= .2; }]],
      sort: function (x, y) { var o = { ep: 0, burst: 1, antic: 2, mover: 3, none: 4 }; return (o[x.a.st] - o[y.a.st]) || (y.a.score - x.a.score) || (y.a.chg - x.a.chg); },
      cols: [["Ticker", function (a, s) { return "<b>" + esc(s) + "</b>"; }], ["Setup", function (a) { return '<span class="gu-tag ' + TAG[a.st][1] + '">' + TAG[a.st][0] + '</span>'; }], ["Today", function (a) { return '<b class="' + (a.chg >= 0 ? "gu-g" : "gu-r") + '">' + pct(a.chg) + '</b>'; }, "r"], ["Vol vs yday", function (a) { return a.vr ? a.vr.toFixed(1) + "×" : "–"; }, "r"], ["2LYNCH", function (a) { return '<span class="gu-dots">' + [["2", a.L.two], ["Y", a.L.y], ["N", a.L.n], ["C", a.L.c], ["H", a.L.h]].map(function (x) { return '<i class="' + (x[1] ? "ok" : "") + '" title="' + x[0] + '"></i>'; }).join("") + '</span>'; }], ["Close in range", function (a) { return Math.round(a.cl * 100) + "%"; }, "r"], ["5-day", function (a) { return pct(a.m5, 0); }, "r"], ["Price", function (a) { return money(a.c); }, "r"]],
      summary: function (rows) { var c = function (f) { return rows.filter(f).length; }, up = c(function (r) { return r.a.chg >= .04; }), dn = c(function (r) { return r.a.chg <= -.04; }); return '<div class="gu-chips"><span>📊 ' + rows.length + ' scanned</span><span class="g">🚀 ' + c(function (r) { return r.a.st === "burst"; }) + ' bursts</span><span class="o">⚡ ' + c(function (r) { return r.a.st === "ep"; }) + ' EPs</span><span class="p">🔮 ' + c(function (r) { return r.a.st === "antic"; }) + ' anticipation</span><span>🌡️ ' + up + ' up 4%+ vs ' + dn + ' down 4%+</span></div>'; },
      done: function (rows) { var b = rows.filter(function (r) { return r.a.st === "burst" || r.a.st === "ep"; }).length; return b + " bursts/EPs today"; },
      detail: function (K, sym, a) {
        var V = K.slice(-80), t = V.length - 1, en = V[t].c, lines = [], marks = [];
        if (a.st === "burst" || a.st === "ep") { lines = [{ p: V[t].l, col: RED, txt: "Stop: today's low" }, { p: en * 1.08, col: GRN, txt: "+8%" }, { p: en * 1.2, col: GOLD, txt: "+20%" }]; marks.push({ i: t, txt: a.st === "ep" ? "Gap " + pct(a.gap, 0) + " on " + (a.vavg || 0).toFixed(1) + "× volume" : "Burst " + pct(a.chg), col: GRN }); }
        if (a.st === "antic") { var r5 = V.slice(-5); lines = [{ p: Math.max.apply(null, r5.map(function (x) { return x.h; })), col: GOLD, txt: "Range high" }, { p: Math.min.apply(null, r5.map(function (x) { return x.l; })), col: RED, txt: "Range low" }]; }
        var L = a.L || {}, chk = [["2", L.two, "Not up 2 days in a row"], ["Y", L.y, "Young trend (few bursts lately)"], ["N", L.n, "Day before was quiet or red"], ["C", L.c, "Calm base before"], ["H", L.h, "Closed near the high"]];
        return { K: V, tag: '<span class="gu-tag ' + TAG[a.st][1] + '">' + TAG[a.st][0] + '</span>', html: '<div class="gx-check">' + chk.map(function (c) { return '<div class="gx-ci ' + (c[1] ? "ok" : "") + '"><i>' + (c[1] ? "✓" : "✗") + '</i><div><b>' + c[0] + '</b><small>' + c[2] + '</small></div></div>'; }).join("") + '</div><p class="gu-note">L (linear trend) is a judgment call: look at the chart. Is the move smooth or choppy?</p>', o: { show: 80, marks: marks, lines: lines, volHi: [t] } };
      }
    },
    tabs: [["start", "🏁", "Start", "start"], ["setups", "🎯", "Setups", "setups"], ["lab", "🧪", "Burst Lab", pLab, function (G) { labDraw(G); mmDraw(G); }], ["rules", "🛡️", "Rules & Risk", "rules"], ["quiz", "🎮", "Quiz", "quiz"], ["scan", "🔎", "Scanner", "scan"]],
    input: function (t, G) {
      if (t.dataset.bl) { var s = G.S.blab = Object.assign({}, LD, G.S.blab || {}); s[t.dataset.bl] = t.type === "range" || /^(ups|young)$/.test(t.dataset.bl) ? +t.value : t.value; G.save(); var b = G.q('[data-bo="' + t.dataset.bl + '"]'); if (b) b.textContent = t.value + (t.dataset.sf || ""); labDraw(G); }
      if (t.dataset.mm) { G.S[t.dataset.mm === "up" ? "mup" : "mdn"] = +t.value; G.save(); var m = G.q('[data-mo="' + t.dataset.mm + '"]'); if (m) m.textContent = t.value; mmDraw(G); }
    },
    change: function (t, G) { if (t.tagName === "SELECT" && t.dataset.bl) { var s = G.S.blab = Object.assign({}, LD, G.S.blab || {}); s[t.dataset.bl] = /^(ups|young)$/.test(t.dataset.bl) ? +t.value : t.value; G.save(); labDraw(G); } }
  });
  window.GuruBonde = { mount: P.mount, _analyze: analyze };
})();
