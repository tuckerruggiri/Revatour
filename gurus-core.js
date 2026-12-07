/* Gurus › shared kit for the guru pages (Steven Dux, Pradeep Bonde, Fabio Valentini).
   Same look and feel as the Mark Minervini page (gurus.js): hero + XP bar, sticky tabs, setup cards with
   replayable charts, a lab, golden rules + calculator, a quiz and a scanner on real prices.
   Each guru file calls GuruKit.make({...}) and gets back { mount }. Progress is saved in this browser. */
(function () {
  "use strict";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(x, d) { return (x >= 0 ? "+" : "") + (x * 100).toFixed(d == null ? 1 : d) + "%"; }
  function money(x) { if (x == null || isNaN(x)) return "–"; return "$" + (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString() : Math.abs(x) >= 1 ? x.toFixed(2) : x.toFixed(3)); }
  function big(v) { if (v == null || isNaN(v)) return "–"; var a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(1) + "B" : a >= 1e6 ? (v / 1e6).toFixed(1) + "M" : a >= 1e3 ? (v / 1e3).toFixed(0) + "K" : String(Math.round(v)); }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function sma(a, n) { var o = new Array(a.length).fill(null), s = 0; for (var i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; } return o; }
  function shuffle(a, r) { a = a.slice(); r = r || Math.random; for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function toast(t) {
    var w = document.querySelector(".gu-toasts"); if (!w) { w = document.createElement("div"); w.className = "gu-toasts"; document.body.appendChild(w); }
    var d = document.createElement("div"); d.className = "gu-toast"; d.textContent = t; w.appendChild(d);
    setTimeout(function () { d.classList.add("out"); }, 1900); setTimeout(function () { d.remove(); }, 2400);
  }
  function confetti() {
    var c = ["#16a34a", "#f59e0b", "#2563eb", "#ec4899", "#a855f7", "#14b8a6", "#ef4444"], w = document.createElement("div"); w.className = "gu-conf";
    for (var i = 0; i < 70; i++) { var s = document.createElement("i"); s.style.left = Math.random() * 100 + "%"; s.style.background = c[i % c.length]; s.style.animationDelay = Math.random() * .5 + "s"; s.style.transform = "rotate(" + Math.random() * 360 + "deg)"; w.appendChild(s); }
    document.body.appendChild(w); setTimeout(function () { w.remove(); }, 2600);
  }

  /* ---------- fake-but-realistic price paths for lessons ----------
     spec: [[bars, totalMove%, noise, volumeMult, {gap%, hc:closeNearHigh}]] */
  function synth(spec, seed, p0) {
    var r = rng(seed || 7), out = [], p = p0 || 20;
    function rn() { return (r() + r() + r() - 1.5) / 1.5; }
    spec.forEach(function (sg) {
      var n = sg[0], tgt = p * (1 + sg[1] / 100), nz = sg[2], vm = sg[3] || 1, op = sg[4] || {};
      for (var i = 0; i < n; i++) {
        var o = i === 0 && op.gap != null ? p * (1 + op.gap / 100) : p * (1 + rn() * nz * 0.25);
        var d = Math.pow(tgt / p, 1 / (n - i)) - 1, c = i === n - 1 ? tgt * (1 + rn() * nz * 0.15) : p * (1 + d + rn() * nz);
        if (i === 0 && op.gap != null) c = Math.max(c, o * (1 + (op.c0 || 0) / 100));
        var wk = op.hc ? 0.12 : 0.7, hi = Math.max(o, c) * (1 + Math.abs(rn()) * nz * wk), lo = Math.min(o, c) * (1 - Math.abs(rn()) * nz * 0.7);
        out.push({ o: o, h: hi, l: lo, c: c, v: 1e6 * vm * (i === 0 && op.v0 ? op.v0 : 1) * (0.75 + 0.5 * r()) });
        p = c;
      }
    });
    return out;
  }
  /* push one hand-made candle: gap% (open vs last close), chg% (close vs open), up/dn wick %, v = volume multiple */
  function bar(K, b) {
    var p = K.length ? K[K.length - 1].c : (b.p || 10), o = p * (1 + (b.gap || 0) / 100), c = o * (1 + (b.chg || 0) / 100);
    K.push({ o: o, c: c, h: Math.max(o, c) * (1 + (b.up == null ? 1 : b.up) / 100), l: Math.min(o, c) * (1 - (b.dn == null ? 1 : b.dn) / 100), v: 1e6 * (b.v || 1) });
    return K;
  }

  /* ---------- candle chart (canvas) ----------
     o: h, show, upto, vol:false, ma:[[arr,col,label]], lines:[{p,col,txt}], zones:[{a,b,col,txt}], bands:[{p1,p2,col,txt}],
        marks:[{i,txt,col,pos}], profile:{rows:[{p,v}],step,poc,vah,val,lvn:[]}, labels:[str per bar] */
  function cssv(el, v, d) { var x = getComputedStyle(el || document.body).getPropertyValue(v).trim(); return x || d; }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawK(cv, K, o) {
    if (!cv) return; o = o || {};
    var W = cv.parentElement.clientWidth || 600, H = o.h || 320, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (!K || !K.length) return;
    var n = K.length, show = Math.min(n, o.show || n), s0 = n - show, cut = o.upto != null ? Math.max(s0 + 1, Math.min(n, o.upto)) : n;
    var PW = o.profile ? Math.max(70, Math.min(160, W * 0.17)) : 0, padR = o.axis === false ? 6 : 64, padL = 6, top = 24, volH = o.vol === false ? 0 : Math.round(H * 0.15), bot = 6;
    var cw = W - padR - PW - padL, pH = H - top - volH - bot - 8;
    var lo = Infinity, hi = -Infinity; for (var i = s0; i < n; i++) { lo = Math.min(lo, K[i].l); hi = Math.max(hi, K[i].h); }
    (o.lines || []).forEach(function (l) { if (l.p > lo * 0.7 && l.p < hi * 1.3) { lo = Math.min(lo, l.p); hi = Math.max(hi, l.p); } });
    var pad = (hi - lo) * 0.07 || hi * 0.05; hi += pad; lo -= pad;
    var bw = cw / show;
    function y(p) { return top + (hi - p) / (hi - lo) * pH; }
    function x(i) { return padL + (i - s0) * bw + bw / 2; }
    var host = cv.closest(".gu") || document.body, ink = cssv(host, "--ink", "#111"), mute = cssv(host, "--mute", "#777"), line = cssv(host, "--line", "#ddd");
    var F = "'Instrument Sans',sans-serif";
    // grid + price axis
    g.font = "600 11px " + F; g.textAlign = "left";
    for (var q = 0; q <= (o.axis === false ? -1 : 4); q++) { var pv = lo + (hi - lo) * q / 4, yy = y(pv); g.strokeStyle = line; g.globalAlpha = .6; g.lineWidth = 1; g.beginPath(); g.moveTo(padL, yy); g.lineTo(W - padR, yy); g.stroke(); g.globalAlpha = 1; g.fillStyle = mute; g.fillText(fmtP(pv), W - padR + 6, yy + 4); }
    // zones (bar ranges) and bands (price ranges)
    (o.zones || []).forEach(function (z) { var a = Math.max(s0, z.a), b = Math.min(cut - 1, z.b); if (b < a) return; g.fillStyle = z.col; g.globalAlpha = .13; g.fillRect(x(a) - bw / 2, top, (b - a + 1) * bw, pH); g.globalAlpha = 1; if (z.txt) { g.font = "800 11px " + F; g.fillStyle = z.col; g.fillText(z.txt, x(a) - bw / 2 + 4, top + pH - 6); } });
    (o.bands || []).forEach(function (z) { var a = y(Math.max(z.p1, z.p2)), b = y(Math.min(z.p1, z.p2)); g.fillStyle = z.col; g.globalAlpha = .14; g.fillRect(padL, a, cw, Math.max(2, b - a)); g.globalAlpha = 1; if (z.txt) { g.font = "800 11px " + F; g.fillStyle = z.col; g.fillText(z.txt, padL + 6, a + 13); } });
    // volume
    if (volH) { var mv = 0; for (var j = s0; j < cut; j++) mv = Math.max(mv, K[j].v || 0); if (mv > 0) for (var j2 = s0; j2 < cut; j2++) { var k = K[j2], vh = (k.v || 0) / mv * (volH - 4); g.fillStyle = k.c >= k.o ? "#16a34a" : "#ef4444"; g.globalAlpha = (o.volHi && o.volHi.indexOf(j2) > -1) ? .95 : .4; g.fillRect(x(j2) - Math.max(1, bw * .34), H - bot - vh, Math.max(1.5, bw * .68), vh); } g.globalAlpha = 1; }
    // candles
    for (var c2 = s0; c2 < cut; c2++) { var kk = K[c2], up = kk.c >= kk.o, col = up ? "#16a34a" : "#ef4444", bx = x(c2), bww = Math.max(1.5, bw * .64); g.strokeStyle = col; g.lineWidth = Math.max(1, Math.min(2, bw * .12)); g.beginPath(); g.moveTo(bx, y(kk.h)); g.lineTo(bx, y(kk.l)); g.stroke(); g.fillStyle = col; var t1 = y(Math.max(kk.o, kk.c)), t2 = y(Math.min(kk.o, kk.c)); g.fillRect(bx - bww / 2, t1, bww, Math.max(1.5, t2 - t1)); }
    // moving averages
    (o.ma || []).forEach(function (m) { g.strokeStyle = m[1]; g.lineWidth = 2; g.beginPath(); var st = false; for (var i3 = s0; i3 < cut; i3++) { var v = m[0][i3]; if (v == null) continue; if (!st) { g.moveTo(x(i3), y(v)); st = true; } else g.lineTo(x(i3), y(v)); } g.stroke(); });
    if (o.ma && o.ma.length) { g.font = "700 11px " + F; var lx = padL + 4; o.ma.forEach(function (m) { g.fillStyle = m[1]; g.fillRect(lx, 8, 14, 3); g.fillStyle = ink; g.fillText(m[2], lx + 18, 13); lx += g.measureText(m[2]).width + 34; }); }
    // volume profile on the right
    if (o.profile && o.profile.rows && o.profile.rows.length) {
      var P = o.profile, px = padL + cw + 4, mxv = 0; P.rows.forEach(function (r) { mxv = Math.max(mxv, r.v); });
      P.rows.forEach(function (r) {
        var y1 = y(r.p + P.step / 2), y2 = y(r.p - P.step / 2), w = r.v / mxv * (PW - 10);
        var inVa = P.vah != null && r.p <= P.vah + 1e-9 && r.p >= P.val - 1e-9, isLvn = (P.lvn || []).some(function (l) { return Math.abs(l - r.p) < P.step / 2; });
        g.fillStyle = Math.abs(r.p - P.poc) < P.step / 2 ? "#f59e0b" : isLvn ? "#a855f7" : inVa ? "#3b82f6" : mute; g.globalAlpha = inVa || isLvn ? .75 : .4;
        g.fillRect(px, y1 + .5, Math.max(1, w), Math.max(1, y2 - y1 - 1));
      }); g.globalAlpha = 1;
      g.font = "800 10px " + F; g.fillStyle = mute; g.fillText("VOLUME", px, top - 8);
    }
    // order-flow style bubbles (big prints)
    (o.bubbles || []).forEach(function (b) { if (b.i < s0 || b.i >= cut) return; g.beginPath(); g.arc(x(b.i), y(b.p), b.r, 0, Math.PI * 2); g.fillStyle = b.col; g.globalAlpha = .45; g.fill(); g.globalAlpha = 1; g.lineWidth = 2; g.strokeStyle = b.col; g.stroke(); if (b.txt) { g.font = "800 10px " + F; g.fillStyle = ink; g.fillText(b.txt, x(b.i) + b.r + 3, y(b.p) + 4); } });
    // level lines
    var used = [], boxes = [];
    (o.lines || []).forEach(function (l) {
      var yy = y(l.p); if (yy < top - 4 || yy > top + pH + 4) return;
      g.strokeStyle = l.col; g.lineWidth = l.w || 2; g.setLineDash(l.solid ? [] : [6, 5]); g.beginPath(); g.moveTo(padL, yy); g.lineTo(padL + cw + PW, yy); g.stroke(); g.setLineDash([]);
      if (!l.txt) return;
      g.font = "800 11px " + F; var t = l.txt + " " + fmtP(l.p), tw = g.measureText(t).width + 12, ly = yy;
      used.forEach(function (u) { if (Math.abs(u - ly) < 19) ly = u + (ly >= u ? 19 : -19); }); used.push(ly);
      var lx2 = padL + cw - tw - 4; boxes.push([lx2, ly - 9, tw, 18]); g.fillStyle = l.col; rrect(g, lx2, ly - 9, tw, 18, 9); g.fill(); g.fillStyle = "#fff"; g.fillText(t, lx2 + 6, ly + 4);
    });
    // marks (arrows + bubbles)
    (o.marks || []).forEach(function (m) {
      if (m.i < s0 || m.i >= cut) return;
      var kq = K[m.i], above = m.pos !== "below", ax = x(m.i), ay = above ? y(kq.h) - 6 : y(kq.l) + 6, col = m.col || "#2563eb";
      g.fillStyle = col; g.beginPath(); if (above) { g.moveTo(ax, ay); g.lineTo(ax - 6, ay - 9); g.lineTo(ax + 6, ay - 9); } else { g.moveTo(ax, ay); g.lineTo(ax - 6, ay + 9); g.lineTo(ax + 6, ay + 9); } g.fill();
      if (!m.txt) return;
      g.font = "800 11.5px " + F; var tw = g.measureText(m.txt).width + 14, bh = 20, bx = Math.max(padL, Math.min(padL + cw - tw, ax - tw / 2)), by = above ? ay - 12 - bh : ay + 12;
      for (var tries = 0; tries < 6; tries++) { var hit = boxes.some(function (b) { return bx < b[0] + b[2] && bx + tw > b[0] && by < b[1] + b[3] && by + bh > b[1]; }); if (!hit) break; by += above ? -(bh + 3) : (bh + 3); }
      by = Math.max(2, Math.min(H - bh - 2, by)); boxes.push([bx, by, tw, bh]);
      g.fillStyle = col; rrect(g, bx, by, tw, bh, 10); g.fill(); g.fillStyle = "#fff"; g.fillText(m.txt, bx + 7, by + 14);
    });
  }
  function fmtP(p) { return p >= 1000 ? p.toFixed(0) : p >= 100 ? p.toFixed(1) : p >= 1 ? p.toFixed(2) : p.toFixed(3); }

  /* volume profile from bars: spreads each bar's volume across its high-low range */
  function profile(K, rowsN) {
    var lo = Infinity, hi = -Infinity; K.forEach(function (k) { lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); });
    rowsN = rowsN || 40; var step = (hi - lo) / rowsN || 1, rows = []; for (var i = 0; i < rowsN; i++) rows.push({ p: lo + step * (i + .5), v: 0 });
    K.forEach(function (k) { var a = Math.max(0, Math.floor((k.l - lo) / step)), b = Math.min(rowsN - 1, Math.floor((k.h - lo) / step)), share = (k.v || 1) / (b - a + 1); for (var j = a; j <= b; j++) rows[j].v += share; });
    var pi = 0; rows.forEach(function (r, i) { if (r.v > rows[pi].v) pi = i; });
    var tot = rows.reduce(function (s, r) { return s + r.v; }, 0), va = rows[pi].v, a2 = pi, b2 = pi;
    while (va < tot * 0.7 && (a2 > 0 || b2 < rowsN - 1)) { var dn = a2 > 0 ? rows[a2 - 1].v : -1, up = b2 < rowsN - 1 ? rows[b2 + 1].v : -1; if (up >= dn) { b2++; va += up; } else { a2--; va += dn; } }
    // low-volume nodes: local minima well below their neighbours, inside the day's range
    var sm = rows.map(function (r, i) { var s = 0, c = 0; for (var d = -1; d <= 1; d++) if (rows[i + d]) { s += rows[i + d].v; c++; } return s / c; });
    var lvn = [], mx = rows[pi].v;
    for (var q = 3; q < rowsN - 3; q++) { var L = Math.max(sm[q - 3], sm[q - 2]), R = Math.max(sm[q + 2], sm[q + 3]); if (sm[q] <= sm[q - 1] && sm[q] <= sm[q + 1] && sm[q] < 0.55 * Math.min(L, R) && sm[q] < 0.5 * mx) lvn.push(rows[q].p); }
    lvn = lvn.filter(function (p, i) { return !i || p - lvn[i - 1] > step * 3; });
    return { rows: rows, step: step, poc: rows[pi].p, vah: rows[b2].p + step / 2, val: rows[a2].p - step / 2, lvn: lvn };
  }

  /* ---------- real prices ---------- */
  var CK = {};
  function candles(sym, iv, days, ext) {
    iv = iv || "1d"; days = days || 400; var key = sym + "|" + iv + "|" + days + "|" + (ext ? 1 : 0);
    var So = window.stockspotSocial; if (!So || !So.candles) return Promise.resolve({ error: "Sign in to load real prices." });
    var hit = CK[key]; if (hit && Date.now() - hit.t < 5 * 60e3) return hit.p;
    var end = Date.now(), start = end - days * 864e5, q = { symbol: sym, interval: iv, start: String(start), end: String(end) }; if (ext) q.ext = "1";
    var p = So.candles(q).then(function (r) { if (!r || !r.candles || !r.candles.length) delete CK[key]; return r || {}; }).catch(function () { delete CK[key]; return { error: "Could not load " + sym }; });
    CK[key] = { t: Date.now(), p: p }; return p;
  }
  var okSym = function (x) { return /^[A-Z]{1,5}(\.[A-Z])?$/.test(x); };
  function tradingDayList() {
    var SD = window.StockDay;
    return Promise.all([SD && SD.alLoad ? SD.alLoad().catch(function () {}) : null, window.StockWatch && window.StockWatch.load ? window.StockWatch.load().catch(function () {}) : null]).then(function () {
      var board = SD && SD.al ? (SD.al().board || {}) : {}, tk = SD && SD.todayISO ? SD.todayISO() : new Date().toISOString().slice(0, 10), items = (board[tk] && board[tk].items) || [];
      if (!items.length) { var ks = Object.keys(board).filter(function (k) { return board[k] && board[k].items && board[k].items.length; }).sort(); if (ks.length) items = board[ks[ks.length - 1]].items; }
      var day = items.map(function (i) { return String(i.sym || "").toUpperCase(); }).filter(okSym);
      var wl = ((window.StockWatch && window.StockWatch.list && window.StockWatch.list()) || (window.WL && window.WL.syms) || []).map(function (x) { return String(x).toUpperCase(); }).filter(okSym);
      return { day: day, wl: wl };
    });
  }
  function movers() {
    var So = window.stockspotSocial; if (!So || !So.filings) return Promise.resolve({ error: "Sign in first." });
    return So.filings("movers", {}).catch(function (e) { return { error: (e && e.message) || "Could not load movers" }; });
  }

  /* ================= the page engine ================= */
  function make(cfg) {
    var KEY = cfg.key, host = null;
    var S = (function () { try { return Object.assign({ xp: 0, learned: {}, tab: "start", best: 0, custom: "", scan: null }, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return { xp: 0, learned: {}, tab: "start", best: 0, custom: "", scan: null }; } })();
    function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
    var T = { tab: S.tab || "start", anim: [] };
    var LEVELS = cfg.levels;
    function level(x) { var L = LEVELS[0], nx = null; for (var i = 0; i < LEVELS.length; i++) { if (x >= LEVELS[i][0]) { L = LEVELS[i]; nx = LEVELS[i + 1] || null; } } return { L: L, nx: nx }; }
    function addXp(n, why) { var before = level(S.xp).L[1]; S.xp += n; save(); toast("+" + n + " XP" + (why ? " · " + why : "")); var after = level(S.xp); if (after.L[1] !== before) { confetti(); toast(after.L[2] + " Level up: " + after.L[1] + "!"); } paintXp(); }
    function learn(id, n, why) { if (S.learned[id]) return false; S.learned[id] = 1; addXp(n || 10, why); return true; }
    function paintXp() {
      var el = host && host.querySelector(".gu-xp"); if (!el) return;
      var lv = level(S.xp), a = lv.L[0], b = lv.nx ? lv.nx[0] : a + 1, w = lv.nx ? Math.min(100, (S.xp - a) / (b - a) * 100) : 100;
      el.innerHTML = '<div class="gu-lv"><span class="gu-badge">' + lv.L[2] + '</span><div><b>' + esc(lv.L[1]) + '</b><small>' + S.xp + ' XP' + (lv.nx ? ' · ' + (b - S.xp) + ' to ' + esc(lv.nx[1]) : ' · max level') + '</small></div></div><div class="gu-bar"><i style="width:' + w + '%"></i></div>';
    }
    function stop() { T.anim.forEach(function (t) { clearInterval(t); cancelAnimationFrame(t); }); T.anim = []; }
    var G = { S: S, T: T, save: save, learn: learn, addXp: addXp, toast: toast, confetti: confetti, stop: stop, q: function (s) { return host && host.querySelector(s); }, qa: function (s) { return host ? [].slice.call(host.querySelectorAll(s)) : []; }, tab: function (t) { tab(t); }, host: function () { return host; } };

    function mount(el) {
      host = el; if (window.Gurus && window.Gurus._css) window.Gurus._css(); injectCss();
      el.innerHTML = '<div class="gu gx gx-' + cfg.id + '" style="--g:' + cfg.color + '">' +
        '<header class="gu-hero" style="background:' + cfg.heroBg + '"><div class="gu-hl"><p class="gu-eye">' + cfg.eye + '</p><h1>Trade like <span style="background:' + cfg.nameGrad + ';-webkit-background-clip:text;background-clip:text">' + esc(cfg.name) + '</span></h1><p class="gu-sub">' + cfg.sub + '</p></div><div class="gu-xp"></div></header>' +
        '<nav class="gu-tabs" role="tablist">' + cfg.tabs.map(function (t) { return '<button type="button" role="tab" data-xt="' + t[0] + '"><i>' + t[1] + '</i>' + t[2] + '</button>'; }).join("") + '</nav>' +
        '<div class="gu-body"></div><p class="gu-note gx-disc">📚 For learning only, not financial advice. Facts about ' + esc(cfg.name) + ' come from public interviews and write-ups about his methods; numbers are rules of thumb, not guarantees.</p></div>';
      paintXp(); if (!cfg.tabs.some(function (t) { return t[0] === T.tab; })) T.tab = "start"; tab(T.tab);
    }
    function tab(t) {
      T.tab = t; S.tab = t; save(); stop();
      G.qa("[data-xt]").forEach(function (b) { var on = b.dataset.xt === t; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
      var def = cfg.tabs.filter(function (x) { return x[0] === t; })[0], b = host.querySelector(".gu-body");
      b.innerHTML = def[3](G); b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
      if (def[4]) def[4](G);
    }
    function redraw() { var def = cfg.tabs.filter(function (x) { return x[0] === T.tab; })[0]; if (def && def[5]) def[5](G); else if (def && def[4] && T.tab !== "quiz") def[4](G); }

    document.addEventListener("click", function (e) {
      if (!host || !host.contains(e.target)) return; var t = e.target, el;
      if ((el = t.closest("[data-xt]"))) return tab(el.dataset.xt);
      if ((el = t.closest("[data-xgo]"))) { tab(el.dataset.xgo); host.scrollIntoView({ behavior: "smooth" }); return; }
      if ((el = t.closest("[data-xflip]"))) { el.classList.toggle("flip"); if (learn(el.dataset.xflip, 8, "card learned")) el.classList.add("done"); return; }
      if ((el = t.closest("[data-xrule]"))) { el.classList.add("done", "pop"); setTimeout(function () { el.classList.remove("pop"); }, 400); learn("r-" + el.dataset.xrule, 8, "golden rule"); return; }
      if ((el = t.closest("[data-xstep]"))) { el.classList.toggle("on"); learn("st-" + el.dataset.xstep, 4, "step"); var card = el.closest(".gx-set"); if (card && card.querySelectorAll("[data-xstep]").length === card.querySelectorAll("[data-xstep].on").length && learn("set-" + card.dataset.set, 20, "setup mastered")) confetti(); return; }
      if ((el = t.closest("[data-xplay]"))) return setPlay(el.dataset.xplay);
      if ((el = t.closest("[data-xqm]"))) return quizNext(el.dataset.xqm);
      if ((el = t.closest("[data-xqa]"))) return quizAnswer(+el.dataset.xqa, el);
      if (t.closest("[data-xqn]")) return quizNext(Q.mode);
      if (t.closest("[data-xscan]")) return scanRun();
      if ((el = t.closest("[data-xsrc]"))) return addSource(el.dataset.xsrc, el);
      if ((el = t.closest("[data-xflt]"))) { SC.filt = el.dataset.xflt; return scanTable(); }
      if ((el = t.closest("[data-xrow]"))) return scanDetail(el.dataset.xrow);
      if (t.closest("[data-xdclose]")) { G.q(".gx-detail").innerHTML = ""; SC.sel = null; return scanTable(); }
      if (cfg.click) cfg.click(t, G, e);
    });
    document.addEventListener("input", function (e) {
      if (!host || !host.contains(e.target)) return; var t = e.target;
      if (t.hasAttribute("data-xcustom")) { S.custom = t.value; save(); return; }
      if (t.hasAttribute("data-xc") && cfg.calc) return cfg.calc.run(G);
      if (cfg.input) cfg.input(t, G, e);
    });
    document.addEventListener("change", function (e) { if (!host || !host.contains(e.target)) return; if (cfg.change) cfg.change(e.target, G, e); });
    var rz = null; window.addEventListener("resize", function () { if (!host || host.hidden || !host.querySelector(".gx")) return; clearTimeout(rz); rz = setTimeout(function () { redraw(); if (T.tab === "quiz" && Q.cur && Q.cur.K) drawK(G.q("[data-xqc]"), Q.cur.K, Q.done ? Q.cur.o2 : Q.cur.o); if (T.tab === "scan" && SC.selK) drawK(G.q("[data-xdc]"), SC.selK.K, SC.selK.o); }, 150); });

    /* ----- generic Start tab ----- */
    function pStart() {
      var st = cfg.start;
      return '<section class="gu-card gu-big"><h2>' + st.title + '</h2><p class="gu-lead">' + st.lead + '</p>' +
        '<h3 class="gu-h">' + st.pathTitle + '</h3><div class="gu-path">' + st.path.map(function (s, i) { return '<button type="button" class="gu-stop" data-xgo="' + s[3] + '" style="--d:' + i * 80 + 'ms"><b>' + s[0] + '</b><span>' + s[1] + '</span><small>' + s[2] + '</small></button>'; }).join('<i class="gu-arrow">→</i>') + '</div>' +
        '<h3 class="gu-h">Quick facts (tap to flip)</h3><div class="gu-ttgrid">' + st.facts.map(function (f, i) { return '<button type="button" class="gu-flip' + (S.learned["f" + i] ? " done" : "") + '" data-xflip="f' + i + '"><span class="f"><i>' + f[0] + '</i><b>' + esc(f[1]) + '</b><span>' + esc(f[2]) + '</span><small>tap to flip</small></span><span class="b" style="background:' + cfg.flipBg + '"><b>Why it matters</b><span>' + esc(f[3]) + '</span></span></button>'; }).join("") + '</div>' +
        '<h3 class="gu-h">Your game plan</h3><div class="gu-grid4">' + st.plan.map(function (x) { return '<button type="button" class="gu-plan" data-xgo="' + x[0] + '"><i>' + x[1] + '</i><b>' + x[2] + '</b><small>' + x[3] + '</small></button>'; }).join("") + '</div></section>';
    }
    /* ----- generic Setups tab ----- */
    var SETK = {};
    function setData(id) { if (!SETK[id]) { var s = cfg.setups.filter(function (x) { return x.id === id; })[0]; SETK[id] = s.chart(); } return SETK[id]; }
    function pSetups() {
      return '<section class="gu-card"><h2>' + cfg.setupsTitle + '</h2><p class="gu-lead">' + cfg.setupsLead + '</p></section>' + cfg.setups.map(function (s) {
        return '<section class="gu-card gx-set" data-set="' + s.id + '"><div class="gx-sethd"><span class="gx-emo">' + s.emo + '</span><div><h2>' + esc(s.name) + '</h2><p class="gu-lead" style="margin:0">' + s.one + '</p></div><button type="button" class="gu-btn" data-xplay="' + s.id + '">▶ Replay it</button></div>' +
          '<div class="gx-setgrid"><div class="gu-chart"><canvas data-xsc="' + s.id + '"></canvas></div><div><h3 class="gu-h" style="margin-top:0">The recipe (tap each step)</h3><div class="gx-steps">' + s.steps.map(function (st, i) { return '<button type="button" class="gx-step' + (S.learned["st-" + s.id + i] ? " on" : "") + '" data-xstep="' + s.id + i + '"><i>' + (i + 1) + '</i><span>' + st + '</span></button>'; }).join("") + '</div>' +
          (s.warn ? '<div class="gu-warn gx-warn"><b>🚫 Skip it when…</b><ul>' + s.warn.map(function (w) { return '<li>' + w + '</li>'; }).join("") + '</ul></div>' : "") + '</div></div></section>';
      }).join("");
    }
    function setsDraw() { cfg.setups.forEach(function (s) { var d = setData(s.id); drawK(G.q('[data-xsc="' + s.id + '"]'), d.K, Object.assign({ h: 330 }, d.o)); }); }
    function setPlay(id) {
      var d = setData(id), cv = G.q('[data-xsc="' + id + '"]'), n = d.K.length, i = Math.max(5, Math.floor(n * 0.3)), step = Math.max(1, Math.round(n / 90));
      var tm = setInterval(function () { i += step; drawK(cv, d.K, Object.assign({ h: 330 }, d.o, { upto: i })); if (i >= n) { clearInterval(tm); drawK(cv, d.K, Object.assign({ h: 330 }, d.o)); learn("play-" + id, 5, "watched a replay"); } }, 30);
      T.anim.push(tm);
    }
    /* ----- generic Rules tab ----- */
    function pRules() {
      return '<section class="gu-card"><h2>' + cfg.rulesTitle + '</h2><p class="gu-lead">Tap each card to lock it in.</p><div class="gu-rgrid">' + cfg.rules.map(function (r, i) { return '<button type="button" class="gu-rule' + (S.learned["r-" + i] ? " done" : "") + '" data-xrule="' + i + '"><i>' + r[0] + '</i><b>' + esc(r[1]) + '</b><span>' + esc(r[2]) + '</span></button>'; }).join("") + '</div></section>' +
        (cfg.calc ? '<section class="gu-card"><h2>' + cfg.calc.title + '</h2><p class="gu-lead">' + cfg.calc.lead + '</p><div class="gu-calc">' + cfg.calc.fields.map(function (f) { var v = S["c_" + f[0]] != null ? S["c_" + f[0]] : f[2]; return '<label>' + f[1] + (f[3] ? '<select class="gu-in" data-xc="' + f[0] + '">' + f[3].map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v) ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select>' : '<input class="gu-in" type="number" step="any" data-xc="' + f[0] + '" value="' + esc(v) + '">') + '</label>'; }).join("") + '</div><div class="gu-calcout"></div></section>' : "") +
        (cfg.rulesExtra ? cfg.rulesExtra(G) : "");
    }
    G.cv = function (k) { var e = G.q('[data-xc="' + k + '"]'); if (!e) return NaN; S["c_" + k] = e.value; save(); return e.tagName === "SELECT" ? e.value : parseFloat(e.value); };
    /* ----- generic Quiz tab ----- */
    var Q = { mode: null, cur: null, streak: 0, mi: 0, order: null, done: false, seed: 1 };
    function pQuiz() {
      return '<section class="gu-card"><div class="gu-qtop"><div><h2>' + cfg.quizTitle + '</h2><p class="gu-lead" style="margin:0">Right answers earn XP. Build a streak!</p></div><div class="gu-row"><div class="gu-seg">' + cfg.quizModes.map(function (m) { return '<button type="button" data-xqm="' + m[0] + '">' + m[1] + '</button>'; }).join("") + '</div><span class="gu-streak">🔥 <b class="gx-stk">0</b> streak · best ' + (S.best || 0) + '</span></div></div><div class="gx-qb"></div></section>';
    }
    function quizNext(mode) {
      Q.mode = mode = mode || cfg.quizModes[0][0]; Q.done = false;
      G.qa("[data-xqm]").forEach(function (b) { b.classList.toggle("on", b.dataset.xqm === mode); });
      var b = G.q(".gx-qb"); if (!b) return;
      if (mode === "rules") {
        if (!Q.order || Q.mi >= Q.order.length) { Q.order = shuffle(cfg.mcq.map(function (_, i) { return i; })); Q.mi = 0; }
        var m = cfg.mcq[Q.order[Q.mi]]; Q.cur = { q: m[0], opts: m[1], right: m[2], why: m[3] };
        b.innerHTML = '<p class="gu-q">' + esc(m[0]) + '</p><div class="gu-opts">' + m[1].map(function (o, i) { return '<button type="button" data-xqa="' + i + '">' + esc(o) + '</button>'; }).join("") + '</div><div class="gu-qres"></div>';
        return;
      }
      var gen = cfg.quizGen[mode]; Q.seed = (Q.seed * 7 + 13 + Math.floor(Math.random() * 1000)) % 100000; var c = gen(Q.seed, G); Q.cur = c;
      b.innerHTML = '<p class="gu-q">' + c.q + '</p>' + (c.ctx ? '<div class="gx-ctx">' + c.ctx + '</div>' : "") + (c.K ? '<div class="gu-chart"><canvas data-xqc></canvas></div>' : "") + '<div class="gu-opts' + (c.opts.length === 2 ? " two" : "") + '">' + c.opts.map(function (o, i) { return '<button type="button" data-xqa="' + i + '">' + o + '</button>'; }).join("") + '</div><div class="gu-qres"></div>';
      if (c.K) drawK(G.q("[data-xqc]"), c.K, c.o);
    }
    function quizAnswer(i, el) {
      if (Q.done || !Q.cur) return; Q.done = true; var c = Q.cur, ok = i === c.right;
      el.classList.add(ok ? "right" : "wrong"); var rb = G.q('[data-xqa="' + c.right + '"]'); if (rb) rb.classList.add("right");
      G.qa(".gu-opts button").forEach(function (x) { x.disabled = true; });
      if (Q.mode === "rules") Q.mi++;
      if (c.K && c.o2) drawK(G.q("[data-xqc]"), c.K, c.o2);
      Q.streak = ok ? Q.streak + 1 : 0; if (Q.streak > (S.best || 0)) { S.best = Q.streak; save(); }
      var sk = G.q(".gx-stk"); if (sk) sk.textContent = Q.streak;
      if (ok) addXp(Q.streak >= 3 ? 15 : 10, Q.streak >= 3 ? "on fire!" : "correct"); else addXp(2, "nice try");
      if (ok && Q.streak === 5) confetti();
      G.q(".gu-qres").innerHTML = '<p class="gu-verdict ' + (ok ? "ok" : "no") + '">' + (ok ? "✅ Correct!" : "❌ Not quite") + '</p>' + (/^</.test(c.why) ? c.why : '<p>' + c.why + '</p>') + '<button type="button" class="gu-btn" data-xqn>Next question →</button>';
    }
    /* ----- generic Scanner tab ----- */
    var SC = { run: false, rows: [], done: 0, total: 0, filt: "all", sel: null, selK: null };
    function scanList() { var c = String(S.custom || "").toUpperCase().split(/[\s,]+/).filter(okSym); return Array.from(new Set(c.concat(cfg.scan.universe ? cfg.scan.universe() : []))); }
    function pScan() {
      var s = cfg.scan;
      return '<section class="gu-card"><h2>' + s.title + '</h2><p class="gu-lead">' + s.lead + '</p>' +
        '<div class="gx-src"><label class="gx-srcl">Tickers to check (comma separated):<input class="gu-in" data-xcustom value="' + esc(S.custom || "") + '" placeholder="' + esc(s.ph || "e.g. NVDA, PLTR, HIMS") + '"></label>' +
        '<div class="gu-row"><button type="button" class="gu-seg-b" data-xsrc="day">📥 Add my Trading day list</button><button type="button" class="gu-seg-b" data-xsrc="wl">⭐ Add my watchlist</button>' + (s.movers ? '<button type="button" class="gu-seg-b" data-xsrc="movers">🚀 Add today\'s top gainers</button>' : "") + '<button type="button" class="gu-seg-b" data-xsrc="clear">🧹 Clear</button></div></div>' +
        (s.universe && s.universe().length ? '<details class="gu-det"><summary>Also scans ' + s.universe().length + ' built-in stocks</summary><p class="gu-note">' + s.universe().join(", ") + '</p></details>' : "") +
        '<div class="gu-row" style="margin:10px 0"><button type="button" class="gu-btn big" data-xscan>🔎 Run scan</button><span class="gu-note gx-srcmsg"></span></div>' +
        '<div class="gu-prog" hidden><i></i><span></span></div><div class="gx-sum"></div>' +
        '<div class="gu-seg gu-filt">' + s.filters.map(function (f) { return '<button type="button" data-xflt="' + f[0] + '">' + f[1] + '</button>'; }).join("") + '</div>' +
        '<div class="gu-tablewrap"><table class="gu-t"><thead><tr>' + s.cols.map(function (c) { return '<th class="' + (c[2] || "") + '">' + c[0] + '</th>'; }).join("") + '</tr></thead><tbody></tbody></table></div><div class="gx-detail"></div></section>' +
        (s.extra ? s.extra(G) : "");
    }
    function addSource(k, btn) {
      var msg = G.q(".gx-srcmsg"), inp = G.q("[data-xcustom]");
      function add(list, what) { var cur = String(S.custom || "").toUpperCase().split(/[\s,]+/).filter(okSym), n0 = cur.length; list.forEach(function (x) { if (cur.indexOf(x) < 0) cur.push(x); }); S.custom = cur.join(", "); save(); if (inp) inp.value = S.custom; if (msg) msg.textContent = (cur.length - n0) ? "✓ Added " + (cur.length - n0) + " from " + what : "Nothing new to add from " + what; }
      if (k === "clear") { S.custom = ""; save(); if (inp) inp.value = ""; if (msg) msg.textContent = "Cleared."; return; }
      if (msg) msg.textContent = "Loading…";
      if (k === "movers") return movers().then(function (r) { if (!r || r.error) { if (msg) msg.textContent = "Couldn't load gainers: " + ((r && r.error) || "unknown") + (r && /ALPHAVANTAGE/.test(r.error) ? " (the site's Alpha Vantage key isn't set)" : ""); return; } var L = (r.gainers || []).filter(function (x) { return x.price >= (cfg.scan.minPrice || 1); }).map(function (x) { return x.sym; }).slice(0, 20); add(L, "today's top gainers"); });
      tradingDayList().then(function (r) { add(k === "day" ? r.day : r.wl, k === "day" ? "your Trading day list" : "your watchlist"); });
    }
    function scanRun() {
      if (SC.run) return; var list = scanList(); if (!list.length) { var m = G.q(".gx-srcmsg"); if (m) m.textContent = "👆 Add some tickers first (type them, or tap one of the buttons)."; return; }
      SC.run = true; SC.rows = []; SC.done = 0; SC.total = list.length; scanProg();
      var qi = 0, live = 0, s = cfg.scan;
      function next() {
        if (qi >= list.length) { if (!live) finish(); return; }
        var sym = list[qi++]; live++;
        candles(sym, s.iv || "1d", s.days || 200, s.ext).then(function (r) { var K = r && r.candles; if (K && K.length > (s.minBars || 30)) { var a = s.analyze(K, sym); if (a) SC.rows.push({ sym: sym, a: a }); } }).catch(function () {}).then(function () { live--; SC.done++; scanProg(); if (SC.done % 5 === 0) scanTable(); next(); });
      }
      for (var k = 0; k < 4; k++) next();
      function finish() { SC.run = false; scanProg(); S.scan = { t: Date.now(), rows: SC.rows }; save(); scanTable(); addXp(15, "ran a scan"); if (s.done) toast(s.done(SC.rows)); }
    }
    function scanProg() { var p = G.q(".gu-prog"); if (!p) return; p.hidden = !SC.run; p.querySelector("i").style.width = (SC.total ? SC.done / SC.total * 100 : 0) + "%"; p.querySelector("span").textContent = "Scanning " + SC.done + " / " + SC.total + "…"; }
    function scanTable() {
      var s = cfg.scan, all = SC.rows.length ? SC.rows : (S.scan && S.scan.rows) || [], f = s.filters.filter(function (x) { return x[0] === SC.filt; })[0] || s.filters[0];
      G.qa("[data-xflt]").forEach(function (x) { x.classList.toggle("on", x.dataset.xflt === SC.filt); });
      var sum = G.q(".gx-sum"); if (sum) sum.innerHTML = all.length ? s.summary(all) + (!SC.run && !SC.rows.length && S.scan ? '<p class="gu-note">🕒 Showing your last scan from ' + ago(S.scan.t) + '. Press Run scan for fresh numbers.</p>' : "") : '<p class="gu-note">Add tickers, then press <b>Run scan</b>.</p>';
      var rows = all.filter(function (r) { return f[2](r.a); }).sort(s.sort), tb = G.q(".gu-t tbody"); if (!tb) return;
      tb.innerHTML = rows.length ? rows.map(function (r) { return '<tr data-xrow="' + esc(r.sym) + '" class="' + (SC.sel === r.sym ? "sel" : "") + '">' + s.cols.map(function (c) { return '<td class="' + (c[2] || "") + '">' + c[1](r.a, r.sym) + '</td>'; }).join("") + '</tr>'; }).join("") : '<tr><td colspan="' + s.cols.length + '" class="gu-note" style="white-space:normal">' + (all.length ? "Nothing matches this filter right now." : "No results yet.") + '</td></tr>';
    }
    function ago(t) { var m = Math.round((Date.now() - t) / 6e4); return m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago"; }
    function scanDetail(sym) {
      SC.sel = sym; scanTable(); var box = G.q(".gx-detail"), s = cfg.scan; box.innerHTML = '<div class="gu-dcard"><p class="gu-note">Loading ' + esc(sym) + '…</p></div>';
      candles(sym, s.iv || "1d", s.days || 200, s.ext).then(function (r) {
        var K = r && r.candles; if (!K || !K.length) { box.innerHTML = '<div class="gu-dcard"><p class="gu-warn">' + esc((r && r.error) || "No data for " + sym) + '</p></div>'; return; }
        var d = s.detail(K, sym, s.analyze(K, sym) || {});
        box.innerHTML = '<div class="gu-dcard"><div class="gu-dh"><h3>' + esc(sym) + ' ' + (d.tag || "") + '</h3><button type="button" class="gu-x" data-xdclose aria-label="Close">✕</button></div>' + d.html + '<div class="gu-chart"><canvas data-xdc></canvas></div></div>';
        SC.selK = { K: d.K || K, o: Object.assign({ h: 360 }, d.o) }; drawK(G.q("[data-xdc]"), SC.selK.K, SC.selK.o);
        box.scrollIntoView({ behavior: "smooth", block: "nearest" }); learn("look-" + sym, 3, "studied " + sym);
      });
    }

    // standard tab bodies the guru files can reuse
    G.std = {
      start: [pStart, null], setups: [pSetups, setsDraw], rules: [pRules, function () { if (cfg.calc) cfg.calc.run(G); if (cfg.rulesAfter) cfg.rulesAfter(G); }],
      quiz: [pQuiz, function () { quizNext(Q.mode); }], scan: [pScan, function () { scanTable(); if (cfg.scan.after) cfg.scan.after(G); }]
    };
    G.scanRows = function () { return SC.rows.length ? SC.rows : (S.scan && S.scan.rows) || []; };
    cfg.tabs = cfg.tabs.map(function (t) { if (typeof t[3] === "string") { var sd = G.std[t[3]]; return [t[0], t[1], t[2], sd[0], sd[1], t[4]]; } return t; });
    return { mount: mount, G: G };
  }

  /* ----- extra styles for the new guru pages (base look comes from gurus.js) ----- */
  function injectCss() {
    if (document.getElementById("gx-css")) return;
    var c = '.gx .gu-tabs button.on{box-shadow:0 6px 18px color-mix(in srgb,var(--g) 40%,transparent)}.gx .gu-eye{color:#fde68a}.gx .gu-verdict.ok{color:#16a34a}.gx .gu-opts button.right{background:#16a34a;border-color:#16a34a}.gx .gu-opts button:hover:not(:disabled){border-color:var(--g)}.gx .gu-xp .gu-lv small{color:#e5e7eb}' +
      '.gx .gu-plan:hover,.gx .gu-stop:hover,.gx .gu-tabs button:hover{border-color:var(--g)}.gx .gu-btn:hover{box-shadow:0 8px 20px color-mix(in srgb,var(--g) 35%,transparent)}.gx .gu-t tbody tr:hover,.gx .gu-t tbody tr.sel{background:color-mix(in srgb,var(--g) 10%,transparent)}.gx .gu-dcard{border-color:var(--g)}.gx .gu-prog i{background:linear-gradient(90deg,var(--g),#fde047)}.gx .gu-rule.done{background:color-mix(in srgb,var(--g) 8%,var(--panel));border-color:var(--g)}' +
      '.gx-sethd{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:12px}.gx-sethd>div{flex:1 1 300px}.gx-emo{font-size:2.8rem;line-height:1}.gx-setgrid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr);gap:18px;align-items:start}' +
      '.gx-steps{display:flex;flex-direction:column;gap:8px}.gx-step{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:12px 14px;border-radius:14px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:600 .95rem/1.45 "Instrument Sans",sans-serif;cursor:pointer;transition:transform .12s}.gx-step:hover{transform:translateX(3px);border-color:var(--g)}.gx-step i{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;background:color-mix(in srgb,var(--g) 15%,transparent);color:var(--ink)}.gx-step.on{border-color:var(--g);background:color-mix(in srgb,var(--g) 9%,var(--panel))}.gx-step.on i{background:var(--g);color:#fff}.gx-step.on i::before{content:"✓"}.gx-step.on i{font-size:0}.gx-step.on i::before{font-size:.9rem}' +
      '.gx-warn{margin-top:12px}.gx-warn ul{margin:6px 0 0;padding-left:18px;line-height:1.6}' +
      '.gx-src{display:flex;flex-direction:column;gap:10px;margin:6px 0}.gx-srcl{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:.9rem;max-width:900px}.gu-seg-b{padding:10px 16px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .9rem "Instrument Sans",sans-serif;cursor:pointer;transition:transform .12s}.gu-seg-b:hover{transform:translateY(-2px);border-color:var(--g)}' +
      '.gx-check{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin:10px 0}.gx-ci{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);line-height:1.4;animation:guPop .35s both}.gx-ci i{flex:none;font-style:normal;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:800;background:#ef4444}.gx-ci.ok i{background:#16a34a}.gx-ci.mid i{background:#f59e0b}.gx-ci.ok{border-color:#16a34a66}.gx-ci small{display:block;color:var(--mute)}' +
      '.gx-grade{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:16px 18px;border-radius:18px;margin:8px 0;background:color-mix(in srgb,var(--gc,#16a34a) 12%,var(--panel));border:2px solid var(--gc,#16a34a);animation:guPop .35s}.gx-grade b.gl{font:800 2.6rem/1 "Instrument Sans",sans-serif;color:var(--gc)}.gx-grade span{font-weight:700;font-size:1.05rem;line-height:1.45;flex:1 1 300px}' +
      '.gx-ctx{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:0 0 12px}.gx-ctx div{padding:12px 14px;border-radius:14px;background:color-mix(in srgb,var(--ink) 5%,transparent);line-height:1.4}.gx-ctx small{display:block;font-weight:800;font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}' +
      '.gx-letters{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}.gx-letters div{flex:1 1 120px;padding:12px;border-radius:16px;border:2px solid #ef444477;text-align:center;transition:all .25s}.gx-letters div.ok{border-color:#16a34a;background:#16a34a14}.gx-letters b{display:block;font:800 2rem/1 "Instrument Sans",sans-serif}.gx-letters div.ok b{color:#16a34a}.gx-letters div:not(.ok) b{color:#ef4444}.gx-letters small{color:var(--mute);font-weight:700}' +
      '.gx-tri{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.gx-tri button{display:flex;flex-direction:column;gap:6px;align-items:flex-start;text-align:left;padding:18px;border-radius:18px;border:2px solid var(--line);background:var(--panel);color:var(--ink);cursor:pointer;transition:all .2s}.gx-tri button i{font-style:normal;font-size:2rem}.gx-tri button b{font-size:1.1rem}.gx-tri button span{color:var(--mute);line-height:1.45}.gx-tri button.on{border-color:#16a34a;background:#16a34a14}.gx-tri button.on b::after{content:" ✓";color:#16a34a}' +
      '.gx-light{display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:18px;margin-top:12px;font-weight:700;font-size:1.1rem;line-height:1.4}.gx-light i{font-style:normal;font-size:2.4rem}.gx-light.go{background:#16a34a1c;border:2px solid #16a34a}.gx-light.wait{background:#f59e0b1f;border:2px solid #f59e0b}.gx-light.no{background:#ef44441a;border:2px solid #ef4444}' +
      '.gx-disc{margin:6px 4px 0}.gx-two{display:grid;grid-template-columns:1fr 1fr;gap:18px}.gx-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:.85rem;font-weight:700;color:var(--mute);margin:4px 0}.gx-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}' +
      '@media(max-width:900px){.gx-setgrid,.gx-two{grid-template-columns:1fr}.gx-tri{grid-template-columns:1fr}}';
    var st = document.createElement("style"); st.id = "gx-css"; st.textContent = c; document.head.appendChild(st);
  }

  window.GuruKit = { make: make, synth: synth, bar: bar, drawK: drawK, profile: profile, candles: candles, esc: esc, pct: pct, money: money, big: big, rng: rng, avg: avg, sma: sma, shuffle: shuffle, toast: toast, confetti: confetti };
})();
