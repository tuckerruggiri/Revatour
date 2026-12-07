/* Gurus › Steven Dux: small-cap short selling, statistics first.
   Tabs: Start, Setups (Gap-Up Short, First Red Day, Bounce Short), Short Checklist lab, Rules & Risk, Quiz, Runner Scanner.
   Rules of thumb come from public write-ups of his playbook (float, market cap, volume, timing, sizing). */
(function () {
  "use strict";
  var X = window.GuruKit; if (!X) return;
  var esc = X.esc, pct = X.pct, money = X.money, big = X.big, synth = X.synth, bar = X.bar, rng = X.rng, avg = X.avg;
  var RED = "#ef4444", GRN = "#16a34a", GOLD = "#f59e0b", BLU = "#2563eb", PUR = "#a855f7";

  /* ---------- lesson charts ---------- */
  function gapChart() {
    var K = synth([[1, 0, .01, 4, { gap: 0 }], [6, 30, .02, 3], [12, -3, .012, 1.3], [1, -7, .006, 3.2], [44, -19, .018, 1.1]], 41, 8);
    var hiI = 0; K.forEach(function (k, i) { if (k.h > K[hiI].h) hiI = i; });
    var cons = K.slice(7, 19), ch = Math.max.apply(null, cons.map(function (k) { return k.h; })), cl = Math.min.apply(null, cons.map(function (k) { return k.l; }));
    return { K: K, o: { vol: true, zones: [{ a: 7, b: 18, col: GOLD, txt: "Consolidation (~1 hour)" }], lines: [{ p: ch * 1.01, col: RED, txt: "Stop above base" }, { p: K[hiI].h * 0.75, col: GRN, txt: "~25% fade" }],
      marks: [{ i: 0, txt: "9:30 open · stock already +120%", col: BLU }, { i: hiI, txt: "Opening push (don't short this)", col: RED }, { i: 11, txt: "Start small", col: PUR, pos: "below" }, { i: 19, txt: "Breakdown → add full size", col: GRN, pos: "below" }, { i: 50, txt: "Cover into the fade", col: GRN, pos: "below" }] } };
  }
  function frdChart() {
    var K = synth([[30, -4, .03, .4]], 5, 2.2);
    bar(K, { gap: 8, chg: 45, up: 4, dn: 2, v: 6 }); bar(K, { gap: 10, chg: 40, up: 6, dn: 3, v: 9 }); bar(K, { gap: 12, chg: 35, up: 8, dn: 4, v: 12 }); bar(K, { gap: 9, chg: 22, up: 10, dn: 4, v: 15 });
    bar(K, { gap: 6, chg: -24, up: 3, dn: 2, v: 13 }); var fr = K.length - 1;
    bar(K, { gap: -4, chg: -14, up: 5, dn: 3, v: 8 }); bar(K, { gap: -3, chg: -10, up: 6, dn: 3, v: 5 }); bar(K, { gap: 2, chg: -12, up: 4, dn: 3, v: 4 }); bar(K, { gap: -2, chg: -8, up: 3, dn: 3, v: 3 }); bar(K, { gap: 1, chg: -6, up: 5, dn: 2, v: 2.4 });
    return { K: K, o: { vol: true, zones: [{ a: 30, b: 33, col: GRN, txt: "3+ green days in a row" }], lines: [{ p: K[fr].h, col: RED, txt: "Stop over red-day high" }],
      marks: [{ i: 30, txt: "Day 1", col: GRN, pos: "below" }, { i: 31, txt: "Day 2", col: GRN, pos: "below" }, { i: 32, txt: "Day 3", col: GRN, pos: "below" }, { i: 33, txt: "Top (never short it)", col: GOLD }, { i: fr, txt: "First red day", col: RED }, { i: fr + 1, txt: "Opens weak → short", col: PUR, pos: "below" }, { i: fr + 4, txt: "Ride the unwind", col: GRN, pos: "below" }] } };
  }
  function bounceChart() {
    var K = synth([[30, 3, .03, .5], [2, 110, .05, 9], [12, -6, .04, 4], [10, -62, .05, 2], [45, -8, .035, .5], [8, 85, .04, 1.1], [1, -9, .02, 1.2], [12, -30, .03, .9]], 17, 2);
    var z = K.slice(32, 44), zh = Math.max.apply(null, z.map(function (k) { return k.h; })), zl = Math.min.apply(null, z.map(function (k) { return k.l; }));
    var top = K.length - 13, rs = K.length - 21, lo = K[rs].l, hi = K[top].h;
    return { K: K, o: { vol: true, bands: [{ p1: zh, p2: zl, col: RED, txt: "Trapped buyers (heavy volume here)" }], lines: [{ p: zh * 1.03, col: RED, txt: "Stop over resistance" }, { p: hi - (hi - lo) * .5, col: GRN, txt: "~50% retrace" }],
      marks: [{ i: 31, txt: "Spike on huge volume", col: BLU }, { i: 38, txt: "People buy up here…", col: RED, pos: "below" }, { i: 50, txt: "…then it dumps", col: RED, pos: "below" }, { i: top, txt: "Back into the zone on LIGHT volume → short", col: PUR }, { i: K.length - 3, txt: "Bagholders sell into it", col: GRN, pos: "below" }] } };
  }

  /* ---------- lab: Dux short checklist ---------- */
  var FIELDS = {
    common: [["price", "Price ($)", 6.5], ["float", "Float (millions of shares)", 4], ["sector", "Sector", "other", [["other", "Tech / other"], ["bio", "Biotech"], ["energy", "Energy"], ["china", "Thin Chinese ticker"]]]],
    gap: [["mcap", "Market cap ($ millions)", 60], ["move", "Up today (%)", 140], ["pm", "Premarket volume (millions)", 12]],
    frd: [["mcap", "Market cap ($ millions)", 120], ["greens", "Green days in a row before today", 3], ["run", "Total run from breakout (%)", 320], ["gave", "How much of the run today's red day gave back (%)", 30]],
    bounce: [["mcap", "Market cap ($ millions)", 150], ["trap", "Old trapped volume in the zone (millions of shares)", 25], ["buy", "Today's expected buying (millions of shares)", 10]],
    risk: [["entry", "Short entry ($)", 6.5], ["stop", "Stop (above entry, $)", 6.95], ["target", "Cover target ($)", 4.95]]
  };
  function labFields(G, list) { return list.map(function (f) { var k = "l_" + f[0], v = G.S[k] != null ? G.S[k] : f[2]; return '<label>' + f[1] + (f[3] ? '<select class="gu-in" data-dl="' + f[0] + '">' + f[3].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === v ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select>' : '<input class="gu-in" type="number" step="any" data-dl="' + f[0] + '" value="' + esc(v) + '">') + '</label>'; }).join(""); }
  function pLab(G) {
    var st = G.S.l_setup || "gap";
    return '<section class="gu-card"><h2>Short Checklist 🧪</h2><p class="gu-lead">Type in a stock you are watching. The checklist grades it the way Dux filters his shorts: <b>small float, small market cap, a huge move, not too crowded, and a stop that keeps the reward about 3–4× the risk.</b></p>' +
      '<div class="gu-seg" style="margin-bottom:14px">' + [["gap", "📉 Gap-Up Short"], ["frd", "🟥 First Red Day"], ["bounce", "🏀 Bounce Short"]].map(function (s) { return '<button type="button" data-dset="' + s[0] + '" class="' + (s[0] === st ? "on" : "") + '">' + s[1] + '</button>'; }).join("") + '</div>' +
      '<div class="gx-two"><div><h3 class="gu-h" style="margin-top:0">The stock</h3><div class="gu-calc">' + labFields(G, FIELDS.common.concat(FIELDS[st])) + '</div><h3 class="gu-h">Your trade</h3><div class="gu-calc">' + labFields(G, FIELDS.risk) + '</div></div><div class="gx-labout"></div></div></section>';
  }
  function lv(G, k) { var e = G.q('[data-dl="' + k + '"]'); if (!e) return NaN; G.S["l_" + k] = e.tagName === "SELECT" ? e.value : e.value; return e.tagName === "SELECT" ? e.value : parseFloat(e.value); }
  function labRun(G) {
    var o = G.q(".gx-labout"); if (!o) return; var st = G.S.l_setup || "gap", R = [];
    function add(ok, t, s) { R.push([ok, t, s || ""]); }
    var price = lv(G, "price"), fl = lv(G, "float"), sec = lv(G, "sector"), mc = lv(G, "mcap");
    add(price >= 3 ? 1 : 0, price >= 3 ? "Price above $3" : "Under $3: he skips these", "$" + (price || 0));
    add(fl <= 50 ? 1 : 0, fl <= 50 ? "Float under 50M" : "Float over 50M: too big to fade cleanly", fl + "M · " + (fl <= 2 ? "very low (1–2M): squeezes hard" : fl <= 5 ? "mid (2–5M)" : fl <= 10 ? "larger (5–10M)" : fl <= 50 ? "big-ish" : "too big"));
    add(sec === "other" ? 1 : 0, sec === "other" ? "Sector OK" : "He avoids shorting biotech, energy and thin Chinese tickers", sec === "other" ? "" : "unless there's a rare outlier reason");
    var push = null;
    if (st === "gap") {
      var mv = lv(G, "move"), pm = lv(G, "pm"), est = pm * 7.5, rot = fl > 0 ? est / fl : 0;
      add(mc < 100 ? 1 : 0, mc < 100 ? "Market cap under $100M" : "Market cap over $100M: not his gap-up profile", "$" + mc + "M");
      add(mv >= 100 ? 1 : 0, mv >= 100 ? "Up 100%+ today" : "Move too small (he wants 100%+)", "+" + mv + "%");
      add(pm <= 50 ? 1 : 0, pm <= 50 ? "Premarket volume not crazy" : "Over 50M premarket: too crowded to short today", pm + "M shares");
      add(rot <= 15 ? 1 : .5, rot <= 15 ? "Float rotation OK" : "Float rotating 15×+: size down or skip", "Day volume is often 5–10× premarket → about " + big(est * 1e6) + " shares ≈ " + rot.toFixed(1) + "× the float");
      push = fl <= 2 ? "30–35%" : fl <= 5 ? "25–30%" : "20–25%";
    } else if (st === "frd") {
      var gs = lv(G, "greens"), run = lv(G, "run"), gv = lv(G, "gave");
      add(mc <= 200 ? 1 : .5, mc <= 200 ? "Market cap small enough" : "Market cap above ~$200M: less typical", "$" + mc + "M");
      add(gs >= 3 ? 1 : 0, gs >= 3 ? "3+ green days in a row" : "Needs at least 3 green days in a row (a red or flat day resets the count)", gs + " days");
      add(run >= 300 || (gs === 2 && run >= 1000) ? 1 : 0, run >= 300 ? "Parabolic run (~300%+)" : "Run too small: he wants roughly 300%+ (or ~1,000% for a 2-day run)", "+" + run + "%");
      add(gv <= 50 ? 1 : 0, gv <= 50 ? "Red day gave back under half the run" : "Already gave back over 50%: the easy money is gone", gv + "% given back");
      add(1, "Plan: short NEXT session only if it opens weak or stays red", "Start ~¼ size near the open, add into a failed bounce");
    } else {
      var tr = lv(G, "trap"), by = lv(G, "buy"), ratio = by > 0 ? tr / by : 0;
      add(mc <= 200 ? 1 : .5, mc <= 200 ? "Market cap small enough" : "Market cap above ~$200M: less typical", "$" + mc + "M");
      add(ratio >= 2 ? 1 : 0, ratio >= 2 ? "Sellers outnumber buyers about 2:1 or more" : "Today's buyers could overpower the trapped sellers", "Trapped " + tr + "M vs buying " + by + "M = " + ratio.toFixed(1) + " : 1");
      add(1, "Size cap: no more than ~10% of float and ~1% of volume", "Max " + big(fl * 1e6 * .1) + " shares by float");
    }
    var en = lv(G, "entry"), sp = lv(G, "stop"), tg = lv(G, "target"); G.save();
    var rr = null;
    if (en > 0 && sp > en && tg > 0 && tg < en) { var risk = (sp - en) / en; rr = (en - tg) / (sp - en); add(rr >= 3 ? 1 : rr >= 2 ? .5 : 0, rr >= 3 ? "Reward-to-risk " + rr.toFixed(1) + " : 1 (he aims ~3.5–4)" : "Reward-to-risk only " + rr.toFixed(1) + " : 1: tighten the stop or skip", "Risking " + (risk * 100).toFixed(1) + "% (his gap-up average is about 7%)" + (risk > .12 ? " · that stop is wide" : "")); }
    else add(0, "Enter a short entry, a stop ABOVE it and a target BELOW it", "");
    var fails = R.filter(function (r) { return r[0] === 0; }).length, mids = R.filter(function (r) { return r[0] === .5; }).length;
    var gr = fails ? ["SKIP", RED, "This one breaks " + fails + " of his rules. He'd pass and wait for a cleaner setup."] : mids ? ["B", GOLD, "Tradeable, but with smaller size. Something here raises the risk."] : ["A+", GRN, "Matches his profile. Still: wait for weakness, start small, keep the hard stop."];
    o.innerHTML = '<div class="gx-grade" style="--gc:' + gr[1] + '"><b class="gl">' + gr[0] + '</b><span>' + gr[2] + '</span></div>' +
      (push ? '<p class="gu-mid">⚠️ Heads up: with a ' + fl + 'M float, these often push another <b>' + push + '</b> after the open before they fade. That is exactly why he doesn\'t short the open.</p>' : "") +
      '<div class="gx-check">' + R.map(function (r, i) { return '<div class="gx-ci ' + (r[0] === 1 ? "ok" : r[0] ? "mid" : "") + '" style="animation-delay:' + i * 50 + 'ms"><i>' + (r[0] === 1 ? "✓" : r[0] ? "!" : "✗") + '</i><div><b>' + esc(r[1]) + '</b><small>' + esc(r[2]) + '</small></div></div>'; }).join("") + '</div>';
    if (!fails && !mids) G.learn("lab-aplus-" + st, 15, "graded an A+ " + st);
  }

  /* ---------- quiz generators ---------- */
  function frdQ(seed) {
    var r = rng(seed), type = Math.floor(r() * 5), K = synth([[30, -3, .03, .4]], seed, 1.5 + r() * 3), why, right, top;
    var g = function (c, v) { bar(K, { gap: 4 + r() * 8, chg: c, up: 3 + r() * 5, dn: 2, v: v }); };
    if (type === 0) { g(40, 5); g(38, 8); g(30, 11); g(25, 14); top = K.length - 1; bar(K, { gap: 5, chg: -18, up: 3, dn: 2, v: 12 }); right = 0; why = "4 green days in a row, a parabolic run, and the first red day gave back well under half. Dux would watch for a weak open tomorrow and short with small size first."; }
    else if (type === 1) { g(35, 5); g(30, 8); g(28, 11); g(26, 14); g(20, 16); top = K.length - 1; right = 1; why = "There's no red day yet. It's still green. He never shorts the top: he waits for the FIRST red day, then shorts the next session."; }
    else if (type === 2) { g(40, 6); g(35, 9); bar(K, { gap: 1, chg: -6, up: 3, dn: 2, v: 7 }); g(30, 9); g(25, 11); top = K.length - 1; bar(K, { gap: 3, chg: -14, up: 3, dn: 2, v: 9 }); right = 1; why = "A red day in the middle of the run reset the count. Since then there are only 2 green days, not 3. Not a clean First Red Day."; }
    else if (type === 3) { g(40, 5); g(38, 8); g(30, 11); g(25, 14); top = K.length - 1; bar(K, { gap: 2, chg: -48, up: 2, dn: 2, v: 16 }); right = 1; why = "The red day already erased more than half the whole run. He skips these: most of the fade already happened."; }
    else { g(6, 1.2); g(5, 1.3); g(7, 1.4); g(4, 1.3); top = K.length - 1; bar(K, { gap: 1, chg: -5, up: 2, dn: 1, v: 1.2 }); right = 1; why = "Only about +25% over the run on normal volume. That's not a parabolic small-cap pump (he looks for roughly 300%+ with rising volume)."; }
    var last = K.length - 1, runP = Math.round((K[top].h / K[29].c - 1) * 100);
    return { q: "🟥 Would Dux short this <u>tomorrow</u> if it opens weak?", K: K, o: { h: 320, show: 42, marks: [{ i: top, txt: "Run so far: +" + runP + "%", col: BLU }] }, o2: { h: 320, show: 42, marks: [{ i: top, txt: "Top", col: GOLD }].concat(type === 1 ? [] : [{ i: last, txt: type === 0 ? "First red day ✓" : "Red day", col: RED, pos: "below" }]) }, opts: ["✅ Yes, it's a First Red Day short", "🚫 No, skip it"], right: right, why: why };
  }
  function gapQ(seed) {
    var r = rng(seed), s = { price: +(3.5 + r() * 9).toFixed(2), float: +(1 + r() * 14).toFixed(1), mcap: Math.round(20 + r() * 70), move: Math.round(110 + r() * 250), pm: +(3 + r() * 30).toFixed(1), sector: "Tech" };
    var bad = Math.floor(r() * 7), why = "Every box is ticked: small float, small cap, up 100%+, premarket volume under 50M, OK sector, price over $3. Short candidate (after the opening push stalls).";
    if (bad === 1) { s.sector = "Biotech"; why = "Biotech. He avoids shorting biotech (and energy, and thin Chinese tickers)."; }
    if (bad === 2) { s.price = +(1 + r() * 1.8).toFixed(2); why = "Under $3. That's on his skip list."; }
    if (bad === 3) { s.pm = Math.round(55 + r() * 60); why = "Over 50M shares traded premarket. That's crowded and dangerous to short the same day."; }
    if (bad === 4) { s.move = Math.round(30 + r() * 50); why = "Only up " + s.move + "%. His gap-up short wants 100%+."; }
    if (bad === 5) { s.float = Math.round(60 + r() * 80); why = "Float is " + s.float + "M. He generally wants under 50M."; }
    if (bad === 6) { s.mcap = Math.round(180 + r() * 300); why = "Market cap $" + s.mcap + "M. For gap-up shorts he wants under about $100M."; }
    return { q: "📉 Gap-up check: short candidate or skip?", ctx: [["Price", "$" + s.price], ["Float", s.float + "M shares"], ["Market cap", "$" + s.mcap + "M"], ["Up today", "+" + s.move + "%"], ["Premarket volume", s.pm + "M"], ["Sector", s.sector]].map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join(""), opts: ["✅ Short candidate", "🚫 Skip"], right: bad === 0 ? 0 : 1, why: why };
  }

  /* ---------- scanner ---------- */
  function analyze(K) {
    var n = K.length, t = n - 1; if (n < 25) return null;
    function grn(i) { return i > 0 && K[i].c > K[i - 1].c; }
    function streak(end) { var s = 0; for (var i = end; i > 0 && grn(i); i--) s++; return s; }
    var gs = streak(t), redT = !grn(t), ps = redT ? streak(t - 1) : 0, red1 = !grn(t - 1), pps = red1 ? streak(t - 2) : 0;
    var st = "none", base, peak, run = null, gave = null;
    function runFrom(end, len) { base = K[end - len].c; peak = 0; for (var i = end - len + 1; i <= Math.min(t, end + 1); i++) peak = Math.max(peak, K[i].h); run = peak / base - 1; }
    if (gs >= 3) { st = "run"; runFrom(t, gs); }
    else if (redT && ps >= 3) { st = "frd"; runFrom(t - 1, ps); gave = (peak - K[t].c) / (peak - base); }
    else if (red1 && pps >= 3) { st = "day2"; runFrom(t - 2, pps); gave = (peak - K[t].c) / (peak - base); }
    var lo10 = Math.min.apply(null, K.slice(-11).map(function (k) { return k.l; })), mv10 = K[t].h / lo10 - 1;
    if (st === "none" && mv10 >= 1) st = "big";
    var av = avg(K.slice(-21, -1).map(function (k) { return k.v || 0; }));
    return { st: st, gs: gs || ps || pps, run: run != null ? run : mv10, gave: gave, c: K[t].c, chg: K[t].c / K[t - 1].c - 1, vr: av ? K[t].v / av : null, dv: K[t].c * K[t].v };
  }
  var TAG = { run: ["🔥 Running", "trend"], frd: ["🟥 First red day today", "break"], day2: ["🎯 Day after first red day", "near"], big: ["⚡ 100%+ in 10 days", "vcp"], none: ["–", ""] };

  var P = X.make({
    id: "dux", key: "ss-guru-dux-v1", name: "Steven Dux", color: "#dc2626",
    eye: "Gurus · Small-cap short selling",
    sub: "A statistics-first day trader known for shorting small-cap stocks after huge pumps. He says he turned about $27K into more than $50M. His edge: he logs every setup by hand, only shorts what his numbers back up, and never shorts the top.",
    heroBg: "radial-gradient(1000px 300px at 0% 0%,#ef444455,transparent),radial-gradient(800px 300px at 100% 100%,#f59e0b33,transparent),linear-gradient(135deg,#2a0a0a,#3b0d0d 55%,#1a1111)",
    nameGrad: "linear-gradient(90deg,#fca5a5,#fde047)", flipBg: "linear-gradient(135deg,#dc2626,#9a3412)",
    levels: [[0, "Rookie", "🌱"], [80, "Pump Spotter", "👀"], [200, "Fade Hunter", "🏹"], [400, "Red Day Sniper", "🎯"], [700, "Stats Machine", "🏆"]],
    start: {
      title: "The big idea 💡", lead: "Tiny stocks with few shares (a small <b>float</b>) can get pumped 100%, 300%, even 1,000% in days. Most of those pumps fade back down. Dux makes money <b>betting on the fade</b> (short selling): borrowing shares, selling them high and buying them back lower. But shorts can squeeze hard, so he only acts when his own statistics say the odds are on his side.",
      pathTitle: "His 5-step path",
      path: [["1", "Find the pump", "A small-float stock up 100%+", "setups"], ["2", "Check the numbers", "Float, market cap, volume, sector", "lab"], ["3", "Wait for weakness", "Never short the top or the open", "setups"], ["4", "Scale in", "Start small, add on the breakdown", "rules"], ["5", "Cover into the fade", "Take profits as it drops", "rules"]],
      facts: [["🧮", "Float under 50M", "Fewer shares = bigger pumps and bigger fades.", "The float is how many shares can trade. Small floats move the most in both directions."], ["🏷️", "Market cap under $100M", "For gap-up shorts.", "Tiny companies are the ones that get pumped far above what they're worth."], ["💵", "Price above $3", "He skips the cheapest stocks.", "Sub-$3 stocks are harder to borrow and can behave wildly."], ["🚫", "No biotech, energy or thin Chinese", "Skip list for shorts.", "These can rip on news (FDA, oil, halts) and squeeze shorts badly."], ["⏰", "Weakness often 10–11 AM", "After the opening push.", "He lets the open run, waits for about an hour of sideways action, then shorts the crack."], ["📓", "Stats by hand", "He builds his own models.", "Knowing YOUR numbers is the edge. Without stats, you are guessing."]],
      plan: [["setups", "🎯", "Learn 3 setups", "Gap-up, First Red Day, Bounce"], ["lab", "🧪", "Grade a stock", "Run his checklist"], ["rules", "🛡️", "Size it safely", "Shorts need hard stops"], ["quiz", "🎮", "Prove it", "Short it or skip it?"], ["scan", "🔎", "Find runners", "Today's multi-day pumps"]]
    },
    setupsTitle: "His 3 short setups 🎯", setupsLead: "Each card has a replayable chart. Tap ▶ to watch it play out, then tap each step of the recipe to learn it.",
    setups: [
      { id: "gap", emo: "📉", name: "Gap-Up Short", one: "A tiny stock gaps up 100%+ on hype. Let it push, let it go sideways, then short the crack.", chart: gapChart,
        steps: ["Stock is up <b>100%+</b>, market cap under ~$100M, float under ~50M, price above $3.", "<b>Don't short the open.</b> Let the opening push happen (it can run another 20–35%).", "Wait for about an hour of sideways action (the consolidation).", "Start small inside the consolidation. Add full size when it <b>breaks down</b>.", "Stop goes just <b>above the consolidation high</b> (average risk about 7%).", "Cover into the fade. Average fade is roughly 24–26% from the high."],
        warn: ["Premarket volume is over 50M shares (too crowded).", "The float is rotating 15×+ with no sign of momentum fading.", "Biotech, energy, thin Chinese tickers or price under $3."] },
      { id: "frd", emo: "🟥", name: "First Red Day", one: "A stock runs green 3+ days in a row. The first day it closes red, the party is often over.", chart: frdChart,
        steps: ["Look for a parabolic runner: <b>3+ green days in a row</b> and roughly 300%+ from the breakout.", "Volume should be rising along the way.", "<b>Do nothing while it's green.</b> Wait for the first red day.", "Next session: short only if it <b>opens weak or stays red</b>.", "Start around ¼ size near the open. Add into resistance if it bounces and fails.", "Stop above the red day's failure area. Cover big chunks as it unwinds."],
        warn: ["A red or flat day in the middle of the run (that resets the count).", "The red day already gave back more than ~50% of the run.", "The run is small (not parabolic)."] },
      { id: "bounce", emo: "🏀", name: "Bounce Short", one: "Old buyers who got trapped at a higher price are waiting to sell at break-even. Short into them.", chart: bounceChart,
        steps: ["Look back about a year: find an old <b>spike on heavy volume</b> that went sideways and then dumped.", "That sideways zone is full of <b>trapped buyers</b> (people who bought high and are stuck).", "When price climbs back into that zone, those people sell to get their money back.", "Short it only if today's buying is much smaller than the trapped volume (about <b>2:1</b> in favor of sellers).", "Stop just above the old resistance. Target about 50–75% of the bounce.", "Size caps: no more than ~10% of the float and ~1% of the day's volume."],
        warn: ["There is no real heavy-volume zone above.", "Today's volume is big enough to swallow all the trapped sellers."] }
    ],
    rulesTitle: "His golden rules 🛡️",
    rules: [["📊", "Stats first", "He tracks every setup by hand and only trades what his own numbers say works."], ["⏳", "Never short the top", "Don't fight the opening push. Let it run, then wait for it to stall and crack."], ["🪜", "Scale in", "Start small (about a quarter size). Add on the breakdown or into a failed bounce."], ["🧯", "Hard stop above the base", "Stop goes just above the consolidation or resistance. Average risk about 7%."], ["🎯", "Aim for about 3.5–4R", "Gap-up fades average about 24–26% from the high while risking about 7%."], ["🚫", "Skip the danger zones", "No biotech, no energy, no thin Chinese tickers, nothing under $3."], ["🌊", "Respect the crowd", "Over 50M shares premarket, or a float rotating 15×+, means size down or skip."], ["🧺", "Don't be the whole market", "On bounce shorts: no more than ~10% of the float and ~1% of the volume."], ["😌", "No FOMO", "A missed trade costs nothing. A forced short can squeeze with no ceiling."]],
    calc: {
      title: "Short position sizer 🧮", lead: "When you short, you lose money if the price goes UP. So your stop sits <b>above</b> your entry. This tells you how many shares to short so a stop-out only costs what you planned.",
      fields: [["acct", "Account size ($)", 25000], ["rp", "Risk per trade (%)", 1], ["en", "Short entry ($)", 6.5], ["sp", "Stop ($, above entry)", 6.95], ["tg", "Cover target ($)", 4.95]],
      run: function (G) {
        var o = G.q(".gu-calcout"); if (!o) return; var A = G.cv("acct"), rp = G.cv("rp"), en = G.cv("en"), sp = G.cv("sp"), tg = G.cv("tg"); G.save();
        if (!(A > 0 && rp > 0 && en > 0 && sp > en)) { o.innerHTML = '<p class="gu-warn">Enter an account size, a risk %, a short entry and a stop ABOVE the entry.</p>'; return; }
        var rps = sp - en, dol = A * rp / 100, sh = Math.floor(dol / rps), pos = sh * en, prof = tg > 0 && tg < en ? (en - tg) * sh : null, R = prof != null ? (en - tg) / rps : null, sq = sh * en * .5;
        o.innerHTML = '<div class="gu-stats"><div><small>Shares to short</small><b>' + sh.toLocaleString() + '</b></div><div><small>Position</small><b>' + money(pos) + '</b><em>' + (pos / A * 100).toFixed(0) + '% of account</em></div><div><small>Max loss at stop</small><b>' + money(dol) + '</b><em>' + ((rps / en) * 100).toFixed(1) + '% stop</em></div><div><small>Profit at target</small><b>' + (prof != null ? money(prof) : "–") + '</b><em>' + (R != null ? R.toFixed(1) + "R" : "") + '</em></div></div>' +
          '<p class="' + (R != null && R >= 3 ? "gu-ok" : "gu-mid") + '">' + (R != null ? (R >= 3 ? "🟢 " + R.toFixed(1) + " : 1. That's in his zone (about 3.5–4)." : "🟠 " + R.toFixed(1) + " : 1. He looks for about 3.5–4. Tighter stop or better entry?") : "Add a cover target below your entry to see the reward.") + '</p>' +
          '<p class="gu-warn">🚨 Why the stop is not optional: if this squeezes +50% and you have no stop, you\'d lose about <b>' + money(sq) + '</b> (' + (sq / A * 100).toFixed(0) + '% of the account). Shorts have no ceiling.</p>';
      }
    },
    quizTitle: "Short it or skip it? 🎮", quizModes: [["frd", "🟥 First Red Day"], ["gap", "📉 Gap-up check"], ["rules", "🧠 Rules"]],
    quizGen: { frd: frdQ, gap: gapQ },
    mcq: [["His gap-up short wants the stock up at least…", ["25%", "50%", "100%", "500%"], 2, "100%+ on the day. Smaller moves don't have enough air under them."], ["When does he short a gap-up runner?", ["Right at the 9:30 open", "After the opening push and about an hour of sideways action breaks down", "The night before", "At the close"], 1, "He lets the opening push play out, waits for the consolidation, then shorts the breakdown."], ["What float does he generally want?", ["Under 50M shares", "Over 100M shares", "It doesn't matter", "Exactly 1M"], 0, "Under 50M shares. Small floats pump the most and fade the most."], ["Which sectors does he avoid shorting?", ["Tech and retail", "Biotech, energy and thin Chinese tickers", "Banks only", "None"], 1, "Those can rip on news or halt, which squeezes shorts."], ["Premarket volume over 50M shares means…", ["A perfect short", "Crowded: risky to short the same day", "You must buy it", "Nothing"], 1, "Too much activity: the stock can keep squeezing."], ["The First Red Day setup needs at least…", ["1 green day", "3 green days in a row", "10 red days", "A dividend"], 1, "3+ green days in a row, roughly 300%+ from the breakout, with rising volume."], ["If the first red day already erased more than half the run…", ["Short double size", "Skip it", "Buy it", "Wait a year"], 1, "Most of the fade already happened. The reward left is small."], ["About how much does he risk on an average gap-up short?", ["About 1%", "About 7%", "About 40%", "No stop"], 1, "About 7% stop distance, against an average fade of roughly 24–26%."], ["How does he build a position?", ["All in at once", "Start small (about ¼) and add as it confirms", "Max margin", "Randomly"], 1, "Small first, then add on the breakdown or into a failed bounce."], ["In a Bounce Short, 'trapped volume' means…", ["People who bought higher and want out at break-even", "Short interest", "Dark pool trades", "Dividends"], 0, "Those trapped buyers sell into the bounce, which caps it."], ["His target reward-to-risk on gap-up shorts is about…", ["1 : 1", "3.5–4 : 1", "10 : 1 every time", "He doesn't track it"], 1, "About 3.5–4 to 1."], ["What price floor does he use?", ["Above $3", "Under $1 only", "Above $500", "Any price"], 0, "He skips stocks under $3."]],
    scan: {
      title: "Runner Scanner 🔎", lead: "Finds multi-day pumps and First Red Days using real daily prices. Add today's top gainers (or your own tickers), then press Run scan. <b>It can't see float or sector</b>, so check those in your broker before you do anything.", ph: "e.g. tickers that are running today",
      movers: true, minPrice: 3, iv: "1d", days: 90, minBars: 20, universe: function () { return []; },
      analyze: analyze,
      filters: [["all", "All", function () { return true; }], ["run", "🔥 Running 3+ days", function (a) { return a.st === "run"; }], ["frd", "🟥 First red day / day after", function (a) { return a.st === "frd" || a.st === "day2"; }], ["big", "⚡ 100%+ in 10 days", function (a) { return a.st === "big" || a.run >= 1; }]],
      sort: function (x, y) { var o = { frd: 0, day2: 1, run: 2, big: 3, none: 4 }; return (o[x.a.st] - o[y.a.st]) || (y.a.run - x.a.run); },
      cols: [["Ticker", function (a, s) { return "<b>" + esc(s) + "</b>"; }], ["Status", function (a) { return '<span class="gu-tag ' + TAG[a.st][1] + '">' + TAG[a.st][0] + '</span>'; }], ["Green days", function (a) { return a.gs || "–"; }, "r"], ["Run", function (a) { return a.run != null ? pct(a.run, 0) : "–"; }, "r"], ["Gave back", function (a) { return a.gave != null ? Math.round(a.gave * 100) + "%" : "–"; }, "r"], ["Price", function (a) { return money(a.c); }, "r"], ["Today", function (a) { return '<b class="' + (a.chg >= 0 ? "gu-g" : "gu-r") + '">' + pct(a.chg) + '</b>'; }, "r"], ["Vol vs avg", function (a) { return a.vr ? a.vr.toFixed(1) + "×" : "–"; }, "r"], ["$ volume", function (a) { return "$" + big(a.dv); }, "r"]],
      summary: function (rows) { var c = function (f) { return rows.filter(f).length; }; return '<div class="gu-chips"><span>📊 ' + rows.length + ' scanned</span><span class="g">🔥 ' + c(function (r) { return r.a.st === "run"; }) + ' running</span><span class="p">🟥 ' + c(function (r) { return r.a.st === "frd"; }) + ' first red day</span><span class="o">🎯 ' + c(function (r) { return r.a.st === "day2"; }) + ' day after</span></div>'; },
      done: function (rows) { var f = rows.filter(function (r) { return r.a.st === "frd" || r.a.st === "day2"; }).length; return f ? f + " First Red Day setups found" : "Scan done"; },
      detail: function (K, sym, a) {
        var V = K.slice(-60), off = K.length - V.length, t = V.length - 1, marks = [], lines = [];
        if (a.st === "frd") { marks.push({ i: t, txt: "First red day", col: RED }); lines.push({ p: V[t].h, col: RED, txt: "Red-day high" }); }
        if (a.st === "day2") { marks.push({ i: t - 1, txt: "First red day", col: RED }); lines.push({ p: V[t - 1].h, col: RED, txt: "Red-day high" }); }
        if (a.st === "run") marks.push({ i: t, txt: "Still green: don't short the top", col: GOLD });
        var plan = a.st === "frd" ? "Today closed red after " + a.gs + " green days. Dux's playbook: wait for tomorrow. If it opens weak or stays red, start small and add into a failed bounce. Skip it if it already gave back more than half (" + (a.gave != null ? Math.round(a.gave * 100) + "% so far" : "") + ")."
          : a.st === "day2" ? "Yesterday was the first red day. This is the session he'd short IF it opened weak. Check how it's acting right now." : a.st === "run" ? "It's still running (" + a.gs + " green days). He does nothing until the first red day shows up." : "No First Red Day pattern right now.";
        return { K: V, tag: '<span class="gu-tag ' + TAG[a.st][1] + '">' + TAG[a.st][0] + '</span>', html: '<p class="gu-lead" style="margin:8px 0">' + plan + '</p><p class="gu-note">✅ Before anything: check the <b>float</b> (under 50M), <b>sector</b> (no biotech/energy/thin Chinese) and that shares are available to borrow.</p>', o: { marks: marks, lines: lines } };
      }
    },
    tabs: [["start", "🏁", "Start", "start"], ["setups", "🎯", "Setups", "setups"], ["lab", "🧪", "Short Checklist", pLab, labRun], ["rules", "🛡️", "Rules & Risk", "rules"], ["quiz", "🎮", "Quiz", "quiz"], ["scan", "🔎", "Runner Scanner", "scan"]],
    click: function (t, G) { var el = t.closest("[data-dset]"); if (el) { G.S.l_setup = el.dataset.dset; G.save(); G.tab("lab"); } },
    input: function (t, G) { if (t.hasAttribute("data-dl")) labRun(G); },
    change: function (t, G) { if (t.hasAttribute("data-dl")) labRun(G); }
  });
  window.GuruDux = { mount: P.mount, _analyze: analyze };
})();
