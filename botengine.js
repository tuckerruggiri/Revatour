/* Trading Bot engine (shared by the backtester, the Pattern Finder and the live Control Room).
   Strategy: SL-1-RV 2' (L) and SL-1-RV 2' (S) on the 2-minute chart.
   SHORT: a run of candles that keep making higher highs (or the 9:30 candle itself) → the first candle that makes a new low
          WITHOUT going above the prior candle's high (the "turn"; if it closes green it is also the green candle) →
          look for a green candle → a trigger candle (hammer / inverted hammer / doji / inside bar) with a LOWER HIGH than the top →
          short when the next candle breaks the trigger low by 2 cents. Stop 2 cents above the trigger.
   LONG:  the mirror: a run of lower lows → first candle that makes a new high → a red candle → a trigger with a HIGHER LOW →
          buy when the next candle breaks the trigger high by 2 cents. Stop 2 cents below the trigger.
   R for targets = the trigger candle's range, measured from the trigger's low (short) / high (long). Only entry & stop get the 2¢.
   Management: price 0.5R past the trigger → stop to the middle of the trigger candle · T1 0.7R (70%) then stop to breakeven · T2 1.8R (15%) · last 15% trails the previous candle's close. */
(function (root) {
  "use strict";
  var DEF = {
    risk: 6.67, maxLoss: 150, start: 570, lastEntry: 945, flat: 955,       // minutes after midnight New York time (9:30, 3:45, 3:55)
    gapMin: 2.5, avgVolMin: 300000, priceMin: 10, priceMax: 0,
    doL: true, doS: true,
    onePerStock: true,                            // only the first setup of the day on each stock (one trade per stock per day, long or short)
    runMin: 0, win: 5, pbWin: 2, pbTrig: true, openHigh: true, openNoVwap: false,  // VWAP rules apply to every trade, 9:30 included   // win 0 = no candle limit for the trigger
    shp: { hammer: true, inv: true, doji: true, inside: true },              // (old, kept so saved settings still load)
    shpL: { hammer: true, inv: false, doji: true, inside: true },            // longs: hammer, doji or inside bar, never an inverted hammer
    shpS: { hammer: false, inv: true, doji: true, inside: true },            // shorts: inverted hammer, doji or inside bar, never a normal hammer
    dojiBody: 0.2, wickMin: 0.45, wickOther: 0.3, hamBody: 0.5, minRange: 0.10,
    roomS: 0, roomL: 0, shortAboveVwap: true, longBelowVwap: true,   // shorts only above VWAP, longs only below VWAP
    vwapGapR: 0, vwapGapAtr: 2.5,                   // skip when the entry is closer to VWAP than the bigger of: this many R (trigger range) or this many average 2-min candles
    noLongExt: false, extAtr: 4, lhNeed: 2, lhLook: 40, lhBars: 10, // no long when price is > extAtr average candles above VWAP AND lhNeed lower highs in a row formed in the last lhLook candles
    noShortExt: false,                            // mirror for shorts (extended below VWAP + higher lows), off unless switched on
    reShortPivot: true,                           // after a short, no new short until price trades above a pivot (swing) high that formed after that short
    reLongPivot: true,                           // mirror for longs: no new long until price trades below a pivot low (off unless switched on)
    noLongExtHard: false, extHard: 6,              // no longs at all when price is this many average candles above VWAP (no matter what)
    shortNeedEma: false,                          // (off by Tucker's call) short trigger candle must touch the 9 EMA or be above it
    longNeedEma: false,                           // mirror for longs (low ≤ 9 EMA), off unless switched on
    offset: 0.02, chase: 0.05,
    halfAt: 0.5, useHalf: true, t1: 0.7, t2: 1.8, trail: true, p1: 0.70, p2: 0.15,      // 70% off at T1, 15% at T2, last 15% trails
    maxOpen: 3, minShares: 3, maxDollars: 8000,
    slip: 0.02, stopSlip: 0.02, fees: true, tie: "path"
  };
  function cfgOf(c) { var o = JSON.parse(JSON.stringify(DEF)); c = c || {}; Object.keys(c).forEach(function (k) { if (k === "shp" || k === "shpL" || k === "shpS") Object.assign(o[k], c[k] || {}); else if (c[k] !== undefined) o[k] = c[k]; }); return o; }

  var fmtET = null;
  function etParts(t) {
    if (!fmtET) fmtET = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    var p = {}; fmtET.formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; });
    var h = +p.hour % 24; return { day: p.year + "-" + p.month + "-" + p.day, min: h * 60 + (+p.minute) };
  }
  // keep regular-session bars and add New York day + minute + running VWAP + 9 EMA
  function prep(K) {
    var out = [], pv = 0, vv = 0, day = "", ema = null, a = 2 / 10;
    (K || []).forEach(function (k) {
      if (!k || !(k.h >= k.l) || !(k.o > 0)) return;
      var e = etParts(k.t); if (e.min < 570 || e.min >= 960) return;
      if (e.day !== day) { day = e.day; pv = 0; vv = 0; ema = null; }
      var v = Math.max(0, k.v || 0), px = k.vw > 0 ? k.vw : (k.h + k.l + k.c) / 3;
      pv += px * v; vv += v; ema = ema == null ? k.c : ema + a * (k.c - ema);
      out.push({ t: k.t, o: k.o, h: k.h, l: k.l, c: k.c, v: v, day: e.day, min: e.min, vwap: vv > 0 ? pv / vv : (k.h + k.l + k.c) / 3, ema: ema });
    });
    return out;
  }
  function byDay(P) { var m = {}; P.forEach(function (k) { (m[k.day] = m[k.day] || []).push(k); }); return m; }

  function allowed(c, side) { var L = c.shpL || c.shp, S = c.shpS || c.shp; if (side === "L") return L; if (side === "S") return S; return { hammer: L.hammer || S.hammer, inv: L.inv || S.inv, doji: L.doji || S.doji, inside: L.inside || S.inside }; }
  function shape(K, i, c, side) {
    var k = K[i], p = K[i - 1], rg = k.h - k.l, A = allowed(c, side);
    var body = Math.abs(k.c - k.o), up = k.h - Math.max(k.o, k.c), dn = Math.min(k.o, k.c) - k.l;
    var big = rg > 0 && rg >= c.minRange - 1e-9,                          // every trigger must be at least minRange tall ($0.10)
        bodyOk = body <= (c.hamBody == null ? 1 : c.hamBody) * rg + 1e-9;
    var isHam = big && bodyOk && dn >= c.wickMin * rg - 1e-9 && up <= c.wickOther * rg + 1e-9;
    var isInv = big && bodyOk && up >= c.wickMin * rg - 1e-9 && dn <= c.wickOther * rg + 1e-9;
    var isInside = big && !!p && k.h <= p.h + 1e-9 && k.l >= p.l - 1e-9; // inside bar: inside the prior candle's high and low
    if (A.hammer && isHam) return "hammer";
    if (A.inv && isInv) return "inv";
    if (side === "L" && isInv) return null;                           // never go long on (or above) an inverted hammer
    if (side === "S" && isHam) return null;                           // never short under a normal hammer
    if (A.doji && big && body <= c.dojiBody * rg) return "doji";
    if (A.inside && isInside) return "inside";
    return null;
  }
  var NAMES = { hammer: "Hammer", inv: "Inverted hammer", doji: "Doji", inside: "Inside bar" };
  function r2(x) { return Math.round(x * 100) / 100; }

  /* Detector: walk closed candles one at a time. step(i) returns a trigger found on candle i (or null). */
  function Detector(K, c) { this.K = K; this.c = c; this.events = []; this.reset(); }
  Detector.prototype.reset = function () { this.hh = 0; this.ll = 0; this.S = null; this.L = null; };
  // a trade was taken from this side's setup: that setup is used up, so the next new low (short) / new high (long) starts a fresh one
  Detector.prototype.consume = function (side) { if (side === "S") this.S = null; else this.L = null; };
  Detector.prototype.step = function (i) {
    var K = this.K, c = this.c, k = K[i], p = K[i - 1], trig = null, S = this.S, L = this.L;
    if (!p) return null;
    // --- short setup in progress
    if (S && i > S.turn) {
      if (k.h > S.top || (c.win > 0 && i - S.turn > c.win) || (S.green == null && i - S.turn > c.pbWin)) { this.S = S = null; }   // dead: above the top, no trigger within 5 candles, or no green within 2
      else {
        var g = k.c > k.o;
        if (S.green == null && g && i - S.turn <= c.pbWin) { S.green = i; }
        if (S.green != null && i > S.turn && (i > S.green || c.pbTrig)) {
          var sh = shape(K, i, c, "S");
          if (sh && k.h < S.top) trig = this.mk("S", i, sh, S);
        }
      }
    }
    // --- long setup in progress
    if (L && i > L.turn) {
      if (k.l < L.bot || (c.win > 0 && i - L.turn > c.win) || (L.red == null && i - L.turn > c.pbWin)) { this.L = L = null; }   // dead: below the low, no trigger within 5 candles, or no red within 2
      else {
        var rd = k.c < k.o;
        if (L.red == null && rd && i - L.turn <= c.pbWin) { L.red = i; }
        if (L.red != null && i > L.turn && (i > L.red || c.pbTrig)) {
          var sl = shape(K, i, c, "L");
          if (sl && k.l > L.bot) { var tl = this.mk("L", i, sl, L); if (tl && (!trig || tl.score > trig.score)) trig = tl; }
        }
      }
    }
    // --- new turns
    var hh = k.h > p.h, ll = k.l < p.l, j;
    var opening = c.openHigh && i === 1 && K[0].min === 570;          // the 9:30 candle itself is the high (or low) candle
    if (c.doS && !this.S && ll && k.h <= p.h && (this.hh >= c.runMin || opening)) {
      var top = p.h; for (j = i - 1; j >= Math.max(0, i - this.hh - 1); j--) top = Math.max(top, K[j].h);
      this.S = { turn: i, top: top, thigh: k.h, green: k.c > k.o ? i : null, open: opening }; this.events.push({ i: i, side: "S", kind: "turn" });
    }
    if (c.doL && !this.L && hh && k.l >= p.l && (this.ll >= c.runMin || opening)) {
      var bot = p.l; for (j = i - 1; j >= Math.max(0, i - this.ll - 1); j--) bot = Math.min(bot, K[j].l);
      this.L = { turn: i, bot: bot, tlow: k.l, red: null, open: opening }; this.events.push({ i: i, side: "L", kind: "turn" }); // the red candle must come AFTER the turn (the turn candle never counts)
    }
    this.hh = hh ? this.hh + 1 : 0; this.ll = ll ? this.ll + 1 : 0;
    if (trig) this.events.push({ i: i, side: trig.side, kind: trig.ok ? "trigger" : "skip", why: trig.why, shape: trig.shape });
    return trig;
  };
  Detector.prototype.mk = function (side, i, sh, st) {
    var c = this.c, k = this.K[i], long = side === "L";
    var entry = r2(long ? k.h + c.offset : k.l - c.offset), stop = r2(long ? k.l - c.offset : k.h + c.offset), R = Math.abs(entry - stop);
    var t = { side: side, i: i, shape: sh, entry: entry, stop: stop, R: r2(R), turn: st.turn, open: !!st.open, ok: true, why: "", score: 1,
      base: long ? k.h : k.l, rng: r2(k.h - k.l) };                       // targets are measured from the trigger's high (long) / low (short) using the trigger candle's range
    var lv = levels(t, c); t.t1 = lv.t1; t.t2 = lv.t2; t.halfAt = lv.halfAt; t.halfStop = lv.halfStop;
    var d0 = long ? 1 : -1, t1Gap = r2(d0 * (lv.t1 - entry));
    var room = long ? (k.vwap - entry) : (entry - k.vwap), noV = st.open && c.openNoVwap;
    var gapR = t.rng > 0 ? Math.abs(entry - k.vwap) / t.rng : 99, atr = avgRange(this.K, i), ext = atr > 0 ? (long ? (k.c - k.vwap) : (k.vwap - k.c)) / atr : 0;
    // FIRM (no setting can turn these off): shorts only when price is above VWAP, longs only when price is below VWAP
    if (k.min < c.start || k.min >= c.lastEntry) { t.ok = false; t.why = "Outside trading hours"; }
    else if (!long && (k.c <= k.vwap || entry <= k.vwap)) { t.ok = false; t.why = "Price is below VWAP: shorts only when VWAP is below price"; }
    else if (long && (k.c >= k.vwap || entry >= k.vwap)) { t.ok = false; t.why = "Price is above VWAP: longs only when VWAP is above price"; }
    else if (!long && c.shortNeedEma && k.ema != null && k.h < k.ema - 1e-9) { t.ok = false; t.why = "Whole candle below the 9 EMA (high " + k.h.toFixed(2) + " < 9 EMA " + k.ema.toFixed(2) + "): never short under it"; }
    else if (long && c.longNeedEma && k.ema != null && k.l > k.ema + 1e-9) { t.ok = false; t.why = "Whole candle above the 9 EMA: no long"; }
    else if ((long || !noV) && (c.vwapGapR > 0 || c.vwapGapAtr > 0) && Math.abs(entry - k.vwap) < Math.max((c.vwapGapR || 0) * t.rng, (c.vwapGapAtr || 0) * atr)) {
      var need = Math.max((c.vwapGapR || 0) * t.rng, (c.vwapGapAtr || 0) * atr);
      t.ok = false; t.why = "Too close to VWAP ($" + Math.abs(entry - k.vwap).toFixed(2) + " away, needs $" + need.toFixed(2) + " = " + ((c.vwapGapAtr || 0) * atr >= (c.vwapGapR || 0) * t.rng ? c.vwapGapAtr + " average candles" : c.vwapGapR + "R") + ")"; }
    else if (long && c.noLongExtHard && ext >= c.extHard) { t.ok = false; t.why = "Too extended above VWAP (" + ext.toFixed(1) + " average candles, limit " + c.extHard + "): no longs"; }
    else if (long && c.noLongExt && ext >= c.extAtr && (stalling(this.K, i, c.lhBars, true) || stepping(this.K, i, c.lhNeed, c.lhLook, true))) { t.ok = false; t.why = "Extended above VWAP (" + ext.toFixed(1) + " candles) with lower highs forming: no longs"; }
    else if (!long && c.noShortExt && ext >= c.extAtr && (stalling(this.K, i, c.lhBars, false) || stepping(this.K, i, c.lhNeed, c.lhLook, false))) { t.ok = false; t.why = "Extended below VWAP (" + ext.toFixed(1) + " candles) with higher lows forming: no shorts"; }
    else if (!noV && !long && c.roomS > 0 && room < c.roomS * R) { t.ok = false; t.why = "Less than " + c.roomS + "R of room down to VWAP"; }
    else if (!noV && long && c.roomL > 0 && room < c.roomL * R) { t.ok = false; t.why = "Less than " + c.roomL + "R of room up to VWAP"; }
    else if (t1Gap < 0.01) { t.ok = false; t.why = "Trigger candle too small ($" + t.rng.toFixed(2) + "): T1 would be at or behind the entry"; }
    else if (Math.floor(c.risk / R) < c.minShares) { t.ok = false; t.why = "Too few shares for $" + c.risk + " risk"; }
    return t;
  };

  // 1R for targets = the trigger candle's range (high − low). Only the entry and stop get the 2¢; targets never do.
  function levels(t, c) {
    var d = t.side === "L" ? 1 : -1, base = t.base != null ? t.base : t.entry, rg = t.rng != null ? t.rng : t.R;
    return { t1: r2(base + d * c.t1 * rg), t2: r2(base + d * c.t2 * rg), halfAt: r2(base + d * c.halfAt * rg), halfStop: r2(base - d * c.halfAt * rg), far: r2(base + d * Math.max(10, c.t2 * 4) * rg) };
  }
  function avgRange(K, i) { var s = 0, n = 0; for (var j = Math.max(0, i - 30); j <= i; j++) { s += K[j].h - K[j].l; n++; } return n ? s / n : 0; }
  // swing highs (a high above the 2 candles on each side) confirmed by candle i; true when the last `need` of them each came in lower than the one before
  function swings(K, i, look, hi) {
    var out = []; for (var j = Math.max(2, i - look); j <= i - 2; j++) {
      var v = hi ? K[j].h : K[j].l, a = hi ? K[j - 1].h : K[j - 1].l, b = hi ? K[j - 2].h : K[j - 2].l, x = hi ? K[j + 1].h : K[j + 1].l, y = hi ? K[j + 2].h : K[j + 2].l;
      if (hi ? (v > a && v > b && v >= x && v >= y) : (v < a && v < b && v <= x && v <= y)) out.push({ j: j, v: v });
    }
    return out;
  }
  function stepping(K, i, need, look, hi) { var p = swings(K, i, look, hi); if (p.length < need + 1) return false; var t = p.slice(-(need + 1)); for (var k = 1; k < t.length; k++) if (hi ? !(t[k].v < t[k - 1].v) : !(t[k].v > t[k - 1].v)) return false; return true; }
  // "lower highs forming": the top of the last 2×n candles came more than n candles ago and every candle since stayed under it (rounded / stalling top)
  // (for shorts the mirror: the low came more than n candles ago and every candle since stayed above it)
  function stalling(K, i, n, hi) {
    if (i < 2 * n) return false; var a = -Infinity, b = -Infinity;
    for (var j = i - n + 1; j <= i; j++) a = Math.max(a, hi ? K[j].h : -K[j].l);
    for (j = i - 2 * n + 1; j <= i - n; j++) b = Math.max(b, hi ? K[j].h : -K[j].l);
    return a < b - 1e-9;
  }
  // After a trade on `side` taken from trigger candle tr and entered on candle e: still locked on candle i until price trades back
  // ABOVE that trigger candle's high (short) / BELOW its low (long). That's the reset.
  function stillLocked(K, e, i, side, tr) {
    var trig = K[tr == null ? e - 1 : tr]; if (!trig) return false;
    for (var j = e; j <= i; j++) { if (side === "S" ? K[j].h > trig.h + 1e-9 : K[j].l < trig.l - 1e-9) return false; }
    return true;
  }
  function shares(c, t) { var n = Math.floor(c.risk / t.R); if (c.maxDollars > 0) n = Math.min(n, Math.floor(c.maxDollars / t.entry)); return n; }
  // shares for T1 / T2 / trail: 70% / 15% / 15% by default (T1 rounds to the nearest share, the rest is split with any odd share going to the trail)
  function split(n, c) {
    var p1 = c && c.p1 != null ? c.p1 : 0.7, p2 = c && c.p2 != null ? c.p2 : 0.15, p3 = Math.max(0, 1 - p1 - p2);
    var a = Math.min(n, Math.round(n * p1)), rest = n - a, b = p2 + p3 > 0 ? Math.floor(rest * p2 / (p2 + p3) + 1e-9) : 0;
    return [a, b, rest - b];
  }
  function fee(side, qty, px, c) { return c.fees && side === "sell" ? qty * px * 0.0000206 + qty * 0.000195 : 0; } // SEC fee + FINRA TAF on sells

  /* Simulate one armed trigger from candle t.i+1. Returns null if the entry never triggers.
     Inside each candle the price path is assumed to be open → low → high → close for green candles and open → high → low → close for red ones
     ("path", the standard way). "worst" always assumes the stop came first, "best" the target. */
  function simulate(K, t, c) {
    var e = t.i + 1, k = K[e]; if (!k || k.day !== K[t.i].day || k.min >= c.flat) return null;
    var long = t.side === "L", d = long ? 1 : -1, n = shares(c, t); if (n < c.minShares) return null;
    var q = split(n, c), left = q.slice(), R = t.R, stop = t.stop, filled = false, fill = null, half = false, beDone = false, trailOn = false, pendTrail = null, t1Done = false, t2Done = false;
    var LV = levels(t, c), t1 = LV.t1, t2 = LV.t2, halfLvl = LV.halfAt;
    var exits = [], fees = 0, mfe = 0, mae = 0, j, done = false;
    function out(qty, px, why, at) { if (qty <= 0) return; exits.push({ q: qty, px: r2(px), why: why, i: at }); fees += fee(long ? "sell" : "buy", qty, px, c); }
    function rem() { return left[0] + left[1] + left[2]; }
    function path(b, first) {
      var green = b.c >= b.o, mode = c.tie || "path";
      if (mode === "worst") return first ? (long ? [b.o, b.h, b.l, b.c] : [b.o, b.l, b.h, b.c]) : (long ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c]);
      if (mode === "best") return first ? (long ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c]) : (long ? [b.o, b.h, b.l, b.c] : [b.o, b.l, b.h, b.c]);
      return green ? [b.o, b.l, b.h, b.c] : [b.o, b.h, b.l, b.c];
    }
    for (j = e; j < K.length && K[j].day === k.day && !done; j++) {
      var b = K[j];
      if (j > e && !filled) break;                       // entry only valid on the candle right after the trigger
      if (filled && b.min >= c.flat) { out(rem(), b.o - d * c.stopSlip, "3:55 flat", j); left = [0, 0, 0]; break; }
      if (pendTrail != null) { stop = long ? Math.max(stop, pendTrail) : Math.min(stop, pendTrail); pendTrail = null; }
      var P = path(b, j === e);
      for (var s = 0; s < P.length - 1 && !done; s++) {
        var a = P[s], z = P[s + 1];
        if (s === 0 && filled && (long ? a <= stop : a >= stop)) { out(rem(), a - d * c.stopSlip, trailOn ? "Trail stop" : beDone ? "Breakeven stop" : half ? "Half stop (−0.5R)" : "Stop", j); left = [0, 0, 0]; done = true; break; }
        if (!filled) {
          if (s === 0 && (long ? a >= t.entry : a <= t.entry)) { fill = a; filled = true; }
          else if (long ? (a < t.entry && z >= t.entry) : (a > t.entry && z <= t.entry)) { fill = t.entry; filled = true; }
          else continue;
          fill = r2(fill + d * c.slip); fees += fee(long ? "buy" : "sell", n, fill, c); a = fill - d * c.slip;
        }
        // walk this leg of the candle and hit levels in the order price reaches them
        var goingUp = z > a, lv = [];
        if (long) { if (goingUp) { lv.push(["half", halfLvl], ["t1", t1 + 0.01], ["t2", t2 + 0.01]); } else lv.push(["stop", stop]); }
        else { if (!goingUp) { lv.push(["half", halfLvl], ["t1", t1 - 0.01], ["t2", t2 - 0.01]); } else lv.push(["stop", stop]); }
        lv.forEach(function (x) {
          if (done) return; var L = x[1], crossed = goingUp ? (a < L - 1e-9 || a === L) && z >= L - 1e-9 : (a > L + 1e-9 || a === L) && z <= L + 1e-9;
          if (!crossed) return;
          if (x[0] === "stop") { out(rem(), stop - d * c.stopSlip, trailOn ? "Trail stop" : beDone ? "Breakeven stop" : half ? "Half stop (−0.5R)" : "Stop", j); left = [0, 0, 0]; done = true; }
          else if (x[0] === "half" && !half && c.useHalf) { half = true; stop = long ? Math.max(stop, LV.halfStop) : Math.min(stop, LV.halfStop); }
          else if (x[0] === "t1" && !t1Done) { t1Done = true; out(left[0], t1, "T1 " + c.t1 + "R", j); left[0] = 0; beDone = true; stop = long ? Math.max(stop, t.entry) : Math.min(stop, t.entry); }
          else if (x[0] === "t2" && t1Done && !t2Done) { t2Done = true; out(left[1], t2, "T2 " + c.t2 + "R", j); left[1] = 0; if (c.trail) trailOn = true; else { out(left[2], t2, "T2 " + c.t2 + "R", j); left[2] = 0; } } // trail starts when price reaches T2, even if the T2 piece had 0 shares
        });
        if (!rem()) done = true;
        // a stop moved during this leg (half / breakeven) can be hit later in the same leg
        if (!done && (long ? Math.min(a, z) <= stop && z < a : Math.max(a, z) >= stop && z > a)) { out(rem(), stop - d * c.stopSlip, trailOn ? "Trail stop" : beDone ? "Breakeven stop" : "Half stop (−0.5R)", j); left = [0, 0, 0]; done = true; }
      }
      if (filled) { mfe = Math.max(mfe, d * ((long ? b.h : b.l) - fill) / R); mae = Math.min(mae, d * ((long ? b.l : b.h) - fill) / R); }
      if (!done && trailOn && left[2]) pendTrail = r2(b.c - d * 0.01);
    }
    if (!filled) return null;
    if (rem()) { var lb = K[Math.min(j, K.length) - 1]; out(rem(), lb.c, "Close", Math.min(j, K.length) - 1); }
    var gross = exits.reduce(function (s, x) { return s + d * x.q * (x.px - fill); }, 0), risk$ = n * R, last = exits.length ? exits[exits.length - 1].i : e;
    return { side: t.side, shape: t.shape, sym: null, day: k.day, trig: t.i, turn: t.turn, ei: e, xi: last, t: k.t, min: k.min, entry: t.entry, fill: fill, stop: t.stop, R: R, n: n,
      t1: t1, t2: t2, exits: exits, gross: gross, fees: fees, pnl: gross - fees, rr: (gross - fees) / risk$, risk$: risk$, mfe: mfe, mae: mae, vwap: K[t.i].vwap };
  }

  /* Run one symbol-day: returns { trades, events } (trades are not yet filtered for max open / daily loss). */
  /* The detector watches EVERY candle, even while a trade is open, so a turn that forms during (or on the exit candle of) a trade
     is not lost. A trigger can only be taken once the previous trade on this stock has closed. */
  function runDay(K, c) {
    var det = new Detector(K, c), trades = [], busy = 0, last = { S: null, L: null };
    function skip(i, why) { var ev = det.events[det.events.length - 1]; if (ev && ev.i === i) { ev.kind = "skip"; ev.why = why; } }
    for (var i = 1; i < K.length; i++) {
      var t = det.step(i);
      if (!t || !t.ok) continue;
      if (i < busy) { skip(i, "Still in the last trade on this stock"); continue; }
      if (c.onePerStock && trades.length) { skip(i, "First setup only: already traded this stock today"); continue; }
      if (t.side === "S" && c.reShortPivot && last.S && stillLocked(K, last.S.e, i, "S", last.S.tr)) { skip(i, "Already shorted: price must trade back above the last short's trigger candle first"); continue; }
      if (t.side === "L" && c.reLongPivot && last.L && stillLocked(K, last.L.e, i, "L", last.L.tr)) { skip(i, "Already long: price must trade back below the last long's trigger candle first"); continue; }
      var tr = simulate(K, t, c);
      if (tr) { trades.push(tr); det.events.push({ i: tr.ei, side: tr.side, kind: "entry" }); busy = tr.xi; last[tr.side] = { e: tr.ei, tr: tr.trig }; det.consume(tr.side); }
    }
    return { trades: trades, events: det.events };
  }

  /* Whole backtest. data = { SYM: { bars:[...2-min], daily:[{t,o,h,l,c,v}] } } */
  function backtest(data, c) {
    c = cfgOf(c); var all = [], days = {}, gaps = [];
    Object.keys(data).forEach(function (sym) {
      var d = data[sym]; if (!d || !d.bars || !d.bars.length) return;
      var P = d.P || (d.P = prep(d.bars)), D = d.Dm || (d.Dm = byDay(P)), dl = (d.daily || []).map(function (b) { return { day: etParts(b.t + 5 * 3600e3).day, c: b.c, o: b.o, v: b.v }; });
      Object.keys(D).forEach(function (day) {
        var K = D[day]; if (K.length < 20) return;
        var di = -1; for (var x = 0; x < dl.length; x++) if (dl[x].day < day) di = x;
        if (di < 0) return;
        var prevC = dl[di].c, op = K[0].o, gap = (op - prevC) / prevC * 100, prior = dl.slice(Math.max(0, di - 19), di + 1);
        var avgV = prior.reduce(function (s, b) { return s + b.v; }, 0) / (prior.length || 1);
        if (Math.abs(gap) < c.gapMin || avgV < c.avgVolMin || op < c.priceMin || (c.priceMax > 0 && op > c.priceMax)) return;
        gaps.push({ sym: sym, day: day, gap: gap, avgV: avgV });
        var r = runDay(K, c);
        r.trades.forEach(function (tr) { tr.sym = sym; tr.gap = gap; all.push(tr); });
      });
    });
    // portfolio rules: max open positions and the daily loss limit
    all.sort(function (a, b) { return a.t - b.t; });
    var taken = [], skipped = { maxOpen: 0, lossCap: 0 };
    all.forEach(function (tr) {
      var D = days[tr.day] || (days[tr.day] = { pnl: 0, open: [], stopped: false, n: 0 });
      var now = tr.t;
      D.open = D.open.filter(function (o) { if (o.endT <= now) { D.pnl += o.pnl; if (D.pnl <= -c.maxLoss) D.stopped = true; return false; } return true; });
      if (D.stopped) { skipped.lossCap++; return; }
      if (D.open.length >= c.maxOpen) { skipped.maxOpen++; return; }
      var endT = tr.t + (tr.xi - tr.ei + 1) * 120000;
      D.open.push({ endT: endT, pnl: tr.pnl }); D.n++; taken.push(tr);
    });
    return { trades: taken, gaps: gaps, skipped: skipped, cfg: c };
  }

  function stats(trades, c) {
    var n = trades.length, w = trades.filter(function (t) { return t.pnl > 0; }), l = trades.filter(function (t) { return t.pnl <= 0; });
    var sum = function (a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); };
    var net = sum(trades, function (t) { return t.pnl; }), gross = sum(trades, function (t) { return t.gross; }), fees = sum(trades, function (t) { return t.fees; });
    var gw = sum(w, function (t) { return t.pnl; }), gl = -sum(l, function (t) { return t.pnl; });
    var eq = 0, peak = 0, dd = 0, curve = [0];
    trades.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (t) { eq += t.pnl; curve.push(eq); peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq); });
    var byDay = {}; trades.forEach(function (t) { byDay[t.day] = (byDay[t.day] || 0) + t.pnl; });
    var dv = Object.keys(byDay).sort().map(function (d) { return { day: d, pnl: byDay[d] }; });
    var streak = 0, worst = 0; trades.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (t) { streak = t.pnl <= 0 ? streak + 1 : 0; worst = Math.max(worst, streak); });
    return { n: n, wins: w.length, win: n ? w.length / n : 0, net: net, gross: gross, fees: fees, pf: gl > 0 ? gw / gl : (gw > 0 ? Infinity : 0),
      avgW: w.length ? gw / w.length : 0, avgL: l.length ? -gl / l.length : 0, avgR: n ? sum(trades, function (t) { return t.rr; }) / n : 0,
      dd: dd, curve: curve, days: dv, greenDays: dv.filter(function (d) { return d.pnl > 0; }).length, worstStreak: worst,
      capDays: dv.filter(function (d) { return d.pnl <= -(c ? c.maxLoss : 150) * 0.95; }).length };
  }
  // shuffle the trade order 1,000 times to see how deep a losing stretch could realistically get
  function monteCarlo(trades, runs) {
    var p = trades.map(function (t) { return t.pnl; }), out = [], seed = 7;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var r = 0; r < (runs || 1000); r++) {
      var a = p.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
      var eq = 0, pk = 0, dd = 0; a.forEach(function (v) { eq += v; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); }); out.push(dd);
    }
    out.sort(function (a, b) { return a - b; });
    return { p50: out[Math.floor(out.length * 0.5)] || 0, p95: out[Math.floor(out.length * 0.95)] || 0, max: out[out.length - 1] || 0 };
  }

  root.BotEngine = { stillLocked: stillLocked, stalling: stalling, stepping: stepping, avgRange: avgRange, DEF: DEF, allowed: allowed, levels: levels, cfgOf: cfgOf, prep: prep, byDay: byDay, etParts: etParts, shape: shape, NAMES: NAMES, Detector: Detector, simulate: simulate, runDay: runDay, backtest: backtest, stats: stats, monteCarlo: monteCarlo, shares: shares, split: split, r2: r2 };
})(typeof window !== "undefined" ? window : globalThis);
