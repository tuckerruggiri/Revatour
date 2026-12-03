/* Trading Bot page: SL-1-RV 2' (L) + (S) scalping bot for Alpaca.
   Tabs: Start · Strategy · Pattern Finder · Backtest · Control Room · Launch checklist · Ideas
   Uses window.BotEngine (botengine.js) so the backtest and the live bot follow exactly the same rules. */
(function () {
  "use strict";
  var E = window.BotEngine, So = function () { return window.stockspotSocial; };
  var CK = "ss-bot-cfg", UK = "ss-bot-ui", RK = "ss-bot-run";
  var UNIVERSE = "TSLA NVDA AMD AAPL META AMZN MSFT GOOGL NFLX AVGO PLTR COIN MSTR HOOD SMCI ARM MU INTC UBER SHOP SNOW CRWD PANW NET DDOG MDB ZS ROKU XYZ PYPL BA DIS NKE SBUX LULU DKNG RBLX AFRM UPST SOFI RIVN MRNA CVNA APP RDDT IONQ RKLB OKLO ASTS HIMS CELH ENPH FSLR ORCL CRM ADBE NOW QCOM TXN MRVL ON WDC STX DELL HPE ANET VRT CEG VST GEV LLY NVO UNH CVS WMT TGT COST HD LOW XOM OXY BABA PDD JD";
  var host = null, cfg = loadCfg(), ui = loadJ(UK, { tab: "start", done: {}, uni: UNIVERSE, src: "yahoo", months: 3, pf: { sym: "TSLA", day: "" } });
  var EXAMPLE = { id: "ex1", name: "⭐ Your trigger (Dec 3 screenshot)", o: 49.5, h: 100, l: 0, c: 2.2, want: "inv" };
  if (!Array.isArray(ui.my)) ui.my = [JSON.parse(JSON.stringify(EXAMPLE))];
  var BT = { data: {}, src: "", res: null, busy: false, sel: null }, PF = { sym: "", data: null, day: "" };
  var RUN = { on: false, worker: null, busy: false, conn: null, scan: [], lastScan: 0, watch: {}, groups: {}, log: [], halted: "", flatDone: "", last: null, wake: null, day: "", ordersById: {} };

  function loadJ(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : Object.assign({}, d, v); } catch (e) { return d; } }
  function saveJ(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function loadCfg() { return E.cfgOf(migrate(loadJ(CK, {}))); }
  // every saved copy (this browser or your account) goes through the same rule updates
  function migrate(raw) {
    raw = raw || {};
    if (!(raw.v >= 2)) { raw.wickMin = Math.min(raw.wickMin || 0.45, 0.45); raw.hamBody = 0.5; raw.v = 2; saveJ(CK, raw); } // v2: inverted-hammer triggers with big bodies (Dec 3 example)
    if (!(raw.v >= 3)) { raw.openHigh = true; raw.openNoVwap = true; raw.v = 3; saveJ(CK, raw); } // v3: 9:30 opening version, no stop-width cap by default
    if (!(raw.v >= 4)) { raw.runMin = 0; raw.roomS = 0; raw.roomL = 0; raw.shortAboveVwap = false; raw.longBelowVwap = false; raw.v = 4; saveJ(CK, raw); } // v4: Tucker dropped the VWAP rules and the run requirement
    if (!(raw.v >= 5)) { raw.shpL = { hammer: true, inv: false, doji: false, inside: false }; raw.shpS = Object.assign({ hammer: true, inv: true, doji: true, inside: true }, raw.shp || {}); raw.v = 5; saveJ(CK, raw); } // v5: longs only trigger on a normal hammer
    if (!(raw.v >= 6)) { raw.shpL = Object.assign({}, raw.shpL || {}, { inside: true }); raw.v = 6; saveJ(CK, raw); } // v6: inside bars trigger longs again
    if (!(raw.v >= 8)) { raw.p1 = 0.70; raw.p2 = 0.15; raw.v = 8; saveJ(CK, raw); } // v8: 70% at T1, 15% at T2, 15% trails
    if (!(raw.v >= 9)) { raw.minRange = 0.10; raw.shpL = Object.assign({}, raw.shpL || {}, { doji: true, inside: true, inv: false }); raw.v = 9; saveJ(CK, raw); } // v9: every trigger ≥ $0.10; longs: hammer, doji, inside bar (restored)
    if (!(raw.v >= 10)) { raw.useHalf = false; raw.shpS = Object.assign({}, raw.shpS || {}, { hammer: false }); raw.v = 10; saveJ(CK, raw); } // v10: no stop move at 0.5R; never short under a normal hammer
    if (!(raw.v >= 11)) { raw.vwapGapR = 1; raw.noLongExt = true; raw.extAtr = 4; raw.lhNeed = 2; raw.lhLook = 40; raw.v = 11; saveJ(CK, raw); } // v11: 1R from VWAP rule + no extended longs into lower highs
    if (!(raw.v >= 12)) { raw.shortNeedEma = true; raw.v = 12; saveJ(CK, raw); } // v12: never short under a candle that is entirely below the 9 EMA
    if (!(raw.v >= 13)) { raw.shortNeedEma = false; raw.lhBars = 10; raw.noLongExt = true; raw.vwapGapR = raw.vwapGapR || 1; raw.v = 13; saveJ(CK, raw); } // v13: shorts allowed below the 9 EMA again; better lower-highs check
    if (!(raw.v >= 14)) { raw.vwapGapAtr = 3; raw.v = 14; saveJ(CK, raw); } // v14: VWAP no-trade zone also uses average candle size
    if (!(raw.v >= 15)) { raw.reShortPivot = true; raw.noLongExtHard = true; raw.extHard = 6; raw.v = 15; saveJ(CK, raw); } // v15: no re-short until a pivot high breaks; no longs when very extended
    if (!(raw.v >= 16)) { raw.shortAboveVwap = true; raw.longBelowVwap = true; raw.useHalf = true; raw.v = 16; saveJ(CK, raw); } // v16: shorts only above VWAP, longs only below; 0.5R stop move back
    if (!(raw.v >= 17)) { Object.assign(raw, { doS: false, doL: true, win: 0, openHigh: false, openNoVwap: false, longBelowVwap: true, vwapGapR: 0, vwapGapAtr: 2.5, reLongPivot: true, longNeedEma: false, noLongExt: false, noLongExtHard: false, roomL: 0, minRange: 0.10, useHalf: true, runMin: 0 }); raw.shpL = { hammer: true, inv: false, doji: true, inside: true }; raw.v = 17; saveJ(CK, raw); } // v17: longs only, simple rules
    if (!(raw.v >= 18)) { Object.assign(raw, { doS: true, onePerStock: true, shortAboveVwap: true, reShortPivot: true, openHigh: true, openNoVwap: true, shortNeedEma: false, noShortExt: false }); raw.shpS = { hammer: false, inv: true, doji: true, inside: true }; raw.v = 18; saveJ(CK, raw); } // v18: shorts back, first setup per stock only
    if (!(raw.v >= 19)) { raw.openNoVwap = false; raw.v = 19; saveJ(CK, raw); } // v19: no VWAP exception at 9:30
    if (!(raw.v >= 21)) { Object.assign(raw, { win: 5, pbWin: 2, pbTrig: true, runMin: 0, doL: true, doS: true, onePerStock: true, minRange: 0.10, vwapGapR: 0, vwapGapAtr: 2.5, openNoVwap: false,
      noLongExt: false, noLongExtHard: false, noShortExt: false, shortNeedEma: false, longNeedEma: false, useHalf: true, halfAt: 0.5, t1: 0.7, t2: 1.8, p1: 0.70, p2: 0.15, trail: true, offset: 0.02 });
      raw.shpL = { hammer: true, inv: false, doji: true, inside: true }; raw.shpS = { hammer: false, inv: true, doji: true, inside: true }; raw.v = 21; } // v21: restarted rulebook
    if (!(raw.v >= 20)) { raw.shortAboveVwap = true; raw.longBelowVwap = true; raw.openNoVwap = false; raw.v = 20; } // v20: side-of-VWAP is a firm rule
    delete raw.maxRiskPct; // the stop-too-wide rule is removed for good
    return raw;
  }
  function saveCfg() { cfg.ts = Date.now(); saveJ(CK, cfg); if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready()) window.StockPrefs.set("botcfg", { cfg: cfg, ts: Date.now() }); }
  function saveUi() { saveJ(UK, ui); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(s) { return host && host.querySelector(s); }
  function $$(s) { return host ? Array.prototype.slice.call(host.querySelectorAll(s)) : []; }
  function money(x, d) { x = +x || 0; return (x < 0 ? "−$" : "$") + Math.abs(x).toLocaleString(undefined, { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); }
  function pct(x) { return (x * 100).toFixed(0) + "%"; }
  function hm(min) { var h = Math.floor(min / 60), m = min % 60, ap = h >= 12 ? "PM" : "AM"; return ((h + 11) % 12 + 1) + ":" + (m < 10 ? "0" : "") + m + " " + ap; }
  function toMin(s) { var m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function fromMin(n) { var h = Math.floor(n / 60), m = n % 60; return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m; }
  function css(v, d) { var x = getComputedStyle(host || document.body).getPropertyValue(v).trim(); return x || d; }
  function toast(t) { var w = document.querySelector(".rb-toasts"); if (!w) { w = document.createElement("div"); w.className = "rb-toasts"; document.body.appendChild(w); } var d = document.createElement("div"); d.className = "rb-toast"; d.textContent = t; w.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 2600); setTimeout(function () { d.remove(); }, 3100); }
  function confetti() { var c = ["#22c55e", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"], w = document.createElement("div"); w.className = "rb-conf"; for (var i = 0; i < 60; i++) { var s = document.createElement("i"); s.style.left = Math.random() * 100 + "%"; s.style.background = c[i % c.length]; s.style.animationDelay = Math.random() * .5 + "s"; w.appendChild(s); } document.body.appendChild(w); setTimeout(function () { w.remove(); }, 2600); }
  function nyToday() { return E.etParts(Date.now()).day; }
  function sessionStartMs(day) { // 9:30 New York on that day, in ms
    var guess = Date.parse(day + "T14:30:00Z"); var e = E.etParts(guess); return guess - (e.min - 570) * 60000;
  }

  /* ================= CSS ================= */
  var CSS = '#botv{max-width:none!important;width:100%!important;box-sizing:border-box;padding-left:28px;padding-right:28px}@media(max-width:700px){#botv{padding-left:12px;padding-right:12px}}' +
    '.rb{font-family:"Instrument Sans",system-ui,sans-serif;color:var(--ink);--g:#16a34a;--r:#dc2626;--b:#2563eb;--y:#d97706;--p:#7c3aed}.rb *{box-sizing:border-box}.rb label{display:inline;margin:0;font:inherit;color:inherit;text-transform:none;letter-spacing:0}.rb input[type=checkbox],.rb input[type=radio]{width:auto;height:auto;margin:0;accent-color:var(--b)}' +
    '.rb input[type=text],.rb input[type=number],.rb input[type=password],.rb input[type=date],.rb select,.rb textarea{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:500 .92rem "Instrument Sans",sans-serif;margin:0}.rb textarea{min-height:90px;resize:vertical;font-family:ui-monospace,Menlo,monospace;font-size:.82rem}' +
    '.rb-hero{position:relative;overflow:hidden;display:flex;gap:22px;align-items:center;flex-wrap:wrap;padding:24px 26px;border-radius:24px;margin:6px 0 16px;background:radial-gradient(900px 300px at 0% 0%,color-mix(in srgb,#22c55e 22%,transparent),transparent),radial-gradient(800px 300px at 100% 100%,color-mix(in srgb,#3b82f6 24%,transparent),transparent),var(--panel);border:1px solid var(--line)}' +
    '.rb-bot{font-size:58px;line-height:1;animation:rbbob 3s ease-in-out infinite}@keyframes rbbob{50%{transform:translateY(-6px) rotate(-4deg)}}.rb-hero h1{margin:0;font:800 1.9rem "Instrument Sans",sans-serif;letter-spacing:-.02em}.rb-hero p{margin:6px 0 0;color:var(--mute);max-width:70ch}' +
    '.rb-pills{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto}.rb-pill{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border-radius:99px;border:1px solid var(--line);background:var(--bg);font:700 .8rem sans-serif;white-space:nowrap}.rb-pill i{width:9px;height:9px;border-radius:50%;background:#9ca3af}.rb-pill.g i{background:var(--g);box-shadow:0 0 0 4px color-mix(in srgb,var(--g) 25%,transparent);animation:rbpulse 1.6s infinite}.rb-pill.r i{background:var(--r)}.rb-pill.y i{background:var(--y)}@keyframes rbpulse{50%{box-shadow:0 0 0 7px transparent}}' +
    '.rb-road{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;width:100%;margin-top:6px}.rb-road div{position:relative;padding:10px 12px;border-radius:14px;background:var(--bg);border:1px solid var(--line);font:700 .8rem sans-serif}.rb-road div small{display:block;font-weight:500;color:var(--mute);margin-top:2px}.rb-road div.on{border-color:var(--g);background:color-mix(in srgb,var(--g) 12%,var(--bg))}.rb-road div.now{border-color:var(--b);box-shadow:0 0 0 3px color-mix(in srgb,var(--b) 25%,transparent)}@media(max-width:800px){.rb-road{grid-template-columns:1fr 1fr}}' +
    '.rb-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 16px;position:sticky;top:0;z-index:5;padding:8px 0;background:var(--bg)}.rb-tabs button{border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:10px 16px;border-radius:12px;font:700 .9rem "Instrument Sans",sans-serif;cursor:pointer;transition:transform .12s}.rb-tabs button:hover{transform:translateY(-2px)}.rb-tabs button.on{background:var(--ink);color:var(--panel);border-color:var(--ink)}' +
    '.rb-card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:18px 20px;margin:0 0 14px}.rb-card h2{margin:0 0 4px;font:800 1.2rem "Instrument Sans",sans-serif}.rb-card h3{margin:14px 0 6px;font:800 .95rem sans-serif}.rb-sub{color:var(--mute);margin:0 0 12px;font-size:.92rem;line-height:1.5}.rb-grid{display:grid;gap:14px}.rb-g2{grid-template-columns:repeat(auto-fit,minmax(380px,1fr))}.rb-g3{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.rb-g4{grid-template-columns:repeat(auto-fit,minmax(190px,1fr))}' +
    '.rb-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:12px;padding:11px 18px;font:800 .92rem "Instrument Sans",sans-serif;cursor:pointer;background:var(--ink);color:var(--panel);transition:transform .1s,filter .1s}.rb-btn:hover{transform:translateY(-1px);filter:brightness(1.1)}.rb-btn:disabled{opacity:.5;cursor:default;transform:none}.rb-btn.g{background:var(--g);color:#fff}.rb-btn.r{background:var(--r);color:#fff}.rb-btn.b{background:var(--b);color:#fff}.rb-btn.ghost{background:none;color:var(--ink);border:1px solid var(--line)}.rb-btn.sm{padding:7px 12px;font-size:.8rem;border-radius:10px}.rb-btn.big{padding:16px 26px;font-size:1.05rem;border-radius:16px}' +
    '.rb-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.rb-kpi{padding:14px 16px;border-radius:16px;background:var(--bg);border:1px solid var(--line)}.rb-kpi b{display:block;font:800 1.45rem "Instrument Sans",sans-serif;letter-spacing:-.02em}.rb-kpi small{color:var(--mute);font-weight:600;font-size:.76rem;text-transform:uppercase;letter-spacing:.06em}.rb-kpi em{display:block;font-style:normal;color:var(--mute);font-size:.78rem;margin-top:3px}.pos{color:var(--g)}.neg{color:var(--r)}' +
    '.rb-f{display:grid;gap:5px}.rb-f>span{font:700 .78rem sans-serif;color:var(--mute)}.rb-f>em{font-style:normal;color:var(--mute);font-size:.76rem}.rb-set{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;align-items:start}.rb-tog{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);cursor:pointer;font-weight:600;font-size:.88rem}.rb-tog input{transform:scale(1.25)}' +
    '.rb-steps{counter-reset:s;display:grid;gap:10px}.rb-step{display:flex;gap:14px;align-items:flex-start;padding:14px 16px;border:1px solid var(--line);border-radius:16px;background:var(--bg)}.rb-step .n{flex:none;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--panel);border:2px solid var(--line);font:800 .95rem sans-serif;cursor:pointer}.rb-step.done .n{background:var(--g);border-color:var(--g);color:#fff}.rb-step.done h4{text-decoration:line-through;opacity:.6}.rb-step h4{margin:4px 0 6px;font:800 1rem sans-serif}.rb-step ol,.rb-step ul{margin:6px 0 0;padding-left:20px;line-height:1.65}.rb-step a{color:var(--b);font-weight:700}' +
    '.rb-table{width:100%;border-collapse:collapse;font-size:.86rem}.rb-table th{text-align:left;color:var(--mute);font:700 .72rem sans-serif;text-transform:uppercase;letter-spacing:.06em;padding:8px;border-bottom:1px solid var(--line)}.rb-table td{padding:8px;border-bottom:1px solid var(--line)}.rb-scroll .rb-table td{white-space:nowrap}.rb-table tr.click{cursor:pointer}.rb-table tr.click:hover td{background:var(--bg)}.rb-scroll{overflow:auto;max-height:520px;border:1px solid var(--line);border-radius:12px}' +
    '.rb-tag{display:inline-block;padding:2px 8px;border-radius:99px;font:800 .7rem sans-serif;background:var(--bg);border:1px solid var(--line)}.rb-tag.L{background:color-mix(in srgb,var(--g) 18%,transparent);border-color:transparent;color:var(--g)}.rb-tag.S{background:color-mix(in srgb,var(--r) 18%,transparent);border-color:transparent;color:var(--r)}' +
    '.rb-cv{width:100%;display:block;border-radius:14px;background:var(--bg);border:1px solid var(--line);touch-action:pan-y}.rb-tip{position:fixed;z-index:9999;pointer-events:none;background:var(--ink);color:var(--panel);padding:7px 10px;border-radius:9px;font:600 .76rem sans-serif;white-space:pre;display:none}' +
    '.rb-shapes{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.rb-shape{text-align:center;padding:14px;border-radius:16px;border:1px solid var(--line);background:var(--bg)}.rb-shape svg{height:110px}.rb-shape b{display:block;margin-top:6px}.rb-shape small{color:var(--mute)}' +
    '.rb-lab{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px}.rb-lab div{border-radius:12px;border:2px solid var(--line);padding:4px;text-align:center;font:800 .62rem sans-serif;background:var(--bg)}.rb-lab div.hammer{border-color:#16a34a}.rb-lab div.inv{border-color:#2563eb}.rb-lab div.doji{border-color:#d97706}.rb-lab div.inside{border-color:#7c3aed}.rb-lab svg{width:100%;height:58px}' +
    '.rb-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:.8rem;color:var(--mute);margin:8px 0}.rb-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}' +
    '.rb-verdict{display:flex;gap:14px;align-items:center;padding:16px 18px;border-radius:16px;margin:0 0 14px;font-weight:700}.rb-verdict .e{font-size:34px}.rb-verdict.good{background:color-mix(in srgb,var(--g) 14%,var(--panel));border:1px solid var(--g)}.rb-verdict.meh{background:color-mix(in srgb,var(--y) 14%,var(--panel));border:1px solid var(--y)}.rb-verdict.bad{background:color-mix(in srgb,var(--r) 12%,var(--panel));border:1px solid var(--r)}.rb-verdict p{margin:3px 0 0;font-weight:500;color:var(--mute)}' +
    '.rb-prog{height:10px;border-radius:99px;background:var(--bg);border:1px solid var(--line);overflow:hidden}.rb-prog i{display:block;height:100%;background:linear-gradient(90deg,#22c55e,#3b82f6);width:0;transition:width .3s}' +
    '.rb-log{font:500 .8rem ui-monospace,Menlo,monospace;max-height:340px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:8px 10px}.rb-log div{padding:3px 0;border-bottom:1px dashed var(--line)}.rb-log .w{color:var(--y)}.rb-log .x{color:var(--r)}.rb-log .ok{color:var(--g)}' +
    '.rb-watch{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}.rb-w{padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--bg)}.rb-w.arm{border-color:var(--y);box-shadow:0 0 0 3px color-mix(in srgb,var(--y) 25%,transparent);animation:rbpulse 1.4s infinite}.rb-w.in{border-color:var(--b)}.rb-w b{font-size:1.05rem}.rb-w small{display:block;color:var(--mute);margin-top:4px;line-height:1.4}' +
    '.rb-kill{background:repeating-linear-gradient(45deg,#dc2626,#dc2626 12px,#b91c1c 12px,#b91c1c 24px);color:#fff;border:0;border-radius:16px;padding:16px 26px;font:900 1.05rem sans-serif;cursor:pointer;letter-spacing:.04em}.rb-kill:hover{filter:brightness(1.1)}' +
    '.rb-warn{padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--y) 14%,var(--panel));border:1px solid color-mix(in srgb,var(--y) 50%,transparent);font-size:.88rem;line-height:1.5;margin:0 0 12px}.rb-warn.r{background:color-mix(in srgb,var(--r) 12%,var(--panel));border-color:color-mix(in srgb,var(--r) 50%,transparent)}.rb-ok{padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--g) 12%,var(--panel));border:1px solid color-mix(in srgb,var(--g) 45%,transparent);font-size:.88rem;margin:0 0 12px}' +
    '.rb-idea{padding:16px;border-radius:16px;border:1px solid var(--line);background:var(--bg)}.rb-idea .e{font-size:28px}.rb-idea h4{margin:6px 0 4px;font:800 1rem sans-serif}.rb-idea p{margin:0;color:var(--mute);font-size:.88rem;line-height:1.5}.rb-idea .rb-tag{margin-top:8px}' +
    '.rb-flow{display:flex;gap:8px;flex-wrap:wrap;align-items:stretch}.rb-flow div{flex:1 1 150px;padding:14px;border-radius:14px;background:var(--bg);border:1px solid var(--line);font-size:.86rem;line-height:1.45}.rb-flow div .e{display:block;font-size:1.6rem;margin-bottom:4px}.rb-flow div b{display:block;font-size:1rem;margin-bottom:4px}' +
    '.rb-modal{position:fixed;inset:0;z-index:9990;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}.rb-modal>div{width:min(1300px,100%);max-height:92vh;overflow:auto;background:var(--panel);border-radius:20px;padding:18px 20px;border:1px solid var(--line)}' +
    '.rb-toasts{position:fixed;right:18px;bottom:18px;z-index:10000;display:grid;gap:8px}.rb-toast{background:#111827;color:#fff;padding:11px 16px;border-radius:12px;font:700 .86rem sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3);transition:opacity .4s,transform .4s}.rb-toast.out{opacity:0;transform:translateY(8px)}' +
    '.rb-conf{position:fixed;inset:0;pointer-events:none;z-index:10001;overflow:hidden}.rb-conf i{position:absolute;top:-12px;width:9px;height:14px;border-radius:2px;animation:rbfall 2.3s linear forwards}@keyframes rbfall{to{transform:translateY(105vh) rotate(720deg)}}' +
    '.rb-zbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0 8px}.rb-zbar button{border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:9px;padding:6px 11px;font:800 .8rem sans-serif;cursor:pointer}.rb-zbar button:hover{border-color:var(--b)}.rb-zbar .rb-zl{font:700 .8rem sans-serif;margin-left:6px}.rb-zbar em{font-style:normal;color:var(--mute);font-size:.76rem;margin-left:auto}.rb-cv{cursor:grab}.rb-jump{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 0}.rb-jump button{border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:99px;padding:5px 11px;font:700 .78rem sans-serif;cursor:pointer}.rb-jump button.L{border-color:#16a34a}.rb-jump button.S{border-color:#dc2626}.rb-jump button.sk{color:var(--mute)}.rb-jump button:hover{background:var(--panel)}' +
    '.rb-rules{margin:0;padding-left:22px;line-height:1.7;font-size:.94rem}.rb-rules li{margin:2px 0}' +
    '.rb-mk{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin-top:12px}.rb-mkc{padding:12px;border-radius:16px;border:2px solid var(--line);background:var(--bg);text-align:center}.rb-mkc.good{border-color:var(--g)}.rb-mkc.bad{border-color:var(--r)}.rb-mkc .mk-name{text-align:center;font-weight:800;margin-bottom:6px!important}.rb-mkc .mk-svg{display:flex;justify-content:center}.rb-mkc small{display:block;color:var(--mute);margin:6px 0}.rb-mkc .rb-f{text-align:left}.mk-bars{display:flex;height:8px;border-radius:99px;overflow:hidden;margin-top:6px}.mk-verdict{padding:7px 9px;border-radius:10px;background:var(--panel);font-size:.84rem;margin:4px 0 8px}.mk-verdict.ok{background:color-mix(in srgb,var(--g) 14%,var(--panel))}.mk-verdict.no{background:color-mix(in srgb,var(--r) 12%,var(--panel))}.mk-verdict span{color:var(--mute);font-size:.78rem}' +
    '.rb-bars{display:flex;align-items:flex-end;gap:2px;height:120px;padding:6px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}.rb-bars i{flex:1;min-width:2px;border-radius:2px 2px 0 0}';

  /* ================= chart ================= */
  var tip = null;
  function render(cv, K, o) {
    o = o || {}; var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 900, H = o.h || 380;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px"; var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (!K || !K.length) { g.fillStyle = css("--mute", "#888"); g.font = "600 14px sans-serif"; g.fillText(o.empty || "No candles", 20, 30); return; }
    var padL = 8, padR = 62, padT = 14, padB = 26, ch = H - padT - padB, n = K.length, cw = (W - padL - padR) / n; cv._geo = { padL: padL, padR: padR, cw: cw, W: W };
    var hi = -Infinity, lo = Infinity; K.forEach(function (k) { hi = Math.max(hi, k.h, o.vwap === false ? -Infinity : k.vwap || -Infinity); lo = Math.min(lo, k.l, o.vwap === false ? Infinity : k.vwap || Infinity); });
    (o.lines || []).forEach(function (l) { hi = Math.max(hi, l.y); lo = Math.min(lo, l.y); });
    var pad = (hi - lo) * 0.06 || 0.1; hi += pad; lo -= pad;
    var Y = function (p) { return padT + (hi - p) / (hi - lo) * ch; }, X = function (i) { return padL + (i + 0.5) * cw; };
    var grid = css("--line", "#ddd"), mute = css("--mute", "#888"), up = "#16a34a", dn = "#dc2626";
    g.strokeStyle = grid; g.lineWidth = 1; g.fillStyle = mute; g.font = "600 11px sans-serif";
    for (var s = 0; s <= 5; s++) { var py = padT + ch * s / 5, pv = hi - (hi - lo) * s / 5; g.globalAlpha = .6; g.beginPath(); g.moveTo(padL, py); g.lineTo(W - padR, py); g.stroke(); g.globalAlpha = 1; g.fillText(pv.toFixed(2), W - padR + 6, py + 4); }
    var step = Math.max(1, Math.round(n / 8)); for (var i = 0; i < n; i += step) { if (K[i].min != null) g.fillText(hm(K[i].min).replace(" ", ""), X(i) - 16, H - 8); }
    (o.bands || []).forEach(function (b) { g.fillStyle = b.c; g.fillRect(X(b.from) - cw / 2, padT, (b.to - b.from + 1) * cw, ch); });
    function line(f, col, w, dash) { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); var st = false; K.forEach(function (k, i) { var v = f(k); if (v == null) return; if (!st) { g.moveTo(X(i), Y(v)); st = true; } else g.lineTo(X(i), Y(v)); }); g.stroke(); g.setLineDash([]); }
    if (o.vwap !== false) line(function (k) { return k.vwap; }, "#a855f7", 2);
    if (o.ema !== false) line(function (k) { return k.ema; }, "#f59e0b", 1.5);
    var bw = Math.max(1, Math.min(14, cw * 0.66));
    K.forEach(function (k, i) {
      var col = k.c >= k.o ? up : dn, x = X(i); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, Y(k.h)); g.lineTo(x, Y(k.l)); g.stroke();
      var y1 = Y(Math.max(k.o, k.c)), y2 = Y(Math.min(k.o, k.c)); g.fillRect(x - bw / 2, y1, bw, Math.max(1, y2 - y1));
    });
    (o.lines || []).forEach(function (l) {
      var x1 = l.from == null ? padL : X(l.from) - cw / 2, x2 = l.to == null ? W - padR : X(l.to) + cw / 2;
      g.strokeStyle = l.c; g.lineWidth = l.w || 1.5; g.setLineDash(l.dash || [5, 4]); g.beginPath(); g.moveTo(x1, Y(l.y)); g.lineTo(x2, Y(l.y)); g.stroke(); g.setLineDash([]);
      if (l.label) { g.fillStyle = l.c; g.font = "800 10.5px sans-serif"; g.fillText(l.label, x1 + 3, Y(l.y) - 4); }
    });
    (o.marks || []).forEach(function (m) {
      var k = K[m.i]; if (!k) return; var x = X(m.i), below = m.below != null ? m.below : m.side === "L";
      var y = below ? Y(k.l) + 8 : Y(k.h) - 8; g.fillStyle = m.c || "#2563eb"; g.font = "900 " + (m.big ? 15 : 12) + "px sans-serif"; g.textAlign = "center";
      if (m.arrow) { g.beginPath(); if (below) { g.moveTo(x, y); g.lineTo(x - 6, y + 10); g.lineTo(x + 6, y + 10); } else { g.moveTo(x, y); g.lineTo(x - 6, y - 10); g.lineTo(x + 6, y - 10); } g.closePath(); g.fill(); y = below ? y + 22 : y - 14; }
      else if (m.dot) { g.beginPath(); g.arc(x, below ? y + 2 : y - 2, 4, 0, 7); g.fill(); y = below ? y + 16 : y - 10; }
      if (m.text) g.fillText(m.text, x, y);
      g.textAlign = "left";
    });
    cv.onmousemove = function (ev) {
      var r = cv.getBoundingClientRect(), i = Math.floor((ev.clientX - r.left - padL) / cw); var k = K[i];
      if (!tip) { tip = document.createElement("div"); tip.className = "rb-tip"; document.body.appendChild(tip); }
      if (!k) { tip.style.display = "none"; return; }
      var extra = (o.info && o.info[i]) ? "\n" + o.info[i] : "";
      tip.textContent = (k.min != null ? hm(k.min) : "") + "  O " + k.o.toFixed(2) + "  H " + k.h.toFixed(2) + "  L " + k.l.toFixed(2) + "  C " + k.c.toFixed(2) + (k.vwap ? "\nVWAP " + k.vwap.toFixed(2) : "") + (k.ema ? "   9 EMA " + k.ema.toFixed(2) : "") + extra;
      tip.style.display = "block"; tip.style.left = Math.min(window.innerWidth - 300, ev.clientX + 14) + "px"; tip.style.top = (ev.clientY + 14) + "px";
    };
    cv.onmouseleave = function () { if (tip) tip.style.display = "none"; };
    cv.onclick = null; if (o.onclick) cv.onclick = function (ev) { if (cv._justDragged && Date.now() - cv._justDragged < 300) return; var r = cv.getBoundingClientRect(); o.onclick(Math.floor((ev.clientX - r.left - padL) / cw)); };
  }
  /* Zoom: scroll on the chart to zoom, drag to slide, double-click to see the whole day. */
  function drawChart(cv, K, o) {
    cv._K = K || []; cv._o = o || {};
    if (!cv._v || cv._v.n !== cv._K.length || cv._v.key !== o.key) cv._v = { a: 0, b: cv._K.length, n: cv._K.length, key: o.key };
    bindZoom(cv); paintView(cv);
  }
  function paintView(cv) {
    var K = cv._K, o = cv._o, v = cv._v, a = v.a, b = v.b;
    var inR = function (i) { return i >= a && i < b; }, sh = function (i) { return i - a; };
    var o2 = Object.assign({}, o, {
      marks: (o.marks || []).filter(function (m) { return inR(m.i); }).map(function (m) { return Object.assign({}, m, { i: sh(m.i) }); }),
      lines: (o.lines || []).filter(function (l) { return (l.to == null || l.to >= a) && (l.from == null || l.from < b); }).map(function (l) { return Object.assign({}, l, { from: l.from == null ? null : Math.max(0, sh(l.from)), to: l.to == null ? null : Math.min(b - a - 1, sh(l.to)) }); }),
      bands: (o.bands || []).filter(function (x) { return x.to >= a && x.from < b; }).map(function (x) { return Object.assign({}, x, { from: Math.max(0, sh(x.from)), to: Math.min(b - a - 1, sh(x.to)) }); }),
      info: {}, onclick: o.onclick ? function (i) { o.onclick(i + a); } : null
    });
    Object.keys(o.info || {}).forEach(function (k) { if (inR(+k)) o2.info[sh(+k)] = o.info[k]; });
    render(cv, K.slice(a, b), o2);
    var lab = cv._zl; if (lab) lab.textContent = (b - a >= K.length ? "Whole day" : "Showing " + (b - a) + " of " + K.length + " candles") + (K[a] && K[a].min != null ? " · " + hm(K[a].min) + " – " + hm(K[b - 1].min) : "");
  }
  function zoomTo(cv, a, b) { var n = cv._K.length, span = Math.max(8, Math.min(n, b - a)); a = Math.max(0, Math.min(n - span, Math.round(a))); cv._v.a = a; cv._v.b = a + span; paintView(cv); }
  function zoomBy(cv, f, at) { var v = cv._v, span = v.b - v.a, ns = Math.round(span * f), c = at == null ? v.a + span / 2 : at, fr = (c - v.a) / span; zoomTo(cv, c - fr * ns, c - fr * ns + ns); }
  function zoomAround(cv, from, to, pad) { pad = pad == null ? 8 : pad; zoomTo(cv, from - pad, to + pad + 1); cv.scrollIntoView({ behavior: "smooth", block: "center" }); }
  function bindZoom(cv) {
    if (cv._zb) return; cv._zb = 1;
    var bar = document.createElement("div"); bar.className = "rb-zbar";
    bar.innerHTML = '<button type="button" data-z="in" title="Zoom in">🔍 +</button><button type="button" data-z="out" title="Zoom out">🔍 −</button><button type="button" data-z="left" title="Move left">◀</button><button type="button" data-z="right" title="Move right">▶</button><button type="button" data-z="fit">↺ Whole day</button><span class="rb-zl"></span><em>Scroll on the chart to zoom · drag to slide · double-click for the whole day</em>';
    cv.parentNode.insertBefore(bar, cv); cv._zl = bar.querySelector(".rb-zl");
    bar.onclick = function (e) { var z = e.target.getAttribute && e.target.getAttribute("data-z"); if (!z) return; var v = cv._v, span = v.b - v.a;
      if (z === "in") zoomBy(cv, 0.6); else if (z === "out") zoomBy(cv, 1.6); else if (z === "fit") zoomTo(cv, 0, cv._K.length); else zoomTo(cv, v.a + (z === "left" ? -1 : 1) * Math.max(2, Math.round(span / 3)), v.b + (z === "left" ? -1 : 1) * Math.max(2, Math.round(span / 3))); };
    function idxAt(ev) { var g = cv._geo || { padL: 8, cw: 1 }, r = cv.getBoundingClientRect(); return cv._v.a + (ev.clientX - r.left - g.padL) / g.cw; }
    cv.addEventListener("wheel", function (ev) { if (!cv._K.length) return; ev.preventDefault(); zoomBy(cv, ev.deltaY > 0 ? 1.25 : 0.8, idxAt(ev)); }, { passive: false });
    cv.addEventListener("dblclick", function () { zoomTo(cv, 0, cv._K.length); });
    var drag = null;
    cv.addEventListener("pointerdown", function (ev) { if (ev.button !== 0) return; drag = { x: ev.clientX, a: cv._v.a, b: cv._v.b, moved: false }; });
    window.addEventListener("pointermove", function (ev) { if (!drag) return; var g = cv._geo || { cw: 1 }, d = Math.round((ev.clientX - drag.x) / g.cw); if (Math.abs(ev.clientX - drag.x) > 4) { drag.moved = true; cv.style.cursor = "grabbing"; } if (d) zoomTo(cv, drag.a - d, drag.b - d); });
    window.addEventListener("pointerup", function () { if (drag && drag.moved) cv._justDragged = Date.now(); drag = null; cv.style.cursor = ""; });
  }
  function lineChart(cv, ys, o) {
    o = o || {}; var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 600, H = o.h || 220; cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + "px";
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); if (!ys.length) return;
    var lo = Math.min.apply(null, ys.concat([0])), hi = Math.max.apply(null, ys.concat([0])), pad = (hi - lo) * .08 || 1; lo -= pad; hi += pad;
    var X = function (i) { return 10 + i / Math.max(1, ys.length - 1) * (W - 70); }, Y = function (v) { return 10 + (hi - v) / (hi - lo) * (H - 20); };
    g.strokeStyle = css("--line", "#ddd"); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(10, Y(0)); g.lineTo(W - 60, Y(0)); g.stroke(); g.setLineDash([]);
    var last = ys[ys.length - 1], col = last >= 0 ? "#16a34a" : "#dc2626";
    var grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, col + "55"); grd.addColorStop(1, col + "00");
    g.beginPath(); g.moveTo(X(0), Y(0)); ys.forEach(function (v, i) { g.lineTo(X(i), Y(v)); }); g.lineTo(X(ys.length - 1), Y(0)); g.closePath(); g.fillStyle = grd; g.fill();
    g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); ys.forEach(function (v, i) { if (!i) g.moveTo(X(i), Y(v)); else g.lineTo(X(i), Y(v)); }); g.stroke();
    g.fillStyle = css("--mute", "#888"); g.font = "700 11px sans-serif"; g.fillText(money(hi, 0), W - 56, 18); g.fillText(money(lo, 0), W - 56, H - 6); g.fillStyle = col; g.fillText(money(last, 0), W - 56, Y(last) + 4);
  }
  function candleSvg(o, h, l, c, w, hgt) {
    w = w || 40; hgt = hgt || 100; var hi = Math.max(h, o, c), lo = Math.min(l, o, c), Y = function (p) { return 6 + (hi - p) / ((hi - lo) || 1) * (hgt - 12); };
    var col = c >= o ? "#16a34a" : "#dc2626", t = Y(Math.max(o, c)), b = Y(Math.min(o, c));
    return '<svg viewBox="0 0 ' + w + ' ' + hgt + '"><line x1="' + w / 2 + '" x2="' + w / 2 + '" y1="' + Y(h) + '" y2="' + Y(l) + '" stroke="' + col + '" stroke-width="2.5"/><rect x="' + (w / 2 - 9) + '" y="' + t + '" width="18" height="' + Math.max(2, b - t) + '" rx="2" fill="' + col + '"/></svg>';
  }

  /* ================= shell ================= */
  var TABS = [["start", "🚀 Start"], ["strat", "🧩 Strategy"], ["find", "🔎 Pattern Finder"], ["bt", "🧪 Backtest"], ["live", "🤖 Control Room"], ["check", "✅ Launch checklist"], ["ideas", "💡 Ideas"]];
  function stageNow() { var d = ui.done || {}; if (d.live) return 5; if (d.paper) return 4; if (ui.btGood) return 3; if (d.shapes) return 2; return 1; }
  function mount(el) {
    host = el;
    if (!document.getElementById("rb-css")) { var st = document.createElement("style"); st.id = "rb-css"; st.textContent = CSS; document.head.appendChild(st); }
    if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready() && !mount.pulled) {
      window.StockPrefs.get("botcandles").then(function (r) { if (r && Array.isArray(r.my) && r.my.length && r.ts > (ui.myTs || 0)) { ui.my = r.my; ui.myTs = r.ts; saveJ(UK, ui); if (ui.tab === "strat") mkList(); } });
      mount.pulled = 1; window.StockPrefs.get("botcfg").then(function (r) {
        var local = loadJ(CK, {}), cloudV = r && r.cfg ? (r.cfg.v || 0) : -1;
        if (r && r.cfg && (r.ts || 0) > (local.ts || 0)) { cfg = E.cfgOf(migrate(JSON.parse(JSON.stringify(r.cfg)))); cfg.ts = r.ts; saveJ(CK, cfg); if (ui.tab === "strat") paint(); }
        if (cloudV < (cfg.v || 0)) saveCfg();   // push the updated rules back to your account
      });
    }
    paint();
    if (!RUN.conn) status();
  }
  function paint() {
    if (!host) return;
    var sN = stageNow(), road = [["1. Rules", "Strategy as numbers"], ["2. Pattern check", "Bot sees what you see"], ["3. Backtest", "Profitable after costs?"], ["4. Paper trade", "2–4 weeks, fake money"], ["5. Go live small", "¼ size, then grow"]];
    host.innerHTML = '<div class="rb">' +
      '<div class="rb-hero"><div class="rb-bot">🤖</div><div style="flex:1;min-width:260px"><h1>Trading Bot</h1><p>Your <b>SL-1-RV 2\'</b> long + short setup, first setup of the day on each gapper, on the 2-minute chart through <b>Alpaca</b>. Same rules in the backtest and the live bot, so what you test is what trades.</p></div>' +
      '<div class="rb-pills" id="rbPills"></div>' +
      '<div class="rb-road">' + road.map(function (r, i) { return '<div class="' + (i + 1 < sN ? "on" : i + 1 === sN ? "now" : "") + '">' + (i + 1 < sN ? "✅ " : "") + r[0] + '<small>' + r[1] + '</small></div>'; }).join("") + '</div></div>' +
      '<div class="rb-tabs">' + TABS.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (ui.tab === t[0] ? "on" : "") + '">' + t[1] + '</button>'; }).join("") + '</div>' +
      '<div id="rbBody"></div></div>';
    $$(".rb-tabs button").forEach(function (b) { b.onclick = function () { ui.tab = b.getAttribute("data-tab"); saveUi(); paint(); window.scrollTo(0, 0); }; });
    pills();
    ({ start: pStart, strat: pStrat, find: pFind, bt: pBt, live: pLive, check: pCheck, ideas: pIdeas }[ui.tab] || pStart)($("#rbBody"));
  }
  function pills() {
    var el = $("#rbPills"); if (!el) return; var c = RUN.conn;
    var a = !c ? ['', "Alpaca: checking…"] : !c.ready ? ['r', "Server setup needed"] : !c.connected ? ['y', "Alpaca: not connected"] : c.error ? ['r', "Alpaca: " + c.error.slice(0, 40)] : ['g', "Alpaca " + (c.live ? "LIVE 💵" : "paper 🧪")];
    var b = RUN.on ? ['g', "Bot running"] : RUN.halted ? ['r', "Bot stopped: " + RUN.halted] : ['', "Bot off"];
    var pl = c && c.account ? c.account.equity - c.account.last_equity : null;
    el.innerHTML = '<span class="rb-pill ' + a[0] + '"><i></i>' + esc(a[1]) + '</span><span class="rb-pill ' + b[0] + '"><i></i>' + esc(b[1]) + '</span>' + (pl != null ? '<span class="rb-pill ' + (pl >= 0 ? "g" : "r") + '"><i></i>Today ' + money(pl) + '</span>' : '');
  }
  function status() {
    if (!So() || !So().bot) { RUN.conn = { ready: false, error: "Log in first" }; pills(); return Promise.resolve(); }
    return So().bot("status").then(function (r) { RUN.conn = r || {}; pills(); if (ui.tab === "live") paintLive(); }).catch(function () { RUN.conn = { ready: true, connected: false }; pills(); });
  }

  /* ================= START ================= */
  function pStart(el) {
    el.innerHTML =
      '<div class="rb-card"><h2>How your bot thinks, every 2 minutes</h2><p class="rb-sub">Exactly like you would, just faster, and it never gets tired or emotional.</p><div class="rb-flow">' +
      [["🔭", "<b>9:30 scan</b>Finds stocks gapping ±2.5% or more with 300k+ average volume, priced above $10."],
        ["👀", "<b>Watch</b>Tracks every 2-minute candle on up to 12 gappers, with VWAP and the 9 EMA."],
        ["🧩", "<b>Spot the setup</b>Long: turn → red → hammer/doji/inside bar, below VWAP. Short: turn → green → inverted hammer/doji/inside bar, above VWAP. First setup per stock only."],
        ["🎯", "<b>Enter</b>Next candle breaks the trigger by 2¢ → buys or shorts. Stop is 2¢ past the trigger. Size = $6.67 risk. Targets use the trigger candle\'s range, measured from its low (short) or high (long), with no 2¢ added."],
        ["🧠", "<b>Manage</b>0.5R past the trigger → stop to the middle of the trigger candle. T1 0.7R (70%) → stop to breakeven. T2 1.8R (15%). Last 15% trails the previous close."],
        ["🛑", "<b>Protect</b>Down $150 on the day → cancels everything, closes everything, stops. No new trades after 3:45, flat by 3:55."]].map(function (x) { return '<div><span class="e">' + x[0] + '</span>' + x[1] + '</div>'; }).join("") + '</div></div>' +
      '<div class="rb-grid rb-g2"><div class="rb-card"><h2>💸 Cheapest good setup</h2><p class="rb-sub">Start at $0. Only pay once the bot proves itself.</p><table class="rb-table"><tr><th>What</th><th>Pick</th><th>Cost</th></tr>' +
      '<tr><td>Broker the bot trades through</td><td><b>Alpaca</b></td><td>$0 commissions, free paper account</td></tr><tr><td>Backtesting</td><td><b>This page</b></td><td>Free</td></tr><tr><td>Where the bot runs</td><td><b>This page, in your browser</b></td><td>Free</td></tr>' +
      '<tr><td>Full-market price data</td><td>Alpaca Algo Trader Plus</td><td>$99/mo, only before going live</td></tr><tr><td>Charting</td><td>thinkorswim (keep it)</td><td>Free</td></tr></table></div>' +
      '<div class="rb-card"><h2>🧠 Quant rules we follow</h2><ol style="margin:0;padding-left:20px;line-height:1.75"><li><b>Costs first.</b> Every backtest includes slippage and SEC/FINRA fees. Small targets + costs is where most scalping bots die.</li><li><b>Enough trades.</b> Under 50 trades proves nothing. Aim for 100+.</li><li><b>Early vs late check.</b> If the edge only shows up in one half of the test, it is luck.</li><li><b>Don\'t over-tune.</b> Change one setting at a time with the Sensitivity tool.</li><li><b>Paper before live.</b> Live fills must look like backtest fills.</li><li><b>Start tiny.</b> Go live at ¼ size and grow only after 50+ live trades.</li></ol></div></div>' +
      '<div class="rb-card"><h2>👉 Where to go next</h2><div class="rb-row"><button class="rb-btn b" data-go="check">✅ Do the Launch checklist</button><button class="rb-btn ghost" data-go="strat">🧩 Tune your rules</button><button class="rb-btn ghost" data-go="find">🔎 See it find your setup</button><button class="rb-btn ghost" data-go="bt">🧪 Run a backtest</button></div></div>';
    $$("[data-go]").forEach(function (b) { b.onclick = function () { ui.tab = b.getAttribute("data-go"); saveUi(); paint(); window.scrollTo(0, 0); }; });
  }

  /* ================= STRATEGY ================= */
  function seqSvg(side) {
    // little teaching picture of the sequence
    var L = side === "L", C = L ? [[30, 31, 27, 28], [28, 28.5, 25, 25.5], [25.5, 26, 23, 23.5], [23.5, 26.5, 23.2, 26], [26, 26.3, 24.6, 24.9], [24.9, 25.6, 24.2, 25.3], [25.3, 28.5, 25.2, 28.2], [28.2, 30, 27.8, 29.6]]
      : [[20, 23, 19.6, 22.6], [22.6, 25, 22.4, 24.7], [24.7, 27, 24.5, 26.8], [26.8, 26.95, 24, 24.4], [24.4, 25.8, 24.2, 25.5], [25.5, 26.4, 25.2, 25.4], [25.4, 25.5, 22.5, 22.8], [22.8, 23, 20.5, 20.9]];
    var hi = 31, lo = 19, H = 230, Wd = 470, Y = function (p) { return 14 + (hi - p) / (hi - lo) * (H - 40); };
    var lab = L ? ["", "Run of", "lower lows", "TURN: new high", "Red pullback", "TRIGGER (hammer)", "ENTRY: breaks high", ""] : ["Run of", "higher highs", "", "TURN: new low", "Green", "TRIGGER (inv. hammer)", "ENTRY: breaks low", ""];
    var s = '<svg viewBox="0 0 ' + Wd + ' ' + H + '" style="width:100%;height:auto">';
    C.forEach(function (c, i) {
      var x = 30 + i * 55, col = c[3] >= c[0] ? "#16a34a" : "#dc2626", t = Y(Math.max(c[0], c[3])), b = Y(Math.min(c[0], c[3]));
      if (i === 5) s += '<rect x="' + (x - 18) + '" y="' + (Y(c[1]) - 6) + '" width="36" height="' + (Y(c[2]) - Y(c[1]) + 12) + '" rx="8" fill="none" stroke="#d97706" stroke-width="2.5" stroke-dasharray="4 3"/>';
      s += '<line x1="' + x + '" x2="' + x + '" y1="' + Y(c[1]) + '" y2="' + Y(c[2]) + '" stroke="' + col + '" stroke-width="2.5"/><rect x="' + (x - 9) + '" y="' + t + '" width="18" height="' + Math.max(2, b - t) + '" rx="2" fill="' + col + '"/>';
      if (lab[i]) s += '<text x="' + x + '" y="' + (H - 8 - (i % 2) * 12) + '" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">' + lab[i] + '</text>';
    });
    if (!L) s += '<line x1="140" x2="215" y1="' + Y(27) + '" y2="' + Y(27) + '" stroke="currentColor" stroke-width="1.5" opacity=".6"/><text x="178" y="' + (Y(27) - 5) + '" text-anchor="middle" font-size="9" font-weight="800" fill="currentColor">turn high ≤ prior high</text>';
    else s += '<line x1="140" x2="215" y1="' + Y(23) + '" y2="' + Y(23) + '" stroke="currentColor" stroke-width="1.5" opacity=".6"/><text x="178" y="' + (Y(23) + 12) + '" text-anchor="middle" font-size="9" font-weight="800" fill="currentColor">turn low ≥ prior low</text>';
    var tr = C[5], ent = L ? tr[1] + 0.2 : tr[2] - 0.2, stp = L ? tr[2] - 0.2 : tr[1] + 0.2;
    s += '<line x1="300" x2="460" y1="' + Y(ent) + '" y2="' + Y(ent) + '" stroke="#2563eb" stroke-width="2" stroke-dasharray="5 4"/><text x="462" y="' + (Y(ent) + 4) + '" font-size="10" font-weight="800" fill="#2563eb" text-anchor="end" dy="-6">entry ±2¢</text>';
    s += '<line x1="300" x2="460" y1="' + Y(stp) + '" y2="' + Y(stp) + '" stroke="#dc2626" stroke-width="2" stroke-dasharray="5 4"/><text x="462" y="' + (Y(stp) + 4) + '" font-size="10" font-weight="800" fill="#dc2626" text-anchor="end" dy="' + (L ? 12 : -6) + '">stop ±2¢</text>';
    return s + '</svg>';
  }
  function openSvg() { // the 9:30 opening version (like GTLB)
    var C = [[30, 30.2, 26, 26.3], [26.2, 26.6, 25.8, 26.5], [26.5, 27.6, 26.2, 26.25], [26.2, 26.3, 25.2, 25.3]], hi = 30.4, lo = 24.9, H = 190, Y = function (p) { return 12 + (hi - p) / (hi - lo) * (H - 44); };
    var lab = [["9:30 HIGH", "candle"], ["TURN (green):", "breaks its low"], ["TRIGGER", "inv. hammer"], ["ENTRY:", "breaks low"]], s = '<h3>⏰ Opening version (9:30)</h3><svg viewBox="0 0 470 ' + H + '" style="width:100%;height:auto">';
    C.forEach(function (c, i) { var x = 60 + i * 110, col = c[3] >= c[0] ? "#16a34a" : "#dc2626", t = Y(Math.max(c[0], c[3])), b = Y(Math.min(c[0], c[3]));
      if (i === 2) s += '<rect x="' + (x - 18) + '" y="' + (Y(c[1]) - 6) + '" width="36" height="' + (Y(c[2]) - Y(c[1]) + 12) + '" rx="8" fill="none" stroke="#d97706" stroke-width="2.5" stroke-dasharray="4 3"/>';
      s += '<line x1="' + x + '" x2="' + x + '" y1="' + Y(c[1]) + '" y2="' + Y(c[2]) + '" stroke="' + col + '" stroke-width="2.5"/><rect x="' + (x - 10) + '" y="' + t + '" width="20" height="' + Math.max(2, b - t) + '" rx="2" fill="' + col + '"/>' +
        '<text x="' + x + '" y="' + (H - 18) + '" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">' + lab[i][0] + '</text><text x="' + x + '" y="' + (H - 6) + '" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">' + lab[i][1] + '</text>'; });
    s += '<line x1="40" x2="190" y1="' + Y(26) + '" y2="' + Y(26) + '" stroke="#9ca3af" stroke-dasharray="3 3"/><line x1="262" x2="460" y1="' + Y(26.18) + '" y2="' + Y(26.18) + '" stroke="#2563eb" stroke-width="2" stroke-dasharray="5 4"/>';
    return s + '</svg><p class="rb-sub" style="margin:4px 0 0">No run is needed: the 9:30 candle can be the high. Price must still be above VWAP with room down to it.</p>';
  }
  function num(id, label, v, step, help) { return '<label class="rb-f"><span>' + label + '</span><input type="number" step="' + (step || "any") + '" data-k="' + id + '" value="' + v + '">' + (help ? '<em>' + help + '</em>' : '') + '</label>'; }
  function pctIn(id, label, v, help) { return '<label class="rb-f"><span>' + label + '</span><input type="number" min="0" max="100" step="5" data-p="' + id + '" value="' + Math.round(v * 100) + '">' + (help ? '<em>' + help + '</em>' : '') + '</label>'; }
  function tog(id, label, v) { return '<label class="rb-tog"><input type="checkbox" data-k="' + id + '"' + (v ? " checked" : "") + '> ' + label + '</label>'; }
  function tim(id, label, v) { return '<label class="rb-f"><span>' + label + '</span><input type="text" data-t="' + id + '" value="' + fromMin(v) + '"><em>24-hour New York time, e.g. 15:45</em></label>'; }
  function pStrat(el) {
    var c = cfg;
    el.innerHTML =
      '<div class="rb-grid rb-g2"><div class="rb-card"><h2>📜 The rules</h2><h3 style="margin-top:4px">🟢 Longs: SL-1-RV 2\' (L)</h3><ol class="rb-rules">' +
        '<li><b>Stocks:</b> gap ' + c.gapMin + '%+ up or down, ' + Math.round(c.avgVolMin / 1000) + 'k+ average volume, above $' + c.priceMin + '.</li>' +
        '<li><b>Time:</b> ' + hm(c.start) + ' to ' + hm(c.lastEntry) + ', everything closed by ' + hm(c.flat) + ', stop for the day at −$' + c.maxLoss + '.</li>' +
        '<li><b>Turn:</b> a candle breaks the prior candle\'s <b>high</b> without going below its <b>low</b>.</li>' +
        '<li><b>Red candle:</b> within the next ' + c.pbWin + ' candles after the turn (the turn candle never counts).</li>' +
        '<li><b>Trigger:</b> a hammer, doji or inside bar (never an inverted hammer), at least $' + c.minRange.toFixed(2) + ' tall, with a <b>higher low</b> than the low before the turn, no more than <b>' + c.win + ' candles after the turn</b>. The red candle itself can be the trigger.</li>' +
        '<li><b>Entry:</b> buy when the next candle breaks the trigger high by ' + Math.round(c.offset * 100) + '¢. Stop ' + Math.round(c.offset * 100) + '¢ under the trigger low. Risk $' + c.risk + '.</li>' +
        '<li><b>0.5R:</b> stop moves to the middle of the trigger candle.</li>' +
        '<li><b>T1 ' + c.t1 + 'R:</b> sell ' + Math.round(c.p1 * 100) + '%, stop to breakeven.</li>' +
        '<li><b>T2 ' + c.t2 + 'R:</b> sell ' + Math.round(c.p2 * 100) + '%. The last ' + Math.round((1 - c.p1 - c.p2) * 100) + '% trails the previous candle\'s close.</li>' +
        '<li><b>VWAP:</b> only long when price is <b>below VWAP</b>, with at least ' + c.vwapGapAtr + ' average candles of room up to VWAP.</li>' +
        '<li><b>One at a time:</b> after a long, no new long on that stock until price trades back below that long\'s trigger candle.</li></ol>' +
        '<h3>🔴 Shorts: SL-1-RV 2\' (S), the mirror</h3><ol class="rb-rules">' +
        '<li><b>Turn:</b> a candle breaks the prior candle\'s <b>low</b> without going above its <b>high</b>.</li>' +
        '<li><b>Green candle:</b> the turn itself if it closed green, or one of the next ' + c.pbWin + ' candles.</li>' +
        '<li><b>Trigger:</b> an inverted hammer, doji or inside bar (never a normal hammer), $' + c.minRange.toFixed(2) + '+ tall, with a <b>lower high</b> than the high before the turn, no more than <b>' + c.win + ' candles after the turn</b>. Never the turn candle.</li>' +
        '<li><b>Entry:</b> short when the next candle breaks the trigger low by ' + Math.round(c.offset * 100) + '¢. Stop ' + Math.round(c.offset * 100) + '¢ above the trigger high. Same exits as longs.</li>' +
        '<li><b>VWAP:</b> only short when price is <b>above VWAP</b>, with ' + c.vwapGapAtr + ' average candles of room down to it. No exceptions, 9:30 included.</li>' +
        '<li><b>No re-shorting</b> until price trades back above the last short\'s trigger candle.</li></ol>' +
        '<h3>☝️ Every stock</h3><ol class="rb-rules"><li><b>First setup only:</b> one trade per stock per day, long or short.</li><li><b>No trigger within ' + c.win + ' candles of the turn = setup dead.</b> Wait for a brand-new turn.</li></ol><p class="rb-sub" style="margin:8px 0 0">Targets use the trigger candle\'s range as 1R, measured from its high. Only the entry and stop get the 2¢.</p></div>' +
      '<div class="rb-card"><h2>🟢 SL-1-RV 2\' (L)</h2><p class="rb-sub">Turn → red candle → hammer, doji or inside-bar trigger with a higher low → buy the break of its high.</p>' + seqSvg("L") + '<h2 style="margin-top:18px">🔴 SL-1-RV 2\' (S)</h2><p class="rb-sub">Turn → green candle → inverted hammer, doji or inside-bar trigger with a lower high → short the break of its low.</p>' + seqSvg("S") + openSvg() + '</div></div>' +
      '<div class="rb-card"><h2>🕯️ Candle Shape Lab</h2><p class="rb-sub">Long triggers: hammer, doji or inside bar (never an inverted hammer). Short triggers: inverted hammer, doji or inside bar (never a normal hammer). Every trigger must be at least $0.10 from high to low. You said you\'re not sure what the shapes are in numbers. Drag the sliders and watch which candles count. Each colored border is a match. These numbers are what the bot uses.</p>' +
      '<div class="rb-shapes">' + [["hammer", "Hammer", [10, 10.15, 9.2, 10.1], "Long lower wick. Longs only, never a short"], ["inv", "Inverted hammer", [10.05, 10.95, 9.98, 10.12], "Long upper wick. Shorts only, never a long"], ["doji", "Doji", [10, 10.5, 9.5, 10.03], "Open ≈ close"], ["inside", "Inside bar", [10.3, 10.6, 10.05, 10.2], "Inside the prior candle\'s high and low"]].map(function (x) {
        return '<div class="rb-shape" style="border-color:' + { hammer: "#16a34a", inv: "#2563eb", doji: "#d97706", inside: "#7c3aed" }[x[0]] + '">' + candleSvg(x[2][0], x[2][1], x[2][2], x[2][3]) + '<b>' + x[1] + '</b><small>' + x[3] + '</small><div style="margin-top:8px">' + (x[0] === "inv" ? '<span class="rb-tag">Never long</span>' : tog("shpL." + x[0], "🟢 Longs", c.shpL[x[0]])) + (x[0] === "hammer" ? '<span class="rb-tag">Never short</span>' : tog("shpS." + x[0], "🔴 Shorts", c.shpS[x[0]])) + '</div></div>'; }).join("") + '</div>' +
      '<div class="rb-set" style="margin-top:14px">' +
      '<label class="rb-f"><span>Long wick must be at least: <b id="v_wickMin">' + pct(c.wickMin) + '</b> of the candle</span><input type="range" min="0.3" max="0.8" step="0.05" data-r="wickMin" value="' + c.wickMin + '"></label>' +
      '<label class="rb-f"><span>Other wick can be at most: <b id="v_wickOther">' + pct(c.wickOther) + '</b></span><input type="range" min="0.1" max="0.45" step="0.05" data-r="wickOther" value="' + c.wickOther + '"></label>' +
      '<label class="rb-f"><span>Hammer / inverted hammer body at most: <b id="v_hamBody">' + pct(c.hamBody) + '</b> of the candle</span><input type="range" min="0.15" max="0.8" step="0.05" data-r="hamBody" value="' + c.hamBody + '"></label>' +
      '<label class="rb-f"><span>Doji body at most: <b id="v_dojiBody">' + pct(c.dojiBody) + '</b> of the candle</span><input type="range" min="0.05" max="0.35" step="0.05" data-r="dojiBody" value="' + c.dojiBody + '"></label>' +
      '<label class="rb-f"><span>Smallest trigger candle, high to low (your rule: $0.10, never $0.09): <b id="v_minRange">$' + c.minRange.toFixed(2) + '</b></span><input type="range" min="0.02" max="0.25" step="0.01" data-r="minRange" value="' + c.minRange + '"></label></div>' +
      '<h3>Live test: 36 random candles</h3><div class="rb-legend"><span><i style="background:#16a34a"></i>Hammer</span><span><i style="background:#2563eb"></i>Inverted hammer</span><span><i style="background:#d97706"></i>Doji</span><span><i style="background:#7c3aed"></i>Inside bar</span><span><i style="background:var(--line)"></i>Not a trigger</span></div><div class="rb-lab" id="rbLab"></div><div class="rb-row" style="margin-top:10px"><button class="rb-btn ghost sm" id="rbShuffle">🎲 New candles</button></div>' +
      '<h3 style="margin-top:22px">🛠️ Build your own candles</h3><p class="rb-sub">Click <b>+ Add a blank candle</b>, then drag the dots: <b>H</b> = high, <b>L</b> = low, <b>O</b> = open, <b>C</b> = close. Pick what it <b>should</b> be, and you get ✅ when the bot agrees with you or ❌ when it doesn\'t. Add as many as you want. Then click <b>🎯 Fit my settings</b> and the bot finds slider numbers that match your candles.</p>' +
      '<div class="rb-row"><button class="rb-btn b" id="mkAdd">+ Add a blank candle</button><button class="rb-btn ghost" id="mkFit">🎯 Fit my settings to my candles</button><span class="rb-sub" id="mkScore" style="margin:0"></span></div><div id="mkFitOut"></div><div class="rb-mk" id="mkList"></div></div>' +
      '<div class="rb-card"><h2>⚙️ Adjust the numbers</h2><p class="rb-sub">Saved to your account automatically. 🔒 = your risk rules.</p>' +
      '<h3>🧭 Which trades</h3><div class="rb-set">' + tog("doL", "Take longs (L)", c.doL) + tog("doS", "Take shorts (S)", c.doS) + tog("onePerStock", "First setup only: one trade per stock per day", c.onePerStock) + '</div>' +
      '<h3>🧩 Setup timing</h3><div class="rb-set">' + num("win", "Trigger no more than this many candles after the turn", c.win, 1, "Your rule: 5") + num("pbWin", "Red (long) / green (short) candle within this many candles of the turn", c.pbWin, 1, "2 by default") + '</div>' +
      '<h3>🔭 Stocks</h3><div class="rb-set">' + num("gapMin", "Gap up or down at least (%)", c.gapMin, 0.1) + num("avgVolMin", "Average daily volume at least", c.avgVolMin, 10000) + num("priceMin", "Price at least ($)", c.priceMin, 1) + '</div>' +
      '<h3>⏰ Time</h3><div class="rb-set">' + tim("start", "Start looking at", c.start) + tim("lastEntry", "No new trades after", c.lastEntry) + tim("flat", "Close everything at", c.flat) + '</div>' +
      '<h3>📏 VWAP</h3><div class="rb-set">' + '<div class="rb-tog" style="cursor:default">🔒 Longs only below VWAP, shorts only above VWAP (firm rule)</div>' + num("vwapGapAtr", "Room needed up to VWAP (average candles)", c.vwapGapAtr, 0.5, "Your rule: 2.5") + tog("reLongPivot", "After a long, no new long until price trades back below that long\'s trigger candle", c.reLongPivot) + tog("reShortPivot", "After a short, no new short until price trades back above that short\'s trigger candle", c.reShortPivot) + '</div>' +
      '<h3>🎯 Entry & exits</h3><div class="rb-set">' + num("offset", "Entry & stop past the trigger ($)", c.offset, 0.01) + num("chase", "Live bot: max chase past entry ($)", c.chase, 0.01, "If price rips past this, the bot skips the trade") + tog("useHalf", "At 0.5R, move the stop to the middle of the trigger candle", c.useHalf) + num("t1", "T1 target (R)", c.t1, 0.1, "R = trigger candle range, measured from its high") + pctIn("p1", "% of shares off at T1", c.p1) + num("t2", "T2 target (R)", c.t2, 0.1) + pctIn("p2", "% of shares off at T2", c.p2, "The rest (" + Math.round((1 - c.p1 - c.p2) * 100) + "%) trails") + tog("trail", "The last part trails the previous candle\'s close", c.trail) + '</div>' +
      '<h3>🔒 Risk</h3><div class="rb-set">' + num("risk", "1R risk per trade ($)", c.risk, 0.01, "1% of account ÷ 3") + num("maxLoss", "Stop for the day if down ($)", c.maxLoss, 1) + num("maxOpen", "Max trades open at once (all stocks)", c.maxOpen, 1) + num("minShares", "Skip if fewer shares than", c.minShares, 1) + num("maxDollars", "Max $ in one position", c.maxDollars, 100) + '</div>' +
      '<h3>💸 Costs (backtest)</h3><div class="rb-set">' + num("slip", "Entry slippage ($/share)", c.slip, 0.005) + num("stopSlip", "Stop-out slippage ($/share)", c.stopSlip, 0.005) + tog("fees", "Include SEC + FINRA fees", c.fees) + '</div>' +
      '<div class="rb-row" style="margin-top:16px"><button class="rb-btn ghost" id="rbReset">↺ Back to defaults</button><span class="rb-sub" style="margin:0" id="rbSaved"></span></div></div>';
    function bind() {
      $$("[data-k]").forEach(function (inp) {
        inp.onchange = function () {
          var k = inp.getAttribute("data-k");
          if (/^shp[LS]\./.test(k)) cfg[k.slice(0, 4)][k.slice(5)] = inp.checked; else if (inp.type === "checkbox") cfg[k] = inp.checked; else { var v = parseFloat(inp.value); if (isFinite(v)) cfg[k] = v; }
          saveCfg(); flash(); lab();
        };
      });
      $$("[data-t]").forEach(function (inp) { inp.onchange = function () { var m = toMin(inp.value); if (m != null && m >= 570 && m <= 960) { cfg[inp.getAttribute("data-t")] = m; saveCfg(); flash(); } else { toast("Use 24-hour time like 15:45"); inp.value = fromMin(cfg[inp.getAttribute("data-t")]); } }; });
      $$("[data-p]").forEach(function (inp) { inp.onchange = function () { var k = inp.getAttribute("data-p"), v = parseFloat(inp.value) / 100, o = k === "p1" ? cfg.p2 : cfg.p1; if (!(v >= 0) || v + o > 1) { toast("T1 % + T2 % can\'t be more than 100%"); inp.value = Math.round(cfg[k] * 100); return; } cfg[k] = v; saveCfg(); paint(); toast("✅ Saved: " + Math.round(cfg.p1 * 100) + "% / " + Math.round(cfg.p2 * 100) + "% / " + Math.round((1 - cfg.p1 - cfg.p2) * 100) + "% trail"); }; });
      $$("[data-s]").forEach(function (inp) { inp.onchange = function () { cfg[inp.getAttribute("data-s")] = inp.value; saveCfg(); flash(); }; });
      $$("[data-r]").forEach(function (inp) {
        inp.oninput = function () { var k = inp.getAttribute("data-r"), v = parseFloat(inp.value); cfg[k] = v; var o = $("#v_" + k); if (o) o.textContent = k === "minRange" ? "$" + v.toFixed(2) : pct(v); lab(); };
        inp.onchange = function () { saveCfg(); flash(); ui.done.shapes = 1; saveUi(); };
      });
      $("#rbReset").onclick = function () { if (!confirm("Put every rule back to the defaults?")) return; cfg = E.cfgOf({}); saveCfg(); paint(); toast("Rules reset"); };
      $("#rbShuffle").onclick = function () { labSeed = Math.floor(Math.random() * 1e9); lab(); };
      $("#mkAdd").onclick = function () { ui.my.push({ id: "m" + Date.now().toString(36), name: "My candle " + (ui.my.length + 1), o: 45, h: 70, l: 30, c: 55, want: "" }); saveMy(); mkList(); var l = $("#mkList"); if (l && l.lastElementChild) l.lastElementChild.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
      $("#mkFit").onclick = mkFit;
    }
    function flash() { var s = $("#rbSaved"); if (s) { s.textContent = "✅ Saved"; clearTimeout(flash.t); flash.t = setTimeout(function () { s.textContent = ""; }, 1500); } }
    bind(); lab(); mkList();
  }
  var labSeed = 12345;
  function lab() {
    var el = $("#rbLab"); if (!el) return; var s = labSeed >>> 0, r = function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    var K = [], p = 50; for (var i = 0; i < 37; i++) { var o = p, rg = 0.05 + r() * 0.5, lw = r(), uw = r() * (1 - lw), body = 1 - lw - uw, up = r() > .5; var lo = o - (up ? lw : lw + body) * rg; var hi = lo + rg; var c = up ? o + body * rg : o - body * rg; if (r() < .2) { var pk = K[K.length - 1]; if (pk) { hi = pk.h - r() * (pk.h - pk.l) * .3; lo = pk.l + r() * (pk.h - pk.l) * .3; o = lo + (hi - lo) * r(); c = lo + (hi - lo) * r(); } } K.push({ o: o, h: Math.max(hi, o, c), l: Math.min(lo, o, c), c: c }); p = c + (r() - .5) * .2; }
    var html = ""; for (var j = 1; j < K.length; j++) { var k = K[j], sh = E.shape(K, j, cfg); html += '<div class="' + (sh || "") + '">' + candleSvg(k.o, k.h, k.l, k.c, 40, 58) + (sh ? E.NAMES[sh].replace("Inverted ", "Inv. ") : "—") + '</div>'; }
    el.innerHTML = html; mkStatus();
  }

  /* ---------- candle builder ---------- */
  var MKW = { hammer: "Hammer", inv: "Inverted hammer", doji: "Doji", none: "Not a trigger" };
  function saveMy() { saveUi(); if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready()) window.StockPrefs.set("botcandles", { my: ui.my, ts: Date.now() }); }
  function mkShape(m, c) { return E.shape([null, { o: m.o, h: m.h, l: m.l, c: m.c }], 1, c || cfg); }
  function mkParts(m) { var rg = (m.h - m.l) || 1; return { up: (m.h - Math.max(m.o, m.c)) / rg, body: Math.abs(m.c - m.o) / rg, dn: (Math.min(m.o, m.c) - m.l) / rg }; }
  var MY0 = 14, MYS = 2.1; // svg: value 0..100 → y
  function mkY(v) { return MY0 + (100 - v) * MYS; }
  function mkSvg(m) {
    var col = m.c >= m.o ? "#16a34a" : "#dc2626", t = mkY(Math.max(m.o, m.c)), b = mkY(Math.min(m.o, m.c));
    function hd(k, x, v, lab) { return '<g data-h="' + k + '" style="cursor:ns-resize"><circle cx="' + x + '" cy="' + mkY(v) + '" r="11" fill="var(--panel)" stroke="' + col + '" stroke-width="3"/><text x="' + x + '" y="' + (mkY(v) + 4) + '" text-anchor="middle" font-size="11" font-weight="900" fill="currentColor">' + lab + '</text></g>'; }
    return '<svg viewBox="0 0 150 238" style="width:100%;max-width:170px;height:auto;touch-action:none;user-select:none">' +
      '<line x1="75" x2="75" y1="' + mkY(m.h) + '" y2="' + mkY(m.l) + '" stroke="' + col + '" stroke-width="4"/>' +
      '<rect x="57" y="' + t + '" width="36" height="' + Math.max(3, b - t) + '" rx="3" fill="' + col + '"/>' +
      hd("h", 75, m.h, "H") + hd("l", 75, m.l, "L") + hd("o", 36, m.o, "O") + hd("c", 114, m.c, "C") + '</svg>';
  }
  function mkCard(m, i) {
    return '<div class="rb-mkc" data-i="' + i + '"><input type="text" class="mk-name" value="' + esc(m.name || "") + '"><div class="mk-svg">' + mkSvg(m) + '</div><div class="mk-info"></div>' +
      '<label class="rb-f"><span>It should be a…</span><select class="mk-want"><option value="">(not sure)</option>' + Object.keys(MKW).map(function (k) { return '<option value="' + k + '"' + (m.want === k ? " selected" : "") + '>' + MKW[k] + '</option>'; }).join("") + '</select></label>' +
      '<div class="rb-row" style="gap:6px;margin-top:8px"><button class="rb-btn ghost sm mk-flip">🔄 Flip color</button><button class="rb-btn ghost sm mk-dup">⧉ Copy</button><button class="rb-btn ghost sm mk-del">🗑</button></div></div>';
  }
  function mkInfo(card, m) {
    var P = mkParts(m), sh = mkShape(m), got = sh || "none", ok = m.want ? got === m.want : null;
    card.querySelector(".mk-info").innerHTML = '<div class="mk-bars"><i style="flex:' + Math.max(P.up, .001) + ';background:#2563eb55"></i><i style="flex:' + Math.max(P.body, .001) + ';background:' + (m.c >= m.o ? "#16a34a" : "#dc2626") + '"></i><i style="flex:' + Math.max(P.dn, .001) + ';background:#16a34a55"></i></div>' +
      '<small>Top wick <b>' + pct(P.up) + '</b> · Body <b>' + pct(P.body) + '</b> · Bottom wick <b>' + pct(P.dn) + '</b></small>' +
      '<div class="mk-verdict ' + (ok === true ? "ok" : ok === false ? "no" : "") + '">' + (ok === true ? "✅ " : ok === false ? "❌ " : "🤖 ") + 'Bot says: <b>' + (sh ? E.NAMES[sh] : "Not a trigger") + '</b>' + (ok === false ? '<br><span>' + mkWhy(m, P) + '</span>' : '') + '</div>';
    card.classList.toggle("bad", ok === false); card.classList.toggle("good", ok === true);
  }
  function mkWhy(m, P) { // plain-English reason the bot disagrees
    var w = m.want, c = cfg;
    if (w === "inv" || w === "hammer") {
      var lw = w === "inv" ? P.up : P.dn, ow = w === "inv" ? P.dn : P.up, why = [];
      if (!E.allowed(c)[w]) why.push("this shape is switched off for both longs and shorts");
      if (lw < c.wickMin) why.push("its long wick is " + pct(lw) + " (needs " + pct(c.wickMin) + "+)");
      if (ow > c.wickOther) why.push("the other wick is " + pct(ow) + " (max " + pct(c.wickOther) + ")");
      if (P.body > c.hamBody) why.push("the body is " + pct(P.body) + " (max " + pct(c.hamBody) + ")");
      return why.length ? "Because " + why.join(", ") + "." : "Another shape matched first.";
    }
    if (w === "doji") return !E.allowed(c).doji ? "Doji is switched off." : "Its body is " + pct(P.body) + " (doji max " + pct(c.dojiBody) + ").";
    return "Your settings call it a trigger. Tighten the sliders, or use 🎯 Fit.";
  }
  function mkStatus() {
    var list = $("#mkList"); if (!list) return; var n = 0, ok = 0;
    $$(".rb-mkc").forEach(function (card) { var m = ui.my[+card.getAttribute("data-i")]; if (!m) return; mkInfo(card, m); if (m.want) { n++; if ((mkShape(m) || "none") === m.want) ok++; } });
    var sc = $("#mkScore"); if (sc) sc.textContent = n ? "Your settings agree with " + ok + " of " + n + " of your labeled candles" + (ok === n ? " 🎉" : "") : "";
  }
  function mkList() {
    var list = $("#mkList"); if (!list) return;
    list.innerHTML = ui.my.map(mkCard).join("") || '<p class="rb-sub">No candles yet. Click + Add a blank candle.</p>';
    $$(".rb-mkc").forEach(function (card) {
      var i = +card.getAttribute("data-i"), m = ui.my[i];
      card.querySelector(".mk-name").onchange = function () { m.name = this.value.slice(0, 60); saveMy(); };
      card.querySelector(".mk-want").onchange = function () { m.want = this.value; saveMy(); mkStatus(); };
      card.querySelector(".mk-flip").onclick = function () { var t = m.o; m.o = m.c; m.c = t; saveMy(); redraw(); };
      card.querySelector(".mk-dup").onclick = function () { var x = JSON.parse(JSON.stringify(m)); x.id = "m" + Date.now().toString(36); x.name = (m.name || "Candle") + " copy"; ui.my.splice(i + 1, 0, x); saveMy(); mkList(); };
      card.querySelector(".mk-del").onclick = function () { if (!confirm("Delete this candle?")) return; ui.my.splice(i, 1); saveMy(); mkList(); };
      function redraw() { card.querySelector(".mk-svg").innerHTML = mkSvg(m); hook(); mkInfo(card, m); mkStatus(); }
      function hook() {
        var svg = card.querySelector("svg");
        svg.querySelectorAll("[data-h]").forEach(function (g) {
          g.onpointerdown = function (ev) {
            ev.preventDefault(); var k = g.getAttribute("data-h"), box = svg.getBoundingClientRect(), sc = 238 / box.height;
            function mv(e) {
              var y = (e.clientY - box.top) * sc, v = Math.max(0, Math.min(100, Math.round((100 - (y - MY0) / MYS) * 2) / 2));
              if (k === "h") m.h = Math.max(v, m.o, m.c); else if (k === "l") m.l = Math.min(v, m.o, m.c);
              else { m[k] = v; m.h = Math.max(m.h, v); m.l = Math.min(m.l, v); }
              card.querySelector(".mk-svg").innerHTML = mkSvg(m); svg = card.querySelector("svg"); mkInfo(card, m);
            }
            function up() { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); saveMy(); hook(); mkStatus(); }
            window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
          };
        });
      }
      hook(); mkInfo(card, m);
    });
    mkStatus();
  }
  function mkFit() {
    var L = ui.my.filter(function (m) { return m.want; }), out = $("#mkFitOut");
    if (!L.length) { out.innerHTML = '<div class="rb-warn" style="margin-top:10px">First pick "It should be a…" on at least one candle.</div>'; return; }
    var best = null, rng = function (a, b, s) { var r = []; for (var x = a; x <= b + 1e-9; x += s) r.push(Math.round(x * 100) / 100); return r; };
    rng(0.3, 0.8, 0.05).forEach(function (wm) { rng(0.05, 0.5, 0.05).forEach(function (wo) { rng(0.15, 0.8, 0.05).forEach(function (hb) { rng(0.05, 0.4, 0.05).forEach(function (db) {
      var c2 = Object.assign({}, cfg, { wickMin: wm, wickOther: wo, hamBody: hb, dojiBody: db }), sc = 0;
      L.forEach(function (m) { if ((mkShape(m, c2) || "none") === m.want) sc++; });
      var dist = Math.abs(wm - cfg.wickMin) + Math.abs(wo - cfg.wickOther) + Math.abs(hb - cfg.hamBody) + Math.abs(db - cfg.dojiBody);
      if (!best || sc > best.sc || (sc === best.sc && dist < best.dist)) best = { sc: sc, dist: dist, wm: wm, wo: wo, hb: hb, db: db };
    }); }); }); });
    var same = best.dist < 1e-6;
    out.innerHTML = '<div class="' + (best.sc === L.length ? "rb-ok" : "rb-warn") + '" style="margin-top:10px">🎯 Best fit matches <b>' + best.sc + ' of ' + L.length + '</b> of your candles' + (same ? " with your current settings. Nothing to change." : ': long wick ≥ <b>' + pct(best.wm) + '</b>, other wick ≤ <b>' + pct(best.wo) + '</b>, hammer body ≤ <b>' + pct(best.hb) + '</b>, doji body ≤ <b>' + pct(best.db) + '</b>. <button class="rb-btn g sm" id="mkApply" style="margin-left:8px">Use these numbers</button>') + (best.sc < L.length ? '<br>Some of your candles disagree with each other (or need an inside bar, which needs the candle before it), so no single setting fits all of them.' : '') + '</div>';
    var ap = $("#mkApply"); if (ap) ap.onclick = function () { cfg.wickMin = best.wm; cfg.wickOther = best.wo; cfg.hamBody = best.hb; cfg.dojiBody = best.db; saveCfg(); ui.done.shapes = 1; saveUi(); toast("✅ Candle settings updated"); paint(); };
  }

  /* ================= data ================= */
  function yahoo(sym, iv, days) { return So().candles({ symbol: sym, interval: iv, start: String(Date.now() - days * 864e5), end: String(Date.now()) }).then(function (r) { return (r && r.candles) || []; }).catch(function () { return []; }); }
  function connected() { return RUN.conn && RUN.conn.connected && !RUN.conn.error; }

  /* ================= PATTERN FINDER ================= */
  function pFind(el) {
    el.innerHTML = '<div class="rb-card"><h2>🔎 Pattern Finder</h2><p class="rb-sub">Pick a stock and a day. The bot marks every turn (•), every trigger it took (▲▼), every trigger it skipped and why (gray), and the full trade with stop and targets. If it marks something you would <b>not</b> take, tune the Candle Shape Lab until it matches your eye.</p>' +
      '<div class="rb-row"><input type="text" id="pfSym" value="' + esc(ui.pf.sym || "TSLA") + '" style="max-width:140px;text-transform:uppercase"><button class="rb-btn b" id="pfLoad">Load last 55 days</button><select id="pfDay" style="max-width:220px"></select><button class="rb-btn ghost sm" id="pfPrev">◀ Day</button><button class="rb-btn ghost sm" id="pfNext">Day ▶</button><span id="pfMsg" class="rb-sub" style="margin:0"></span></div>' +
      '<div class="rb-legend"><span><i style="background:#a855f7"></i>VWAP</span><span><i style="background:#f59e0b"></i>9 EMA</span><span>• turn</span><span><i style="background:#16a34a"></i>▲ long trigger</span><span><i style="background:#dc2626"></i>▼ short trigger</span><span><i style="background:#9ca3af"></i>skipped (hover to see why)</span><span><i style="background:#2563eb"></i>entry / exits</span></div>' +
      '<canvas class="rb-cv" id="pfCv"></canvas><div id="pfList" style="margin-top:12px"></div></div>';
    $("#pfLoad").onclick = function () { pfLoad($("#pfSym").value); };
    $("#pfSym").onkeydown = function (e) { if (e.key === "Enter") pfLoad($("#pfSym").value); };
    $("#pfDay").onchange = function () { PF.day = this.value; pfDraw(); };
    $("#pfPrev").onclick = function () { pfShift(-1); }; $("#pfNext").onclick = function () { pfShift(1); };
    if (PF.data && PF.sym === ui.pf.sym) { pfDays(); pfDraw(); } else pfLoad(ui.pf.sym || "TSLA");
  }
  function pfShift(d) { var s = $("#pfDay"); if (!s) return; var i = s.selectedIndex + d; if (i >= 0 && i < s.options.length) { s.selectedIndex = i; PF.day = s.value; pfDraw(); } }
  function pfLoad(sym) {
    sym = String(sym || "").toUpperCase().replace(/[^A-Z.]/g, ""); if (!sym) return; ui.pf.sym = sym; saveUi();
    var m = $("#pfMsg"); if (m) m.textContent = "Loading " + sym + "…";
    yahoo(sym, "2m", 55).then(function (K) {
      PF.sym = sym; PF.P = E.prep(K); PF.D = E.byDay(PF.P); PF.data = true;
      var ds = Object.keys(PF.D).sort(); PF.day = ds[ds.length - 1] || ""; pfDays(); pfDraw();
      if (m) m.textContent = ds.length ? ds.length + " days loaded" : "No 2-minute data for " + sym;
    });
  }
  function pfDays() { var s = $("#pfDay"); if (!s) return; var ds = Object.keys(PF.D || {}).sort(); s.innerHTML = ds.map(function (d) { return '<option value="' + d + '"' + (d === PF.day ? " selected" : "") + '>' + new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) + '</option>'; }).join(""); }
  function pfDraw() {
    var K = (PF.D || {})[PF.day] || [], cv = $("#pfCv"); if (!cv) return;
    var r = E.runDay(K, cfg), marks = [], lines = [], info = {};
    r.events.forEach(function (ev) {
      if (ev.kind === "turn") marks.push({ i: ev.i, dot: true, side: ev.side, below: ev.side === "S", c: ev.side === "L" ? "#16a34a" : "#dc2626" });
      if (ev.kind === "trigger") { marks.push({ i: ev.i, arrow: true, side: ev.side, c: ev.side === "L" ? "#16a34a" : "#dc2626", text: ev.side === "L" ? "L" : "S" }); info[ev.i] = "TRIGGER " + (ev.side === "L" ? "long" : "short") + ": " + E.NAMES[ev.shape]; }
      if (ev.kind === "skip") { marks.push({ i: ev.i, arrow: true, side: ev.side, c: "#9ca3af" }); info[ev.i] = "Skipped " + E.NAMES[ev.shape] + ": " + ev.why; }
    });
    r.trades.forEach(function (t) {
      lines.push({ y: t.entry, from: t.trig, to: t.xi, c: "#2563eb", label: "entry " + t.entry.toFixed(2) }, { y: t.stop, from: t.trig, to: t.xi, c: "#dc2626", label: "stop" }, { y: t.t1, from: t.ei, to: t.xi, c: "#16a34a", label: "T1" }, { y: t.t2, from: t.ei, to: t.xi, c: "#16a34a", label: "T2", dash: [2, 3] });
      t.exits.forEach(function (x) { marks.push({ i: x.i, dot: true, side: t.side === "L" ? "S" : "L", c: "#2563eb", text: "" }); info[x.i] = (info[x.i] ? info[x.i] + "\n" : "") + x.why + " " + x.q + " sh @ " + x.px.toFixed(2); });
    });
    var bands = r.trades.map(function (t) { return { from: t.ei, to: t.xi, c: (t.pnl >= 0 ? "#16a34a" : "#dc2626") + "14" }; });
    drawChart(cv, K, { h: 520, key: PF.sym + PF.day, marks: marks, lines: lines, info: info, bands: bands, empty: "Pick a day" });
    var net = r.trades.reduce(function (s, t) { return s + t.pnl; }, 0), skips = r.events.filter(function (e) { return e.kind === "skip"; });
    $("#pfList").innerHTML = '<div class="rb-grid rb-g4"><div class="rb-kpi"><small>Trades</small><b>' + r.trades.length + '</b></div><div class="rb-kpi"><small>Result</small><b class="' + (net >= 0 ? "pos" : "neg") + '">' + money(net) + '</b></div><div class="rb-kpi"><small>Triggers skipped</small><b>' + skips.length + '</b><em>' + esc(Object.entries(skips.reduce(function (m, s) { var k = s.why.replace(/ \([^)]*\)/, ''); m[k] = (m[k] || 0) + 1; return m; }, {})).map(function (x) { return x[1] + "× " + x[0]; }).join(" · ").slice(0, 160)) + '</em></div><div class="rb-kpi"><small>Turns spotted</small><b>' + r.events.filter(function (e) { return e.kind === "turn"; }).length + '</b></div></div>' +
      jumpChips(r) + (r.trades.length ? tradeTable(r.trades.map(function (t) { t.sym = PF.sym; return t; }), true) : '<p class="rb-sub" style="margin-top:12px">No trades this day with your current rules. Not every day sets up, and that is normal.</p>');
    PF.trades = r.trades;
    $$("#pfList [data-jump]").forEach(function (b) { b.onclick = function () { var x = b.getAttribute("data-jump").split(","); zoomAround(cv, +x[0], +x[1]); }; });
    $$("#pfList .rb-table tr.click").forEach(function (tr) { tr.onclick = function () { var t = PF.trades[+tr.getAttribute("data-i")]; zoomAround(cv, Math.min(t.turn, t.trig), t.xi); }; });
  }
  function jumpChips(r) {
    var items = [];
    r.events.forEach(function (ev) {
      if (ev.kind === "trigger" || ev.kind === "skip") { var K = (PF.D || {})[PF.day] || [], k = K[ev.i]; items.push('<button class="' + (ev.kind === "skip" ? "sk" : ev.side) + '" data-jump="' + Math.max(0, ev.i - 6) + ',' + (ev.i + 6) + '" title="' + esc(ev.why || "") + '">' + (ev.kind === "skip" ? "⚪ " : ev.side === "L" ? "🟢 " : "🔴 ") + (k ? hm(k.min) : "") + " " + (ev.side === "L" ? "long" : "short") + " " + E.NAMES[ev.shape].toLowerCase() + (ev.kind === "skip" ? " (skipped)" : "") + '</button>'); }
    });
    return items.length ? '<h3>🎯 Jump to a setup <small class="rb-sub">(click to zoom in on it)</small></h3><div class="rb-jump">' + items.join("") + '</div>' : '';
  }
  function tradeTable(T, click) {
    return '<div class="rb-scroll" style="margin-top:12px"><table class="rb-table"><tr><th>Time</th><th>Stock</th><th>Side</th><th>Trigger</th><th>Entry</th><th>Stop</th><th>Shares</th><th>Exits</th><th>P&L</th><th>R</th></tr>' +
      T.map(function (t, i) { return '<tr class="' + (click ? "click" : "") + '" data-i="' + i + '"><td>' + t.day.slice(5) + " " + hm(t.min) + '</td><td><b>' + esc(t.sym) + '</b></td><td><span class="rb-tag ' + t.side + '">' + (t.side === "L" ? "LONG" : "SHORT") + '</span></td><td>' + E.NAMES[t.shape] + '</td><td>' + t.fill.toFixed(2) + '</td><td>' + t.stop.toFixed(2) + '</td><td>' + t.n + '</td><td style="white-space:normal;min-width:180px">' + t.exits.map(function (x) { return x.why.split(" ")[0] + " " + x.px.toFixed(2); }).join(", ") + '</td><td class="' + (t.pnl >= 0 ? "pos" : "neg") + '"><b>' + money(t.pnl) + '</b></td><td>' + t.rr.toFixed(2) + '</td></tr>'; }).join("") + '</table></div>';
  }

  /* ================= BACKTEST ================= */
  function pBt(el) {
    var cn = connected();
    el.innerHTML = '<div class="rb-card"><h2>🧪 Backtest Lab</h2><p class="rb-sub">Replays every 2-minute candle on every gapper, using your exact rules, with slippage and fees. Then it tells you straight whether there\'s an edge.</p>' +
      '<div class="rb-grid rb-g3"><label class="rb-f"><span>Data</span><select id="btSrc"><option value="yahoo"' + (ui.src !== "alpaca" ? " selected" : "") + '>Free: last ~55 days (no account needed)</option><option value="alpaca"' + (ui.src === "alpaca" ? " selected" : "") + (cn ? "" : " disabled") + '>Alpaca: up to 12 months' + (cn ? "" : " (connect Alpaca first)") + '</option></select></label>' +
      '<label class="rb-f"><span>How far back (Alpaca)</span><select id="btMonths">' + [1, 3, 6, 12].map(function (m) { return '<option value="' + m + '"' + (+ui.months === m ? " selected" : "") + '>' + m + ' month' + (m > 1 ? "s" : "") + '</option>'; }).join("") + '</select></label>' +
      '<div class="rb-f"><span>&nbsp;</span><button class="rb-btn g big" id="btRun">▶ Run backtest</button></div></div>' +
      '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Stocks to test (' + ui.uni.trim().split(/\s+/).length + ') · click to edit</summary><p class="rb-sub" style="margin:8px 0">Liquid stocks above $10 that gap often. The bot only trades the days each one gapped ' + cfg.gapMin + '%+ with ' + (cfg.avgVolMin / 1000) + 'k+ average volume. Add your own tickers anywhere.</p><textarea id="btUni">' + esc(ui.uni) + '</textarea><div class="rb-row" style="margin-top:8px"><button class="rb-btn ghost sm" id="btUniReset">↺ Default list</button></div></details>' +
      '<div id="btProg" style="margin-top:14px;display:none"><div class="rb-prog"><i></i></div><p class="rb-sub" id="btProgT" style="margin:6px 0 0"></p></div></div><div id="btOut"></div>';
    $("#btSrc").onchange = function () { ui.src = this.value; saveUi(); };
    $("#btMonths").onchange = function () { ui.months = +this.value; saveUi(); };
    $("#btUni").onchange = function () { ui.uni = this.value.toUpperCase(); saveUi(); BT.data = {}; };
    $("#btUniReset").onclick = function () { ui.uni = UNIVERSE; saveUi(); $("#btUni").value = UNIVERSE; BT.data = {}; };
    $("#btRun").onclick = btRun;
    if (BT.res) btShow();
  }
  function prog(f, t) { var p = $("#btProg"); if (!p) return; p.style.display = "block"; p.querySelector("i").style.width = Math.round(f * 100) + "%"; $("#btProgT").textContent = t; }
  function btRun() {
    if (BT.busy) return; BT.busy = true; $("#btRun").disabled = true;
    var syms = (ui.uni || "").toUpperCase().split(/[\s,]+/).filter(function (s) { return /^[A-Z]{1,5}(\.[A-Z])?$/.test(s); }).filter(function (s, i, a) { return a.indexOf(s) === i; }).slice(0, 150);
    var src = ui.src === "alpaca" && connected() ? "alpaca" : "yahoo", key = src + ":" + (src === "alpaca" ? ui.months : "") + ":" + syms.join(",");
    var go = BT.src === key && Object.keys(BT.data).length ? Promise.resolve() : (src === "alpaca" ? loadAlpaca(syms) : loadYahoo(syms)).then(function () { BT.src = key; });
    go.then(function () {
      prog(1, "Crunching every candle…");
      setTimeout(function () {
        try { BT.res = E.backtest(BT.data, cfg); BT.res.st = E.stats(BT.res.trades, BT.res.cfg); BT.res.mc = E.monteCarlo(BT.res.trades); BT.res.nc = E.stats(E.backtest(BT.data, Object.assign({}, cfg, { slip: 0, stopSlip: 0, fees: false })).trades); BT.res.src = src; }
        catch (e) { toast("Backtest error: " + e.message); }
        BT.busy = false; var b = $("#btRun"); if (b) b.disabled = false; $("#btProg").style.display = "none"; btShow();
      }, 30);
    }).catch(function (e) { BT.busy = false; var b = $("#btRun"); if (b) b.disabled = false; toast("Could not load data: " + (e && e.message || e)); });
  }
  function pool(items, n, fn) { var i = 0, done = 0; return new Promise(function (res) { if (!items.length) return res(); function next() { if (i >= items.length) return; var it = items[i++]; Promise.resolve(fn(it)).catch(function () {}).then(function () { done++; if (done === items.length) res(); else next(); }); } for (var k = 0; k < Math.min(n, items.length); k++) next(); }); }
  function loadYahoo(syms) {
    BT.data = {}; var done = 0;
    return pool(syms, 4, function (s) {
      return Promise.all([yahoo(s, "2m", 58), yahoo(s, "1d", 130)]).then(function (r) { if (r[0].length) BT.data[s] = { bars: r[0], daily: r[1] }; done++; prog(done / syms.length * .95, "Loaded " + done + " of " + syms.length + " stocks (" + s + ")"); });
    });
  }
  function loadAlpaca(syms) {
    BT.data = {}; var end = Date.now() - 20 * 60000, start = end - (+ui.months || 3) * 31 * 864e5;
    prog(.02, "Finding gap days…");
    var daily = {}, chunks = []; for (var i = 0; i < syms.length; i += 50) chunks.push(syms.slice(i, i + 50));
    return pool(chunks, 2, function (ch) {
      return So().bot("bars", { symbols: ch, timeframe: "1Day", start: new Date(start - 40 * 864e5).toISOString(), end: new Date(end).toISOString(), pages: 10 }).then(function (r) { if (r && r.error) throw new Error(r.error); Object.assign(daily, (r && r.bars) || {}); });
    }).then(function () {
      // which days gapped enough for each symbol
      var need = {}; Object.keys(daily).forEach(function (s) {
        var D = daily[s]; for (var i = 1; i < D.length; i++) { var day = E.etParts(D[i].t + 5 * 3600e3).day, g = (D[i].o - D[i - 1].c) / D[i - 1].c * 100; if (D[i].t < start || Math.abs(g) < cfg.gapMin * 0.8) continue; (need[day] = need[day] || []).push(s); }
      });
      var days = Object.keys(need).sort(), done = 0;
      return pool(days, 3, function (day) {
        var st = sessionStartMs(day);
        return So().bot("bars", { symbols: need[day], timeframe: "2Min", start: new Date(st).toISOString(), end: new Date(st + 390 * 60000).toISOString(), pages: 4 }).then(function (r) {
          Object.entries((r && r.bars) || {}).forEach(function (x) { var s = x[0]; BT.data[s] = BT.data[s] || { bars: [], daily: daily[s] }; BT.data[s].bars = BT.data[s].bars.concat(x[1]); });
          done++; prog(.05 + done / days.length * .9, "Loaded " + done + " of " + days.length + " gap days (" + day + ")");
        });
      }).then(function () { Object.keys(BT.data).forEach(function (s) { BT.data[s].bars.sort(function (a, b) { return a.t - b.t; }); delete BT.data[s].P; delete BT.data[s].Dm; }); });
    });
  }
  function verdict(st, early, late) {
    if (st.n < 30) return ["meh", "🤏", "Not enough trades yet (" + st.n + ")", "Under 30 trades can\'t prove anything. Add more stocks, use Alpaca data for more months, or loosen one rule."];
    if (st.net > 0 && st.pf >= 1.3 && early.net > 0 && late.net > 0) return ["good", "🏆", "Looks like a real edge", "Profitable after costs, profit factor " + st.pf.toFixed(2) + ", and both halves of the test made money. Next: paper trade it for 2–4 weeks."];
    if (st.net > 0) return ["meh", "🤔", "Slightly positive, not proven", "It made money, but " + (st.pf < 1.3 ? "the profit factor (" + st.pf.toFixed(2) + ") is thin, and a little extra slippage could erase it." : "only one half of the test made money, so it might be luck.") + " Try the Sensitivity tool below."];
    return ["bad", "🧯", "No edge after costs (yet)", "With slippage and fees it loses money. Look at the breakdowns below: often one side, one trigger shape or one time of day is dragging everything down."];
  }
  function groupBy(T, f) { var m = {}; T.forEach(function (t) { var k = f(t); (m[k] = m[k] || []).push(t); }); return m; }
  function btShow() {
    var out = $("#btOut"); if (!out || !BT.res) return; var R = BT.res, st = R.st, T = R.trades.slice().sort(function (a, b) { return a.t - b.t; });
    var days = st.days.map(function (d) { return d.day; }), cut = days[Math.floor(days.length / 2)] || "";
    var early = E.stats(T.filter(function (t) { return t.day < cut; }), R.cfg), late = E.stats(T.filter(function (t) { return t.day >= cut; }), R.cfg), v = verdict(st, early, late);
    if (v[0] === "good" && !ui.btGood) { ui.btGood = 1; saveUi(); confetti(); }
    var tpd = days.length ? (st.n / days.length).toFixed(1) : "0";
    function kpi(l, b, cls, em) { return '<div class="rb-kpi"><small>' + l + '</small><b class="' + (cls || "") + '">' + b + '</b>' + (em ? '<em>' + em + '</em>' : '') + '</div>'; }
    function brk(title, m, order) {
      var keys = order || Object.keys(m); return '<div class="rb-card" style="margin:0"><h3 style="margin-top:0">' + title + '</h3><table class="rb-table"><tr><th></th><th>Trades</th><th>Win %</th><th>Net</th><th>Avg R</th></tr>' + keys.filter(function (k) { return m[k]; }).map(function (k) { var s = E.stats(m[k], R.cfg); return '<tr><td><b>' + esc(k) + '</b></td><td>' + s.n + '</td><td>' + pct(s.win) + '</td><td class="' + (s.net >= 0 ? "pos" : "neg") + '">' + money(s.net) + '</td><td>' + s.avgR.toFixed(2) + '</td></tr>'; }).join("") + '</table></div>';
    }
    var hours = groupBy(T, function (t) { var h = Math.floor(t.min / 60); return h < 10 ? "9:30–10" : h < 11 ? "10–11" : h < 12 ? "11–12" : h < 14 ? "12–2" : "2–3:45"; });
    out.innerHTML = '<div class="rb-verdict ' + v[0] + '"><span class="e">' + v[1] + '</span><div>' + v[2] + '<p>' + v[3] + '</p></div></div>' +
      '<div class="rb-grid rb-g4" style="margin-bottom:14px">' + kpi("Net profit (after costs)", money(st.net), st.net >= 0 ? "pos" : "neg", "Before costs: " + money(R.nc.net) + " · costs ate " + money(R.nc.net - st.net)) + kpi("Trades", st.n, "", tpd + " per day over " + days.length + " days") + kpi("Win rate", pct(st.win), "", st.wins + " winners") + kpi("Profit factor", isFinite(st.pf) ? st.pf.toFixed(2) : "∞", st.pf >= 1.3 ? "pos" : st.pf >= 1 ? "" : "neg", "Above 1.3 is good, above 2 is great") +
      kpi("Average R per trade", st.avgR.toFixed(2) + "R", st.avgR >= 0 ? "pos" : "neg", "Avg win " + money(st.avgW) + " · avg loss " + money(st.avgL)) + kpi("Worst drop (drawdown)", money(-st.dd), "neg", "Bad-luck order (Monte Carlo 95%): " + money(-R.mc.p95)) + kpi("Green days", days.length ? pct(st.greenDays / days.length) : "–", "", st.worstStreak + " losses in a row at worst") + kpi("Early half vs late half", money(early.net) + " / " + money(late.net), early.net > 0 && late.net > 0 ? "pos" : "neg", "Both should be positive") + '</div>' +
      '<div class="rb-grid rb-g2"><div class="rb-card"><h3 style="margin-top:0">📈 Account growth (each trade)</h3><canvas class="rb-cv" id="btEq"></canvas></div><div class="rb-card"><h3 style="margin-top:0">📅 Every day\'s P&L</h3><div class="rb-bars" id="btDays"></div><p class="rb-sub" style="margin:6px 0 0">Hover a bar for the day. ' + (R.skipped.lossCap ? R.skipped.lossCap + " trades skipped by the $" + R.cfg.maxLoss + " daily stop. " : "") + (R.skipped.maxOpen ? R.skipped.maxOpen + " skipped because " + R.cfg.maxOpen + " were already open." : "") + '</p></div></div>' +
      '<div class="rb-grid rb-g3" style="margin-bottom:14px">' + brk("By side", groupBy(T, function (t) { return t.side === "L" ? "Long (L)" : "Short (S)"; }), ["Long (L)", "Short (S)"]) + brk("By trigger shape", groupBy(T, function (t) { return E.NAMES[t.shape]; })) + brk("By time of day", hours, ["9:30–10", "10–11", "11–12", "12–2", "2–3:45"]) + '</div>' +
      '<div class="rb-card"><h2>🎛️ Sensitivity: change one setting, see what happens</h2><p class="rb-sub">Runs the same data with different values. A good rule works across nearby values, not just one magic number.</p><div class="rb-row"><select id="snK" style="max-width:340px">' +
      SENS.map(function (s, i) { return '<option value="' + i + '">' + s[1] + '</option>'; }).join("") + '</select><button class="rb-btn b" id="snGo">Compare</button></div><div id="snOut"></div></div>' +
      '<div class="rb-card"><h2>🧾 Every trade (' + T.length + ')</h2><p class="rb-sub">Click a row to see it on the chart.</p>' + tradeTable(T, true) + '</div>';
    lineChart($("#btEq"), st.curve, { h: 240 });
    var mx = Math.max.apply(null, st.days.map(function (d) { return Math.abs(d.pnl); }).concat([1]));
    $("#btDays").innerHTML = st.days.map(function (d) { return '<i title="' + d.day + ": " + money(d.pnl) + '" style="height:' + Math.max(2, Math.abs(d.pnl) / mx * 100) + '%;background:' + (d.pnl >= 0 ? "#16a34a" : "#dc2626") + '"></i>'; }).join("");
    $$(".rb-table tr.click").forEach(function (tr) { tr.onclick = function () { showTrade(T[+tr.getAttribute("data-i")]); }; });
    $("#snGo").onclick = function () { sens(+$("#snK").value); };
  }
  var SENS = [["vwapGapAtr", "Room needed up to VWAP (1.5 / 2.5 / 3.5 / 5 candles)", [1.5, 2.5, 3.5, 5]], ["wickMin", "Hammer wick size (35–65%)", [0.35, 0.45, 0.55, 0.65]], ["hamBody", "Hammer body size (30–70%)", [0.3, 0.4, 0.5, 0.7]], ["dojiBody", "Doji body size (10–30%)", [0.1, 0.15, 0.2, 0.3]], ["minRange", "Smallest trigger ($0.10 / $0.15 / $0.20 / $0.30)", [0.1, 0.15, 0.2, 0.3]], ["t1", "T1 target (0.5–1R)", [0.5, 0.7, 0.85, 1]], ["t2", "T2 target (1.2–2.5R)", [1.2, 1.8, 2.2, 2.5]], ["slip", "Entry slippage (0–3¢)", [0, 0.01, 0.02, 0.03]], ["lastEntry", "Last entry time (10:30 / 11:30 / 1:00 / 3:45)", [630, 690, 780, 945]]];
  function sens(ix) {
    var s = SENS[ix], o = $("#snOut"); o.innerHTML = '<p class="rb-sub">Running…</p>';
    setTimeout(function () {
      var rows = s[2].map(function (v) {
        var c2 = Object.assign({}, cfg, { shpL: Object.assign({}, cfg.shpL), shpS: Object.assign({}, cfg.shpS) }), lab = v;
        if (s[0] === "doL") { c2.doL = v.indexOf("L") > -1; c2.doS = v.indexOf("S") > -1; lab = v === "LS" ? "Both" : v === "L" ? "Longs only" : "Shorts only"; }
        else { c2[s[0]] = v; if (s[0] === "lastEntry") lab = hm(v); else if (s[0] === "wickMin" || s[0] === "dojiBody" || s[0] === "hamBody") lab = pct(v); else if (s[0] === "minRange") lab = "$" + v.toFixed(2); else if (s[0] === "vwapGapAtr") lab = v + " candles"; else if (s[0] === "slip") lab = (v * 100) + "¢"; }
        var st = E.stats(E.backtest(BT.data, c2).trades, c2); return { lab: lab, st: st, cur: s[0] === "doL" ? (cfg.doL && cfg.doS ? v === "LS" : cfg.doL ? v === "L" : v === "S") : cfg[s[0]] === v };
      });
      o.innerHTML = '<table class="rb-table" style="margin-top:10px"><tr><th>Value</th><th>Trades</th><th>Win %</th><th>Profit factor</th><th>Net</th><th>Worst drop</th></tr>' + rows.map(function (r) { return '<tr' + (r.cur ? ' style="background:color-mix(in srgb,var(--b) 10%,transparent)"' : "") + '><td><b>' + r.lab + '</b>' + (r.cur ? " ← yours" : "") + '</td><td>' + r.st.n + '</td><td>' + pct(r.st.win) + '</td><td>' + (isFinite(r.st.pf) ? r.st.pf.toFixed(2) : "∞") + '</td><td class="' + (r.st.net >= 0 ? "pos" : "neg") + '"><b>' + money(r.st.net) + '</b></td><td>' + money(-r.st.dd) + '</td></tr>'; }).join("") + '</table><p class="rb-sub" style="margin-top:8px">To use a value, change it on the 🧩 Strategy tab.</p>';
    }, 20);
  }
  function showTrade(t) {
    var d = BT.data[t.sym]; if (!d) return; var K = (d.Dm || E.byDay(d.P || E.prep(d.bars)))[t.day] || [];
    var m = document.createElement("div"); m.className = "rb-modal"; m.innerHTML = '<div class="rb"><div class="rb-row" style="justify-content:space-between"><h2 style="margin:0">' + esc(t.sym) + ' · ' + t.day + ' · <span class="rb-tag ' + t.side + '">' + (t.side === "L" ? "LONG" : "SHORT") + '</span> ' + E.NAMES[t.shape] + ' trigger · <span class="' + (t.pnl >= 0 ? "pos" : "neg") + '">' + money(t.pnl) + ' (' + t.rr.toFixed(2) + 'R)</span></h2><button class="rb-btn ghost sm" data-x>✕ Close</button></div><canvas class="rb-cv" style="margin-top:10px"></canvas><p class="rb-sub" style="margin-top:8px">' + t.n + ' shares · entry ' + t.fill.toFixed(2) + ' · stop ' + t.stop.toFixed(2) + ' · ' + t.exits.map(function (x) { return x.why + ": " + x.q + " @ " + x.px.toFixed(2); }).join(" · ") + ' · fees ' + money(t.fees) + '</p></div>';
    document.body.appendChild(m); m.onclick = function (e) { if (e.target === m || e.target.hasAttribute("data-x")) m.remove(); };
    var marks = [{ i: t.turn, dot: true, below: t.side === "S", c: t.side === "L" ? "#16a34a" : "#dc2626", text: "turn" }, { i: t.trig, arrow: true, side: t.side, c: "#d97706", text: "trigger", big: true }, { i: t.ei, dot: true, side: t.side === "L" ? "S" : "L", c: "#2563eb", text: "in" }];
    t.exits.forEach(function (x) { marks.push({ i: x.i, dot: true, side: t.side, below: t.side === "S", c: "#2563eb", text: x.why.split(" ")[0] }); });
    var mcv = m.querySelector("canvas"); drawChart(mcv, K, { h: 460, key: t.sym + t.day + t.ei, marks: marks, lines: [{ y: t.entry, from: t.trig, to: t.xi, c: "#2563eb", label: "entry" }, { y: t.stop, from: t.trig, to: t.xi, c: "#dc2626", label: "stop" }, { y: t.t1, from: t.ei, to: t.xi, c: "#16a34a", label: "T1 0.7R" }, { y: t.t2, from: t.ei, to: t.xi, c: "#16a34a", label: "T2 1.8R", dash: [2, 3] }], bands: [{ from: t.ei, to: t.xi, c: (t.pnl >= 0 ? "#16a34a" : "#dc2626") + "18" }] }); zoomTo(mcv, Math.min(t.turn, t.trig) - 10, t.xi + 12);
  }

  /* ================= CONTROL ROOM (live / paper bot) ================= */
  function pLive(el) { el.innerHTML = '<div id="lvBox"></div>'; paintLive(); }
  function paintLive() {
    var box = $("#lvBox"); if (!box) return; var c = RUN.conn;
    if (!c) { box.innerHTML = '<div class="rb-card"><p class="rb-sub">Checking your Alpaca connection…</p></div>'; return; }
    if (!c.ready) { box.innerHTML = '<div class="rb-warn r">⚙️ ' + esc(c.error || "The server isn\'t set up yet.") + ' Open the <b>✅ Launch checklist</b> tab, steps 1 and 2.</div>'; return; }
    if (!c.connected) { box.innerHTML = connectForm(); bindConnect(); return; }
    var a = c.account || {}, pl = a.equity - a.last_equity;
    box.innerHTML = (c.error ? '<div class="rb-warn r">⚠️ ' + esc(c.error) + '</div>' : '') +
      (c.live ? '<div class="rb-warn r">💵 <b>LIVE MONEY.</b> This is connected to your real Alpaca account. Every trade is real.</div>' : '<div class="rb-ok">🧪 <b>Paper trading.</b> Fake money, real prices. Perfect for testing.</div>') +
      (c.feed === "iex" ? '<div class="rb-warn">📡 <b>Free data (IEX only).</b> Prices come from one exchange, so candles and VWAP can look a little different from thinkorswim. Fine for paper testing. Before going live, get Alpaca\'s $99/mo Algo Trader Plus, then click "Disconnect" and connect again so the bot switches to full-market data.</div>' : '') +
      '<div class="rb-grid rb-g4" style="margin-bottom:14px"><div class="rb-kpi"><small>Account value</small><b>' + money(a.equity) + '</b><em>' + esc(a.status || "") + (a.shorting_enabled ? " · shorting on" : " · shorting OFF") + '</em></div><div class="rb-kpi"><small>Today</small><b class="' + (pl >= 0 ? "pos" : "neg") + '" id="lvPl">' + money(pl) + '</b><em>Stops for the day at ' + money(-cfg.maxLoss) + '</em></div><div class="rb-kpi"><small>Buying power</small><b>' + money(a.buying_power, 0) + '</b><em>' + (a.multiplier || 1) + '× margin</em></div><div class="rb-kpi"><small>Bot</small><b id="lvState">' + (RUN.on ? "🟢 Running" : RUN.halted ? "🔴 " + esc(RUN.halted) : "⚪ Off") + '</b><em id="lvBeat">' + (RUN.last ? "Last check " + new Date(RUN.last).toLocaleTimeString() : "Not running") + '</em></div></div>' +
      (a.equity < 2000 && !c.live ? '' : a.equity < 2100 && c.live ? '<div class="rb-warn r">Your account is close to the $2,000 margin minimum. Shorting and day-trading buying power need at least $2,000.</div>' : '') +
      '<div class="rb-card"><div class="rb-row">' + (RUN.on ? '<button class="rb-btn big" id="lvStop">⏸ Pause bot</button>' : '<button class="rb-btn g big" id="lvStart">▶ Start bot</button>') + '<button class="rb-kill" id="lvKill">🛑 KILL SWITCH: cancel all + close all</button><button class="rb-btn ghost" id="lvScan">🔭 Scan gappers now</button><button class="rb-btn ghost sm" id="lvDisc">Disconnect Alpaca</button></div>' +
      '<p class="rb-sub" style="margin:12px 0 0">🖥️ The bot runs <b>in this browser tab</b>. Keep this tab open (other tabs are fine), keep your HP plugged in, and set it to never sleep while trading. Every trade\'s stop and targets sit at Alpaca, so even if your computer shuts off your stops still work. Only the stop moves, the trailing stop and the 3:55 close need this tab.</p></div>' +
      '<div class="rb-card"><h2>🔭 Today\'s gappers <small class="rb-sub" id="lvScanT">' + (RUN.lastScan ? "scanned " + new Date(RUN.lastScan).toLocaleTimeString() : "not scanned yet") + '</small></h2><div id="lvScanL">' + scanTable() + '</div></div>' +
      '<div class="rb-card"><h2>👀 What the bot is watching</h2><div class="rb-watch" id="lvWatch">' + watchCards() + '</div></div>' +
      '<div class="rb-card"><h2>📒 Bot log</h2><div class="rb-log" id="lvLog">' + logHtml() + '</div></div>';
    var b;
    if ((b = $("#lvStart"))) b.onclick = startBot;
    if ((b = $("#lvStop"))) b.onclick = function () { stopBot("Paused by you"); };
    $("#lvKill").onclick = function () { if (confirm("KILL SWITCH: cancel every open order and close every position right now, then stop the bot?")) kill("Kill switch pressed"); };
    $("#lvScan").onclick = function () { scan(true); };
    $("#lvDisc").onclick = function () { if (!confirm("Disconnect Alpaca? Your keys are deleted from Revatour. Open trades stay at Alpaca.")) return; stopBot("Disconnected"); So().bot("disconnect", {}).then(function () { RUN.conn = { ready: true, connected: false }; paint(); }); };
  }
  function connectForm() {
    return '<div class="rb-grid rb-g2"><div class="rb-card"><h2>🔌 Connect Alpaca</h2><p class="rb-sub">Start with a <b>paper</b> account (fake money). Your keys are locked (encrypted) on the server and never shown again, not even to you.</p>' +
      '<div class="rb-grid" style="gap:10px"><label class="rb-f"><span>API Key ID</span><input type="text" id="cnK" autocomplete="off" spellcheck="false" placeholder="Starts with PK for paper"></label><label class="rb-f"><span>Secret Key</span><input type="password" id="cnS" autocomplete="off" placeholder="Shown once when you make the key"></label>' +
      '<div class="rb-row"><label class="rb-tog"><input type="radio" name="cnM" value="paper" checked> 🧪 Paper (fake money)</label><label class="rb-tog"><input type="radio" name="cnM" value="live"> 💵 Live (real money)</label></div>' +
      '<label class="rb-f" id="cnLiveW" style="display:none"><span>Type LIVE to confirm real money</span><input type="text" id="cnL"></label><button class="rb-btn g big" id="cnGo">Connect</button><p class="rb-sub" id="cnMsg" style="margin:0"></p></div></div>' +
      '<div class="rb-card"><h2>🗝️ Where to get your keys</h2><ol style="line-height:1.8;padding-left:20px;margin:0"><li>Go to <a href="https://app.alpaca.markets/signup" target="_blank" rel="noopener">app.alpaca.markets/signup</a> and make a free account. You can paper trade before you fund anything.</li><li>Log in. At the top left, click the account switcher and pick your <b>Paper</b> account.</li><li>On the right side of the home page, find <b>API Keys</b> and click <b>Generate New Keys</b>.</li><li>Copy the <b>Key</b> into the first box here, then the <b>Secret</b> into the second box. Alpaca only shows the secret once, so paste it right away.</li><li>Leave <b>Paper</b> picked and click <b>Connect</b>.</li></ol></div></div>';
  }
  function bindConnect() {
    $$('input[name="cnM"]').forEach(function (r) { r.onchange = function () { $("#cnLiveW").style.display = r.value === "live" && r.checked ? "grid" : "none"; }; });
    $("#cnGo").onclick = function () {
      var live = $('input[name="cnM"]:checked').value === "live", msg = $("#cnMsg"); msg.textContent = "Checking your keys with Alpaca…"; this.disabled = true; var btn = this;
      So().bot("connect", { key: $("#cnK").value, secret: $("#cnS").value, live: live, confirm: ($("#cnL").value || "").trim() }).then(function (r) {
        btn.disabled = false; if (!r || r.error) { msg.textContent = "❌ " + ((r && r.error) || "Could not connect"); return; }
        toast("✅ Alpaca connected (" + (live ? "LIVE" : "paper") + ")"); confetti(); ui.done.alpaca = 1; saveUi(); status().then(paint);
      });
    };
  }
  function scanTable() {
    if (!RUN.scan.length) return '<p class="rb-sub">No gappers loaded yet. The bot scans automatically at 9:30 and every 10 minutes, or click "Scan gappers now".</p>';
    return '<div class="rb-scroll"><table class="rb-table"><tr><th>Stock</th><th>Gap</th><th>Now</th><th>Price</th><th>Avg volume</th><th>Shortable</th><th>Watching</th></tr>' + RUN.scan.map(function (x) { return '<tr><td><b>' + esc(x.sym) + '</b></td><td class="' + (x.gap >= 0 ? "pos" : "neg") + '">' + (x.gap > 0 ? "+" : "") + x.gap.toFixed(1) + '%</td><td>' + (x.chg > 0 ? "+" : "") + x.chg.toFixed(1) + '%</td><td>$' + (+x.last).toFixed(2) + '</td><td>' + (x.avgVol / 1e6).toFixed(2) + 'M</td><td>' + (x.shortable ? "✅" : "—") + '</td><td>' + (RUN.watch[x.sym] ? "👀" : "") + '</td></tr>'; }).join("") + '</table></div>';
  }
  function watchCards() {
    var ks = Object.keys(RUN.watch); if (!ks.length) return '<p class="rb-sub">Nothing yet. Start the bot after 9:30 New York time.</p>';
    return ks.map(function (s) { var w = RUN.watch[s], g = activeGroup(s); return '<div class="rb-w ' + (w.armed ? "arm" : g ? "in" : "") + '"><b>' + esc(s) + '</b> <span class="rb-tag">' + (w.gap > 0 ? "+" : "") + (w.gap || 0).toFixed(1) + '%</span> ' + (w.last ? '<span style="float:right;font-weight:800">$' + w.last.toFixed(2) + '</span>' : '') + '<small>' + esc(g ? groupText(g) : w.armed ? "⚡ ARMED " + (w.armed.side === "L" ? "long above " : "short below ") + w.armed.entry.toFixed(2) + " · stop " + w.armed.stop.toFixed(2) + " · " + E.shares(cfg, w.armed) + " sh" : w.state || "Watching") + '</small></div>'; }).join("");
  }
  function logHtml() { return RUN.log.slice(-200).reverse().map(function (l) { return '<div class="' + (l.k || "") + '">' + new Date(l.t).toLocaleTimeString() + "  " + esc(l.m) + '</div>'; }).join("") || '<div>Nothing yet.</div>'; }
  function log(m, k) { RUN.log.push({ t: Date.now(), m: m, k: k }); if (RUN.log.length > 500) RUN.log = RUN.log.slice(-400); persist(); var el = $("#lvLog"); if (el) el.innerHTML = logHtml(); }
  function persist() { saveJ(RK, { day: RUN.day, groups: RUN.groups, log: RUN.log.slice(-300), halted: RUN.halted, flatDone: RUN.flatDone }); }
  function restore() { var s = loadJ(RK, {}); if (s.day === nyToday()) { RUN.day = s.day; RUN.groups = s.groups || {}; RUN.log = s.log || []; RUN.halted = s.halted || ""; RUN.flatDone = s.flatDone || ""; } else { RUN.day = nyToday(); RUN.groups = {}; RUN.log = []; RUN.halted = ""; RUN.flatDone = ""; } }
  function refreshLive() { if (ui.tab !== "live") return pills(); var w = $("#lvWatch"); if (w) w.innerHTML = watchCards(); var s = $("#lvScanL"); if (s) s.innerHTML = scanTable(); var t = $("#lvScanT"); if (t && RUN.lastScan) t.textContent = "scanned " + new Date(RUN.lastScan).toLocaleTimeString(); var b = $("#lvBeat"); if (b && RUN.last) b.textContent = "Last check " + new Date(RUN.last).toLocaleTimeString(); var a = RUN.conn && RUN.conn.account, p = $("#lvPl"); if (a && p) { var pl = a.equity - a.last_equity; p.textContent = money(pl); p.className = pl >= 0 ? "pos" : "neg"; } pills(); }

  function startBot() {
    if (!connected()) { toast("Connect Alpaca first"); return; }
    restore(); if (RUN.halted && /loss/i.test(RUN.halted)) { if (!confirm("The bot hit the daily loss limit today. Start it again anyway?")) return; }
    RUN.halted = ""; RUN.on = true; persist(); log("▶ Bot started (" + (RUN.conn.live ? "LIVE" : "paper") + ", " + RUN.conn.feed.toUpperCase() + " data)", "ok");
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { RUN.wake = w; }).catch(function () {}); } catch (e) {}
    // a Web Worker clock keeps ticking even when this tab is in the background
    if (!RUN.worker) { try { RUN.worker = new Worker(URL.createObjectURL(new Blob(["setInterval(function(){postMessage(1)},5000)"], { type: "text/javascript" }))); RUN.worker.onmessage = loop; } catch (e) { RUN.worker = { terminate: function () { clearInterval(RUN.iv); } }; RUN.iv = setInterval(loop, 5000); } }
    loop(); paint();
  }
  function stopBot(why) { RUN.on = false; if (why) RUN.halted = why; if (RUN.worker) { RUN.worker.terminate(); RUN.worker = null; } try { RUN.wake && RUN.wake.release(); } catch (e) {} RUN.wake = null; persist(); if (why) log("⏸ " + why, "w"); if (host) paint(); }
  function kill(why) {
    log("🛑 " + why + ": cancelling all orders and closing all positions", "x");
    return So().bot("cancel", {}).then(function () { return So().bot("flat", {}); }).then(function (r) { if (r && r.error) log("Close-all error: " + r.error, "x"); else log("All orders cancelled, all positions closed", "x"); }).catch(function (e) { log("Kill error: " + e, "x"); }).then(function () { RUN.watch = {}; Object.keys(RUN.groups).forEach(function (g) { RUN.groups[g].done = true; }); stopBot(why); });
  }
  function scan(manual) {
    if (!connected()) return Promise.resolve();
    var extra = (ui.uni || UNIVERSE).split(/[\s,]+/);
    return So().bot("scan", { gap: cfg.gapMin, avgVol: cfg.avgVolMin, minPrice: cfg.priceMin, maxPrice: cfg.priceMax, extra: extra }).then(function (r) {
      if (!r || r.error) { log("Scan error: " + ((r && r.error) || "no answer"), "w"); return; }
      RUN.scan = r.found || []; RUN.lastScan = Date.now();
      if (manual) toast("🔭 " + RUN.scan.length + " gappers found");
      if (RUN.on) log("🔭 Scan: " + (RUN.scan.length ? RUN.scan.slice(0, 12).map(function (x) { return x.sym + " " + (x.gap > 0 ? "+" : "") + x.gap.toFixed(1) + "%"; }).join(", ") : "no gappers yet"));
      RUN.scan.slice(0, 12).forEach(function (x) { if (!RUN.watch[x.sym]) RUN.watch[x.sym] = { sym: x.sym, gap: x.gap, shortable: x.shortable, n: 0, from: 1, state: "Watching" }; else { RUN.watch[x.sym].shortable = x.shortable; RUN.watch[x.sym].gap = x.gap; } });
      refreshLive();
    });
  }
  function activeGroup(sym) { var id = Object.keys(RUN.groups).filter(function (g) { return RUN.groups[g].sym === sym && !RUN.groups[g].done; })[0]; return id ? RUN.groups[id] : null; }
  function groupText(g) { var st = g.filled ? (g.side === "L" ? "LONG " : "SHORT ") + g.qty + " @ " + (g.avg || g.entry).toFixed(2) : "Entry order sent…"; var f = []; if (g.half) f.push("stop −0.5R"); if (g.be) f.push("T1 ✓ stop BE"); if (g.trail) f.push("T2 ✓ trailing"); return "🔵 " + st + (f.length ? " · " + f.join(" · ") : "") + " · stop " + (g.curStop || g.stop).toFixed(2); }

  function nowMs() { return RUN.fakeNow ? RUN.fakeNow() : Date.now(); }
  function loop() {
    if (!RUN.on || RUN.busy) return; RUN.busy = true;
    var now = nowMs(), et = E.etParts(now), today = et.day;
    if (RUN.day !== today) restore();
    var p = Promise.resolve();
    if (et.min >= cfg.start && et.min < cfg.lastEntry && (!RUN.lastScan || now - RUN.lastScan > 10 * 60000)) p = scan(false);
    p.then(function () {
      var syms = Object.keys(RUN.watch); Object.keys(RUN.groups).forEach(function (g) { var G = RUN.groups[g]; if (!G.done && syms.indexOf(G.sym) < 0) syms.push(G.sym); });
      return So().bot("tick", { symbols: syms.slice(0, 30), since: sessionStartMs(today) });
    }).then(function (r) {
      if (!r || r.error) { log("Check failed: " + ((r && r.error) || "no answer") + " (will retry)", "w"); return; }
      RUN.last = nowMs(); RUN.conn.account = r.account; RUN.conn.feed = r.feed;
      RUN.ordersById = {}; RUN.byCid = {}; (r.orders || []).forEach(function (o) { RUN.ordersById[o.id] = o; if (o.cid) RUN.byCid[o.cid] = o; });
      var clockOpen = r.clock && r.clock.open, srv = r.now || Date.now(), etS = E.etParts(srv);
      var pl = r.account ? r.account.equity - r.account.last_equity : 0;
      if (pl <= -cfg.maxLoss && !RUN.halted) return kill("Daily loss limit hit (" + money(pl) + ")");
      if (etS.min >= cfg.flat && RUN.flatDone !== today && ((r.positions || []).length || (r.orders || []).some(function (o) { return /new|accepted|partially|pending|held/.test(o.status); }))) { RUN.flatDone = today; persist(); log("🕒 " + hm(cfg.flat) + ": closing everything for the day", "w"); return So().bot("cancel", {}).then(function () { return So().bot("flat", {}); }).then(function () { RUN.watch = {}; Object.keys(RUN.groups).forEach(function (g) { RUN.groups[g].done = true; }); persist(); }); }
      if (!clockOpen) { Object.keys(RUN.watch).forEach(function (s) { RUN.watch[s].state = "Market closed. Waiting for 9:30 New York time."; }); return; }
      var tasks = [];
      Object.keys(RUN.watch).forEach(function (s) {
        var w = RUN.watch[s], K = E.prep((r.bars && r.bars[s]) || []).filter(function (k) { return k.day === today && k.t + 120000 <= srv; }), last = r.last && r.last[s];
        if (last) w.last = last.p;
        var g = activeGroup(s);
        if (g) { w.n = K.length; w.armed = null; tasks.push(manage(g, K, last, r)); return; }
        if (K.length > w.n) { w.n = K.length; evalSym(s, w, K, etS, r); }
        if (w.armed && last) {
          var a = w.armed;
          if (srv > a.until) { log(s + ": trigger expired, no break", ""); w.armed = null; }
          else if (a.side === "L" ? last.p >= a.entry : last.p <= a.entry) { w.armed = null; tasks.push(fire(s, a, last.p)); }
        }
      });
      Object.keys(RUN.groups).forEach(function (gid) { var G = RUN.groups[gid]; if (!G.done && !RUN.watch[G.sym]) tasks.push(manage(G, [], r.last && r.last[G.sym], r)); });
      return Promise.all(tasks);
    }).catch(function (e) { log("Loop error: " + (e && e.message || e) + " (will retry)", "w"); }).then(function () { RUN.busy = false; refreshLive(); });
  }
  function evalSym(s, w, K, etS, r) {
    var mine = Object.keys(RUN.groups).map(function (g) { return RUN.groups[g]; }).filter(function (G) { return G.sym === s && G.filled; });
    var det = new E.Detector(K, cfg), trig = null; for (var i = 1; i < K.length; i++) { var t = det.step(i); trig = i === K.length - 1 ? t : null; mine.forEach(function (G) { if (G.at >= K[i].t && G.at < K[i].t + 120000) det.consume(G.side); }); }
    w.state = det.S ? "Short setup: turn at " + hm(K[det.S.turn].min) + (det.S.green != null ? ", green seen, waiting for trigger" : ", waiting for a green candle") : det.L ? "Long setup: turn at " + hm(K[det.L.turn].min) + (det.L.red != null ? ", red seen, waiting for trigger" : ", waiting for a red candle") : "Watching for a run + turn";
    w.armed = null;
    if (!trig) return;
    if (!trig.ok) { log(s + ": " + (trig.side === "L" ? "long" : "short") + " trigger skipped, " + trig.why); return; }
    if (RUN.halted) return;
    var open = Object.keys(RUN.groups).filter(function (g) { return !RUN.groups[g].done; }).length;
    if (open >= cfg.maxOpen) { log(s + ": trigger skipped, already " + open + " trades open"); return; }
    if (cfg.onePerStock && Object.keys(RUN.groups).some(function (g) { var G = RUN.groups[g]; return G.sym === s && (G.filled || !G.done); })) { log(s + ": trigger skipped, first setup only (already traded " + s + " today)"); return; }
    var lastSide = Object.keys(RUN.groups).map(function (g) { return RUN.groups[g]; }).filter(function (G) { return G.sym === s && G.side === trig.side && G.filled; }).sort(function (a, b) { return b.at - a.at; })[0];
    if (lastSide && ((trig.side === "S" && cfg.reShortPivot) || (trig.side === "L" && cfg.reLongPivot))) {
      var e = -1; for (var x = 0; x < K.length; x++) if (K[x].t <= lastSide.at) e = x;
      var tx = lastSide.trigT != null ? K.findIndex(function (k) { return k.t === lastSide.trigT; }) : e - 1;
      if (e >= 0 && E.stillLocked(K, e, K.length - 1, trig.side, tx >= 0 ? tx : e - 1)) { log(s + ": " + (trig.side === "S" ? "short skipped, already shorted. Price must trade back above the last short's trigger candle first" : "long skipped, already long. Price must trade back below the last long's trigger candle first")); return; }
    }
    if (trig.side === "S" && !w.shortable) { log(s + ": short trigger skipped, not easy to borrow at Alpaca"); return; }
    if (trig.side === "S" && RUN.conn.account && !RUN.conn.account.shorting_enabled) { log(s + ": short skipped, shorting is off on your Alpaca account", "w"); return; }
    trig.trigT = K[K.length - 1].t; trig.until = K[K.length - 1].t + 240000; w.armed = trig; w.trigIdx = K.length - 1;
    log("⚡ " + s + ": " + E.NAMES[trig.shape] + " trigger → " + (trig.side === "L" ? "buy above " : "short below ") + trig.entry.toFixed(2) + ", stop " + trig.stop.toFixed(2), "ok");
  }
  function fire(s, t, px) {
    var n = E.shares(cfg, t); if (n < cfg.minShares) { log(s + ": skipped, only " + n + " shares"); return Promise.resolve(); }
    var q = E.split(n, cfg), long = t.side === "L", d = long ? 1 : -1, R = t.R, LV0 = E.levels(t, cfg);
    var room = E.r2(d * (LV0.t1 - t.entry) - 0.01);                       // Alpaca needs the limit price at least 1¢ short of T1
    if (room < 0) { log(s + ": skipped, T1 (" + LV0.t1.toFixed(2) + ") is too close to the entry for a bracket order", "w"); return Promise.resolve(); }
    var chase = Math.max(0, Math.min(cfg.chase, room));
    if (d * (px - t.entry) > chase) { log(s + ": skipped, price jumped " + Math.abs(px - t.entry).toFixed(2) + " past entry (max chase " + chase.toFixed(2) + ")", "w"); return Promise.resolve(); }
    var lim = E.r2(t.entry + d * chase), gid = nowMs().toString(36) + Math.floor(Math.random() * 1296).toString(36), side = long ? "buy" : "sell";
    var LV = E.levels(t, cfg), tps = [LV.t1, LV.t2, LV.far];
    var orders = [0, 1, 2].filter(function (i) { return q[i] > 0; }).map(function (i) { return { symbol: s, qty: q[i], side: side, limit_price: lim, tp: tps[i], sl: t.stop, tif: "gtc", cid: "rvb-" + gid + "-" + "abc"[i] }; });
    var G = RUN.groups[gid] = { gid: gid, sym: s, side: t.side, trigT: t.trigT, entry: t.entry, stop: t.stop, curStop: t.stop, R: R, halfAt: LV.halfAt, halfStop: LV.halfStop, t1: tps[0], t2: tps[1], q: q, qty: n, cids: [0, 1, 2].map(function (i) { return q[i] > 0 ? "rvb-" + gid + "-" + "abc"[i] : null; }), at: nowMs(), filled: false, half: false, be: false, trail: false, lastBar: 0 };
    persist();
    log("🚀 " + s + ": " + (long ? "BUY " : "SHORT ") + n + " sh, limit " + lim.toFixed(2) + " · stop " + t.stop.toFixed(2) + " · T1 " + tps[0].toFixed(2) + " · T2 " + tps[1].toFixed(2), "ok");
    return So().bot("order", { orders: orders }).then(function (r) {
      var bad = ((r && r.results) || []).filter(function (x) { return !x.ok; });
      if (!r || r.error || bad.length === orders.length) { log(s + ": order rejected: " + ((r && r.error) || (bad[0] && bad[0].error) || "unknown"), "x"); G.done = true; persist(); return; }
      if (bad.length) log(s + ": " + bad.length + " of 3 orders rejected: " + bad[0].error, "w");
    });
  }
  function legsOf(o) { var tp = null, sl = null; (o && o.legs || []).forEach(function (l) { if (l.role === "take_profit" || (l.type === "limit" && !tp)) tp = l; if (l.role === "stop_loss" || /stop/.test(l.type)) sl = l; }); return { tp: tp, sl: sl }; }
  function manage(G, K, last, r) {
    var parents = G.cids.map(function (c) { return c ? RUN.byCid[c] : null; }), d = G.side === "L" ? 1 : -1, jobs = [];
    if (!parents.some(Boolean)) { if (nowMs() - G.at > 120000) { G.done = true; persist(); } return Promise.resolve(); }
    var filled = parents.filter(function (o) { return o && o.filled > 0; });
    var openEntry = parents.filter(function (o) { return o && /new|accepted|pending|partially/.test(o.status) && o.filled < o.qty; });
    if (!filled.length) {
      if (nowMs() - G.at > 60000 && openEntry.length) { log(G.sym + ": entry didn\'t fill in 60s, cancelled", "w"); openEntry.forEach(function (o) { jobs.push(So().bot("cancel", { id: o.id })); }); G.done = true; persist(); }
      else if (parents.every(function (o) { return !o || /canceled|expired|rejected/.test(o.status); })) { G.done = true; persist(); }
      return Promise.all(jobs);
    }
    if (!G.filled) { G.filled = true; G.avg = filled.reduce(function (s, o) { return s + o.avg * o.filled; }, 0) / filled.reduce(function (s, o) { return s + o.filled; }, 0); G.qty = filled.reduce(function (s, o) { return s + o.filled; }, 0); log("✅ " + G.sym + ": filled " + G.qty + " sh @ " + G.avg.toFixed(2), "ok"); openEntry.forEach(function (o) { if (nowMs() - G.at > 30000) jobs.push(So().bot("cancel", { id: o.id })); }); }
    var L = parents.map(legsOf), px = last ? last.p : null;
    if (px != null) G.best = G.best == null ? px : (d > 0 ? Math.max(G.best, px) : Math.min(G.best, px));
    K.forEach(function (k) { if (k.t >= G.at - 120000) G.best = G.best == null ? (d > 0 ? k.h : k.l) : (d > 0 ? Math.max(G.best, k.h) : Math.min(G.best, k.l)); });
    function moveStops(to, which, why) {
      to = E.r2(to);
      which.forEach(function (i) { var sl = L[i] && L[i].sl; if (!sl || !/new|accepted|held|pending/.test(sl.status)) return; if (d * (to - sl.stop) <= 0) return; if (px != null && d * (px - to) <= 0.01) return; jobs.push(So().bot("replace", { id: sl.id, stop_price: to }).then(function (x) { if (x && x.error) log(G.sym + ": stop move failed: " + x.error, "w"); })); });
      G.curStop = d > 0 ? Math.max(G.curStop, to) : Math.min(G.curStop, to); log("🔧 " + G.sym + ": " + why + " → stop " + to.toFixed(2));
    }
    var tp1 = L[0] && L[0].tp && L[0].tp.status === "filled", tp2 = (L[1] && L[1].tp && L[1].tp.status === "filled") || (G.q && !G.q[1] && G.best != null && d * (G.best - G.t2) >= 0); // no T2 shares: reaching T2 still starts the trail
    if (cfg.useHalf && !G.half && G.best != null && d * (G.best - G.halfAt) >= 0) { G.half = true; moveStops(G.halfStop, [0, 1, 2], "+" + cfg.halfAt + "R past the trigger, stop to the middle of the trigger candle"); }
    if (!tp1 && G.q && !G.q[0] && G.best != null && d * (G.best - G.t1) >= 0) tp1 = true;
    if (tp1 && !G.be) { G.be = true; log("🎯 " + G.sym + ": T1 hit", "ok"); moveStops(G.entry, [1, 2], "T1 hit, breakeven"); }
    if (tp2 && !G.trail) { G.trail = true; log("🎯 " + G.sym + ": T2 hit, trailing the last part", "ok"); }
    if (G.trail && cfg.trail && K.length && K[K.length - 1].t > G.lastBar) { var lb = K[K.length - 1]; G.lastBar = lb.t; moveStops(lb.c - d * 0.01, [2], "trail to last candle close"); }
    var allDone = parents.every(function (o) { if (!o) return true; if (/canceled|expired|rejected/.test(o.status) && !o.filled) return true; var l = legsOf(o); return o.status === "filled" && [l.tp, l.sl].some(function (x) { return x && x.status === "filled"; }); });
    if (allDone) {
      G.done = true; var pnl = 0; parents.forEach(function (o) { if (!o || !o.filled) return; var l = legsOf(o), x = [l.tp, l.sl].filter(function (y) { return y && y.status === "filled"; })[0]; if (x) pnl += d * o.filled * (x.avg - o.avg); });
      log((pnl >= 0 ? "💰 " : "🩹 ") + G.sym + ": trade closed " + money(pnl) + " (" + (pnl / (G.qty * G.R)).toFixed(2) + "R)", pnl >= 0 ? "ok" : "x"); if (pnl > 0) toast("💰 " + G.sym + " +" + money(pnl));
    }
    persist(); return Promise.all(jobs);
  }

  /* ================= CHECKLIST ================= */
  var STEPS = [
    ["sql", "Create the bot\'s storage in Supabase (one time, 2 minutes)", '<ol><li>Open your Supabase SQL editor: <a href="https://supabase.com/dashboard/project/_/sql/new" target="_blank" rel="noopener">supabase.com/dashboard → SQL Editor → New query</a>. If it asks, pick your Revatour project.</li><li>Open this file on GitHub: <a href="https://github.com/tuckerruggiri/Revatour/blob/main/supabase/bot.sql" target="_blank" rel="noopener">supabase/bot.sql</a>. Click the <b>copy</b> button (two squares, top right of the code).</li><li>Click in the big empty box in Supabase and paste (hold <b>Ctrl</b> and press <b>V</b>).</li><li>Click the green <b>Run</b> button at the bottom right. You should see "Success. No rows returned."</li></ol>'],
    ["secret", "Add a BOT_SECRET in Vercel (locks your Alpaca keys)", '<ol><li>Open <a href="https://vercel.com/dashboard" target="_blank" rel="noopener">vercel.com/dashboard</a> and click your <b>Revatour</b> project.</li><li>Click <b>Settings</b> at the top, then <b>Environment Variables</b> on the left.</li><li>In <b>Key</b>, type <code>BOT_SECRET</code>. In <b>Value</b>, type a long random sentence only you know (40+ characters, like four random words with numbers). You never need to type it again.</li><li>Click <b>Save</b>. Then click <b>Deployments</b> at the top, click the <b>⋯</b> on the newest one and pick <b>Redeploy</b>.</li></ol><p class="rb-sub">If you skip this, the site uses your existing Schwab secret instead. A separate BOT_SECRET is safer.</p>'],
    ["alpaca", "Open a free Alpaca account and connect the paper account", '<ol><li>Sign up at <a href="https://app.alpaca.markets/signup" target="_blank" rel="noopener">app.alpaca.markets/signup</a>. Paper trading is free and needs no deposit.</li><li>Go to the <b>🤖 Control Room</b> tab here and follow "Where to get your keys".</li></ol>'],
    ["shapes", "Make the bot see your setup like you do", '<ol><li>Open <b>🔎 Pattern Finder</b>, load a stock you traded this setup on, and pick that day.</li><li>Does it mark your trigger? If it marks too many candles, raise the wick % in <b>🕯️ Candle Shape Lab</b>. If it misses yours, lower it.</li><li>Do 5–10 of your own past trades.</li></ol>'],
    ["bt", "Backtest until you have 100+ trades and an honest answer", '<ol><li>Open <b>🧪 Backtest</b> and click <b>Run backtest</b> (free data first).</li><li>After Alpaca is connected, switch Data to <b>Alpaca: 6–12 months</b> for many more trades.</li><li>Goal: profit factor above 1.3, both halves positive, after costs. Use <b>Sensitivity</b> to test one change at a time.</li></ol>'],
    ["paper", "Paper trade for 2–4 weeks", '<ol><li>On market days, open Revatour by 9:25 AM, go to <b>🤖 Control Room</b> and click <b>Start bot</b>.</li><li>Leave the tab open. Your HP: Settings → System → Power → set "Sleep" to <b>Never</b> while plugged in.</li><li>Each week, compare paper results to the backtest. Fills should be close.</li></ol>'],
    ["data", "Upgrade data before real money ($99/mo)", '<ol><li>In Alpaca, open your profile → <b>Market Data</b> / Subscriptions and choose <b>Algo Trader Plus</b>.</li><li>Back here, click <b>Disconnect Alpaca</b>, then connect again. The bot detects full-market data automatically.</li></ol>'],
    ["live", "Go live small", '<ol><li>Fund your live Alpaca account with <b>more than $2,000</b> (margin accounts need $2,000 minimum; aim for $2,500 so a bad day doesn\'t drop you under).</li><li>Make <b>live</b> API keys (switch to your live account in Alpaca, then Generate keys).</li><li>Disconnect paper here, connect with <b>Live</b> picked and type LIVE.</li><li>Set <b>1R risk</b> to about $1.67 (¼ size) on the 🧩 Strategy tab for the first 50 trades, then step up.</li></ol>']
  ];
  function pCheck(el) {
    var d = ui.done || {}, n = STEPS.filter(function (s) { return d[s[0]]; }).length;
    el.innerHTML = '<div class="rb-card"><h2>✅ Launch checklist <span class="rb-tag">' + n + ' / ' + STEPS.length + '</span></h2><p class="rb-sub">Click a number when you finish that step.</p><div class="rb-prog" style="margin-bottom:14px"><i style="width:' + (n / STEPS.length * 100) + '%"></i></div><div class="rb-steps">' +
      STEPS.map(function (s, i) { return '<div class="rb-step ' + (d[s[0]] ? "done" : "") + '"><div class="n" data-s="' + s[0] + '">' + (d[s[0]] ? "✓" : i + 1) + '</div><div><h4>' + s[1] + '</h4>' + s[2] + '</div></div>'; }).join("") + '</div></div>';
    $$(".rb-step .n").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-s"); ui.done[k] = !ui.done[k]; saveUi(); if (ui.done[k]) { toast("Nice! Step done ✅"); if (STEPS.every(function (s) { return ui.done[s[0]]; })) confetti(); } paint(); }; });
  }

  /* ================= IDEAS ================= */
  function pIdeas(el) {
    var I = [["⏱️", "Best hours only", "Many scalping edges live in the first 90 minutes. Test a 10:30 or 11:30 last-entry time.", "Sensitivity → Last entry time"],
      ["📏", "Smallest trigger", "Test whether $0.15+ triggers do better than $0.10.", "Sensitivity → Smallest trigger"],
      ["⚖️", "VWAP room", "Test 1.5 vs 2.5 vs 3.5 average candles of room up to VWAP.", "Sensitivity → Room needed up to VWAP"],
      ["🔁", "Max 2 losses per stock", "Stop trading a stock after it stops you out twice. It's \"not its day.\"", "Next build"],
      ["📊", "Relative volume filter", "Only trade gappers with 2×+ normal volume in the first 15 minutes. Real interest means follow-through.", "Next build"],
      ["🧭", "SPY trend filter", "Only longs when SPY is above its VWAP, only shorts when below. Swimming with the market.", "Next build"],
      ["📐", "ATR stop floor", "Skip triggers where the stop is smaller than a third of the 2-minute ATR. Tiny stops get wicked out.", "Next build"],
      ["🗞️", "Catalyst check", "Your manual rule needs a real catalyst. The bot could pull Alpaca news and skip gappers with no headline.", "Next build"],
      ["🧮", "Scale up by equity", "Re-set 1R each month from the new balance (your rule: 1% ÷ 3).", "Do it monthly on 🧩 Strategy"],
      ["☁️", "Always-on server", "Later: run the bot on a $5/month cloud server so your computer can be off. Same rules, no browser needed.", "Once it\'s profitable"]];
    el.innerHTML = '<div class="rb-card"><h2>💡 Ideas a quant desk would test next</h2><p class="rb-sub">Test one at a time. Keep it only if the backtest gets better <b>and</b> both halves stay positive.</p><div class="rb-grid rb-g3">' + I.map(function (x) { return '<div class="rb-idea"><div class="e">' + x[0] + '</div><h4>' + x[1] + '</h4><p>' + x[2] + '</p><span class="rb-tag">' + x[3] + '</span></div>'; }).join("") + '</div></div>' +
      '<div class="rb-card"><h2>⚠️ Honest risks</h2><ul style="line-height:1.75;margin:0;padding-left:20px"><li><b>Slippage:</b> gappers move fast, and real fills can be 1–3¢ worse than the backtest. That\'s why costs are always on.</li><li><b>Data gaps:</b> free 2-minute history only covers about 55 days. Use Alpaca data for 6–12 months before trusting a result.</li><li><b>Shorts:</b> Alpaca only shorts "easy to borrow" stocks, and some hot gappers won\'t be.</li><li><b>Browser bot:</b> if your internet drops, the stops at Alpaca still protect you, but stop moves and the trail pause until it reconnects.</li><li><b>Daily stop:</b> $150 is about ' + (cfg.maxLoss / cfg.risk).toFixed(0) + 'R. That\'s a big day loss for a $2,000 account (~7.5%). Consider your old 5R rule.</li></ul><p class="rb-sub" style="margin-top:10px">Educational tool, not financial advice.</p></div>';
  }

  window.BotLab = { mount: mount, _paint: paint, _run: RUN, _bt: BT, _cfg: function () { return cfg; }, _t: { evalSym: evalSym, fire: fire, manage: manage, loop: loop, restore: restore } };
})();
