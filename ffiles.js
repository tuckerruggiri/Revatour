/* Filing Files: investigate SEC filings like a forensic analyst, connect the dots, and turn a case into a YouTube video.
   Tabs: Case Board · Red Flags · Insiders & Connections · Script Studio · Storyboard · Publish · Track Record · Playbook
   SEC data comes from /api/schwab/fil-* (lib/filings.js). AI goes through claude.use("sample") (→ /api/generate).
   Cases are saved in this browser and synced to the account (StockPrefs "filingfiles"). */
(function () {
  "use strict";
  var KEY = "ss-filingfiles", host = null, S = load(), MEM = {}, ready = null;
  function blank() { return { tab: "start", cur: null, cases: {}, calls: [], recent: [], ts: 0 }; }
  function load() { try { return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return blank(); } }
  function save() { S.ts = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready()) window.StockPrefs.set("filingfiles", S); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $(q) { return host && host.querySelector(q); }
  function $$(q) { return host ? Array.prototype.slice.call(host.querySelectorAll(q)) : []; }
  function C() { return S.cur && S.cases[S.cur]; }
  function toast(t) { var w = document.querySelector(".ff-toasts"); if (!w) { w = document.createElement("div"); w.className = "ff-toasts"; document.body.appendChild(w); } var d = document.createElement("div"); d.className = "ff-toast"; d.textContent = t; w.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^### (.*)$/gm, "<h4>$1</h4>").replace(/^## (.*)$/gm, "<h3>$1</h3>").replace(/^# (.*)$/gm, "<h3>$1</h3>").replace(/\[S(\d+)\]/g, '<span class="ff-src">S$1</span>').replace(/\n/g, "<br>"); }
  function fmt(n) { if (n == null || isNaN(n)) return "—"; var a = Math.abs(n); return (n < 0 ? "-" : "") + (a >= 1e9 ? "$" + (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? "$" + (a / 1e6).toFixed(1) + "M" : a >= 1e3 ? "$" + (a / 1e3).toFixed(0) + "K" : "$" + a.toFixed(0)); }
  function pct(n) { return n == null || isNaN(n) ? "—" : (n * 100).toFixed(1) + "%"; }
  function api(action, q) { if (!window.stockspotSocial || !window.stockspotSocial.filings) return Promise.resolve({ error: "Log in to use Filing Files." }); return window.stockspotSocial.filings(action, q); }
  function secUrl(cik, f) { return "https://www.sec.gov/Archives/edgar/data/" + (+cik) + "/" + f.acc.replace(/-/g, "") + "/" + f.doc; }
  function ai(prompt, onText) {
    if (!window.claude || !window.claude.use) return Promise.reject(new Error("the AI isn't ready yet. Click the browser's refresh button and try again."));
    return window.claude.use("sample").then(function (sample) { return sample(prompt.slice(0, 110000), { cache: false, modelTier: "default", onText: function (x) { onText && onText(x.text); } }); })
      .catch(function (e) { throw new Error(e && e.code === "rate_limited" ? "too many AI requests. Wait a minute." : "the AI didn't answer" + ((e && e.det) || "") + ". Make sure you're logged in."); });
  }
  function aiInto(box, prompt, done) { box.style.display = "block"; box.innerHTML = '<span class="ff-spin"></span> Working… (about 30–60 seconds)'; var last = ""; return ai(prompt, function (t) { last = t; box.innerHTML = md(t); }).then(function (r) { var t = (r && r.text) || last; done && done(t); noteBar(box, t); return t; }).catch(function (e) { box.textContent = "Couldn't reach the AI: " + e.message; }); }
  function noteBar(box, t) {
    var c = C(); if (!c || !t || box.id === "ffLive") return; var from = (box.closest && box.closest(".ff-card") && box.closest(".ff-card").querySelector("h2") || {}).textContent || "AI analysis";
    var bar = document.createElement("div"); bar.className = "ff-help"; bar.style.margin = "12px 0 0";
    bar.innerHTML = '<b class="h">👉 What to do with this answer</b><ol><li>Read it. If something is interesting, <b>highlight</b> that part with your mouse and click <b>📝 Save highlighted part</b>. Or save the whole answer.</li><li>Saved notes go to your <b>📝 Notes</b> (under the Evidence locker). The script writer uses them as leads. Real proof still has to be 📌 pinned from an actual filing.</li><li>If it says <b>nothing suspicious</b>, that\'s a finding too: this angle is clean. Try another one, or make it a "Built Different" video.</li></ol><div class="ff-row" style="margin-top:8px"><button class="ff-btn sm" data-nsel>📝 Save highlighted part</button><button class="ff-btn ghost sm" data-nall>📝 Save whole answer</button><span class="ff-sub" style="margin:0" data-nmsg></span></div>';
    box.appendChild(bar);
    function add(txt) { c.notes = c.notes || []; c.notes.push({ text: txt.slice(0, 4000), from: from.replace(/^[^\w]+/, "").trim(), at: new Date().toLocaleDateString() }); save(); bar.querySelector("[data-nmsg]").innerHTML = "✅ Saved. You have <b>" + c.notes.length + "</b> notes (see 📝 Notes on the Case Board)."; var n = document.getElementById("ffNotes"); if (n) n.innerHTML = notesHtml(c); }
    bar.querySelector("[data-nsel]").onclick = function () { var sel = String(window.getSelection() || "").trim(); if (sel.length < 10) { bar.querySelector("[data-nmsg]").textContent = "👆 First drag your mouse over the part you want, then click again."; return; } add(sel); window.getSelection().removeAllRanges(); };
    bar.querySelector("[data-nall]").onclick = function () { add(t); };
  }
  function notesHtml(c) { return (c.notes || []).length ? c.notes.map(function (n, i) { return '<div class="ff-note"><b>' + esc(n.from) + '</b> · ' + esc(n.at) + ' · <a href="#" data-ndel="' + i + '">remove</a>\n' + esc(n.text.slice(0, 700)) + (n.text.length > 700 ? "…" : "") + '</div>'; }).join("") : '<p class="ff-sub">No notes yet. Under any 🤖 AI answer, click 📝 Save.</p>'; }

  /* ---------- red-flag words to highlight in filings ---------- */
  var FLAGS = [
    ["🔥", "Going concern", /substantial doubt|going concern/gi],
    ["🔥", "Restatement", /restate(?:d|ment)|should no longer be relied upon|non-reliance/gi],
    ["🔥", "Material weakness", /material weakness(?:es)?/gi],
    ["🔥", "Investigation", /subpoena|wells notice|grand jury|department of justice|SEC investigation|formal order of investigation|whistleblower/gi],
    ["⚠️", "Auditor change", /dismissed .{0,40}(?:auditor|accounting firm)|resigned as .{0,30}(?:auditor|accounting firm)|change in (?:our )?(?:independent )?(?:registered public )?accounting firm/gi],
    ["⚠️", "Related party", /related[- ]part(?:y|ies)|controlled by (?:our|the) (?:chief|ceo|chairman|founder)|entity (?:owned|controlled) by/gi],
    ["🔥", "Misconduct / fired", /for cause|undisclosed (?:personal )?relationship|violat\w* (?:certain |the )?(?:company |code of )?(?:polic\w+|conduct)|independent review|internal investigation|misconduct|forfeit\w* (?:his|her|their) (?:outstanding )?equity/gi],
    ["⚠️", "Exec departure", /resign(?:ed|ation)|terminated .{0,60}(?:chief|officer|ceo|president)|separation agreement|stepp(?:ed|ing) down/gi],
    ["⚠️", "Dilution", /at-the-market|ATM (?:program|offering)|equity line|convertible notes?|warrants? to purchase|reverse (?:stock )?split/gi],
    ["⚠️", "Customer concentration", /accounted for (?:approximately )?\d{2}% of (?:our )?(?:total )?(?:net )?revenue|one customer|largest customer/gi],
    ["⚠️", "Revenue tricks", /bill-and-hold|channel stuffing|side agreement|factoring|change in (?:our )?revenue recognition|unbilled receivables?/gi],
    ["⚠️", "Debt trouble", /covenant (?:violation|breach|waiver)|event of default|forbearance|cross-default/gi],
    ["⚠️", "Delisting", /delist|deficiency (?:letter|notice)|minimum bid price/gi],
    ["💡", "Lawsuits", /class action|securities litigation|derivative (?:lawsuit|complaint)/gi]
  ];
  var F4CODE = { P: "Bought on the market 🟢", S: "Sold on the market 🔴", A: "Granted (award)", M: "Exercised options", F: "Shares withheld for taxes", G: "Gift", D: "Sold back to company", C: "Converted", X: "Exercised (in the money)", J: "Other", W: "Inherited", I: "Discretionary" };
  function formFlag(f) {
    var it = String(f.items || ""), F = f.form;
    if (/4\.02/.test(it)) return ["🔥", "Restatement (8-K 4.02): old numbers can't be trusted"];
    if (/4\.01/.test(it)) return ["🔥", "Auditor change (8-K 4.01)"];
    if (/1\.03/.test(it)) return ["🔥", "Bankruptcy (8-K 1.03)"];
    if (/3\.01/.test(it)) return ["⚠️", "Delisting / listing-rule notice (8-K 3.01)"];
    if (/5\.02/.test(it)) return ["⚠️", "Executive or director change (8-K 5.02)"];
    if (/^NT /.test(F)) return ["🔥", "Late filing (" + F + ")"];
    if (/\/A$/.test(F) && /10-[KQ]/.test(F)) return ["⚠️", "Amended report (" + F + ")"];
    if (/^(S-1|S-3|424B|F-1|F-3)/.test(F)) return ["⚠️", "Share sale / dilution (" + F + ")"];
    if (/13D/.test(F)) return ["💡", "Activist or big holder (13D)"];
    if (F === "DEF 14A") return ["💡", "Proxy: pay, board, related deals"];
    if (/^(10-K|20-F|10-Q)$/.test(F)) return ["📘", "Financial report"];
    if (F === "4") return ["👤", "Insider trade (Form 4)"];
    return null;
  }

  /* ---------- CSS ---------- */
  var CSS = '#ffv{max-width:none!important;width:100%!important;box-sizing:border-box;padding-left:28px;padding-right:28px}@media(max-width:700px){#ffv{padding-left:12px;padding-right:12px}}' +
    '.ff{font-family:"Instrument Sans",system-ui,sans-serif;color:var(--ink);--g:#16a34a;--r:#dc2626;--y:#d97706;--p:#e11d48}.ff *{box-sizing:border-box}.ff label{display:inline;margin:0;font:inherit;color:inherit;text-transform:none;letter-spacing:0}.ff input[type=checkbox]{width:auto;height:auto;margin:0}' +
    '.ff input[type=text],.ff input[type=number],.ff input[type=date],.ff textarea,.ff select{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:500 .92rem "Instrument Sans",sans-serif;margin:0}.ff textarea{min-height:90px;resize:vertical}' +
    '.ff-hero{position:relative;overflow:hidden;padding:24px 28px;border-radius:26px;margin:6px 0 14px;color:#f5f5f4;background:radial-gradient(700px 260px at 0% 0%,rgba(225,29,72,.35),transparent),radial-gradient(600px 260px at 100% 100%,rgba(234,179,8,.22),transparent),#0c0a09;display:flex;gap:20px;align-items:center;flex-wrap:wrap;border:1px solid #292524}' +
    '.ff-hero h1{margin:0;font:900 2.1rem "Instrument Sans",sans-serif;letter-spacing:-.02em}.ff-hero h1 span{color:#fb7185}.ff-hero p{margin:6px 0 0;color:#d6d3d1;max-width:72ch}.ff-stamp{font:900 .8rem ui-monospace,monospace;letter-spacing:.2em;border:3px solid #fb7185;color:#fb7185;padding:6px 12px;border-radius:8px;transform:rotate(-6deg)}' +
    '.ff-search{display:flex;gap:8px;margin-left:auto;min-width:320px;flex:1;max-width:560px;position:relative}.ff-search input{background:#1c1917!important;color:#fff!important;border-color:#44403c!important}.ff-hits{position:absolute;top:46px;left:0;right:0;background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:12px;z-index:20;box-shadow:0 20px 40px rgba(0,0,0,.3);overflow:hidden}.ff-hits div{padding:10px 14px;cursor:pointer;border-bottom:1px solid var(--line)}.ff-hits div:hover{background:var(--bg)}' +
    '.ff-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px;position:sticky;top:0;z-index:5;padding:8px 0;background:var(--bg)}.ff-tabs button{border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:10px 15px;border-radius:12px;font:700 .88rem "Instrument Sans",sans-serif;cursor:pointer}.ff-tabs button.on{background:#0c0a09;color:#fff;border-color:#0c0a09}' +
    '.ff-card{background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:18px 20px;margin:0 0 14px}.ff-card h2{margin:0 0 6px;font:800 1.2rem sans-serif}.ff-card h3{margin:12px 0 6px;font:800 1rem sans-serif}.ff-sub{color:var(--mute);margin:0 0 10px;font-size:.9rem;line-height:1.55}.ff-grid{display:grid;gap:14px}.ff-g2{grid-template-columns:repeat(auto-fit,minmax(420px,1fr))}.ff-g3{grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}.ff-g4{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}.ff-split{display:grid;grid-template-columns:minmax(340px,1fr) 2fr;gap:14px}@media(max-width:1000px){.ff-split{grid-template-columns:1fr}}' +
    '.ff-btn{display:inline-flex;align-items:center;gap:7px;border:0;border-radius:12px;padding:10px 16px;font:800 .88rem "Instrument Sans",sans-serif;cursor:pointer;background:var(--ink);color:var(--panel)}.ff-btn:disabled{opacity:.5}.ff-btn.red{background:linear-gradient(90deg,#e11d48,#f97316);color:#fff}.ff-btn.ghost{background:none;color:var(--ink);border:1px solid var(--line)}.ff-btn.sm{padding:6px 11px;font-size:.78rem}.ff-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
    '.ff-tl{max-height:640px;overflow:auto;border:1px solid var(--line);border-radius:14px}.ff-f{display:grid;grid-template-columns:86px 70px 1fr;gap:8px;padding:9px 12px;border-bottom:1px solid var(--line);cursor:pointer;font-size:.84rem;align-items:center}.ff-f:hover{background:var(--bg)}.ff-f.on{background:color-mix(in srgb,#e11d48 10%,var(--panel))}.ff-f b{font-family:ui-monospace,monospace}.ff-f small{color:var(--mute)}' +
    '.ff-chips{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}.ff-chips button{border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:99px;padding:5px 11px;font:700 .78rem sans-serif;cursor:pointer}.ff-chips button.on{background:#0c0a09;color:#fff}' +
    '.ff-read{white-space:pre-wrap;font:450 .86rem/1.6 Georgia,serif;max-height:640px;overflow:auto;padding:16px;border:1px solid var(--line);border-radius:14px;background:var(--bg)}.ff-read mark{background:#fde047;color:#111;border-radius:3px;padding:0 2px}.ff-read mark.hot{background:#fda4af}.ff-read mark.cur{outline:3px solid #e11d48}' +
    '.ff-ev{padding:10px 12px;border-left:4px solid #e11d48;background:var(--bg);border-radius:0 12px 12px 0;margin:8px 0;font-size:.86rem}.ff-ev q{font-family:Georgia,serif}.ff-ev small{display:block;color:var(--mute);margin-top:4px}' +
    '.ff-gauge{padding:16px;border-radius:16px;border:1px solid var(--line);background:var(--bg)}.ff-gauge b{display:block;font:900 1.9rem sans-serif}.ff-gauge .lab{font:800 .74rem sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--mute)}.ff-gauge .v{display:inline-block;margin-top:6px;padding:3px 9px;border-radius:99px;font:800 .76rem sans-serif}.v.bad{background:#fee2e2;color:#991b1b}.v.mid{background:#fef3c7;color:#92400e}.v.good{background:#dcfce7;color:#166534}' +
    '.ff-table{width:100%;border-collapse:collapse;font-size:.84rem}.ff-table th,.ff-table td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left}.ff-table th{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--mute)}.ff-table td.n{text-align:right;font-variant-numeric:tabular-nums}' +
    '.ff-out{padding:14px 16px;border-radius:14px;background:var(--bg);border:1px solid var(--line);font-size:.9rem;line-height:1.6}.ff-src{display:inline-block;padding:0 6px;border-radius:6px;background:#e11d48;color:#fff;font:800 .7rem sans-serif}.ff-spin{display:inline-block;width:14px;height:14px;border:3px solid var(--line);border-top-color:#e11d48;border-radius:50%;animation:ffs 1s linear infinite;vertical-align:-2px}@keyframes ffs{to{transform:rotate(360deg)}}' +
    '.ff-scene{display:grid;grid-template-columns:70px 1fr;gap:12px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--bg);margin:0 0 8px}.ff-scene .t{font:800 .8rem ui-monospace,monospace;color:#e11d48}.ff-scene .ty{font-size:26px}' +
    '.ff-warn{padding:12px 14px;border-radius:12px;background:color-mix(in srgb,var(--y) 14%,var(--panel));border:1px solid color-mix(in srgb,var(--y) 50%,transparent);font-size:.9rem;line-height:1.5;margin:0 0 12px}.ff-risky{background:#fecaca;color:#7f1d1d;border-radius:4px;padding:0 3px}' +
    '.ff-chk{display:flex;gap:12px;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:var(--bg);margin:0 0 8px;align-items:flex-start}.ff-chk input{transform:scale(1.3);margin-top:3px!important}.ff-chk.done{opacity:.6}' +
    '.ff-empty{text-align:center;padding:50px 20px;color:var(--mute)}.ff-empty b{display:block;font-size:3rem}.ff-graph{width:100%;height:auto;display:block;background:var(--bg);border-radius:14px;border:1px solid var(--line)}.ff-graph text{font:700 11px sans-serif;fill:currentColor}' +
    '.ff .ff-chips button.on,.ff .ff-tabs button.on{background:linear-gradient(90deg,#e11d48,#f97316)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 0 0 3px rgba(225,29,72,.35)}.ff .ff-chips button.on::before{content:"✓ "}.ff .ff-chips button:not(.on){opacity:.75}' +
    '.ff-help{border:2px dashed #f59e0b;background:color-mix(in srgb,#f59e0b 10%,var(--panel));border-radius:16px;padding:12px 16px;margin:0 0 14px}.ff-help b.h{display:block;margin-bottom:6px}.ff-help ol{margin:0;padding-left:22px;line-height:1.75}' +
    '.ff-saved{margin-top:8px;padding:10px 14px;border-radius:12px;background:#dcfce7;color:#14532d;font-weight:800}.ff-pulse{animation:ffp 1.2s ease 2}@keyframes ffp{50%{box-shadow:0 0 0 6px rgba(34,197,94,.6);background:#22c55e;color:#fff}}.ff-note{padding:10px 12px;border-left:4px solid #f59e0b;background:var(--bg);border-radius:0 12px 12px 0;margin:8px 0;font-size:.86rem;white-space:pre-wrap}' +
    '.ff-stage:fullscreen{background:#000;padding:18px;display:flex;flex-direction:column;justify-content:center;overflow:auto}.ff-stage:fullscreen canvas{width:auto!important;max-width:100%!important;max-height:calc(100vh - 150px);margin:0 auto}.ff-stage:fullscreen .ff-player{background:#111;color:#fff}.ff-lab{display:block!important;font:800 .74rem sans-serif!important;color:var(--mute)!important;margin:0 0 3px!important;text-transform:uppercase!important;letter-spacing:.04em!important}.ff-grip{font-size:22px;cursor:grab;color:var(--mute)}.ff-row-ed{grid-template-columns:90px 1fr!important}.ff-drop{outline:3px dashed #e11d48}' +
    '.ff-player{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px;padding:8px;border-radius:12px;background:var(--bg);border:1px solid var(--line)}' +
    '.ff-toasts{position:fixed;right:18px;bottom:18px;z-index:10000;display:grid;gap:8px}.ff-toast{background:#0c0a09;color:#fff;padding:11px 16px;border-radius:12px;font:800 .86rem sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}';

  /* ---------- shell ---------- */
  var TABS = [["start", "🎓 Start Here"], ["morning", "🌅 Morning"], ["case", "🗂️ Case Board"], ["flags", "🚩 Red Flags"], ["web", "🕸️ Insiders & Connections"], ["script", "🎬 Script Studio"], ["board", "🎞️ Storyboard"], ["make", "🎥 Make Video"], ["pub", "✅ Publish"], ["track", "📈 Track Record"], ["play", "📚 Playbook"]];
  function mount(el) {
    host = el;
    if (!document.getElementById("ff-css")) { var st = document.createElement("style"); st.id = "ff-css"; st.textContent = CSS; document.head.appendChild(st); }
    if (window.StockPrefs && window.StockPrefs.ready && window.StockPrefs.ready() && !mount.pulled) { mount.pulled = 1; window.StockPrefs.get("filingfiles").then(function (r) { if (r && r.ts > (S.ts || 0)) { S = Object.assign(blank(), r); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} paint(); } }); }
    if (!ready) ready = api("status").then(function (r) { MEM.status = r; return r; });
    paint();
  }
  function paint() {
    if (!host) return; var c = C();
    host.innerHTML = '<div class="ff"><div class="ff-hero"><div class="ff-stamp">CASE FILE</div><div style="min-width:240px"><h1>Filing <span>Files</span></h1><p>Read the filings like a forensic analyst, connect the dots, and turn each case into a video people can\'t stop watching.</p></div>' +
      '<div class="ff-search"><input type="text" id="ffQ" placeholder="Ticker or company (e.g. NVDA, Tesla)…" autocomplete="off"><button class="ff-btn red" id="ffGo">Open case</button><div class="ff-hits" id="ffHits" style="display:none"></div></div></div>' +
      (S.recent.length ? '<div class="ff-chips">' + S.recent.slice(0, 10).map(function (r) { return '<button data-open="' + r.cik + '" class="' + (r.cik === S.cur ? "on" : "") + '">📁 ' + esc(r.ticker || r.name) + '</button>'; }).join("") + '</div>' : '') +
      '<div class="ff-tabs">' + TABS.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? "on" : "") + '">' + t[1] + '</button>'; }).join("") + (c ? '<span class="ff-sub" style="margin:0 0 0 auto;align-self:center">Case: <b>' + esc(c.ticker || "") + '</b> ' + esc(c.name) + ' · <b id="ffEvCount">' + (c.ev || []).length + '</b> pieces of evidence</span>' : '') + '</div><div id="ffBody"></div></div>';
    $$("[data-tab]").forEach(function (b) { b.onclick = function () { S.tab = b.getAttribute("data-tab"); save(); paint(); }; });
    $$("[data-open]").forEach(function (b) { b.onclick = function () { openCase(b.getAttribute("data-open")); }; });
    var q = $("#ffQ"), hits = $("#ffHits"), tm;
    function look(go) { var v = q.value.trim(); if (!v) return; api("lookup", { q: v }).then(function (r) {
      if (r.error) { hits.style.display = "block"; hits.innerHTML = '<div>' + esc(r.error) + '</div>'; return; }
      if (go && r.hits[0] && r.hits[0].ticker === v.toUpperCase()) return pick(r.hits[0]);
      hits.style.display = "block"; hits.innerHTML = r.hits.length ? r.hits.map(function (h, i) { return '<div data-h="' + i + '"><b>' + esc(h.ticker) + '</b> · ' + esc(h.name) + '</div>'; }).join("") : '<div>No match. Try the ticker.</div>';
      hits.querySelectorAll("[data-h]").forEach(function (d) { d.onclick = function () { pick(r.hits[+d.getAttribute("data-h")]); }; });
    }); }
    function pick(h) { hits.style.display = "none"; var k = String(h.cik); if (!S.cases[k]) S.cases[k] = { cik: k, ticker: h.ticker, name: h.name, ev: [], links: [], chk: {} }; S.recent = [{ cik: k, ticker: h.ticker, name: h.name }].concat(S.recent.filter(function (r) { return r.cik !== k; })).slice(0, 12); openCase(k); }
    q.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { look(false); }, 350); };
    q.onkeydown = function (e) { if (e.key === "Enter") look(true); };
    $("#ffGo").onclick = function () { look(true); };
    var body = $("#ffBody");
    MEM.help = HELP[S.tab];
    ({ start: pStart, morning: pMorning, make: pMake, case: pCase, flags: pFlags, web: pWeb, script: pScript, board: pBoard, pub: pPub, track: pTrack, play: pPlay }[S.tab] || pCase)(body);
    if (MEM.help && C()) body.insertAdjacentHTML("afterbegin", '<div class="ff-help"><b class="h">📍 What to do on this page</b><ol style="list-style:none;padding-left:0">' + MEM.help.map(function (h) { return '<li>' + h + '</li>'; }).join("") + '</ol></div>');
  }
  var HELP = {
    case: ["1. Click <b>🕵️ Auto-investigate</b> (top right) and read what it finds.", "2. In the <b>Filing timeline</b> (left), click a filing. It opens on the right. Start with 🔥 ones.", "3. Highlight important sentences (see the yellow \"What to highlight\" box) and click <b>📌 Add selection to evidence</b>. Aim for 5–10.", "4. Then go to <b>🚩 Red Flags</b>."],
    flags: ["1. Look at the 4 colored scores. Red = worth digging, green = healthy.", "2. Click <b>🤖 Explain these numbers</b> for plain English.", "3. Click <b>📌 Add scorecard to evidence</b> so the video can show the scores.", "4. Then go to <b>🕸️ Insiders & Connections</b>."],
    web: ["1. Click <b>Load insider trades</b>. Look for code <b>S</b> (sold) or <b>P</b> (bought). Click 📌 on any big ones.", "2. Click <b>Map the connections</b>. A 🔴 ring means 2+ insiders share another company, which is worth a look.", "3. Click <b>🤖 Connect the dots</b> and read the answer. Save anything interesting with <b>📝 Save</b> under the answer.", "4. Nothing suspicious? That's normal for big companies. Move on to <b>🎬 Script Studio</b>."],
    script: ["1. Pick a <b>Format</b> and a <b>Length</b> (the selected one turns orange ✓).", "2. Click <b>✍️ Write the script</b> and wait 1–2 minutes.", "3. Read it. Fix anything the 🛡️ Legal check marks red.", "4. Click <b>📋 Copy voice-only script</b> for your voiceover, then go to <b>🎞️ Storyboard</b>."],
    board: ["1. Click <b>🎬 Build storyboard from script</b> and wait until it says ready.", "2. Optional: <b>Cut 5 Shorts</b> and <b>Generate titles + thumbnails</b>.", "3. Then go to <b>🎥 Make Video</b>."],
    make: ["1. Click <b>Choose voiceover file</b> and pick your MP3 (optional for a test).", "2. Pick the size, music and scenes. The selected option turns orange ✓.", "3. Click <b>▶ Preview</b>. If you like it, click <b>⬇ Export video</b> and keep the tab open until it finishes.", "4. Then go to <b>✅ Publish</b>."],
    pub: ["1. Tick every box honestly.", "2. Copy the right-of-reply email and send it from your Filing Files Gmail.", "3. Copy the description for YouTube."]
  };
  function openCase(cik) { S.cur = String(cik); if (S.tab === "play" || S.tab === "track" || S.tab === "start" || S.tab === "morning") S.tab = "case"; save(); paint(); }
  function needCase(el) { if (C()) return false; el.innerHTML = '<div class="ff-card ff-empty"><b>🗂️</b><h2>Open a case first</h2><p>Type a ticker in the search box at the top (try a company you already suspect, or one you think is great).</p></div>' + setupBox(); return true; }
  function setupBox() {
    var st = MEM.status; if (!st || st.ready !== false) return "";
    return '<div class="ff-card"><h2>🔧 One-time setup: tell the SEC who you are</h2><div class="ff-warn">' + esc(st.error || "") + '</div><p class="ff-sub">The SEC requires every program that reads its filings to include a contact email. Use your research Gmail, not your personal one.</p><ol style="line-height:1.9;margin:0;padding-left:20px">' +
      '<li>Click <a href="https://vercel.com/dashboard" target="_blank" rel="noopener"><b>https://vercel.com/dashboard</b></a> and click your <b>Revatour</b> project.</li><li>Click <b>Settings</b> at the top, then <b>Environment Variables</b> on the left.</li><li>In <b>Key</b>, type <code>SEC_CONTACT</code>. In <b>Value</b>, type <code>filingfiles.research@gmail.com</code>. Click <b>Save</b>.</li><li>Click <b>Deployments</b> at the top → the <b>⋯</b> on the top row → <b>Redeploy</b> → <b>Redeploy</b>. Wait until it says <b>Ready</b>.</li><li>Come back here and click the browser\'s refresh button (the circular arrow at the top left).</li></ol></div>';
  }
  function loadList(c) {
    if (MEM["l" + c.cik]) return Promise.resolve(MEM["l" + c.cik]);
    return api("list", { cik: c.cik }).then(function (r) { if (!r.error) { MEM["l" + c.cik] = r; c.name = r.company.name || c.name; c.co = r.company; } return r; });
  }
  function loadFacts(c) { if (MEM["f" + c.cik]) return Promise.resolve(MEM["f" + c.cik]); return api("facts", { cik: c.cik }).then(function (r) { if (!r.error) MEM["f" + c.cik] = r; return r; }); }
  function addEv(c, text, src, note) { c.ev = c.ev || []; c.ev.push({ id: Date.now(), text: String(text).trim().slice(0, 1500), src: src, note: note || "" }); save(); toast("📌 Saved as S" + c.ev.length + " in the evidence locker"); var k = document.getElementById("ffEvCount"); if (k) { k.textContent = c.ev.length; k.classList.remove("ff-pulse"); void k.offsetWidth; k.classList.add("ff-pulse"); } }
  function evList(c) { return (c.ev || []).map(function (e, i) { return "[S" + (i + 1) + "] " + (e.src && e.src.label || "") + " " + (e.src && e.src.url || "") + "\n\"" + e.text + "\"" + (e.note ? "\nMy note: " + e.note : ""); }).join("\n\n"); }

  /* ================= CASE BOARD ================= */
  function pCase(el) {
    if (C() && C().kind === "morning") { var lastCo = S.recent.filter(function (r) { return !/^m-/.test(r.cik); })[0]; el.innerHTML = '<div class="ff-card ff-empty"><b>🌅</b><h2>You\'re on your Morning Watchlist video</h2><p>That\'s not a single company, so it has no filings or evidence locker. Open a company to investigate: type a ticker in the search box at the top' + (lastCo ? ', or go back to <b>' + esc(lastCo.ticker || lastCo.name) + '</b>.</p><button class="ff-btn red" data-open="' + lastCo.cik + '">Open ' + esc(lastCo.ticker || lastCo.name) + '</button>' : '.</p>') + '</div>'; $$("[data-open]").forEach(function (b) { b.onclick = function () { openCase(b.getAttribute("data-open")); }; }); return; }
    if (needCase(el)) { if (ready && !MEM.status) ready.then(function () { if (!C()) paint(); }); return; }
    var c = C();
    el.innerHTML = setupBox() + '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><div><h2 style="margin:0">' + esc(c.name) + ' <span class="ff-sub">' + esc(c.ticker || "") + ' · CIK ' + c.cik + '</span></h2><div class="ff-sub" id="ffCo" style="margin:4px 0 0">Loading the company\'s filings from the SEC…</div></div>' +
      '<div class="ff-row"><a class="ff-btn ghost sm" target="_blank" rel="noopener" href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=' + c.cik + '&type=&dateb=&owner=include&count=40">Open on SEC.gov ↗</a><button class="ff-btn red sm" id="ffAuto">🕵️ Auto-investigate</button></div></div><div class="ff-out" id="ffAutoOut" style="display:none;margin-top:12px"></div></div>' +
      '<div class="ff-split"><div class="ff-card"><h2>🧾 Filing timeline</h2><div class="ff-chips" id="ffFil"></div><div class="ff-tl" id="ffTl"><div class="ff-empty"><span class="ff-spin"></span></div></div></div>' +
      '<div><div class="ff-card"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0" id="ffDocT">📄 Pick a filing on the left</h2><div class="ff-row" id="ffDocBtns"></div></div><div id="ffPinMsg" style="display:none"></div><div class="ff-help" id="ffHL" style="display:none;margin-top:10px"><b class="h">🖍️ What to highlight (pick sentences that would make a viewer say "wait, what?")</b><ol><li>Someone important <b>leaving, fired, or resigning</b> (and why).</li><li>The company <b>admitting a problem</b>: weakness, investigation, lawsuit, restatement, "substantial doubt".</li><li><b>Money numbers</b>: big losses, debt, cash running low, a big customer %.</li><li>Deals with <b>insiders or their family/companies</b> ("related party").</li><li>Good news too, for great companies: record cash, buybacks, insiders <b>buying</b>.</li></ol><p class="ff-sub" style="margin:6px 0 0">How: click and hold at the start of the sentence, drag to the end (it turns blue), let go. A red <b>📌 Save this to evidence</b> button pops up right there: click it. Aim for 5–10 per video.</p></div><div class="ff-chips" id="ffFlagChips" style="margin-top:10px"></div><div class="ff-read" id="ffRead">Click any filing to read it here. Red-flag words light up automatically. <b>Highlight any sentence with your mouse, then click 📌 Add selection to evidence.</b></div><div class="ff-out" id="ffDocAI" style="display:none;margin-top:10px"></div></div>' +
      '<div class="ff-card"><h2>📌 Evidence locker <span class="ff-sub">(' + (c.ev || []).length + ')</span></h2><p class="ff-sub">Every claim in your video must point to one of these. The script cites them as S1, S2…</p><div id="ffEv">' + evHtml(c) + '</div></div><div class="ff-card"><h2>📝 Notes (leads, not proof)</h2><p class="ff-sub">Saved from AI answers. The script writer uses these as leads only. It never quotes them as facts.</p><div id="ffNotes">' + notesHtml(c) + '</div></div></div></div>';
    bindEv(el, c);
    el.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-ndel]"); if (!a) return; e.preventDefault(); c.notes.splice(+a.getAttribute("data-ndel"), 1); save(); $("#ffNotes").innerHTML = notesHtml(c); });
    loadList(c).then(function (r) {
      if (r.error) { $("#ffCo").textContent = r.error; $("#ffTl").innerHTML = '<div class="ff-empty">' + esc(r.error) + '</div>'; if (MEM.status && MEM.status.ready === false) paint(); return; }
      var co = r.company; $("#ffCo").innerHTML = [co.sicDesc, co.city, co.state ? "Incorporated in " + co.state : "", co.exchanges && co.exchanges.join("/"), co.formerNames.length ? "⚠️ Former names: " + co.formerNames.join("; ") : ""].filter(Boolean).map(esc).join(" · ");
      var FIL = [["all", "All"], ["flag", "🚩 Red flags only"], ["fin", "📘 10-K / 10-Q"], ["8k", "8-K"], ["ins", "👤 Form 4"], ["dil", "Dilution"], ["proxy", "Proxy"]], cur = MEM.fil || "flag";
      function show() {
        $("#ffFil").innerHTML = FIL.map(function (f) { return '<button data-fl="' + f[0] + '" class="' + (cur === f[0] ? "on" : "") + '">' + f[1] + '</button>'; }).join("");
        $$("#ffFil [data-fl]").forEach(function (b) { b.onclick = function () { cur = MEM.fil = b.getAttribute("data-fl"); show(); }; });
        var L = r.filings.filter(function (f) { var fl = formFlag(f); return cur === "all" || (cur === "flag" && fl && /🔥|⚠️|💡/.test(fl[0])) || (cur === "fin" && /^(10-K|10-Q|20-F)/.test(f.form)) || (cur === "8k" && /^8-K/.test(f.form)) || (cur === "ins" && f.form === "4") || (cur === "dil" && /^(S-1|S-3|424B|F-1|F-3)/.test(f.form)) || (cur === "proxy" && /14A/.test(f.form)); });
        $("#ffTl").innerHTML = L.length ? L.slice(0, 300).map(function (f) { var fl = formFlag(f), i = r.filings.indexOf(f); return '<div class="ff-f" data-i="' + i + '"><span>' + f.date + '</span><b>' + esc(f.form) + '</b><span>' + (fl ? fl[0] + " " + esc(fl[1]) : esc(f.desc || "")) + (f.items ? ' <small>items ' + esc(f.items) + '</small>' : '') + '</span></div>'; }).join("") : '<div class="ff-empty">Nothing in this filter. That can be good news.</div>';
        $$("#ffTl .ff-f").forEach(function (d) { d.onclick = function () { $$("#ffTl .ff-f").forEach(function (x) { x.classList.remove("on"); }); d.classList.add("on"); readDoc(c, r.filings[+d.getAttribute("data-i")]); }; });
      }
      show(); save();
    });
    $("#ffAuto").onclick = function () { autoInvestigate(c); };
  }
  function evHtml(c) { return (c.ev || []).length ? c.ev.map(function (e, i) { return '<div class="ff-ev"><span class="ff-src">S' + (i + 1) + '</span> <q>' + esc(e.text.slice(0, 400)) + (e.text.length > 400 ? "…" : "") + '</q><small>' + (e.src && e.src.url ? '<a href="' + esc(e.src.url) + '" target="_blank" rel="noopener">' + esc(e.src.label || "source") + ' ↗</a>' : esc(e.src && e.src.label || "")) + (e.note ? ' · 📝 ' + esc(e.note) : '') + ' · <a href="#" data-del="' + i + '">remove</a></small></div>'; }).join("") : '<p class="ff-sub">Empty. Highlight text in a filing and click 📌, or use 🕵️ Auto-investigate.</p>'; }
  function bindEv(el, c) { el.querySelectorAll("[data-del]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); c.ev.splice(+a.getAttribute("data-del"), 1); save(); paint(); }; }); }
  function readDoc(c, f) {
    var box = $("#ffRead"), url = secUrl(c.cik, f); MEM.doc = { f: f, url: url, text: "" };
    $("#ffDocT").innerHTML = '📄 ' + esc(f.form) + ' · ' + f.date;
    $("#ffDocBtns").innerHTML = '<a class="ff-btn ghost sm" href="' + url + '" target="_blank" rel="noopener">Original ↗</a><input type="text" id="ffPinNote" placeholder="Why it matters (optional)" style="width:210px;padding:7px 10px"><button class="ff-btn sm" id="ffPin">📌 Add selection to evidence</button><button class="ff-btn red sm" id="ffDig">🤖 Dig into this filing</button>';
    var help = $("#ffHL"); if (help) help.style.display = "block"; var pm = $("#ffPinMsg"); if (pm) pm.style.display = "none";
    box.innerHTML = '<span class="ff-spin"></span> Pulling it from the SEC…'; $("#ffFlagChips").innerHTML = ""; $("#ffDocAI").style.display = "none";
    var p = f.form === "4" ? api("f4", { cik: c.cik, acc: f.acc, doc: f.doc }).then(function (r) { if (r.error) return r; return { text: f4Text(r), url: r.url, f4: r }; }) : api("doc", { cik: c.cik, acc: f.acc, doc: f.doc });
    p.then(function (r) {
      if (r.error) { box.textContent = r.error; return; }
      MEM.doc.text = r.text;
      var counts = FLAGS.map(function (F) { var m = r.text.match(F[2]); return m ? m.length : 0; });
      $("#ffFlagChips").innerHTML = FLAGS.map(function (F, i) { return counts[i] ? '<button data-jf="' + i + '">' + F[0] + ' ' + F[1] + ' · ' + counts[i] + '</button>' : ''; }).join("") || '<span class="ff-sub">No red-flag words found in this one.</span>';
      var html = esc(r.text.slice(0, 250000)); FLAGS.forEach(function (F, i) { html = html.replace(new RegExp(F[2].source, "gi"), function (m) { return '<mark class="' + (F[0] === "🔥" ? "hot" : "") + '" data-k="' + i + '">' + m + '</mark>'; }); });
      box.innerHTML = html + (r.text.length > 250000 ? "\n\n…(long filing: showing the first part. Open the original for the rest.)" : ""); box.scrollTop = 0;
      var pos = {}; $$("#ffFlagChips [data-jf]").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-jf"), ms = box.querySelectorAll('mark[data-k="' + k + '"]'); if (!ms.length) return; pos[k] = ((pos[k] == null ? -1 : pos[k]) + 1) % ms.length; box.querySelectorAll("mark.cur").forEach(function (x) { x.classList.remove("cur"); }); var m = ms[pos[k]]; m.classList.add("cur"); box.scrollTop = m.offsetTop - box.offsetTop - 120; }; });
    });
    function inReader(sel) { try { var n = sel.anchorNode; return n && box.contains(n.nodeType === 1 ? n : n.parentNode); } catch (e) { return false; } }
    function pinText(t) {
      var fb = $("#ffPinMsg"); t = String(t || "").trim(); hideFloat();
      if (t.length < 15) { fb.className = "ff-warn"; fb.style.display = "block"; fb.innerHTML = "👆 Nothing is highlighted yet. In the filing text, <b>click and hold</b> at the start of an important sentence, <b>drag</b> to the end so it turns blue, then let go. A red <b>📌 Save this</b> button pops up right there: click it."; return; }
      addEv(c, t, { label: f.form + " filed " + f.date, url: url }, ($("#ffPinNote").value || "").trim()); $("#ffPinNote").value = ""; MEM.lastSel = "";
      fb.className = "ff-saved"; fb.style.display = "block"; fb.innerHTML = "✅ Saved as <b>S" + c.ev.length + "</b>: \u201c" + esc(t.slice(0, 120)) + (t.length > 120 ? "…" : "") + "\u201d. You have <b>" + c.ev.length + "</b> pieces of evidence. Scroll down to the 📌 Evidence locker to see them all.";
      var b2 = $("#ffPin"); b2.textContent = "✅ Saved!"; setTimeout(function () { if (b2) b2.textContent = "📌 Add selection to evidence"; }, 2500);
      try { window.getSelection().removeAllRanges(); } catch (e) {} $("#ffEv").innerHTML = evHtml(c); bindEv(host, c); var lk = $("#ffEv").parentNode; lk.classList.remove("ff-pulse"); void lk.offsetWidth; lk.classList.add("ff-pulse");
    }
    function hideFloat() { var fl = document.getElementById("ffFloatPin"); if (fl) fl.remove(); }
    MEM.pinFn = pinText; MEM.inReader = inReader;
    if (!MEM.selHook) { MEM.selHook = 1; var onUp = function (ev) { if (ev && ev.target && ev.target.id === "ffFloatPin") return; setTimeout(function () { var rd = document.getElementById("ffRead"), fl0 = document.getElementById("ffFloatPin"); if (fl0) fl0.remove(); if (!rd || !MEM.inReader) return; var sel = window.getSelection(), t = String(sel || "").trim(); if (t.length < 15 || !sel.rangeCount) return; var n = sel.anchorNode; if (!n || !rd.contains(n.nodeType === 1 ? n : n.parentNode)) return; MEM.lastSel = t;
        var rc = sel.getRangeAt(0).getBoundingClientRect(), fl = document.createElement("button"); fl.id = "ffFloatPin"; fl.className = "ff-btn red sm"; fl.textContent = "📌 Save this to evidence";
        fl.style.cssText = "position:absolute;z-index:9999;left:" + (window.scrollX + Math.max(8, Math.min(window.innerWidth - 230, rc.left + rc.width / 2 - 110))) + "px;top:" + (window.scrollY + Math.max(8, rc.top - 46)) + "px;box-shadow:0 8px 24px rgba(0,0,0,.4);font-family:Instrument Sans,sans-serif;font-weight:800;border:0;border-radius:12px;padding:8px 14px;background:linear-gradient(90deg,#e11d48,#f97316);color:#fff;cursor:pointer";
        fl.onmousedown = function (e) { e.preventDefault(); }; fl.onclick = function () { fl.remove(); MEM.pinFn && MEM.pinFn(MEM.lastSel); }; document.body.appendChild(fl); }, 10); };
      document.addEventListener("mouseup", onUp); document.addEventListener("keyup", onUp); document.addEventListener("touchend", onUp); }
    $("#ffPin").onmousedown = function (e) { e.preventDefault(); };
    $("#ffPin").onclick = function () { var sel = window.getSelection(), t = String(sel || "").trim(); pinText(t.length >= 15 && inReader(sel) ? t : MEM.lastSel); };
    $("#ffDig").onclick = function () {
      var t = MEM.doc.text; if (!t) return toast("Wait for the filing to load.");
      var ctx = excerpt(t, 70000);
      aiInto($("#ffDocAI"), "You are a forensic accountant and investigative short-seller researcher (Hindenburg/Muddy Waters style) but strictly factual. Company: " + c.name + " (" + (c.ticker || "") + "). Filing: " + f.form + " filed " + f.date + ".\n\nRead the excerpts and report:\n## The 30-second version (plain English)\n## Findings (ranked, most important first). For each: a short title, why it matters, an EXACT quote from the filing in quotes, and a severity 🔥 serious / ⚠️ watch / 💡 context.\n## Good signs (be fair: anything that shows strength)\n## Dots to connect next (other filings, people or companies to check)\nNever say anyone committed a crime. Describe what the document says and why an investor would care. If nothing is suspicious, say so.\n\nFILING EXCERPTS:\n" + ctx);
    };
  }
  function f4Text(r) { return "FORM 4 · " + r.issuer + " · period " + r.period + "\n\nWHO: " + r.owners.map(function (o) { return o.name + " (" + [o.director && "Director", o.officer && (o.title || "Officer"), o.ten && "10% owner"].filter(Boolean).join(", ") + ")"; }).join("; ") + (r.plan10b51 ? "\n10b5-1 PLAN: yes (pre-planned trade)" : "") + "\n\nTRADES:\n" + r.tx.map(function (t) { return t.date + " · code " + t.code + " = " + (F4CODE[t.code] || "?") + " · " + (t.ad === "D" ? "-" : "+") + t.shares.toLocaleString() + " " + t.title + (t.price ? " @ $" + t.price : "") + " · owns " + t.after.toLocaleString() + " after" + (t.deriv ? " (derivative)" : ""); }).join("\n") + (r.footnotes.length ? "\n\nFOOTNOTES (read these, the truth hides here):\n" + r.footnotes.map(function (x) { return x.id + ": " + x.text; }).join("\n") : ""); }
  function excerpt(t, max) {
    if (t.length <= max) return t; var parts = [t.slice(0, 6000)], used = 6000, seen = {};
    FLAGS.forEach(function (F) { var re = new RegExp(F[2].source, "gi"), m, n = 0; while ((m = re.exec(t)) && n < 6 && used < max) { var a = Math.max(0, m.index - 700), b = Math.min(t.length, m.index + 900), k = Math.floor(a / 1500); if (seen[k]) continue; seen[k] = 1; parts.push("…" + t.slice(a, b) + "…"); used += b - a; n++; } });
    return parts.join("\n\n").slice(0, max);
  }
  function autoInvestigate(c) {
    var box = $("#ffAutoOut"); box.style.display = "block"; box.innerHTML = '<span class="ff-spin"></span> Step 1/3 · Pulling the filing list and financials…';
    Promise.all([loadList(c), loadFacts(c)]).then(function (rs) {
      var L = rs[0], F = rs[1]; if (L.error) { box.textContent = L.error; return; }
      var tenk = L.filings.filter(function (f) { return /^(10-K|20-F)$/.test(f.form); })[0];
      box.innerHTML = '<span class="ff-spin"></span> Step 2/3 · Reading the latest annual report' + (tenk ? " (" + tenk.date + ")" : "") + '…';
      return (tenk ? api("doc", { cik: c.cik, acc: tenk.acc, doc: tenk.doc }) : Promise.resolve({ text: "" })).then(function (d) {
        var sc = F && !F.error ? scores(F.years) : null, flags = L.filings.map(function (f) { var x = formFlag(f); return x && /🔥|⚠️/.test(x[0]) ? f.date + " " + f.form + ": " + x[1] : null; }).filter(Boolean).slice(0, 40);
        MEM.lastAuto = { sc: sc, flags: flags };
        box.innerHTML = '<span class="ff-spin"></span> Step 3/3 · Connecting the dots…';
        aiInto(box, "You are the lead investigator for a YouTube channel that does Hindenburg-level deep dives on public companies, strictly fact-based. Company: " + c.name + " (" + (c.ticker || "") + "), " + ((L.company && L.company.sicDesc) || "") + ". Former names: " + ((L.company && L.company.formerNames.join("; ")) || "none") + ".\n\nFILING RED-FLAG HISTORY (newest first):\n" + (flags.join("\n") || "none") + "\n\nFORENSIC SCORES:\n" + (sc ? scoreText(sc) : "not available") + "\n\nLATEST ANNUAL REPORT EXCERPTS (" + (tenk ? tenk.date : "none") + "):\n" + excerpt(d.text || "", 60000) + "\n\nWrite:\n## Verdict in one line (Red flag case / Mixed / Built Different) and a 1–10 'story strength' score for a video\n## The story (3–5 sentences a viewer would get hooked on)\n## Top findings with exact quotes and the filing they came from\n## What looks genuinely strong\n## Dots to connect next (people, related companies, auditors, filings to pull)\n## Video angle ideas (3 titles)\nNo accusations of crimes; say what the documents show and what questions they raise.");
        if (tenk) { c.lastTenK = { label: tenk.form + " filed " + tenk.date, url: secUrl(c.cik, tenk) }; save(); }
      });
    });
  }

  /* ================= RED FLAGS ================= */
  function div(a, b) { return a == null || b == null || !b ? null : a / b; }
  function scores(Y) {
    if (!Y || Y.length < 1) return null; var t = Y[Y.length - 1], p = Y[Y.length - 2] || {}, o = { year: t.y, prevYear: p.y, raw: t, prev: p, notes: [] };
    // Beneish M-score
    var gm = function (x) { return div((x.rev || 0) - (x.cogs || 0), x.rev); }, aq = function (x) { var v = div((x.ca || 0) + (x.ppe || 0), x.ta); return v == null ? null : 1 - v; };
    var V = { DSRI: div(div(t.ar, t.rev), div(p.ar, p.rev)), GMI: t.cogs != null && p.cogs != null ? div(gm(p), gm(t)) : null, AQI: div(aq(t), aq(p)), SGI: div(t.rev, p.rev), DEPI: div(div(p.dep, (p.dep || 0) + (p.ppe || 0)), div(t.dep, (t.dep || 0) + (t.ppe || 0))), SGAI: div(div(t.sga, t.rev), div(p.sga, p.rev)), LVGI: div(div((t.cl || 0) + (t.ltd || 0), t.ta), div((p.cl || 0) + (p.ltd || 0), p.ta)), TATA: div((t.ni || 0) - (t.cfo || 0), t.ta) };
    var have = 0; Object.keys(V).forEach(function (k) { if (V[k] != null && isFinite(V[k])) have++; else V[k] = k === "TATA" ? 0 : 1; });
    o.M = have >= 5 && p.y ? -4.84 + .92 * V.DSRI + .528 * V.GMI + .404 * V.AQI + .892 * V.SGI + .115 * V.DEPI - .172 * V.SGAI + 4.679 * V.TATA - .327 * V.LVGI : null; o.Mparts = V; o.Mhave = have;
    // Altman Z'' (works for non-manufacturers, uses book equity)
    o.Z = t.ta && t.tl ? 6.56 * div((t.ca || 0) - (t.cl || 0), t.ta) + 3.26 * div(t.re || 0, t.ta) + 6.72 * div(t.ebit || 0, t.ta) + 1.05 * div(t.eq || 0, t.tl) : null;
    // Piotroski F
    var f = [], roa = div(t.ni, t.ta), roaP = div(p.ni, p.ta);
    function pt(name, ok) { if (ok != null) f.push([name, !!ok]); }
    pt("Profitable (net income > 0)", t.ni != null ? t.ni > 0 : null); pt("Cash from operations > 0", t.cfo != null ? t.cfo > 0 : null);
    pt("Return on assets improved", roa != null && roaP != null ? roa > roaP : null); pt("Cash flow beats profit (quality earnings)", t.cfo != null && t.ni != null ? t.cfo > t.ni : null);
    pt("Less debt vs assets", t.ltd != null && p.ltd != null ? div(t.ltd, t.ta) <= div(p.ltd, p.ta) : null); pt("Better current ratio", t.ca && t.cl && p.ca && p.cl ? t.ca / t.cl > p.ca / p.cl : null);
    pt("No new shares issued", t.sh && p.sh ? t.sh <= p.sh * 1.01 : null); pt("Gross margin improved", t.cogs != null && p.cogs != null ? gm(t) > gm(p) : null); pt("Asset turnover improved", t.rev && p.rev ? t.rev / t.ta > p.rev / p.ta : null);
    o.F = f.filter(function (x) { return x[1]; }).length; o.Fof = f.length; o.Fparts = f;
    o.accruals = t.ni != null && t.cfo != null ? div(t.ni - t.cfo, ((t.ta || 0) + (p.ta || t.ta || 0)) / 2) : null;
    o.dso = t.ar && t.rev ? t.ar / t.rev * 365 : null; o.dsoP = p.ar && p.rev ? p.ar / p.rev * 365 : null;
    o.revG = div(t.rev, p.rev); o.invG = div(t.inv, p.inv); o.shG = div(t.sh, p.sh); o.sbc = div(t.sbc, t.rev);
    return o;
  }
  function verdict(kind, v) {
    if (v == null) return ["—", ""];
    if (kind === "M") return v > -1.78 ? ["Possible earnings manipulation zone", "bad"] : v > -2.22 ? ["Borderline", "mid"] : ["Unlikely manipulator", "good"];
    if (kind === "Z") return v < 1.1 ? ["Distress zone", "bad"] : v < 2.6 ? ["Grey zone", "mid"] : ["Safe zone", "good"];
    if (kind === "F") return v <= 3 ? ["Weak", "bad"] : v <= 6 ? ["Average", "mid"] : ["Strong", "good"];
    if (kind === "A") return v > .1 ? ["Profit not backed by cash", "bad"] : v > .05 ? ["Watch", "mid"] : ["Healthy", "good"];
  }
  function scoreText(s) { return "Beneish M-Score " + (s.M == null ? "n/a" : s.M.toFixed(2) + " (" + verdict("M", s.M)[0] + ", from " + s.Mhave + "/8 inputs)") + "; Altman Z'' " + (s.Z == null ? "n/a" : s.Z.toFixed(2) + " (" + verdict("Z", s.Z)[0] + ")") + "; Piotroski F " + s.F + "/" + s.Fof + "; Accruals " + pct(s.accruals) + "; Days to collect cash " + (s.dso ? s.dso.toFixed(0) : "n/a") + " vs " + (s.dsoP ? s.dsoP.toFixed(0) : "n/a") + " last year; Revenue growth " + pct(s.revG && s.revG - 1) + "; Inventory growth " + pct(s.invG && s.invG - 1) + "; Share count change " + pct(s.shG && s.shG - 1) + "; Stock pay as % of revenue " + pct(s.sbc) + " (fiscal " + s.year + ")."; }
  function pFlags(el) {
    if (needCase(el)) return; var c = C();
    el.innerHTML = '<div class="ff-card"><h2>🚩 Forensic scorecard: ' + esc(c.name) + '</h2><p class="ff-sub">The same math hedge funds and short sellers use, built from the company\'s own numbers filed with the SEC. A bad score is a reason to dig, not proof of anything.</p><div id="ffSc"><span class="ff-spin"></span> Crunching the numbers…</div></div><div class="ff-card"><h2>🧾 Red flags in the filing history</h2><div id="ffFh"><span class="ff-spin"></span></div></div>';
    loadFacts(c).then(function (F) {
      if (F.error) { $("#ffSc").textContent = F.error; return; }
      var s = scores(F.years); if (!s) { $("#ffSc").textContent = "Not enough reported numbers (common for foreign or very new companies)."; return; }
      c.sc = { M: s.M, Z: s.Z, F: s.F, Fof: s.Fof, year: s.year }; save();
      var g = function (lab, val, kind, txt, expl) { var v = verdict(kind, val); return '<div class="ff-gauge"><div class="lab">' + lab + '</div><b>' + txt + '</b><span class="v ' + v[1] + '">' + v[0] + '</span><p class="ff-sub" style="margin:8px 0 0">' + expl + '</p></div>'; };
      var Y = F.years, rows = [["Revenue", "rev"], ["Net income", "ni"], ["Cash from operations", "cfo"], ["Receivables (owed by customers)", "ar"], ["Inventory", "inv"], ["Total debt (long-term)", "ltd"], ["Cash", "cash"], ["Stock-based pay", "sbc"]];
      $("#ffSc").innerHTML = '<div class="ff-grid ff-g4">' +
        g("Beneish M-Score", s.M, "M", s.M == null ? "—" : s.M.toFixed(2), "Above −1.78 = numbers look like companies that later got caught manipulating earnings.") +
        g("Altman Z-Score", s.Z, "Z", s.Z == null ? "—" : s.Z.toFixed(2), "Below 1.1 = bankruptcy-risk zone. Above 2.6 = safe.") +
        g("Piotroski F-Score", s.F, "F", s.F + " / " + s.Fof, "Counts 9 signs of a healthy, improving business. 7+ = strong.") +
        g("Accruals", s.accruals, "A", pct(s.accruals), "Profit that didn't show up as cash. Over 10% is a classic warning.") + '</div>' +
        '<h3>🔎 The tells</h3><div class="ff-grid ff-g4">' +
        tell("Days to get paid", s.dso && s.dsoP ? s.dsoP.toFixed(0) + " → " + s.dso.toFixed(0) + " days" : "—", s.dso && s.dsoP && s.dso > s.dsoP * 1.2, "Customers paying slower while sales 'grow' can mean booked-but-not-real sales.") +
        tell("Inventory vs sales growth", s.invG && s.revG ? pct(s.invG - 1) + " vs " + pct(s.revG - 1) : "—", s.invG && s.revG && s.invG - s.revG > .15, "Inventory piling up faster than sales = products not selling.") +
        tell("Share count change", s.shG ? pct(s.shG - 1) : "—", s.shG && s.shG > 1.08, "More shares = your slice shrinks (dilution).") +
        tell("Stock pay vs revenue", pct(s.sbc), s.sbc && s.sbc > .15, "Paying staff in stock hides real costs.") + '</div>' +
        '<h3>📊 Numbers by year (from the 10-K filings)</h3><div style="overflow:auto"><table class="ff-table"><tr><th>Item</th>' + Y.map(function (y) { return '<th class="n">' + y.y + '</th>'; }).join("") + '</tr>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td>' + Y.map(function (y) { return '<td class="n">' + fmt(y[r[1]]) + '</td>'; }).join("") + '</tr>'; }).join("") + '</table></div>' +
        '<h3>✅ Piotroski checklist</h3><div class="ff-grid ff-g3">' + s.Fparts.map(function (x) { return '<div class="ff-chk' + (x[1] ? "" : " done") + '">' + (x[1] ? "✅" : "❌") + ' ' + esc(x[0]) + '</div>'; }).join("") + '</div>' +
        '<div class="ff-row" style="margin-top:12px"><button class="ff-btn red" id="ffExplain">🤖 Explain these numbers like a hedge fund analyst</button><button class="ff-btn ghost" id="ffPinSc">📌 Add scorecard to evidence</button></div><div class="ff-out" id="ffScAI" style="display:none;margin-top:10px"></div>';
      $("#ffExplain").onclick = function () { aiInto($("#ffScAI"), "You are a hedge fund forensic analyst explaining to a smart beginner. Company: " + c.name + ". Scores: " + scoreText(s) + "\nYearly numbers: " + JSON.stringify(Y) + "\nExplain in plain English: what's healthy, what's a warning, which numbers don't add up together, and what a short seller vs a long investor would each say. Then list 3 things to verify in the filings. No accusations."); };
      $("#ffPinSc").onclick = function () { addEv(c, "Forensic scores (fiscal " + s.year + ", from SEC XBRL data): " + scoreText(s), { label: "SEC company facts (XBRL)", url: "https://data.sec.gov/api/xbrl/companyfacts/CIK" + String(c.cik).padStart(10, "0") + ".json" }); };
    });
    loadList(c).then(function (r) {
      if (r.error) { $("#ffFh").textContent = r.error; return; }
      var groups = {}; r.filings.forEach(function (f) { var x = formFlag(f); if (x && /🔥|⚠️|💡/.test(x[0])) (groups[x[1].replace(/\s*\(.*$/, "")] = groups[x[1].replace(/\s*\(.*$/, "")] || []).push(f); });
      var keys = Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length; });
      $("#ffFh").innerHTML = keys.length ? '<div class="ff-grid ff-g3">' + keys.map(function (k) { var L = groups[k], fl = formFlag(L[0]); return '<div class="ff-gauge"><div class="lab">' + fl[0] + ' ' + esc(k) + '</div><b>' + L.length + '</b><p class="ff-sub" style="margin:6px 0 0">Latest ' + L[0].date + ' · ' + L.slice(0, 4).map(function (f) { return '<a href="' + secUrl(c.cik, f) + '" target="_blank" rel="noopener">' + f.date + '</a>'; }).join(", ") + '</p></div>'; }).join("") + '</div>' : '<p class="ff-sub">No auditor changes, restatements, late filings or dilution filings in the recent history. Clean.</p>';
    });
  }
  function tell(lab, val, bad, expl) { return '<div class="ff-gauge"><div class="lab">' + lab + '</div><b style="font-size:1.25rem">' + val + '</b><span class="v ' + (bad ? "bad" : "good") + '">' + (bad ? "⚠️ Look closer" : "OK") + '</span><p class="ff-sub" style="margin:8px 0 0">' + expl + '</p></div>'; }

  /* ================= INSIDERS & CONNECTIONS ================= */
  function pWeb(el) {
    if (needCase(el)) return; var c = C();
    el.innerHTML = '<div class="ff-card"><h2>👤 Insider trades (latest Form 4s)</h2><p class="ff-sub">Who bought, who sold, and the footnotes. Code <b>S</b> (open-market sale) and <b>P</b> (purchase) matter most. <b>F</b> (tax withholding) and <b>A</b> (grants) are usually routine.</p><div class="ff-row"><button class="ff-btn red" id="ffF4">Load insider trades</button><span class="ff-sub" style="margin:0">Reads the 25 most recent Form 4s.</span></div><div id="ffIns" style="margin-top:12px"></div></div>' +
      '<div class="ff-card"><h2>🕸️ Connections map</h2><p class="ff-sub">Every insider\'s <b>other</b> companies, pulled from SEC ownership records. Companies linked to 2+ insiders get a 🔴 ring: that\'s where hidden relationships live. Click a company to open it as a new case.</p><div class="ff-row"><button class="ff-btn red" id="ffMap">Map the connections</button></div><div id="ffMapOut" style="margin-top:12px"></div></div>' +
      '<div class="ff-card"><h2>✍️ Links you found yourself</h2><p class="ff-sub">Auditor, law firm, related-party company, shared address, customer, lender… anything the map can\'t see.</p><div class="ff-grid ff-g4"><input type="text" id="lkA" placeholder="From (e.g. CEO name)"><input type="text" id="lkB" placeholder="To (e.g. XYZ Holdings LLC)"><input type="text" id="lkW" placeholder="How (e.g. CEO owns it; it\'s a top customer)"><input type="text" id="lkS" placeholder="Source link (filing URL)"></div><div class="ff-row" style="margin-top:8px"><button class="ff-btn" id="lkAdd">+ Add link</button></div><div id="lkList" style="margin-top:10px">' + linksHtml(c) + '</div></div>';
    if (MEM["ins" + c.cik]) showIns(c, MEM["ins" + c.cik]);
    if (MEM["map" + c.cik]) drawMap(c, MEM["map" + c.cik]);
    $("#ffF4").onclick = function () { loadIns(c); };
    $("#ffMap").onclick = function () { mapIt(c); };
    $("#lkAdd").onclick = function () { var a = $("#lkA").value.trim(), b = $("#lkB").value.trim(); if (!a || !b) return toast("Fill in From and To."); c.links = c.links || []; c.links.push({ a: a, b: b, w: $("#lkW").value.trim(), s: $("#lkS").value.trim() }); save(); paint(); };
    $$("[data-lkdel]").forEach(function (x) { x.onclick = function (e) { e.preventDefault(); c.links.splice(+x.getAttribute("data-lkdel"), 1); save(); paint(); }; });
  }
  function linksHtml(c) { return (c.links || []).length ? '<table class="ff-table"><tr><th>From</th><th>To</th><th>How</th><th>Source</th><th></th></tr>' + c.links.map(function (l, i) { return '<tr><td>' + esc(l.a) + '</td><td>' + esc(l.b) + '</td><td>' + esc(l.w) + '</td><td>' + (l.s ? '<a href="' + esc(l.s) + '" target="_blank" rel="noopener">link ↗</a>' : '—') + '</td><td><a href="#" data-lkdel="' + i + '">remove</a></td></tr>'; }).join("") + '</table>' : '<p class="ff-sub">None yet.</p>'; }
  function pool(items, n, fn) { var i = 0, out = []; function next() { if (i >= items.length) return Promise.resolve(); var k = i++; return fn(items[k]).then(function (r) { out[k] = r; return next(); }); } var ws = []; for (var j = 0; j < n; j++) ws.push(next()); return Promise.all(ws).then(function () { return out; }); }
  function loadIns(c) {
    var box = $("#ffIns"); box.innerHTML = '<span class="ff-spin"></span> Reading Form 4s…';
    return loadList(c).then(function (r) {
      if (r.error) { box.textContent = r.error; return; }
      var f4 = r.filings.filter(function (f) { return f.form === "4"; }).slice(0, 25);
      if (!f4.length) { box.innerHTML = '<p class="ff-sub">No Form 4s on file.</p>'; return; }
      return pool(f4, 4, function (f) { return api("f4", { cik: c.cik, acc: f.acc, doc: f.doc }).then(function (x) { x.f = f; return x; }); }).then(function (all) { MEM["ins" + c.cik] = all.filter(function (x) { return !x.error; }); showIns(c, MEM["ins" + c.cik]); return MEM["ins" + c.cik]; });
    });
  }
  function showIns(c, all) {
    var rows = [], ppl = {}, sold = 0, bought = 0;
    all.forEach(function (x) { var who = x.owners.map(function (o) { return o.name; }).join(", "), role = x.owners.map(function (o) { return [o.director && "Dir", o.officer && (o.title || "Officer"), o.ten && "10%"].filter(Boolean).join("/"); }).join(", ");
      x.owners.forEach(function (o) { if (o.cik) ppl[o.cik] = { cik: String(+o.cik), name: o.name, role: role }; });
      x.tx.forEach(function (t) { var v = t.shares * t.price; if (!t.deriv && t.code === "S") sold += v; if (!t.deriv && t.code === "P") bought += v; rows.push({ x: x, t: t, who: who, role: role, v: v }); }); });
    MEM["ppl" + c.cik] = Object.keys(ppl).map(function (k) { return ppl[k]; });
    $("#ffIns").innerHTML = '<div class="ff-grid ff-g4"><div class="ff-gauge"><div class="lab">Open-market selling</div><b style="color:var(--r)">' + fmt(sold) + '</b></div><div class="ff-gauge"><div class="lab">Open-market buying</div><b style="color:var(--g)">' + fmt(bought) + '</b></div><div class="ff-gauge"><div class="lab">Insiders</div><b>' + Object.keys(ppl).length + '</b></div><div class="ff-gauge"><div class="lab">Planned (10b5-1) filings</div><b>' + all.filter(function (x) { return x.plan10b51; }).length + ' / ' + all.length + '</b></div></div>' +
      '<div style="overflow:auto;margin-top:12px;max-height:520px"><table class="ff-table"><tr><th>Date</th><th>Who</th><th>Role</th><th>Code</th><th class="n">Shares</th><th class="n">Price</th><th class="n">$ Value</th><th class="n">Owns after</th><th></th></tr>' +
      rows.map(function (r, i) { var t = r.t; return '<tr><td>' + esc(t.date) + '</td><td>' + esc(r.who) + '</td><td>' + esc(r.role) + '</td><td title="' + esc(F4CODE[t.code] || "") + '"><b>' + esc(t.code) + '</b> ' + esc(F4CODE[t.code] || "") + (t.deriv ? " (deriv.)" : "") + '</td><td class="n">' + (t.ad === "D" ? "−" : "+") + t.shares.toLocaleString() + '</td><td class="n">' + (t.price ? "$" + t.price.toFixed(2) : "—") + '</td><td class="n">' + (r.v ? fmt(r.v) : "—") + '</td><td class="n">' + t.after.toLocaleString() + '</td><td><a href="#" data-pinr="' + i + '">📌</a> <a href="' + esc(r.x.url) + '" target="_blank" rel="noopener">↗</a></td></tr>'; }).join("") + '</table></div>' +
      '<div class="ff-row" style="margin-top:10px"><button class="ff-btn red" id="ffInsAI">🤖 What are insiders telling us?</button></div><div class="ff-out" id="ffInsOut" style="display:none;margin-top:10px"></div>';
    $$("[data-pinr]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); var r = rows[+a.getAttribute("data-pinr")], t = r.t; addEv(c, r.who + " (" + r.role + ") " + (F4CODE[t.code] || t.code) + ": " + (t.ad === "D" ? "-" : "+") + t.shares.toLocaleString() + " shares" + (t.price ? " at $" + t.price : "") + " on " + t.date + ", owning " + t.after.toLocaleString() + " after.", { label: "Form 4 filed " + r.x.f.date, url: r.x.url }); }; });
    $("#ffInsAI").onclick = function () { aiInto($("#ffInsOut"), "You are an insider-trading pattern analyst (legal insider filings). Company: " + c.name + ". Here are recent Form 4s with footnotes:\n\n" + all.slice(0, 25).map(f4Text).join("\n\n---\n\n").slice(0, 60000) + "\n\nExplain: net buying vs selling by real open-market trades (ignore routine grants and tax withholding), clusters (several insiders selling together), sales right before bad news dates if visible, 10b5-1 plan use, anything odd in footnotes (pledged shares, trusts, family entities, gifts). Plain English, then 'What this could mean' and 'What would prove it wrong'. No accusations."); };
  }
  function mapIt(c) {
    var out = $("#ffMapOut");
    var go = function () {
      var ppl = (MEM["ppl" + c.cik] || []).slice(0, 14); if (!ppl.length) { out.innerHTML = '<p class="ff-sub">No insiders found to map.</p>'; return; }
      out.innerHTML = '<span class="ff-spin"></span> Looking up every insider\'s other companies…';
      pool(ppl, 3, function (p) { return api("owner", { cik: p.cik }).then(function (r) { p.issuers = (r.issuers || []).filter(function (i) { return i.cik !== String(+c.cik); }); return p; }); }).then(function (res) { MEM["map" + c.cik] = res; drawMap(c, res); });
    };
    if (MEM["ppl" + c.cik]) go(); else { out.innerHTML = '<span class="ff-spin"></span> Loading insiders first…'; loadIns(c).then(go); }
  }
  function drawMap(c, ppl) {
    var out = $("#ffMapOut"), W = 1200, H = 720, cx = W / 2, cy = H / 2, cos = {}, n = ppl.length;
    ppl.forEach(function (p) { (p.issuers || []).slice(0, 12).forEach(function (i) { (cos[i.cik] = cos[i.cik] || { cik: i.cik, name: i.name, by: [] }).by.push(p); }); });
    var CO = Object.keys(cos).map(function (k) { return cos[k]; }).sort(function (a, b) { return b.by.length - a.by.length; }).slice(0, 44), m = CO.length;
    var P = ppl.map(function (p, i) { var a = i / n * Math.PI * 2 - Math.PI / 2; return { p: p, x: cx + Math.cos(a) * 190, y: cy + Math.sin(a) * 160 }; });
    var Q = CO.map(function (o, i) { var a = i / Math.max(m, 1) * Math.PI * 2 - Math.PI / 2; return { o: o, x: cx + Math.cos(a) * 470, y: cy + Math.sin(a) * 310 }; });
    var pos = {}; P.forEach(function (q) { pos[q.p.cik] = q; });
    var svg = '<svg class="ff-graph" viewBox="0 0 ' + W + ' ' + H + '">' +
      P.map(function (q) { return '<line x1="' + cx + '" y1="' + cy + '" x2="' + q.x + '" y2="' + q.y + '" stroke="#e11d48" stroke-opacity=".35" stroke-width="2"/>'; }).join("") +
      Q.map(function (q) { return q.o.by.map(function (p) { var a = pos[p.cik]; return '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + q.x + '" y2="' + q.y + '" stroke="' + (q.o.by.length > 1 ? "#dc2626" : "#94a3b8") + '" stroke-opacity="' + (q.o.by.length > 1 ? ".8" : ".35") + '" stroke-width="' + (q.o.by.length > 1 ? 2.5 : 1) + '"/>'; }).join(""); }).join("") +
      '<circle cx="' + cx + '" cy="' + cy + '" r="46" fill="#0c0a09"/><text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" style="fill:#fff;font-size:13px;font-weight:900">' + esc(c.ticker || c.name.slice(0, 10)) + '</text>' +
      P.map(function (q) { return '<circle cx="' + q.x + '" cy="' + q.y + '" r="20" fill="#fb7185"/><text x="' + q.x + '" y="' + (q.y + 4) + '" text-anchor="middle" style="font-size:14px">👤</text><text x="' + q.x + '" y="' + (q.y + 36) + '" text-anchor="middle">' + esc(q.p.name.slice(0, 22)) + '</text>'; }).join("") +
      Q.map(function (q) { var hot = q.o.by.length > 1; return '<g data-co="' + q.o.cik + '" style="cursor:pointer"><circle cx="' + q.x + '" cy="' + q.y + '" r="' + (hot ? 15 : 10) + '" fill="' + (hot ? "#fff" : "#cbd5e1") + '" stroke="' + (hot ? "#dc2626" : "#64748b") + '" stroke-width="' + (hot ? 4 : 1.5) + '"/><text x="' + q.x + '" y="' + (q.y + (q.y > cy ? 28 : -18)) + '" text-anchor="middle">' + esc(q.o.name.slice(0, 26)) + '</text></g>'; }).join("") + '</svg>';
    var shared = CO.filter(function (o) { return o.by.length > 1; });
    out.innerHTML = svg + '<h3>🔴 Companies tied to 2+ insiders</h3>' + (shared.length ? '<table class="ff-table"><tr><th>Company</th><th>Insiders linked</th><th></th></tr>' + shared.map(function (o) { return '<tr><td>' + esc(o.name) + '</td><td>' + o.by.map(function (p) { return esc(p.name); }).join(", ") + '</td><td><a href="#" data-co="' + o.cik + '">Open case →</a></td></tr>'; }).join("") + '</table>' : '<p class="ff-sub">None: the insiders don\'t overlap at other public companies.</p>') +
      '<div class="ff-row" style="margin-top:10px"><button class="ff-btn red" id="ffMapAI">🤖 Connect the dots</button></div><div class="ff-out" id="ffMapOut2" style="display:none;margin-top:10px"></div>';
    $$("#ffMapOut [data-co]").forEach(function (g) { g.onclick = function (e) { e.preventDefault(); var k = g.getAttribute("data-co"), o = cos[k]; if (!S.cases[k]) S.cases[k] = { cik: k, ticker: "", name: o.name, ev: [], links: [], chk: {} }; S.recent = [{ cik: k, ticker: "", name: o.name }].concat(S.recent.filter(function (r) { return r.cik !== k; })).slice(0, 12); S.tab = "case"; openCase(k); }; });
    $("#ffMapAI").onclick = function () { aiInto($("#ffMapOut2"), "You are an investigative journalist mapping corporate networks from SEC ownership records. Company under investigation: " + c.name + ".\nInsiders and their other public-company roles:\n" + ppl.map(function (p) { return "- " + p.name + " (" + p.role + "): " + (p.issuers || []).slice(0, 15).map(function (i) { return i.name + (i.role ? " [" + i.role + "]" : ""); }).join("; "); }).join("\n") + "\nManual links:\n" + (c.links || []).map(function (l) { return l.a + " → " + l.b + ": " + l.w; }).join("\n") + "\n\nIdentify: overlapping boards, serial board members of struggling microcaps, possible business relationships between these companies worth checking (customers, suppliers, lenders), patterns (same promoter/financier network), and the 5 best leads to investigate next with which filing to pull (e.g. related-party note in 10-K, DEF 14A). Also note connections that make the company look stronger (respected directors). No accusations."); };
  }

  /* ================= SCRIPT STUDIO ================= */
  var FORMATS = { receipts: ["🧾 Receipts (exposé)", "Investigative exposé. Build suspense, reveal receipts one by one, end with open questions and what would prove the thesis wrong."], built: ["🏆 Built Different (great company)", "Celebrate a genuinely strong company with evidence: moats, cash generation, smart insiders buying, clean filings. Make it inspiring but factual."], money: ["🕸️ Follow the Money", "Network investigation: people, entities and money flows across companies, told like a detective story."], alert: ["⚡ 8-K Alert (Short)", "Fast 45–60 second breaking-news Short about one filing: what happened, why it matters, what to watch."], vs: ["🥊 Bull vs Bear", "Two-sided debate: strongest bull case vs strongest bear case, then the evidence scorecard."] };
  var LEN = { short: "45–60 seconds (about 140 words)", med: "8 minutes (about 1,200 words)", long: "15 minutes (about 2,200 words)" };
  function pScript(el) {
    if (needCase(el)) return; var c = C(); c.fmt = c.fmt || "receipts"; c.len = c.len || "med";
    el.innerHTML = '<div class="ff-grid ff-g2"><div class="ff-card"><h2>🎬 Script Studio</h2><p class="ff-sub">Writes a cinematic script from <b>your evidence locker</b> (' + (c.ev || []).length + ' items), scores, insiders and connections. Every claim gets a source tag like <span class="ff-src">S1</span>.</p>' +
      (!(c.ev || []).length ? '<div class="ff-warn">Your evidence locker is empty. Go to 🗂️ Case Board, open filings and 📌 the key sentences first. Better evidence = better video.</div>' : '') +
      '<h3>Format</h3><div class="ff-chips">' + Object.keys(FORMATS).map(function (k) { return '<button data-fm="' + k + '" class="' + (c.fmt === k ? "on" : "") + '">' + FORMATS[k][0] + '</button>'; }).join("") + '</div>' +
      '<h3>Length</h3><div class="ff-chips">' + Object.keys(LEN).map(function (k) { return '<button data-ln="' + k + '" class="' + (c.len === k ? "on" : "") + '">' + LEN[k] + '</button>'; }).join("") + '</div>' +
      '<h3>Your angle (optional)</h3><textarea id="ffAngle" placeholder="e.g. Revenue grew 80% but cash flow went negative and the auditor quit.">' + esc(c.angle || "") + '</textarea>' +
      '<div class="ff-row" style="margin-top:10px"><button class="ff-btn red" id="ffWrite">✍️ Write the script</button><button class="ff-btn ghost" id="ffHooks">🎣 10 opening hooks</button></div><div class="ff-out" id="ffHookOut" style="display:none;margin-top:10px"></div></div>' +
      '<div class="ff-card"><h2>🛡️ Legal wording check</h2><p class="ff-sub">Words like "fraud" or "Ponzi" about a real person are how channels get sued. Red highlights = rewrite it as "the filing shows… which raises the question…"</p><div class="ff-out" id="ffRisk">' + riskHtml(c.script || "") + '</div><div class="ff-row" style="margin-top:10px"><button class="ff-btn" id="ffSafe">🤖 Make it lawsuit-safe (keep it juicy)</button></div><div class="ff-out" id="ffSafeOut" style="display:none;margin-top:10px"></div></div></div>' +
      '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0">📝 Script (you can edit it)</h2><div class="ff-row"><span class="ff-sub" id="ffWords" style="margin:0"></span><button class="ff-btn ghost sm" id="ffCopy">Copy</button><button class="ff-btn sm" id="ffCopyV">📋 Copy voice-only script</button></div></div><textarea id="ffScript" style="min-height:460px;margin-top:10px;font:450 .95rem/1.6 Georgia,serif">' + esc(c.script || "") + '</textarea><div class="ff-out" id="ffLive" style="display:none;margin-top:10px"></div></div>';
    function words() { var w = ($("#ffScript").value.match(/\S+/g) || []).length; $("#ffWords").textContent = w + " words ≈ " + Math.round(w / 150 * 10) / 10 + " min of narration"; }
    words();
    $$("[data-fm]").forEach(function (b) { b.onclick = function () { c.fmt = b.getAttribute("data-fm"); save(); paint(); }; });
    $$("[data-ln]").forEach(function (b) { b.onclick = function () { c.len = b.getAttribute("data-ln"); save(); paint(); }; });
    $("#ffAngle").onchange = function () { c.angle = this.value; save(); };
    $("#ffScript").oninput = function () { c.script = this.value; words(); clearTimeout(MEM.st); MEM.st = setTimeout(function () { save(); $("#ffRisk").innerHTML = riskHtml(c.script); }, 600); };
    $("#ffCopyV").onclick = function () { var t = voiceOnly($("#ffScript").value); if (!t) return toast("No script yet."); navigator.clipboard && navigator.clipboard.writeText(t); toast("Copied just the spoken words. Paste it into ElevenLabs."); };
    $("#ffCopy").onclick = function () { navigator.clipboard && navigator.clipboard.writeText($("#ffScript").value); toast("Copied"); };
    $("#ffWrite").onclick = function () {
      var live = $("#ffLive");
      aiInto(live, scriptPrompt(c), function (t) { c.script = t; save(); $("#ffScript").value = t; words(); $("#ffRisk").innerHTML = riskHtml(t); live.style.display = "none"; toast("Script ready. Review it, then build the Storyboard."); });
    };
    $("#ffHooks").onclick = function () { aiInto($("#ffHookOut"), "Write 10 different YouTube opening hooks (first 5 seconds, under 20 words each) for a " + FORMATS[c.fmt][0] + " video about " + c.name + ". Use the strongest receipts below. Mix styles: shocking stat, question, contradiction, 'In footnote X they admit…', countdown. Factual, no accusations.\n\nEVIDENCE:\n" + evList(c).slice(0, 20000) + "\nANGLE: " + (c.angle || "")); };
    $("#ffSafe").onclick = function () { var s = $("#ffScript").value; if (!s.trim()) return toast("Write or paste a script first."); aiInto($("#ffSafeOut"), "You are a media lawyer who also writes viral YouTube scripts. Rewrite ONLY the risky sentences in this script so they are defensible (opinion clearly labeled, facts tied to sources, questions instead of accusations of crimes, no claims about intent you can't prove), while keeping the drama and pace. Output a table: original sentence → safer version → why. Then list any claim that has no [S#] source.\n\nSCRIPT:\n" + s.slice(0, 50000)); };
  }
  var RISKY = /\b(fraud(?:ulent|ster)?|ponzi|scam(?:mer)?s?|crook(?:ed)?|criminal|thie(?:f|ves)|steal(?:ing)?|stole|lying|liars?|lied|embezzl\w*|launder\w*|cooking the books|con (?:man|artist)|rug ?pull|pump(?:ing)? and dump(?:ing)?)\b/gi;
  function riskHtml(s) { if (!s.trim()) return '<span class="ff-sub">No script yet.</span>'; var hits = s.match(RISKY) || []; if (!hits.length) return '✅ No high-risk words found. Still make sure every claim has a source.'; var one = new RegExp(RISKY.source, "i"), lines = s.split(/\n/).filter(function (l) { return one.test(l); }); return '<b>⚠️ ' + hits.length + ' risky word(s):</b><br>' + lines.slice(0, 20).map(function (l) { return "• " + esc(l).replace(RISKY, function (m) { return '<span class="ff-risky">' + m + '</span>'; }); }).join("<br>"); }
  function scriptPrompt(c) {
    var co = c.co || {}, sc = c.sc ? "Beneish M " + (c.sc.M == null ? "n/a" : c.sc.M.toFixed(2)) + ", Altman Z'' " + (c.sc.Z == null ? "n/a" : c.sc.Z.toFixed(2)) + ", Piotroski " + c.sc.F + "/" + c.sc.Fof + " (fiscal " + c.sc.year + ")" : "not computed";
    return "You are the head writer of the #1 investigative finance YouTube channel (think Coffeezilla meets Bloomberg Originals meets Hindenburg research), writing for an AI-narrated cinematic video.\n\nFORMAT: " + FORMATS[c.fmt][0] + ". " + FORMATS[c.fmt][1] + "\nLENGTH: " + LEN[c.len] + "\nCOMPANY: " + c.name + " (" + (c.ticker || "") + "), " + (co.sicDesc || "") + (co.formerNames && co.formerNames.length ? ". Former names: " + co.formerNames.join("; ") : "") + "\nFORENSIC SCORES: " + sc + "\nANALYST NOTES (leads only: never state these as fact and never cite them; only [S#] evidence is citable):\n" + ((c.notes || []).map(function (n) { return "- (" + n.from + ") " + n.text.slice(0, 1500); }).join("\n").slice(0, 15000) || "none") + "\nMY ANGLE: " + (c.angle || "(find the strongest one in the evidence)") + "\nMANUAL CONNECTIONS:\n" + ((c.links || []).map(function (l) { return "- " + l.a + " → " + l.b + ": " + l.w + (l.s ? " (" + l.s + ")" : ""); }).join("\n") || "none") + "\n\nEVIDENCE LOCKER (cite as [S#]):\n" + (evList(c) || "(empty: rely only on the scores above and say the video is preliminary)") +
      "\n\nRULES:\n- Hook in the first 5 seconds with the single most shocking verified fact.\n- Structure with labeled sections: [COLD OPEN], [TITLE CARD], [ACT 1: THE SETUP], [ACT 2: THE RECEIPTS], [ACT 3: THE TWIST / CONNECTIONS], [THE OTHER SIDE] (strongest counter-argument, mandatory), [VERDICT & OPEN QUESTIONS], [OUTRO + CTA]. For Shorts, compress to hook → 3 beats → payoff.\n- Every factual sentence ends with its source tag [S#]. Never invent facts, numbers or quotes. If evidence is thin, say so on screen.\n- Under each paragraph add a line starting 'VISUAL:' describing what's on screen (filing excerpt highlight, chart, map, text card, or AI b-roll of places/objects; never fake footage of real people).\n- Words: 'the filings show', 'which raises the question', 'in our opinion'. Never call anyone a fraud, criminal or Ponzi scheme as fact.\n- End with the disclaimer line: 'This is opinion and research based on public filings, not investment advice. We [do/do not] hold a position.'\n- Make it gripping: short sentences, cliffhangers between acts, a recurring motif.";
  }

  /* ================= STORYBOARD ================= */
  var ICON = { myclip: "🎥", lineup: "☀️", market: "🌎", mcard: "🎫", mlevels: "📏", mplan: "🎯", filing: "📄", chart: "📊", map: "🕸️", text: "🔤", broll: "🎥", host: "🎙️", stat: "💥", stamp: "🚩", price: "📈", timeline: "🗓️", board: "🕵️", candles: "🕯️", ta: "📐", insiders: "👤", options: "🎯", about: "🏢", flow: "💸", earnings: "📊", peers: "🏁", thennow: "⏳", poll: "🗳️", count: "🔢", scorecard: "🧾", is: "📄", bs: "⚖️", cf: "💵" };
  function pBoard(el) {
    if (needCase(el)) return; var c = C(), B = c.board || [];
    el.innerHTML = '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><div><h2 style="margin:0">🎞️ Storyboard</h2><p class="ff-sub" style="margin:4px 0 0">Turns your script into scenes: narration, what\'s on screen, and ready-to-paste prompts for AI video tools.</p></div><div class="ff-row"><button class="ff-btn red" id="ffSb">🎬 Build storyboard from script</button><button class="ff-btn ghost" id="ffExp">⬇ Download production package</button></div></div>' + (!c.script ? '<div class="ff-warn" style="margin-top:10px">No script yet. Write one in 🎬 Script Studio first.</div>' : '') + '<div id="ffSbOut" style="margin-top:12px">' + sceneHtml(B) + '</div></div>' +
      '<div class="ff-card"><h2>➕ Add segments (real data)</h2><p class="ff-sub">Tick what you want and click <b>Add to storyboard</b>. Revatour pulls the real numbers, writes the narration, and drops each segment in the right spot. Clicking again replaces the old version. <b>Then copy the voiceover text below</b> so your voice matches.</p><div class="ff-grid ff-g3">' + SEGS.map(function (g) { var on = (c.segSel || ["about", "candles", "ta", "countdown", "scorecard"]).indexOf(g[0]) > -1; return '<label class="ff-chk" style="cursor:pointer"><input type="checkbox" data-seg="' + g[0] + '"' + (on ? " checked" : "") + '><span><b>' + g[1] + '</b><br><span class="ff-sub">' + g[2] + '</span></span></label>'; }).join("") + '</div><div class="ff-row" style="margin-top:10px"><button class="ff-btn red" id="ffSeg">➕ Add to storyboard</button><span class="ff-sub" id="ffSegMsg" style="margin:0"></span></div></div>' +
      '<div class="ff-card"><h2>🎙️ Voiceover text (matches the storyboard)</h2><p class="ff-sub">This is exactly what the narrator should read, in order, including the segments. Copy it into ElevenLabs or InVideo, or read it yourself.</p><div class="ff-row"><button class="ff-btn red" id="ffVO">📋 Copy voiceover text</button><span class="ff-sub" style="margin:0">' + ((narrationText(c).match(/\S+/g) || []).length) + ' words ≈ ' + Math.round((narrationText(c).match(/\S+/g) || []).length / 150 * 10) / 10 + ' min</span></div></div>' +
      '<div class="ff-grid ff-g2"><div class="ff-card"><h2>✂️ Shorts cutter</h2><p class="ff-sub">One long video → 5 Shorts that pull people to the full investigation.</p><button class="ff-btn" id="ffShorts">Cut 5 Shorts</button><div class="ff-out" id="ffShOut" style="' + (c.shorts ? "" : "display:none;") + 'margin-top:10px">' + md(c.shorts || "") + '</div></div>' +
      '<div class="ff-card"><h2>🖼️ Title & thumbnail lab</h2><p class="ff-sub">Titles and thumbnails decide whether anyone clicks. Get 10 of each, then test your top 3.</p><button class="ff-btn" id="ffTitles">Generate titles + thumbnails</button><div class="ff-out" id="ffTiOut" style="' + (c.titles ? "" : "display:none;") + 'margin-top:10px">' + md(c.titles || "") + '</div></div></div>';
    $("#ffSb").onclick = function () {
      if (!c.script) return toast("Write the script first.");
      var box = $("#ffSbOut"), parts = chunks(c.script, 260), all = [], i = 0, fails = 0;
      function step() {
        if (i >= parts.length) {
          if (!all.length) { box.innerHTML = '<div class="ff-warn">The AI didn\'t return any scenes. Click 🎬 Build again. If it keeps happening, shorten the script.</div>'; return; }
          c.board = retime(all); save(); box.innerHTML = (fails ? '<div class="ff-warn">' + fails + ' part(s) came back empty and were skipped. Click Build again to retry them.</div>' : '') + sceneHtml(c.board); bindScenes(); toast("Storyboard ready: " + c.board.length + " scenes"); return;
        }
        box.innerHTML = '<span class="ff-spin"></span> Building scenes for part ' + (i + 1) + ' of ' + parts.length + '… (' + all.length + ' scenes so far)' + (all.length ? sceneHtml(retime(all)) : "");
        ai("Turn this part of a YouTube script into storyboard scenes. Output ONE scene per line as a JSON object, and nothing else (no list brackets, no code fences, no commentary). Keys: \"sec\" (4-10), \"type\" (filing = show a quoted filing sentence | stat = one giant number like -62% or $1.2M | stamp = a RED FLAG or BUILT DIFFERENT stamp moment | price = the stock price chart | chart = forensic score gauges | timeline = filing dates in order | board = evidence board of people/companies | text = punchy kinetic words | broll = mood photo), \"big\" (for stat: the number exactly as spoken; for stamp: 1-3 stamp words), \"emph\" (1-3 key words to color), \"search\" (2-4 word stock-photo search for the background, e.g. \"office tower night\"), \"mood\" (bad|good|neutral). Vary the types a lot: never 2 text scenes in a row, use stat/stamp for the biggest moments, \"narration\" (exact words spoken, copied from the script), \"onscreen\" (ONLY the short words printed on screen, max 6 words, like AUDITOR QUIT. Never describe actions here), \"direction\" (what happens visually, e.g. card flips, stamp slams; this is never shown or spoken), \"prompt\" (broll: a cinematic AI video prompt of places/objects/abstract scenes, NEVER real identifiable people; filing: which document and sentence to highlight; chart: what to plot), \"src\" (the [S#] tag if the line has one, without brackets), \"music\" (mood, 1-3 words). Skip lines starting with VISUAL: as narration but use them for onscreen/prompt. Keep each line short.\n\nSCRIPT PART " + (i + 1) + " OF " + parts.length + ":\n" + parts[i]).then(function (r) {
          var got = parseScenes(r && r.text || ""); if (!got.length) fails++; all = all.concat(got); i++; step();
        }).catch(function (e) { box.innerHTML = '<div class="ff-warn">Couldn\'t reach the AI: ' + esc(e.message) + '</div>' + (all.length ? sceneHtml(retime(all)) : ""); if (all.length) { c.board = retime(all); save(); } });
      }
      step();
    };
    $("#ffVO").onclick = function () { var t = narrationText(c); if (!t) return toast("Build the storyboard first."); navigator.clipboard && navigator.clipboard.writeText(t); toast("Copied the voiceover text"); };
    $$("[data-seg]").forEach(function (cb) { cb.onchange = function () { c.segSel = $$("[data-seg]").filter(function (q) { return q.checked; }).map(function (q) { return q.getAttribute("data-seg"); }); save(); }; });
    $("#ffSeg").onclick = function () {
      if (!(c.board || []).length) return toast("Build the storyboard from your script first.");
      var keys = $$("[data-seg]").filter(function (q) { return q.checked; }).map(function (q) { return q.getAttribute("data-seg"); }); if (!keys.length) return toast("Tick at least one segment.");
      var m = $("#ffSegMsg"), b = $("#ffSeg"); b.disabled = true; m.innerHTML = '<span class="ff-spin"></span> Working… (1–3 minutes)';
      addSegments(c, keys, function (t) { m.innerHTML = '<span class="ff-spin"></span> ' + esc(t); }).then(function (sk) { b.disabled = false; toast("Segments added"); paint(); setTimeout(function () { var mm = $("#ffSegMsg"); if (mm) mm.innerHTML = "✅ Added." + (sk.length ? " Skipped: " + esc(sk.join("; ")) : "") + " Now click 📋 Copy voiceover text."; }, 50); }).catch(function (e) { b.disabled = false; m.textContent = "Something went wrong: " + e.message; });
    };
    function bindScenes() { $$("[data-cp]").forEach(function (b) { b.onclick = function () { var s = (c.board || [])[+b.getAttribute("data-cp")]; navigator.clipboard && navigator.clipboard.writeText(s.prompt || ""); toast("Prompt copied"); }; }); }
    bindScenes();
    $("#ffShorts").onclick = function () { if (!c.script) return toast("Write the script first."); aiInto($("#ffShOut"), "From this script, cut 5 YouTube Shorts (vertical, 30–55 seconds). For each: ## Short N: title, the hook (first 2 seconds, on-screen text + spoken), the 3 beats, the payoff line, the end card ('Full investigation on the channel'), and which [S#] sources to show. Keep all facts sourced; no accusations.\n\nSCRIPT:\n" + c.script.slice(0, 50000), function (t) { c.shorts = t; save(); }); };
    $("#ffTitles").onclick = function () { aiInto($("#ffTiOut"), "For a YouTube investigation about " + c.name + " (" + (c.ticker || "") + "), format " + FORMATS[c.fmt || "receipts"][0] + ":\n## 10 titles (under 60 characters, curiosity gap, factual, no accusations of crimes; mark the top 3 with ⭐)\n## 10 thumbnail concepts: layout, big text (max 4 words), image (no real faces unless licensed; use logos only for commentary context, documents, red circles, charts), color scheme, emotion\n## A/B test plan for the top 3\n\nSCRIPT SUMMARY:\n" + (c.script || evList(c)).slice(0, 15000), function (t) { c.titles = t; save(); }); };
    $("#ffExp").onclick = function () { var b = new Blob([pkg(c)], { type: "text/markdown" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = (c.ticker || "case") + "-production-package.md"; document.body.appendChild(a); a.click(); a.remove(); };
  }
  function chunks(t, maxWords) {
    var paras = String(t).split(/\n\s*\n|\n(?=\[)/), out = [], cur = [], n = 0;
    paras.forEach(function (p) { var w = (p.match(/\S+/g) || []).length; if (n + w > maxWords && cur.length) { out.push(cur.join("\n\n")); cur = []; n = 0; } cur.push(p); n += w; });
    if (cur.length) out.push(cur.join("\n\n")); return out.filter(function (x) { return x.trim(); });
  }
  function parseScenes(t) {
    t = String(t).replace(/```(?:json)?/gi, "").replace(/[\u201c\u201d]/g, '"');
    var out = [], m, re = /\{[^{}]*\}/g;
    while ((m = re.exec(t))) { try { var o = JSON.parse(m[0]); if (o && (o.narration || o.onscreen)) out.push(o); } catch (e) {} }
    return out;
  }
  function retime(arr) { var s = 0; return arr.map(function (x) { var sec = Math.min(15, Math.max(3, +x.sec || 6)), mm = Math.floor(s / 60), ss = Math.round(s % 60); x.t = mm + ":" + (ss < 10 ? "0" : "") + ss; x.sec = sec; x.src = String(x.src || "").replace(/[\[\]]/g, ""); s += sec; return x; }); }
  function sceneHtml(B) { return B.length ? '<p class="ff-sub">' + B.length + ' scenes · about ' + Math.round(B.reduce(function (s, x) { return s + (+x.sec || 6); }, 0) / 6) / 10 + ' minutes</p>' + B.map(function (s, i) { return '<div class="ff-scene"><div><div class="t">' + esc(s.t || "") + '</div><div class="ty">' + (ICON[s.type] || "🎬") + '</div><small>' + esc(s.type || "") + '</small></div><div><b>🎙️ ' + esc(s.narration || "") + '</b>' + (s.src ? ' <span class="ff-src">' + esc(s.src) + '</span>' : '') + '<p class="ff-sub" style="margin:6px 0 0">👁️ ' + esc(s.onscreen || "") + (s.music ? ' · 🎵 ' + esc(s.music) : '') + '</p>' + (s.prompt ? '<div class="ff-row" style="margin-top:6px"><code style="font-size:.78rem;flex:1">' + esc(s.prompt) + '</code><button class="ff-btn ghost sm" data-cp="' + i + '">Copy prompt</button></div>' : '') + '</div></div>'; }).join("") : '<div class="ff-empty"><b>🎞️</b>No storyboard yet.</div>'; }
  function pkg(c) {
    return "# " + c.name + " (" + (c.ticker || "") + "): production package\n\n## Script\n\n" + (c.script || "") + "\n\n## Storyboard\n\n" + (c.board || []).map(function (s) { return "- **" + s.t + "** [" + s.type + "] " + s.narration + "\n  - On screen: " + s.onscreen + (s.prompt ? "\n  - Prompt: " + s.prompt : "") + (s.src ? "\n  - Source: " + s.src : ""); }).join("\n") + "\n\n## Sources\n\n" + (c.ev || []).map(function (e, i) { return "S" + (i + 1) + ". " + (e.src && e.src.label || "") + " " + (e.src && e.src.url || "") + "\n   > " + e.text.replace(/\n/g, " "); }).join("\n") + "\n\n## Shorts\n\n" + (c.shorts || "") + "\n\n## Titles & thumbnails\n\n" + (c.titles || "") + "\n\n## Description\n\n" + descText(c) + "\n";
  }

  /* ================= PUBLISH ================= */
  var CHECK = [["src", "Every claim in the script has an [S#] source that a viewer can click"], ["other", "The video includes 'The other side' (strongest counter-argument)"], ["words", "Legal wording check is clean (no 'fraud', 'Ponzi', 'scam' stated as fact about a real person)"], ["reply", "Sent the company a right-of-reply email at least 48 hours before publishing"], ["pos", "Position disclosed in the video and description (\"we hold no position\" or the exact position)"], ["notrade", "I will not trade this stock from 3 days before to 3 days after publishing"], ["ailabel", "Turned on YouTube's 'Altered or synthetic content' label (realistic AI footage)"], ["nofake", "No AI footage or voice imitates a real executive or person"], ["lawyer", "For fraud-adjacent videos: a securities/media lawyer reviewed it"], ["track", "Logged the call in 📈 Track Record"]];
  function descText(c) { return (c.titles ? "" : "") + "An investigation into " + c.name + " (" + (c.ticker || "") + ") using only public SEC filings.\n\nSOURCES\n" + (c.ev || []).map(function (e, i) { return "S" + (i + 1) + " · " + (e.src && e.src.label || "") + " · " + (e.src && e.src.url || ""); }).join("\n") + "\n\nDISCLOSURE: This video is opinion and research based on public filings. It is not investment advice. Do your own research. Position: [we hold no position in " + (c.ticker || "this stock") + "].\nThe company was offered the opportunity to comment before publication. [Their response / They did not respond.]\nSome visuals are AI-generated and do not depict real events or people.\n\n#stocks #investing #secfilings #" + (c.ticker || "research"); }
  function pPub(el) {
    if (needCase(el)) return; var c = C(); c.chk = c.chk || {}; var done = CHECK.filter(function (x) { return c.chk[x[0]]; }).length;
    el.innerHTML = '<div class="ff-grid ff-g2"><div class="ff-card"><h2>✅ Pre-publish checklist (' + done + '/' + CHECK.length + ')</h2><p class="ff-sub">This list is what keeps you safe while being brutal.</p>' + CHECK.map(function (x) { return '<label class="ff-chk' + (c.chk[x[0]] ? " done" : "") + '"><input type="checkbox" data-ck="' + x[0] + '"' + (c.chk[x[0]] ? " checked" : "") + '><span>' + esc(x[1]) + '</span></label>'; }).join("") + (done === CHECK.length ? '<div class="ff-warn" style="background:#dcfce7;border-color:#86efac">🚀 Cleared to publish.</div>' : '') + '</div>' +
      '<div><div class="ff-card"><h2>✉️ Right-of-reply email</h2><p class="ff-sub">Send from your research Gmail to the company\'s investor relations email (find it on their website\'s "Investors" page). Keep the reply for your records.</p><textarea id="ffReply" style="min-height:230px">' + esc(replyText(c)) + '</textarea><div class="ff-row" style="margin-top:8px"><button class="ff-btn ghost sm" id="ffCpR">Copy email</button></div></div>' +
      '<div class="ff-card"><h2>📝 YouTube description</h2><textarea id="ffDesc" style="min-height:260px">' + esc(descText(c)) + '</textarea><div class="ff-row" style="margin-top:8px"><button class="ff-btn ghost sm" id="ffCpD">Copy description</button></div></div></div></div>';
    $$("[data-ck]").forEach(function (x) { x.onchange = function () { c.chk[x.getAttribute("data-ck")] = x.checked; save(); paint(); }; });
    $("#ffCpR").onclick = function () { navigator.clipboard && navigator.clipboard.writeText($("#ffReply").value); toast("Copied"); };
    $("#ffCpD").onclick = function () { navigator.clipboard && navigator.clipboard.writeText($("#ffDesc").value); toast("Copied"); };
  }
  function replyText(c) { var pub = new Date(Date.now() + 5 * 864e5).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); return "Subject: Request for comment: upcoming video on " + c.name + "\n\nHello,\n\nI run Filing Files, a YouTube channel that analyzes public companies using their SEC filings. We plan to publish a video about " + c.name + " on or after " + pub + ".\n\nThe video discusses the following points, based on the company's filings:\n" + (c.ev || []).slice(0, 6).map(function (e, i) { return (i + 1) + ". " + e.text.slice(0, 220).replace(/\s+/g, " ") + (e.text.length > 220 ? "…" : "") + " (" + (e.src && e.src.label || "") + ")"; }).join("\n") + "\n\nIf any of this is inaccurate or missing context, or if the company would like to provide a statement, please reply by [DATE]. We will include a fair summary of any response.\n\nThank you,\nFiling Files Research\nfilingfiles.research@gmail.com"; }

  /* ================= TRACK RECORD ================= */
  function pTrack(el) {
    el.innerHTML = '<div class="ff-card"><h2>📈 Track record</h2><p class="ff-sub">Log every video\'s call. A public scorecard is the most powerful trust signal a research channel can have. Enter prices yourself.</p><div class="ff-grid ff-g4"><input type="text" id="tkT" placeholder="Ticker" value="' + esc(C() ? C().ticker || "" : "") + '"><select id="tkS"><option value="bear">🔻 Bearish (red flags)</option><option value="bull">🔺 Bullish (built different)</option><option value="neutral">⚖️ Neutral / questions</option></select><input type="date" id="tkD" value="' + new Date().toLocaleDateString("en-CA") + '"><input type="number" step="0.01" id="tkP" placeholder="Price on publish day"><input type="text" id="tkU" placeholder="Video link (optional)"><input type="text" id="tkN" placeholder="One-line thesis"></div><div class="ff-row" style="margin-top:8px"><button class="ff-btn red" id="tkAdd">+ Log call</button></div></div>' +
      '<div class="ff-card">' + (S.calls.length ? '<table class="ff-table"><tr><th>Date</th><th>Ticker</th><th>Call</th><th>Thesis</th><th class="n">Price then</th><th class="n">Price now</th><th class="n">Move</th><th>Result</th><th></th></tr>' + S.calls.map(function (k, i) { var mv = k.now && k.p ? k.now / k.p - 1 : null, win = mv == null ? null : k.s === "bear" ? mv < 0 : k.s === "bull" ? mv > 0 : null; return '<tr><td>' + esc(k.d) + '</td><td><b>' + esc(k.t) + '</b></td><td>' + (k.s === "bear" ? "🔻 Bear" : k.s === "bull" ? "🔺 Bull" : "⚖️") + '</td><td>' + esc(k.n) + (k.u ? ' <a href="' + esc(k.u) + '" target="_blank" rel="noopener">▶</a>' : '') + '</td><td class="n">$' + (+k.p || 0).toFixed(2) + '</td><td class="n"><input type="number" step="0.01" data-now="' + i + '" value="' + (k.now || "") + '" style="width:100px;padding:5px 8px"></td><td class="n" style="color:' + (mv == null ? "inherit" : mv < 0 ? "var(--r)" : "var(--g)") + '">' + pct(mv) + '</td><td>' + (win == null ? "—" : win ? "✅ Right so far" : "❌ Wrong so far") + '</td><td><a href="#" data-kdel="' + i + '">remove</a></td></tr>'; }).join("") + '</table>' : '<div class="ff-empty"><b>📈</b>No calls yet.</div>') + '</div>';
    $("#tkAdd").onclick = function () { var t = $("#tkT").value.trim().toUpperCase(), p = +$("#tkP").value; if (!t || !p) return toast("Ticker and price are needed."); S.calls.unshift({ t: t, s: $("#tkS").value, d: $("#tkD").value, p: p, u: $("#tkU").value.trim(), n: $("#tkN").value.trim() }); save(); paint(); };
    $$("[data-now]").forEach(function (x) { x.onchange = function () { S.calls[+x.getAttribute("data-now")].now = +x.value || null; save(); paint(); }; });
    $$("[data-kdel]").forEach(function (x) { x.onclick = function (e) { e.preventDefault(); S.calls.splice(+x.getAttribute("data-kdel"), 1); save(); paint(); }; });
  }

  /* ================= PLAYBOOK ================= */
  function pPlay(el) {
    var card = function (t, items) { return '<div class="ff-card"><h2>' + t + '</h2><ul style="margin:0;padding-left:20px;line-height:1.75">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join("") + '</ul></div>'; };
    var res = [["SEC EDGAR full-text search", "https://www.sec.gov/edgar/search/#/q=%22substantial%2520doubt%22", "Search every filing's words: try \"substantial doubt\" or a person's name"], ["EDGAR company search", "https://www.sec.gov/edgar/search/", "Every filing for every company"], ["SEC enforcement actions", "https://www.sec.gov/enforcement-litigation/litigation-releases", "Who already got charged, and how"], ["SEC Whistleblower Program", "https://www.sec.gov/whistleblower", "Awards for original tips in big cases"], ["PCAOB inspection reports", "https://pcaobus.org/oversight/inspections/firm-inspection-reports", "How bad is the company's auditor?"], ["Court cases (CourtListener)", "https://www.courtlistener.com/", "Free lawsuit search"], ["OpenCorporates", "https://opencorporates.com/", "Who owns that mystery LLC"], ["YouTube: AI disclosure rules", "https://support.google.com/youtube/answer/14328491", "When you must label AI content"], ["YouTube monetization policies", "https://support.google.com/youtube/answer/1311392", "Avoid 'repetitious / mass-produced' demonetization"], ["ElevenLabs", "https://elevenlabs.io", "AI narration voices"], ["Descript", "https://www.descript.com", "Edit video by editing text"], ["CapCut", "https://www.capcut.com", "Free editing + auto captions"], ["Runway", "https://runwayml.com", "AI video b-roll"], ["Google Veo / Flow", "https://labs.google/flow/about", "AI video b-roll"]];
    el.innerHTML = '<div class="ff-grid ff-g2">' +
      card("🏭 The workflow (every video)", ["<b>Pick</b> a company: a hot stock, a 🔥 8-K, a hyped IPO, or a great company nobody explains well.", "<b>Case Board:</b> 🕵️ Auto-investigate, then read the flagged filings and 📌 the receipts.", "<b>Red Flags:</b> run the scores and 📌 the scorecard.", "<b>Insiders & Connections:</b> load Form 4s, map connections, 📌 the juicy links.", "<b>Script Studio:</b> pick a format → write → legal check → edit in your own words.", "<b>Storyboard:</b> scenes + AI prompts + Shorts + titles → download the package.", "<b>Produce:</b> voice (ElevenLabs or your own) → visuals (filing screenshots, charts, AI b-roll) → edit in CapCut/Descript.", "<b>Publish:</b> finish the checklist, send the right-of-reply email, post, log the call."]) +
      card("🚀 How the top channels win", ["<b>The first 5 seconds:</b> open on the most shocking receipt, never on 'Hey guys'.", "<b>Story beats data:</b> mystery → clues → twist → verdict. Filings are your evidence board.", "<b>Receipts on screen:</b> highlight the real filing sentence every time. Trust is the brand.", "<b>Series:</b> Receipts · Follow the Money · Built Different · 8-K Alert · Bull vs Bear. People subscribe to series.", "<b>Shorts → long-form:</b> every long video makes 5 Shorts.", "<b>Thumbnails and titles:</b> spend as long on them as on the script. Test 3.", "<b>Consistency:</b> 1 long + 5 Shorts a week beats random bursts.", "<b>Balance:</b> praising great companies makes your red flags more believable."]) +
      card("🛡️ Stay brutal, stay safe", ["Say 'the filings show… which raises the question…'. Never 'X is a fraud' as fact.", "Every claim gets a source on screen and in the description.", "Disclose positions. Don't trade the stock around your video (that can look like 'short and distort').", "Always send a right-of-reply email and include their response.", "Never make AI footage or voices of real executives. Use documents, charts, places, objects.", "Label realistic AI content in YouTube Studio.", "Form an LLC, and have a media/securities lawyer review your first big exposé.", "If you find real evidence of fraud, a lawyer can help you file with the SEC whistleblower program."]) +
      card("🧠 Things you haven't thought of yet", ["<b>Tip line:</b> once you're known, employees and short sellers will email you leads. Make a separate tips inbox.", "<b>Speed wins:</b> a 🔥 8-K (auditor quits, restatement) turned into a Short within hours gets the views.", "<b>Your edge:</b> healthcare, diagnostics and biotech. You can read trial claims and lab economics better than 99% of YouTubers.", "<b>Second product:</b> the full written report as a paid newsletter. The video is the trailer.", "<b>Dubbing:</b> AI-translate into Spanish and Portuguese for LatAm and new audiences.", "<b>The connections database grows</b> with every case. After 100 videos it's a moat no one can copy.", "<b>Collabs:</b> appear on other finance channels' podcasts. One collab can beat 20 uploads.", "<b>Track record page:</b> a public scorecard turns viewers into believers."]) +
      '</div><div class="ff-card"><h2>🔗 Tools & sources</h2><div class="ff-grid ff-g3">' + res.map(function (r) { return '<a class="ff-ev" style="display:block;text-decoration:none;color:inherit;border-left-color:#0c0a09" href="' + r[1] + '" target="_blank" rel="noopener"><b>' + esc(r[0]) + ' ↗</b><small>' + esc(r[2]) + '</small></a>'; }).join("") + '</div></div>' +
      '<div class="ff-card"><h2>📖 Form cheat sheet</h2><table class="ff-table"><tr><th>Form</th><th>What it is</th><th>What to hunt for</th></tr>' + [["10-K / 10-Q", "Annual / quarterly report", "Risk factors that changed vs last year, related-party note, going concern, revenue recognition changes"], ["8-K 4.01", "Auditor change", "Did the auditor quit? Any 'disagreements'?"], ["8-K 4.02", "Non-reliance", "Old financials can't be trusted. The biggest red flag there is."], ["8-K 5.02", "Exec / director change", "CFO leaving suddenly, especially near a report date"], ["NT 10-K / NT 10-Q", "Late filing notice", "Why are they late? Read the explanation."], ["Form 4", "Insider trade", "Codes S vs P, clusters, footnotes (pledges, trusts, gifts), 10b5-1"], ["S-1 / S-3 / 424B", "Selling shares", "Dilution, ATM programs, toxic converts, who the underwriter is"], ["DEF 14A", "Proxy", "Pay, board members' other jobs, related-party transactions"], ["SC 13D / 13G", "Big holders", "Activists, insiders building stakes, who controls votes"], ["Form D", "Private raise", "Side entities raising money, often missed"]].map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join("") + '</table></div>';
  }

  /* ================= START HERE (guide) ================= */
  var WORDS = [
    ["Script", "The words the narrator says, written out. Revatour writes it for you in 🎬 Script Studio."],
    ["Voiceover", "The recording of someone reading the script out loud. Either an AI voice (ElevenLabs) or your own voice."],
    ["Storyboard", "The script split into small scenes (5–10 seconds each), with a note on what picture shows during each one. Revatour makes it in 🎞️ Storyboard."],
    ["B-roll", "Background footage that plays while the narrator talks, like a slow shot of an office building, money, or a city at night. It's \"extra\" video that isn't the main point. Optional: the 🎥 Make Video tab already makes visuals for every scene without it."],
    ["AI video tool", "A website (like Runway or Google Veo) where you type a description like \"slow drone shot over a glass office tower at night\" and it makes a 5–10 second clip. Optional."],
    ["Render / Export", "Turning all the pieces (pictures, voice, captions) into one finished video file you can upload."],
    ["Captions", "The words shown at the bottom of the screen. Most people watch with sound off, so they matter a lot. 🎥 Make Video adds them automatically."],
    ["Thumbnail", "The small picture people see before they click your video. It's the #1 reason people click (or don't)."],
    ["Shorts", "Vertical videos under 60 seconds (like TikTok). They bring new people to your channel."],
    ["MP3 / WebM", "File types. MP3 = audio (your voiceover). WebM = video (what Revatour exports; YouTube accepts it)."]
  ];
  var GUIDE = [
    ["acct", "1. Make your YouTube channel (one time, 5 min)", "Your channel is where the videos live. Use your Filing Files Gmail so it's separate from your personal life.", [
      "Go to <a href='https://www.youtube.com/create_channel' target='_blank' rel='noopener'><b>youtube.com/create_channel</b></a>.",
      "If it asks you to sign in, sign in with <b>filingfiles.research@gmail.com</b>.",
      "Click <b>Create a channel</b>. Name it <b>Filing Files</b>. Click <b>Create channel</b>.",
      "Done. You don't need to upload anything yet."], null],
    ["research", "2. Investigate a company (30–60 min)", "Find the story. This is the part that makes your channel better than everyone else's.", [
      "Click <b>🗂️ Case Board</b> (button below). Type a ticker in the search box at the top and press <b>Enter</b>.",
      "Click <b>🕵️ Auto-investigate</b> (red button). Wait about 1 minute and read the result.",
      "Click the filings it mentions in the <b>Filing timeline</b>. The filing opens on the right.",
      "With your mouse, <b>highlight</b> an important sentence, then click <b>📌 Add selection to evidence</b>. Do this 5–10 times.",
      "Click <b>🚩 Red Flags</b>, then <b>📌 Add scorecard to evidence</b>.",
      "Optional: <b>🕸️ Insiders & Connections</b> → <b>Load insider trades</b> → 📌 big sales."], "case"],
    ["script", "3. Write the script (10 min)", "The AI writes it from your evidence. You just check it.", [
      "Click <b>🎬 Script Studio</b> (button below).",
      "Under <b>Format</b>, click <b>🧾 Receipts</b> (for red flags) or <b>🏆 Built Different</b> (for great companies).",
      "Under <b>Length</b>, click <b>8 minutes</b> for your first one.",
      "Click <b>✍️ Write the script</b> and wait 1–2 minutes.",
      "Read it. If the <b>🛡️ Legal wording check</b> box shows red words, click <b>🤖 Make it lawsuit-safe</b> and fix those sentences in the script box."], "script"],
    ["voice", "4. Make the voiceover (15 min)", "You need one audio file of the script being read. Pick ONE of these two:", [
      "<b>Option A: AI voice (easiest).</b> Go to <a href='https://elevenlabs.io/app/speech-synthesis/text-to-speech' target='_blank' rel='noopener'><b>ElevenLabs Text to Speech</b></a> and sign up with your Filing Files Gmail (the $5/month Starter plan allows YouTube use).",
      "Do step 5 (storyboard, plus any ➕ segments) <b>first</b>. Then in <b>🎞️ Storyboard</b>, click <b>📋 Copy voiceover text</b>. That copies exactly the words the video needs, in order, including the chart and company segments.",
      "Back in ElevenLabs: click in the big text box and paste (right-click → <b>Paste</b>). On the right, click the voice name and pick a deep, calm voice (search \"narrator\" or \"documentary\").",
      "Click <b>Generate speech</b>. When it finishes, click the <b>download arrow ⬇</b>. An <b>MP3</b> file lands in your <b>Downloads</b> folder.",
      "<b>Option B: your own voice.</b> On your HP, click the Windows Start button, type <b>Sound Recorder</b>, open it, click the red record button, read the voice-only script, click stop. It saves an audio file in Documents → Sound Recordings."], "script"],
    ["board", "5. Build the storyboard (5 min)", "Splits the script into scenes so the video maker knows what to show and when.", [
      "Click <b>🎞️ Storyboard</b> (button below).",
      "Click <b>🎬 Build storyboard from script</b>. Wait until it says <b>Storyboard ready</b>.",
      "While you're there, click <b>Generate titles + thumbnails</b> and pick your favorite ⭐ title."], "board"],
    ["make", "6. Make the video (Revatour builds it)", "This is the step that builds the actual video file for you.", [
      "Click <b>🎥 Make Video</b> (button below).",
      "Click <b>1️⃣ Choose voiceover file</b> and pick the MP3 from your <b>Downloads</b> folder.",
      "Optional: next to any scene, click <b>+ picture</b> to add your own image (like a screenshot). Scenes without one get automatic visuals.",
      "Click <b>▶ Preview</b> to watch it. Click <b>⏹ Stop</b> when you've seen enough.",
      "Click <b>⬇ Export video</b>. <b>Keep this browser tab open and on screen</b> until it finishes (it records in real time: an 8-minute video takes about 9 minutes).",
      "The finished video downloads to your <b>Downloads</b> folder as <b>…-video.webm</b> (or .mp4).",
      "<b>One-time, for real photos in your videos (free, 5 min):</b> go to <a href='https://pixabay.com/accounts/register/' target='_blank' rel='noopener'><b>pixabay.com/accounts/register</b></a> and sign up with your Filing Files Gmail (then click the link in the confirmation email Pixabay sends you).",
      "Go to <a href='https://pixabay.com/api/docs/#api_search_images' target='_blank' rel='noopener'><b>pixabay.com/api/docs</b></a> while logged in. Scroll down to <b>Parameters</b>: next to <b>key (required)</b> you'll see <b>Your API key:</b> followed by a long string of letters and numbers in green. Highlight it and copy it (right-click → <b>Copy</b>).",
      "In <a href='https://vercel.com/dashboard' target='_blank' rel='noopener'><b>Vercel</b></a>: your <b>Revatour</b> project → <b>Settings</b> → <b>Environment Variables</b> → Key: <code>PIXABAY_KEY</code>, Value: paste the key → <b>Save</b>. Then <b>Deployments</b> → <b>⋯</b> on the top row → <b>Redeploy</b>. Wait for <b>Ready</b>, then click the browser's refresh button."], "make"],
    ["thumb", "7. Make the thumbnail (15 min)", "A thumbnail is the small picture people see before clicking.", [
      "Go to <a href='https://www.canva.com/create/youtube-thumbnails/' target='_blank' rel='noopener'><b>Canva YouTube Thumbnails</b></a> and sign up free with your Filing Files Gmail.",
      "Click <b>Create a YouTube Thumbnail</b>. Pick a dark, bold template.",
      "Click the text and type 2–4 BIG words (from your ⭐ thumbnail idea), like <b>\"AUDITOR QUIT\"</b>.",
      "Upload a screenshot of the filing (Windows key + Shift + S to screenshot), drag it in, and add a red circle or arrow from <b>Elements</b>.",
      "Click <b>Share</b> → <b>Download</b> → <b>PNG</b> → <b>Download</b>."], null],
    ["publish", "8. Safety check before posting (10 min)", "Protects you from lawsuits and YouTube strikes.", [
      "Click <b>✅ Publish</b> (button below) and tick every box honestly.",
      "Copy the <b>Right-of-reply email</b> and send it from your Filing Files Gmail to the company's investor relations email (Google: \"<i>company name</i> investor relations contact\"). Wait 2–3 days for a reply before posting.",
      "Copy the <b>YouTube description</b> for the next step."], "pub"],
    ["upload", "9. Upload to YouTube (15 min)", "Put it live.", [
      "Go to <a href='https://studio.youtube.com' target='_blank' rel='noopener'><b>studio.youtube.com</b></a> (signed in as Filing Files).",
      "Click <b>Create</b> (top right, camera icon with a +) → <b>Upload videos</b> → <b>Select files</b> → pick the <b>.webm</b> video from Downloads.",
      "<b>Title:</b> paste your ⭐ title. <b>Description:</b> paste the description from ✅ Publish.",
      "<b>Thumbnail:</b> click <b>Upload file</b> and pick your Canva PNG.",
      "Scroll to <b>Audience</b>: choose <b>No, it's not made for kids</b>.",
      "Click <b>Show more</b> → <b>Altered content</b>: choose <b>Yes</b> only if you used realistic AI video clips. (The automatic Revatour visuals are graphics, not realistic footage, so usually <b>No</b>.)",
      "Click <b>Next</b> 3 times → choose <b>Public</b> → <b>Publish</b>. 🎉"], null],
    ["shorts", "10. Make 3–5 Shorts from it (30 min)", "Shorts bring new viewers to the full video.", [
      "Click <b>🎥 Make Video</b> (button below). Under <b>Size</b>, click <b>📱 Short (vertical)</b>.",
      "Set <b>From scene</b> and <b>To scene</b> to a juicy 40–55 second part (the storyboard shows times).",
      "Use the same voiceover MP3. It plays the matching part automatically.",
      "Export, then upload at studio.youtube.com the same way. YouTube makes vertical videos under 60 seconds into Shorts automatically. Put <b>#shorts</b> in the title."], "make"],
    ["after", "11. After you post", "This is how channels grow.", [
      "Log the call in <b>📈 Track Record</b>.",
      "For the first hour, reply to every comment.",
      "After 2 days: YouTube Studio → <b>Analytics</b>. Look at two numbers: <b>Impressions click-through rate</b> (aim for 5%+; if it's low, change the thumbnail) and <b>Average view duration</b> (if people leave early, make the first 10 seconds stronger next time)."], "track"]
  ];
  function pStart(el) {
    S.guide = S.guide || {}; var n = GUIDE.filter(function (g) { return S.guide[g[0]]; }).length;
    el.innerHTML = '<div class="ff-card"><h2>🎓 Start here: your first YouTube video, step by step</h2><p class="ff-sub">You don\'t need any video experience. Revatour does the research, writes the script, and <b>builds the video file for you</b>. Follow the steps in order and tick each one when it\'s done. Your progress saves.</p><div class="ff-row"><div style="flex:1;height:14px;border-radius:99px;background:var(--bg);border:1px solid var(--line);overflow:hidden"><i style="display:block;height:100%;width:' + Math.round(n / GUIDE.length * 100) + '%;background:linear-gradient(90deg,#e11d48,#f97316)"></i></div><b>' + n + ' / ' + GUIDE.length + '</b></div>' +
      '<div class="ff-grid ff-g3" style="margin-top:14px"><div class="ff-gauge"><div class="lab">What a video is</div><p class="ff-sub" style="margin:6px 0 0">🎙️ <b>Voice</b> (someone reading the script) + 🖼️ <b>pictures</b> that change every few seconds + 💬 <b>captions</b>. That\'s it.</p></div><div class="ff-gauge"><div class="lab">What Revatour does</div><p class="ff-sub" style="margin:6px 0 0">Research, script, storyboard, all the pictures, captions, and the finished video file.</p></div><div class="ff-gauge"><div class="lab">What you do</div><p class="ff-sub" style="margin:6px 0 0">Make the voice recording (step 4), a thumbnail (step 7), and upload (step 9).</p></div></div></div>' +
      GUIDE.map(function (g) { var d = !!S.guide[g[0]]; return '<div class="ff-card" style="' + (d ? "opacity:.65" : "") + '"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0">' + (d ? "✅ " : "") + esc(g[1]) + '</h2><label class="ff-row" style="cursor:pointer"><input type="checkbox" data-gd="' + g[0] + '"' + (d ? " checked" : "") + '> <b>Done</b></label></div><p class="ff-sub" style="margin:6px 0 10px">' + esc(g[2]) + '</p><ol style="margin:0;padding-left:22px;line-height:1.85">' + g[3].map(function (x) { return '<li>' + x + '</li>'; }).join("") + '</ol>' + (g[4] ? '<div class="ff-row" style="margin-top:10px"><button class="ff-btn red sm" data-goto="' + g[4] + '">Go there →</button></div>' : '') + '</div>'; }).join("") +
      '<div class="ff-card"><h2>📖 Words you\'ll see (plain English)</h2><div class="ff-grid ff-g2">' + WORDS.map(function (w) { return '<div class="ff-ev" style="border-left-color:#0c0a09"><b>' + esc(w[0]) + '</b><small style="font-size:.88rem">' + esc(w[1]) + '</small></div>'; }).join("") + '</div></div>' +
      '<div class="ff-card"><h2>⭐ Later, when you want fancier videos (optional)</h2><ul style="margin:0;padding-left:20px;line-height:1.8"><li><b>AI b-roll clips:</b> in 🎞️ Storyboard, scenes marked 🎥 have a <b>Copy prompt</b> button. Paste it at <a href="https://runwayml.com" target="_blank" rel="noopener">runwayml.com</a>, download the clip, and add it to that scene in 🎥 Make Video with <b>+ picture/clip</b>.</li><li><b>Pro editing:</b> <a href="https://www.capcut.com" target="_blank" rel="noopener">CapCut</a> (free) lets you fine-tune timing, music and effects by hand.</li><li><b>All-in-one AI video sites</b> (InVideo, Pictory) can also turn a script into a video, but they use generic stock footage and can\'t show your actual filing receipts, which is your edge.</li></ul></div>';
    $$("[data-gd]").forEach(function (x) { x.onchange = function () { S.guide[x.getAttribute("data-gd")] = x.checked; save(); paint(); }; });
    $$("[data-goto]").forEach(function (b) { b.onclick = function () { S.tab = b.getAttribute("data-goto"); save(); paint(); window.scrollTo(0, 0); }; });
  }

  /* ================= MAKE VIDEO (renders the storyboard into a video file) ================= */
  var V = { media: {}, auto: {}, audio: null, audioName: "", running: false };
  function voiceOnly(t) { return String(t || "").split(/\n/).filter(function (l) { return !/^\s*(VISUAL|ON ?SCREEN|MUSIC|SFX)\s*:/i.test(l); }).join("\n").replace(/\[S\d+\]/g, "").replace(/^\s*\[[A-Z0-9 :&\/+'-]+\]\s*$/gm, "").replace(/\*\*/g, "").replace(/^#+\s*/gm, "").replace(/\n{3,}/g, "\n\n").trim(); }
  function wrapText(x, text, maxW) { var words = String(text || "").split(/\s+/), lines = [], cur = ""; words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  function evFor(c, src) { var m = /S?(\d+)/.exec(String(src || "")); var e = m && (c.ev || [])[+m[1] - 1]; return e || null; }
  var DATA_T = /^(candles|insiders|ta|options|flow|earnings|peers|scorecard|thennow|about|poll|count|chart|price|timeline|board|map|is|bs|cf|market|mcard|mlevels|mplan)$/;
  function sid(s) { if (!s.id) s.id = "s" + Math.random().toString(36).slice(2, 9); return s.id; }
  function plan(c, opt, audioDur) {
    var B = (c.board || []).slice(Math.max(0, opt.from - 1), opt.to || undefined), intro = 3.5, outro = 6;
    var wc = B.map(function (s) { return s.type === "myclip" ? 0 : Math.max(3, (String(s.narration || "").match(/\S+/g) || []).length); }), tw = wc.reduce(function (a, b) { return a + b; }, 0) || 1;
    var full = (c.board || []).map(function (s) { return s.type === "myclip" ? 0 : Math.max(3, (String(s.narration || "").match(/\S+/g) || []).length); }), fw = full.reduce(function (a, b) { return a + b; }, 0) || 1;
    var before = full.slice(0, Math.max(0, opt.from - 1)).reduce(function (a, b) { return a + b; }, 0);
    var aStart = audioDur ? audioDur * before / fw : 0, aLen = audioDur ? audioDur * tw / fw : 0;
    B.forEach(sid); var VM = V.vmap && V.vmap.cik === c.cik && B.every(function (s) { var tx = spokenText(s); return !tx || V.vmap.texts[s.id] === tx; }) ? V.vmap : null; if (VM) { aStart = 0; aLen = VM.total; }
    var t = intro, vs = 0, sc = B.map(function (s, i) { var isClip = s.type === "myclip", dt = DATA_T.test(s.type || ""), silent = isClip || (VM ? !(VM.durs[s.id] > 0) : false), vd = isClip ? (V.myClip ? V.myClip.dur : 3) : VM ? (silent ? Math.max(2, +s.sec || 3) : VM.durs[s.id] + .3) : audioDur ? aLen * wc[i] / tw : Math.max(3, +s.sec || 6), hold = isClip ? 0 : s.hold != null && s.hold !== "" ? +s.hold : (dt ? 3 : 0), d = isClip ? vd : Math.max(vd + hold, dt ? 9 : 0);
      var o = { s: s, i: (opt.from - 1) + i, id: s.id, start: t, dur: d, vd: vd, vstart: VM ? (VM.starts[s.id] || 0) : vs, silent: silent, clip: isClip }; t += d; if (!isClip) vs += vd; return o; });
    return { intro: intro, outro: outro, scenes: sc, total: t + outro, aStart: aStart, aLen: aLen, exact: !!VM };
  }
  function looksLikeDirection(t) { t = String(t || ""); return /\b(flips?|slams?|appears?|zooms?|fades?|pans?|cuts? to|shows?|showing|reveals?|card|animat\w*|highlight\w*|on[- ]screen|camera|transition|b-roll|overlay|graphic|footage|close-up|stamp|drops? in|slides? in|counter)\b/i.test(t) || t.split(/\s+/).length > 9; }
  function screenText(s) { var t = s.onscreen || ""; if (!looksLikeDirection(t)) return t; if (s.big) return String(s.big); var n = String(s.narration || "").replace(/\[S\d+\]/g, "").split(/[.,;:!?—]/)[0].split(/\s+/).filter(Boolean); return n.slice(0, 6).join(" ") + (n.length > 6 ? "…" : ""); }
  function cleanBoard(B) { var ch = false; (B || []).forEach(function (s) { sid(s); if (looksLikeDirection(s.onscreen) && !s.direction) { s.direction = s.onscreen; s.onscreen = screenText(s); ch = true; } }); return ch; }
  /* ---------- video engine v2: cinematic renderer ---------- */
  var FONT = '"Instrument Sans",Inter,"Segoe UI",Arial,sans-serif';
  var MOOD = { bad: ["#e11d48", "#3b0a14"], good: ["#22c55e", "#052e16"], neutral: ["#f59e0b", "#1c1407"] };
  function ease(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
  function back(t) { t = Math.max(0, Math.min(1, t)); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function rnd(i) { var s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); }
  function moodOf(s, c) { if (s.mood && MOOD[s.mood]) return s.mood; if (c.fmt === "built") return "good"; var t = (s.narration || "") + " " + (s.onscreen || ""); return /strong|grew|record|beat|cash machine|moat|bought|buying|great/i.test(t) && !/doubt|weak|sold|resign|restat|loss|risk/i.test(t) ? "good" : /doubt|weak|sold|resign|restat|loss|risk|warning|flag|quit|late|dilut|debt|lawsuit/i.test(t) ? "bad" : "neutral"; }
  function bigOf(s) { if (s.big) return String(s.big); var m = /[-−+]?\$?\d[\d,.]*\s?(?:%|[BMK]\b|billion|million)?/i.exec((s.onscreen || "") + " " + (s.narration || "")); return m ? m[0].trim() : ""; }
  function emphWords(s) { var e = (s.emph ? (Array.isArray(s.emph) ? s.emph : String(s.emph).split(/,\s*/)) : []).map(function (w) { return w.toLowerCase(); }); return function (w) { var l = w.toLowerCase().replace(/[^\w$%.-]/g, ""); return e.some(function (x) { return x && x.split(/\s+/).indexOf(l) > -1; }) || /\d|\$|%/.test(w); }; }
  function cover(x, img, W, H, z, px, py) { var iw = img.naturalWidth || img.videoWidth, ih = img.naturalHeight || img.videoHeight; if (!iw) return false; var sc = Math.max(W / iw, H / ih) * z; x.drawImage(img, (W - iw * sc) / 2 + px, (H - ih * sc) / 2 + py, iw * sc, ih * sc); return true; }
  function sceneBg(x, W, H, c, o, T, P, col) {
    var med = (o.id && (V.media[o.id] || V.auto[o.id])), tl = T - o.start, dir = Math.abs(o.i) % 4;
    if (med && med.el) {
      var z = 1.08 + .12 * tl / o.dur, px = (dir === 0 ? -1 : dir === 1 ? 1 : 0) * 60 * tl / o.dur, py = (dir === 2 ? -1 : dir === 3 ? 1 : 0) * 40 * tl / o.dur;
      if (med.vid && med.el.paused) { try { med.el.play(); } catch (e) {} }
      if (cover(x, med.el, W, H, z, px, py)) { var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(.5, "rgba(0,0,0,.35)"); g.addColorStop(1, "rgba(0,0,0,.85)"); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = .18; x.fillStyle = col[0]; x.fillRect(0, 0, W, H); x.globalAlpha = 1; return true; }
    }
    var g2 = x.createRadialGradient(W * (.5 + .3 * Math.sin(T / 5)), H * (.35 + .1 * Math.cos(T / 4)), 10, W / 2, H / 2, Math.max(W, H) * .8); g2.addColorStop(0, col[1]); g2.addColorStop(1, "#050505"); x.fillStyle = g2; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(255,255,255,.5)"; for (var i = 0; i < 60; i++) { var sx = (rnd(i) * W + T * (8 + rnd(i + 9) * 25)) % W, sy = (rnd(i + 3) * H - T * (5 + rnd(i + 7) * 15) % H + H) % H, r = 1 + rnd(i + 5) * 2.5; x.globalAlpha = .15 + .35 * rnd(i + 11); x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill(); }
    x.globalAlpha = 1; return false;
  }
  function overlays(x, W, H, u, T) {
    var v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.7)"); x.fillStyle = v; x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(255,255,255,.035)"; for (var i = 0; i < 220; i++) x.fillRect(Math.random() * W, Math.random() * H, 2 * u, 2 * u);
  }
  function txt(x, s, a, b, size, color, align, weight, stroke) { x.font = (weight || 900) + " " + size + "px " + FONT; x.textAlign = align || "left"; if (stroke) { x.lineWidth = stroke; x.strokeStyle = "rgba(0,0,0,.85)"; x.lineJoin = "round"; x.strokeText(s, a, b); } x.fillStyle = color; x.fillText(s, a, b); }
  function kinetic(x, t, W, H, u, tl, col, isE, y0, size) {
    x.font = "900 " + size + "px " + FONT; var lines = wrapText(x, String(t || "").replace(/\[S\d+\]/g, "").slice(0, 160).toUpperCase(), W * .84).slice(0, 4), lh = size * 1.12, n = 0, top = y0 == null ? H * .46 - lines.length * lh / 2 : y0;
    lines.forEach(function (l, li) { var ws = l.split(" "), tw = x.measureText(l).width, xx = W / 2 - tw / 2;
      ws.forEach(function (w) { var k = back((tl - .12 * n) / .35), ww = x.measureText(w + " ").width; n++; if (k <= 0) { xx += ww; return; } x.save(); x.globalAlpha = Math.min(1, k * 1.5); x.translate(xx + ww / 2, top + li * lh + lh / 2); x.scale(.6 + .4 * k, .6 + .4 * k); txt(x, w, -ww / 2, -size / 2, size, isE(w) ? col[0] : "#fff", "left", 900, 8 * u); x.restore(); xx += ww; }); });
    return top + lines.length * lh;
  }
  function captions(x, s, W, H, u, p, v, col) {
    var words = String(s.narration || "").split(/\s+/).filter(Boolean); if (!words.length) return;
    var tot = words.reduce(function (a, w) { return a + w.length + 2; }, 0), acc = 0, cur = 0; for (var i = 0; i < words.length; i++) { acc += words[i].length + 2; if (acc / tot > p) { cur = i; break; } cur = i; }
    var per = v ? 3 : 5, g0 = Math.floor(cur / per) * per, grp = words.slice(g0, g0 + per), size = (v ? 68 : 58) * u, isE = emphWords(s);
    x.font = "900 " + size + "px " + FONT; var gap = 26 * u, ws = grp.map(function (w) { return x.measureText(w.toUpperCase()).width; }), tw = ws.reduce(function (a, b) { return a + b; }, 0) + gap * (grp.length - 1), xx = W / 2 - tw / 2, y = H * (v ? .74 : .8);
    grp.forEach(function (w, j) { var W2 = w.toUpperCase(), ww = ws[j], on = g0 + j === cur, sc = on ? 1.08 : 1; x.save(); x.translate(xx + ww / 2, y); x.scale(sc, sc); if (on) { x.fillStyle = col[0]; x.globalAlpha = .92; roundRect(x, -ww / 2 - 10 * u, -size * .6, ww + 20 * u, size * 1.2, 12 * u); x.fill(); x.globalAlpha = 1; } txt(x, W2, -ww / 2, -size / 2, size, on ? "#fff" : isE(w) ? "#fde047" : "#fff", "left", 900, 9 * u); x.restore(); xx += ww + gap; });
  }
  function drawFrame(x, W, H, c, P, T, opt) {
    var v = opt.vertical, u = Math.min(W, H) / 1080; x.textBaseline = "top"; x.textAlign = "left";
    var cur = null; P.scenes.forEach(function (o) { if (T >= o.start && T < o.start + o.dur) cur = o; });
    if (T < P.intro) return intro(x, W, H, u, T, c, opt, v);
    if (!cur) return outro(x, W, H, u, T - (P.total - P.outro), c, opt, v);
    if (cur.s.type === "myclip") { drawMyClip(x, W, H, u, T - cur.start, (T - cur.start) / cur.dur, c, cur.s, MOOD.neutral, v); x.fillStyle = "#e11d48"; roundRect(x, 34 * u, 34 * u, 210 * u, 48 * u, 10 * u); x.fill(); txt(x, "● FILING FILES", 52 * u, 45 * u, 24 * u, "#fff"); x.fillStyle = "rgba(255,255,255,.15)"; x.fillRect(0, H - 10 * u, W, 10 * u); x.fillStyle = "#e11d48"; x.fillRect(0, H - 10 * u, W * T / P.total, 10 * u); x.textAlign = "left"; return; }
    var s = Object.assign({}, cur.s, { onscreen: screenText(cur.s) }), tl = T - cur.start, p = tl / cur.dur, mood = moodOf(s, c), col = MOOD[mood], type = s.type || "text";
    x.save();
    var tr = cur.i % 3, k = ease(tl / .45); // transition in
    if (tr === 0) { var z = 1.25 - .25 * k; x.translate(W / 2, H / 2); x.scale(z, z); x.translate(-W / 2, -H / 2); }
    else if (tr === 1) x.translate((1 - k) * W * .35, 0); else x.translate(0, (1 - k) * H * .25);
    var hit = (type === "stamp" || type === "stat") ? Math.max(0, 1 - Math.abs(tl - .45) / .25) : 0; if (hit) x.translate(Math.sin(T * 90) * 14 * hit * u, Math.cos(T * 77) * 10 * hit * u);
    var DATA = /^(candles|insiders|ta|options|flow|earnings|peers|scorecard|thennow|about|poll|count|is|bs|cf|lineup|market|mcard|mlevels|mplan)$/.test(type), hasPhoto = DATA ? (sceneBg(x, W, H, c, { i: -1, start: cur.start, dur: cur.dur }, T, P, col), false) : sceneBg(x, W, H, c, cur, T, P, col), isE = emphWords(s);
    s._dur = cur.dur;
    if (type === "candles") drawCandles(x, W, H, u, tl, p, c, s, col, v, false);
    else if (type === "insiders") drawCandles(x, W, H, u, tl, p, c, s, col, v, true);
    else if (type === "ta") drawTA(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "options") drawOptions(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "about") drawAbout(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "flow") drawFlow(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "earnings") drawEarnings(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "peers") drawPeers(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "count") drawCount(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "poll") drawPoll(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "scorecard") drawScorecard(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "thennow") drawThenNow(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "lineup") drawLineup(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "market") drawMarket(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "mcard") drawMCard(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "mlevels") drawMLevels(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "mplan") drawMPlan(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "is") drawIS(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "bs") drawBS(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "cf") drawCF(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "filing") drawFiling(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "stat") drawStat(x, W, H, u, tl, s, col, v, isE);
    else if (type === "stamp") drawStamp(x, W, H, u, tl, s, col, v, mood, isE);
    else if (type === "chart" && c.sc) drawGauges(x, W, H, u, tl, c, s, v, isE);
    else if ((type === "price" || type === "chart") && V.price) drawPrice(x, W, H, u, tl, p, c, s, col, v);
    else if (type === "timeline" && V.events && V.events.length) drawTimeline(x, W, H, u, tl, p, s, col, v);
    else if (type === "map" || type === "board") drawBoard(x, W, H, u, tl, p, c, s, col, v);
    else kinetic(x, s.onscreen || s.narration, W, H, u, tl, col, isE, null, (v ? 92 : 104) * u);
    x.restore();
    if (tl < .14) { x.fillStyle = "rgba(255,255,255," + (.55 * (1 - tl / .14)) + ")"; x.fillRect(0, 0, W, H); }
    overlays(x, W, H, u, T);
    // channel bug, ticker, chapter, progress
    x.fillStyle = "#e11d48"; roundRect(x, 34 * u, 34 * u, 210 * u, 48 * u, 10 * u); x.fill(); txt(x, "● FILING FILES", 52 * u, 45 * u, 24 * u, "#fff");
    var bugT = (s.data && s.data.sym) || c.ticker; if (bugT) { x.fillStyle = "rgba(0,0,0,.55)"; roundRect(x, W - 200 * u, 34 * u, 166 * u, 48 * u, 10 * u); x.fill(); txt(x, "$" + bugT, W - 117 * u, 45 * u, 26 * u, "#fff", "center"); }
    x.fillStyle = "rgba(255,255,255,.15)"; x.fillRect(0, H - 10 * u, W, 10 * u); x.fillStyle = col[0]; x.fillRect(0, H - 10 * u, W * T / P.total, 10 * u);
    captions(x, s, W, H, u, p, v, col);
    x.textAlign = "left";
  }
  function intro(x, W, H, u, T, c, opt, v) {
    x.fillStyle = "#050505"; x.fillRect(0, 0, W, H); var col = MOOD[c.fmt === "built" ? "good" : "bad"];
    for (var i = 0; i < 14; i++) { x.globalAlpha = .08; x.fillStyle = col[0]; x.fillRect(0, (rnd(i) * H + T * 300 * (rnd(i + 1) + .2)) % H, W, (2 + rnd(i + 2) * 6) * u); } x.globalAlpha = 1;
    var k = back(T / .6); x.save(); x.translate(W / 2, H * .3); x.rotate(-.08); x.scale(2.2 - 1.2 * Math.min(1, k), 2.2 - 1.2 * Math.min(1, k)); x.globalAlpha = Math.min(1, T * 3);
    var stampT = c.kind === "morning" ? "☀️ PRE-MARKET" : "CASE FILE #" + (c.cik || "").slice(-4); x.font = "900 " + 54 * u + "px " + FONT; var sw = x.measureText(stampT).width + 70 * u; x.strokeStyle = col[0]; x.lineWidth = 8 * u; roundRect(x, -sw / 2, -50 * u, sw, 100 * u, 12 * u); x.stroke(); txt(x, stampT, 0, -30 * u, 54 * u, col[0], "center"); x.restore(); x.globalAlpha = 1;
    var t = (opt.title || c.name).toUpperCase(), size = (v ? 86 : 104) * u; x.font = "900 " + size + "px " + FONT; var L = wrapText(x, t, W * .86), shown = Math.floor(Math.max(0, T - .5) * 40);
    var used = 0; L.forEach(function (l, i) { var vis = Math.max(0, Math.min(l.length, shown - used)); used += l.length; var gl = vis < l.length ? (Math.random() - .5) * 10 * u : 0; txt(x, l.slice(0, vis), W / 2 + gl, H * .45 + i * size * 1.1, size, "#fff", "center", 900, 10 * u); });
    if (T > 2) txt(x, c.kind === "morning" ? "LEVELS · CATALYSTS · GAME PLAN" : "AN INVESTIGATION USING PUBLIC SEC FILINGS", W / 2, H * .45 + L.length * size * 1.1 + 30 * u, 30 * u, "#a8a29e", "center", 800);
    overlays(x, W, H, u, T); x.textAlign = "left";
  }
  function outro(x, W, H, u, t, c, opt, v) {
    x.fillStyle = "#050505"; x.fillRect(0, 0, W, H); var k = back(t / .5);
    txt(x, c.kind === "morning" ? "WHAT ARE YOU TRADING TODAY?" : "READ THE FILINGS YOURSELF", W / 2, H * .2, (v ? 56 : 76) * u, "#fff", "center", 900); txt(x, c.kind === "morning" ? "Drop your ticker in the comments" : "Every source is linked in the description", W / 2, H * .2 + 100 * u, 36 * u, "#fb7185", "center", 800);
    x.save(); x.translate(W / 2, H * .5); x.scale(k, k); x.fillStyle = "#e11d48"; roundRect(x, -240 * u, -50 * u, 480 * u, 100 * u, 50 * u); x.fill(); txt(x, "▶  SUBSCRIBE", 0, -26 * u, 50 * u, "#fff", "center", 900); x.restore();
    x.font = "500 " + 26 * u + "px " + FONT; wrapText(x, c.kind === "morning" ? "Educational content, not financial advice. " + (opt.pos || "I may trade these stocks today.") + " Manage your risk." : "Opinion and research based on public SEC filings. Not investment advice. Do your own research. " + (opt.pos || "We hold no position in this stock."), W * .8).forEach(function (l, i) { txt(x, l, W / 2, H * .7 + i * 38 * u, 26 * u, "#a8a29e", "center", 500); });
    overlays(x, W, H, u, t); x.textAlign = "left";
  }
  function drawFiling(x, W, H, u, tl, p, c, s, col, v) {
    var e = evFor(c, s.src), q = e ? e.text : (s.onscreen || s.narration), lab = e && e.src ? e.src.label : "SEC filing", pad = (v ? 60 : 170) * u, cw = W - pad * 2;
    x.font = "500 " + 46 * u + "px Georgia,serif"; var L = wrapText(x, "“" + q.slice(0, 420) + (q.length > 420 ? "…" : "") + "”", cw - 90 * u).slice(0, v ? 9 : 6), lh = 64 * u, ch = 210 * u + L.length * lh;
    var k = ease(tl / .6), rot = (1 - k) * -.12, zoom = 1 + ease((p - .55) / .45) * .12, cy = H * (v ? .4 : .45) - ch / 2;
    x.save(); x.translate(W / 2, cy + ch / 2); x.rotate(rot); x.scale(zoom * (.8 + .2 * k), zoom * (.8 + .2 * k)); x.translate(-W / 2, -(cy + ch / 2));
    x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 60 * u; x.shadowOffsetY = 20 * u; x.fillStyle = "#fafaf9"; roundRect(x, pad, cy, cw, ch, 10 * u); x.fill(); x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.strokeStyle = "rgba(37,99,235,.12)"; x.lineWidth = 2 * u; for (var yy = cy + 130 * u; yy < cy + ch - 20 * u; yy += lh) { x.beginPath(); x.moveTo(pad + 30 * u, yy + lh - 8 * u); x.lineTo(pad + cw - 30 * u, yy + lh - 8 * u); x.stroke(); }
    txt(x, "UNITED STATES SECURITIES AND EXCHANGE COMMISSION", pad + 44 * u, cy + 34 * u, 20 * u, "#78716c", "left", 800); txt(x, lab.toUpperCase(), pad + 44 * u, cy + 66 * u, 34 * u, "#1c1917", "left", 900);
    var hl = ease((p - .3) / .4), shown = Math.floor(ease(tl / 1.4) * L.join(" ").length), used = 0, isE = emphWords(s), circ = null;
    L.forEach(function (l, i) { var y = cy + 130 * u + i * lh; x.font = "500 " + 46 * u + "px Georgia,serif"; var w = x.measureText(l).width, frac = Math.max(0, Math.min(1, hl * L.length - i));
      if (frac > 0) { x.fillStyle = "rgba(253,224,71,.9)"; x.fillRect(pad + 42 * u, y + 4 * u, w * frac, lh - 12 * u); }
      var vis = Math.max(0, Math.min(l.length, shown - used)); used += l.length + 1; x.fillStyle = "#1c1917"; x.textAlign = "left"; x.fillText(l.slice(0, vis), pad + 45 * u, y + 8 * u);
      if (!circ) { var m = /(substantial doubt|going concern|material weakness|restate\w*|related part\w*|resign\w*|subpoena|default|dilut\w*|\d[\d,.]*%|\$[\d,.]+\s?\w*)/i.exec(l); if (m) { var bx = x.measureText(l.slice(0, m.index)).width, bw = x.measureText(m[0]).width; circ = [pad + 45 * u + bx + bw / 2, y + 8 * u + 24 * u, bw / 2 + 26 * u, 46 * u]; } } });
    if (circ && p > .55) { x.strokeStyle = col[0] === "#22c55e" ? "#16a34a" : "#dc2626"; x.lineWidth = 7 * u; x.lineCap = "round"; x.beginPath(); x.ellipse(circ[0], circ[1], circ[2], circ[3], -.05, -1, -1 + ease((p - .55) / .25) * 6.6); x.stroke(); }
    txt(x, "SOURCE: SEC.GOV  ·  " + String(s.src || "").toUpperCase(), pad + 44 * u, cy + ch - 46 * u, 20 * u, "#a8a29e", "left", 800);
    x.restore();
  }
  function drawStat(x, W, H, u, tl, s, col, v, isE) {
    var big = bigOf(s) || "!", m = /([-−+]?)(\$?)([\d,.]+)(.*)/.exec(big), k = ease((tl - .2) / .7), shown = big;
    if (m) { var n = parseFloat(m[3].replace(/,/g, "")), dec = (m[3].split(".")[1] || "").length; if (isFinite(n)) shown = m[1] + m[2] + (n * k).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[4]; }
    var sc = tl < .2 ? 0 : back((tl - .2) / .35), size = (v ? 190 : 230) * u; x.save(); x.translate(W / 2, H * .38); x.scale(sc, sc);
    x.shadowColor = col[0]; x.shadowBlur = 80 * u; txt(x, shown, 0, -size / 2, size, col[0], "center", 900, 14 * u); x.shadowBlur = 0; x.restore();
    if (tl > .6) kinetic(x, s.onscreen || "", W, H, u, tl - .6, col, isE, H * .38 + size * .7, (v ? 56 : 60) * u);
  }
  function drawStamp(x, W, H, u, tl, s, col, v, mood, isE) {
    kinetic(x, s.onscreen || s.narration, W, H, u, tl + .5, col, isE, H * (v ? .55 : .6), (v ? 54 : 58) * u);
    if (tl < .3) return; var k = Math.min(1, (tl - .3) / .18), sc = 3 - 2 * k, word = (s.big || (mood === "good" ? "BUILT DIFFERENT" : "RED FLAG")).toUpperCase(), size = (v ? 120 : 150) * u;
    x.save(); x.translate(W / 2, H * .34); x.rotate(-.14); x.scale(sc, sc); x.globalAlpha = Math.min(1, k * 1.5); x.font = "900 " + size + "px " + FONT; var w = x.measureText(word).width + 80 * u;
    x.strokeStyle = col[0]; x.lineWidth = 14 * u; x.setLineDash([]); roundRect(x, -w / 2, -size * .75, w, size * 1.5, 18 * u); x.stroke(); x.lineWidth = 4 * u; roundRect(x, -w / 2 + 16 * u, -size * .75 + 16 * u, w - 32 * u, size * 1.5 - 32 * u, 10 * u); x.stroke();
    txt(x, word, 0, -size / 2, size, col[0], "center", 900); x.globalCompositeOperation = "destination-out"; for (var i = 0; i < 90; i++) { x.fillRect((rnd(i) - .5) * w, (rnd(i + 50) - .5) * size * 1.4, 6 * u * rnd(i + 3), 6 * u * rnd(i + 4)); } x.globalCompositeOperation = "source-over"; x.restore();
  }
  function drawGauges(x, W, H, u, tl, c, s, v, isE) {
    kinetic(x, s.onscreen || "THE FORENSIC SCORES", W, H, u, tl, MOOD.neutral, isE, H * .1, (v ? 60 : 66) * u);
    var G = [["BENEISH M", c.sc.M, -4, 1, -1.78, true], ["ALTMAN Z", c.sc.Z, -1, 5, 1.1, false], ["PIOTROSKI F", c.sc.F, 0, 9, 4, false]].filter(function (g) { return g[1] != null; }), n = G.length, R = (v ? 200 : 210) * u;
    G.forEach(function (g, i) { var cx = v ? W / 2 : W * (i + 1) / (n + 1), cy = v ? H * (.33 + i * .2) : H * .52, k = ease((tl - .3 - i * .35) / .9), f = Math.max(0, Math.min(1, (g[1] - g[2]) / (g[3] - g[2]))), th = (g[4] - g[2]) / (g[3] - g[2]), rr = v ? R * .62 : R;
      x.lineWidth = 34 * u * (v ? .7 : 1); [[0, th, g[5] ? "#22c55e" : "#e11d48"], [th, 1, g[5] ? "#e11d48" : "#22c55e"]].forEach(function (z) { x.strokeStyle = z[2]; x.globalAlpha = .85; x.beginPath(); x.arc(cx, cy, rr, Math.PI + z[0] * Math.PI, Math.PI + z[1] * Math.PI); x.stroke(); }); x.globalAlpha = 1;
      var a = Math.PI + f * k * Math.PI + (k < 1 ? 0 : Math.sin(tl * 9) * .02); x.strokeStyle = "#fff"; x.lineWidth = 8 * u; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * rr * .9, cy + Math.sin(a) * rr * .9); x.stroke(); x.fillStyle = "#fff"; x.beginPath(); x.arc(cx, cy, 14 * u, 0, 7); x.fill();
      txt(x, g[0], cx, cy + 24 * u, 30 * u, "#d6d3d1", "center", 900); txt(x, (Math.round(g[1] * k * 100) / 100).toString(), cx, cy + 62 * u, 52 * u, "#fff", "center", 900, 6 * u); });
  }
  function drawPrice(x, W, H, u, tl, p, c, s, col, v) {
    var C2 = V.price, pad = 100 * u, top = H * .2, bot = H * (v ? .62 : .7), lo = Infinity, hi = -Infinity; C2.forEach(function (d) { lo = Math.min(lo, d.c); hi = Math.max(hi, d.c); });
    var X = function (i) { return pad + (W - pad * 2) * i / (C2.length - 1); }, Y = function (val) { return bot - (bot - top) * (val - lo) / (hi - lo || 1); }, n = Math.max(2, Math.floor(ease(tl / 2.2) * C2.length)), last = C2[n - 1], ch = last.c / C2[0].c - 1, cc = ch < 0 ? "#e11d48" : "#22c55e";
    txt(x, "$" + c.ticker + "  ·  1 YEAR", pad, top - 100 * u, 34 * u, "#d6d3d1", "left", 900);
    var g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, cc + "66"); g.addColorStop(1, cc + "00"); x.beginPath(); x.moveTo(X(0), bot); for (var i = 0; i < n; i++) x.lineTo(X(i), Y(C2[i].c)); x.lineTo(X(n - 1), bot); x.closePath(); x.fillStyle = g; x.fill();
    x.shadowColor = cc; x.shadowBlur = 25 * u; x.strokeStyle = cc; x.lineWidth = 6 * u; x.beginPath(); for (i = 0; i < n; i++) (i ? x.lineTo : x.moveTo).call(x, X(i), Y(C2[i].c)); x.stroke(); x.shadowBlur = 0;
    x.fillStyle = "#fff"; x.beginPath(); x.arc(X(n - 1), Y(last.c), 12 * u, 0, 7); x.fill();
    (V.events || []).forEach(function (e, j) { var idx = -1; for (var q = 0; q < C2.length; q++) if (C2[q].t >= e.t) { idx = q; break; } if (idx < 0 || idx >= n) return; x.setLineDash([8 * u, 8 * u]); x.strokeStyle = "rgba(255,255,255,.5)"; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(X(idx), top); x.lineTo(X(idx), bot); x.stroke(); x.setLineDash([]); txt(x, "🚩 " + e.label.slice(0, 22), X(idx), top + 10 * u + (j % 3) * 30 * u, 22 * u, "#fde047", "center", 800, 5 * u); });
    txt(x, (ch >= 0 ? "+" : "") + (ch * 100).toFixed(1) + "%", W - pad, top - 120 * u, 96 * u, cc, "right", 900, 10 * u); txt(x, "$" + last.c.toFixed(2), W - pad, top - 20 * u, 40 * u, "#fff", "right", 900);
  }
  function drawTimeline(x, W, H, u, tl, p, s, col, v) {
    var E = V.events.slice(-8), n = E.length, y = H * .48, pad = 120 * u, shown = Math.min(n, Math.floor(tl / .5) + 1);
    kinetic(x, s.onscreen || "THE TIMELINE", W, H, u, tl, col, function () { return false; }, H * .12, (v ? 60 : 64) * u);
    x.strokeStyle = "rgba(255,255,255,.4)"; x.lineWidth = 6 * u; x.beginPath(); x.moveTo(pad, y); x.lineTo(pad + (W - pad * 2) * ease(tl / .8), y); x.stroke();
    E.forEach(function (e, i) { if (i >= shown) return; var xx = pad + (W - pad * 2) * (n === 1 ? .5 : i / (n - 1)), k = back((tl - i * .5) / .4), up = i % 2 === 0;
      x.save(); x.translate(xx, y); x.scale(k, k); x.fillStyle = e.hot ? "#e11d48" : "#f59e0b"; x.beginPath(); x.arc(0, 0, 18 * u, 0, 7); x.fill();
      x.font = "800 " + 24 * u + "px " + FONT; var L = wrapText(x, e.label, 260 * u).slice(0, 3); L.forEach(function (l, j) { txt(x, l, 0, (up ? -150 * u : 60 * u) + j * 30 * u, 24 * u, "#fff", "center", 800, 5 * u); }); txt(x, e.date, 0, up ? -184 * u : 26 * u + 120 * u, 22 * u, "#fde047", "center", 900, 5 * u); x.restore(); });
  }
  function drawBoard(x, W, H, u, tl, p, c, s, col, v) {
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#5b3a1e"); g.addColorStop(1, "#3b2412"); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = "rgba(0,0,0,.12)"; for (var i = 0; i < 500; i++) x.fillRect(rnd(i) * W, rnd(i + 99) * H, 3 * u, 3 * u);
    var ppl = (MEM["ppl" + c.cik] || []).slice(0, 6), names = ppl.length ? ppl.map(function (q) { return q.name; }) : (c.links || []).length ? (c.links || []).reduce(function (a, l) { [l.a, l.b].forEach(function (z) { if (a.indexOf(z) < 0 && a.length < 6) a.push(z); }); return a; }, []) : /,/.test(s.onscreen || "") ? s.onscreen.split(/,/).slice(0, 6) : ["The CEO", "The CFO", "The board", "The auditor", "The lenders"], n = names.length, cx = W / 2, cy = H * .44, R = Math.min(W, H) * (v ? .32 : .36);
    var pts = names.map(function (nm, j) { var a = j / n * Math.PI * 2 - Math.PI / 2 + .3; return [cx + Math.cos(a) * R * (v ? .9 : 1.5), cy + Math.sin(a) * R * .8, nm, (rnd(j) - .5) * .15]; });
    pts.forEach(function (q, j) { var k = ease((tl - .3 - j * .3) / .5); if (k <= 0) return; x.strokeStyle = "#dc2626"; x.lineWidth = 5 * u; x.beginPath(); x.moveTo(cx, cy); x.quadraticCurveTo((cx + q[0]) / 2, (cy + q[1]) / 2 + 40 * u, cx + (q[0] - cx) * k, cy + (q[1] - cy) * k); x.stroke(); });
    function card(a, b, label, sub, rot, k, big) { if (k <= 0) return; var w = (big ? 330 : 270) * u, h = (big ? 170 : 130) * u; x.save(); x.translate(a, b); x.rotate(rot + Math.sin(tl * 1.5 + a) * .01); x.scale(back(k), back(k)); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 25 * u; x.fillStyle = big ? "#fef3c7" : "#fafaf9"; x.fillRect(-w / 2, -h / 2, w, h); x.shadowBlur = 0; x.fillStyle = "#dc2626"; x.beginPath(); x.arc(0, -h / 2 + 4 * u, 12 * u, 0, 7); x.fill();
      x.font = "900 " + (big ? 44 : 28) * u + "px " + FONT; wrapText(x, label, w - 30 * u).slice(0, 2).forEach(function (l, i2) { txt(x, l, 0, -h / 2 + 30 * u + i2 * (big ? 50 : 34) * u, (big ? 44 : 28) * u, "#1c1917", "center", 900); }); if (sub) txt(x, sub, 0, h / 2 - 34 * u, 20 * u, "#78716c", "center", 800); x.restore(); }
    card(cx, cy, c.ticker ? "$" + c.ticker : c.name, c.name.slice(0, 26), -.03, ease(tl / .4), true);
    pts.forEach(function (q, j) { card(q[0], q[1], q[2], ppl[j] ? (ppl[j].role || "").slice(0, 24) : "", q[3], ease((tl - .3 - j * .3) / .5)); });
  }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  /* ---------- sound: music bed + effects, made in the browser (no copyright issues) ---------- */
  function audioGraph() { var ac = V.ac || (V.ac = new (window.AudioContext || window.webkitAudioContext)()); if (!V.dest) { V.dest = ac.createMediaStreamDestination(); V.master = ac.createGain(); V.master.connect(V.dest); V.master.connect(ac.destination); } return ac; }
  function noiseBuf(ac) { if (V.nb) return V.nb; var b = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (V.nb = b); }
  function scheduleSound(ac, P, o, t0, fromT) {
    fromT = fromT || 0; var tS = t0 + fromT, nn = function (t) { return Math.max(ac.currentTime, t); };
    var nodes = [], out = ac.createGain(); out.gain.value = o.musicVol == null ? .5 : o.musicVol; out.connect(V.master); nodes.push(out);
    var good = o.musicMood === "upbeat", bpm = good ? 112 : 84, beat = 60 / bpm, end = t0 + P.total, root = good ? 55 * Math.pow(2, 7 / 12) : 55;
    // pad drone
    [1, 1.5, good ? 1.26 : 1.19, 2].forEach(function (m, i) { var os = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(); os.type = "sawtooth"; os.frequency.value = root * m * (i === 3 ? 1.003 : 1); f.type = "lowpass"; f.frequency.value = 500; g.gain.setValueAtTime(fromT > 3 ? .035 : 0, nn(t0)); g.gain.linearRampToValueAtTime(.035, nn(t0 + 3)); g.gain.setValueAtTime(.035, nn(end - 3)); g.gain.linearRampToValueAtTime(0, nn(end)); os.connect(f); f.connect(g); g.connect(out); os.start(Math.max(t0, tS)); os.stop(end); nodes.push(os); });
    // pulse + hat
    for (var t = t0 + P.intro; t < end - P.outro; t += beat) { if (t < tS) continue; var k = ac.createOscillator(), kg = ac.createGain(); k.frequency.setValueAtTime(110, t); k.frequency.exponentialRampToValueAtTime(40, t + .18); kg.gain.setValueAtTime(.32, t); kg.gain.exponentialRampToValueAtTime(.001, t + .25); k.connect(kg); kg.connect(out); k.start(t); k.stop(t + .3);
      var h = ac.createBufferSource(), hf = ac.createBiquadFilter(), hg = ac.createGain(); h.buffer = noiseBuf(ac); hf.type = "highpass"; hf.frequency.value = 7000; hg.gain.setValueAtTime(.05, t + beat / 2); hg.gain.exponentialRampToValueAtTime(.001, t + beat / 2 + .05); h.connect(hf); hf.connect(hg); hg.connect(out); h.start(t + beat / 2, 0, .06); }
    // arp
    var notes = good ? [0, 4, 7, 12, 7, 4] : [0, 3, 7, 10, 7, 3]; for (var j = 0, ta = t0 + P.intro; ta < end - P.outro; ta += beat / 2, j++) { if (j % 16 > 11 || ta < tS) continue; var a = ac.createOscillator(), ag = ac.createGain(); a.type = "triangle"; a.frequency.value = root * 4 * Math.pow(2, notes[j % notes.length] / 12); ag.gain.setValueAtTime(.03, ta); ag.gain.exponentialRampToValueAtTime(.001, ta + .2); a.connect(ag); ag.connect(out); a.start(ta); a.stop(ta + .22); }
    // whoosh on each scene, boom on stamps/stats
    P.scenes.forEach(function (sc) { var ts = t0 + sc.start; if (ts < tS + .05) return; var w = ac.createBufferSource(), wf = ac.createBiquadFilter(), wg = ac.createGain(); w.buffer = noiseBuf(ac); wf.type = "bandpass"; wf.Q.value = 2; wf.frequency.setValueAtTime(300, nn(ts - .2)); wf.frequency.exponentialRampToValueAtTime(3000, nn(ts + .15)); wg.gain.setValueAtTime(0, nn(ts - .2)); wg.gain.linearRampToValueAtTime(.25, nn(ts)); wg.gain.exponentialRampToValueAtTime(.001, nn(ts + .35)); w.connect(wf); wf.connect(wg); wg.connect(out); w.start(nn(ts - .2), 0, .6);
      if (sc.s.type === "stamp" || sc.s.type === "stat") { var tb = ts + .45, b = ac.createOscillator(), bg = ac.createGain(); b.frequency.setValueAtTime(90, tb); b.frequency.exponentialRampToValueAtTime(30, tb + .6); bg.gain.setValueAtTime(.9, tb); bg.gain.exponentialRampToValueAtTime(.001, tb + .8); b.connect(bg); bg.connect(out); b.start(tb); b.stop(tb + .9); } });
    return nodes;
  }

  /* ---------- assets: photos (Pixabay or Pexels), price history, filing timeline ---------- */
  function prepAssets(c, P, o, say) {
    var jobs = [];
    if (c.ticker && P.scenes.some(function (q) { return /^(candles|insiders|ta|price)$/.test(q.s.type); })) { say("Loading the stock chart…"); jobs.push(getCandles(c)); }
    if (c.ticker && !V.price && P.scenes.some(function (q) { return q.s.type === "price" || q.s.type === "chart"; }) && window.stockspotSocial && window.stockspotSocial.candles) {
      say("Loading the stock price…"); jobs.push(window.stockspotSocial.candles({ symbol: c.ticker, interval: "1d", start: Date.now() - 365 * 864e5, end: Date.now() }).then(function (r) { if (r && r.candles && r.candles.length > 5) V.price = r.candles.filter(function (d) { return d.c; }); }).catch(function () {}));
    }
    var L = MEM["l" + c.cik]; V.events = L ? L.filings.map(function (f) { var fl = formFlag(f); return fl && /🔥|⚠️/.test(fl[0]) && new Date(f.date) > new Date(Date.now() - 400 * 864e5) ? { t: +new Date(f.date), date: f.date, label: fl[1].replace(/\s*\(.*$/, ""), hot: fl[0] === "🔥" } : null; }).filter(Boolean).reverse() : (V.events || []);
    if (o.photos !== false && window.stockspotSocial && window.stockspotSocial.filingsBlob) {
      var need = P.scenes.filter(function (q) { return !V.media[q.id] && !V.auto[q.id] && /^(text|broll|host|stat|stamp)$/.test(q.s.type || "text"); }).slice(0, 30);
      if (need.length) jobs.push(api("photo", { q: "test" }).then(function (r) {
        if (!r || r.error || !r.photos) { V.noPhotos = (r && r.error) || "no photos"; return; }
        var i = 0; return pool(need, 3, function (q) { var term = (q.s.search || String(q.s.onscreen || q.s.narration || "").replace(/[^A-Za-z ]/g, " ").split(/\s+/).filter(function (w) { return w.length > 4; }).slice(0, 3).join(" ") || "stock market").slice(0, 60);
          say("Finding photos… " + (++i) + "/" + need.length);
          return api("photo", { q: term, v: o.vertical ? "1" : "" }).then(function (rr) { var ph = rr && rr.photos && rr.photos[q.i % Math.max(1, Math.min(3, rr.photos.length))]; if (!ph) return; return window.stockspotSocial.filingsBlob("img", { u: ph.src }).then(function (b) { if (!b) return; var im = new Image(); im.src = URL.createObjectURL(b); V.auto[q.id] = { el: im, name: "Photo: " + ph.by, by: ph.by }; return new Promise(function (res) { im.onload = res; im.onerror = res; }); }); }); });
      }));
    }
    return Promise.all(jobs);
  }

  /* ================= DATA SEGMENTS (charts, TA, insiders, options, company, fun) ================= */
  var SEGS = [
    ["about", "🏢 What the company does", "20–30 sec intro: products, who pays, where the money comes from"],
    ["candles", "🕯️ Candlestick chart + levels", "Real candles, support/resistance, 50/200-day lines, 52-week high/low, gaps"],
    ["ta", "📐 Technical analysis", "RSI, MACD, volume spikes and a trend verdict"],
    ["insiders", "👤 Insider trades on the chart", "Every insider open-market buy/sell pinned on the price chart"],
    ["options", "🎯 Options positioning", "Biggest call/put bets, put/call ratio, expected move, most-traded contracts (CBOE, delayed)"],
    ["story", "📖 Financial statements as a story", "Income statement, balance sheet and cash flow told like a story with a fun analogy (4–5 scenes)"],
    ["flow", "💸 Money-flow chart", "Where every $100 of revenue goes"],
    ["earnings", "📊 Earnings beat/miss", "Last 8 quarters vs. Wall Street estimates"],
    ["peers", "🏁 Peer comparison", "vs. 3 competitors: growth, margin, debt, valuation"],
    ["thennow", "⏳ Then vs. now", "What they said before vs. what happened"],
    ["poll", "🗳️ 'What would you do?' poll", "A/B question that drives comments"],
    ["countdown", "🔢 Countdown: top 3", "#3… #2… #1 biggest findings"],
    ["scorecard", "🧾 Verdict scorecard", "A–F report card at the end"]
  ];
  function sma(a, n) { var o = [], s = 0; for (var i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; }
  function ema(a, n) { var k = 2 / (n + 1), o = [], e = null; a.forEach(function (v) { e = e == null ? v : v * k + e * (1 - k); o.push(e); }); return o; }
  function rsi(a, n) { n = n || 14; var o = [], g = 0, l = 0; for (var i = 1; i < a.length; i++) { var d = a[i] - a[i - 1], up = Math.max(0, d), dn = Math.max(0, -d); if (i <= n) { g += up; l += dn; o[i] = i === n ? 100 - 100 / (1 + (g / n) / ((l / n) || 1e-9)) : null; if (i === n) { g /= n; l /= n; } } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = 100 - 100 / (1 + g / (l || 1e-9)); } } o[0] = null; return o; }
  function analyze(K) {
    var C = K.map(function (d) { return d.c; }), V2 = K.map(function (d) { return d.v || 0; }), n = K.length, last = C[n - 1], w = K.slice(-252);
    var s50 = sma(C, 50), s200 = sma(C, 200), R = rsi(C, 14), e12 = ema(C, 12), e26 = ema(C, 26), mac = e12.map(function (v, i) { return v - e26[i]; }), sig = ema(mac, 9), hist = mac.map(function (v, i) { return v - sig[i]; });
    var hi = Math.max.apply(null, w.map(function (d) { return d.h; })), lo = Math.min.apply(null, w.map(function (d) { return d.l; })), piv = [];
    for (var i = Math.max(5, n - 252); i < n - 5; i++) { var hh = true, ll = true; for (var j = i - 5; j <= i + 5; j++) { if (K[j].h > K[i].h) hh = false; if (K[j].l < K[i].l) ll = false; } if (hh) piv.push(K[i].h); if (ll) piv.push(K[i].l); }
    piv.sort(function (a, b) { return a - b; }); var cl = []; piv.forEach(function (p) { var g = cl[cl.length - 1]; if (g && (p - g.p) / g.p < .02) { g.p = (g.p * g.n + p) / (g.n + 1); g.n++; } else cl.push({ p: p, n: 1 }); });
    var sup = cl.filter(function (x) { return x.p < last * .995; }).sort(function (a, b) { return (b.n - a.n) || (b.p - a.p); }).slice(0, 2).sort(function (a, b) { return b.p - a.p; }).map(function (x) { return x.p; });
    var res = cl.filter(function (x) { return x.p > last * 1.005; }).sort(function (a, b) { return (b.n - a.n) || (a.p - b.p); }).slice(0, 2).sort(function (a, b) { return a.p - b.p; }).map(function (x) { return x.p; });
    if (!sup.length) sup = [lo]; if (!res.length) res = [hi];
    var gaps = []; for (i = Math.max(1, n - 252); i < n; i++) { var gp = (K[i].o - C[i - 1]) / C[i - 1]; if (Math.abs(gp) > .04) gaps.push({ i: i, t: K[i].t, pct: gp }); } gaps = gaps.sort(function (a, b) { return Math.abs(b.pct) - Math.abs(a.pct); }).slice(0, 3);
    var va = sma(V2, 20), spikes = []; for (i = Math.max(20, n - 252); i < n; i++) if (va[i - 1] && V2[i] > va[i - 1] * 2.5) spikes.push({ i: i, t: K[i].t, x: V2[i] / va[i - 1] }); spikes = spikes.sort(function (a, b) { return b.x - a.x; }).slice(0, 3);
    var cross = null; for (i = n - 1; i > n - 60 && i > 0; i--) { if ((mac[i] - sig[i]) * (mac[i - 1] - sig[i - 1]) < 0) { cross = { up: mac[i] > sig[i], ago: n - 1 - i }; break; } }
    var p50 = s50[n - 1], p200 = s200[n - 1], trend = p50 && p200 ? (last > p50 && p50 > p200 ? "uptrend" : last < p50 && p50 < p200 ? "downtrend" : "choppy, mixed trend") : "not enough history";
    return { last: last, hi: hi, lo: lo, sup: sup, res: res, s50: s50, s200: s200, rsi: R, rsiNow: R[n - 1], mac: mac, sig: sig, hist: hist, cross: cross, gaps: gaps, spikes: spikes, trend: trend, p50: p50, p200: p200 };
  }
  function d$(n) { return n == null || !isFinite(n) ? "—" : "$" + (n >= 100 ? n.toFixed(0) : n.toFixed(2)); }
  function dshort(t) { return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  function getCandles(c) {
    if (V.cand && V.candCik === c.cik) return Promise.resolve(V.cand);
    if (!c.ticker || !window.stockspotSocial || !window.stockspotSocial.candles) return Promise.resolve(null);
    return window.stockspotSocial.candles({ symbol: c.ticker, interval: "1d", start: Date.now() - 730 * 864e5, end: Date.now() }).then(function (r) { var K = r && r.candles ? r.candles.filter(function (d) { return d.c && d.h && d.l; }) : null; if (K && K.length > 30) { V.cand = K; V.candCik = c.cik; V.price = K.slice(-252); V.priceCase = c.cik; return K; } return null; }).catch(function () { return null; });
  }
  function getInsiderTrades(c) {
    if (MEM["ins" + c.cik]) return Promise.resolve(MEM["ins" + c.cik]);
    return loadList(c).then(function (r) { if (r.error) return []; var f4 = r.filings.filter(function (f) { return f.form === "4"; }).slice(0, 30);
      return pool(f4, 4, function (f) { return api("f4", { cik: c.cik, acc: f.acc, doc: f.doc }).then(function (x) { x.f = f; return x; }); }).then(function (all) { MEM["ins" + c.cik] = all.filter(function (x) { return !x.error; }); return MEM["ins" + c.cik]; }); });
  }
  function aiJSON(prompt) { return ai(prompt).then(function (r) { var t = String(r && r.text || "").replace(/```(?:json)?/g, ""), a = t.search(/[\[{]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")); try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; } }); }
  function tenK(c, yearsBack) {
    return loadList(c).then(function (r) { if (r.error) return null; var ks = r.filings.filter(function (f) { return /^(10-K|20-F)$/.test(f.form); }); var f = ks[Math.min(ks.length - 1, yearsBack || 0)]; if (!f) return null;
      return api("doc", { cik: c.cik, acc: f.acc, doc: f.doc }).then(function (d) { return d.error ? null : { f: f, text: d.text, url: secUrl(c.cik, f) }; }); });
  }
  function section(t, a, b) { var i = t.search(a), s = i < 0 ? t : t.slice(i + 200), j = s.search(b); return (j > 0 ? s.slice(0, j) : s).slice(0, 24000); }
  function grade(v, cuts) { return v == null || !isFinite(v) ? "?" : v >= cuts[0] ? "A" : v >= cuts[1] ? "B" : v >= cuts[2] ? "C" : v >= cuts[3] ? "D" : "F"; }

  function storySeg(c, mk, say) {
    say("Turning the financial statements into a story…");
    return loadFacts(c).then(function (F) {
      var Y = F && F.years || [], y = Y[Y.length - 1], q = Y[Y.length - 2] || {}; if (!y || !y.rev) return [];
      var T = c.ticker || c.name, num = function (v) { return v == null ? null : Math.round(v); };
      var facts = { year: y.y, prevYear: q.y, revenue: num(y.rev), revenuePrev: num(q.rev), costOfSales: num(y.cogs), research: num(y.rd), salesAndOverhead: num(y.sga), operatingIncome: num(y.ebit), netIncome: num(y.ni), netIncomePrev: num(q.ni), totalAssets: num(y.ta), totalLiabilities: num(y.tl), equity: num(y.eq), cash: num(y.cash), cashPrev: num(q.cash), longTermDebt: num(y.ltd), longTermDebtPrev: num(q.ltd), cashFromOperations: num(y.cfo), cashFromOperationsPrev: num(q.cfo), capex: num(y.capex), buybacks: num(y.buyb), stockPay: num(y.sbc) };
      return aiJSON("You are the narrator of a hit finance YouTube channel. Turn " + c.name + "'s financial statements into a short STORY anyone would love to listen to: use one simple everyday analogy (a lemonade stand, a family's budget, a house and mortgage, a paycheck), real suspense, and plain words. Use ONLY these numbers (in US dollars; say them rounded, like '4.2 billion'). Compare with the previous year where it is interesting. No investment advice, no accusations.\nNUMBERS: " + JSON.stringify(facts) + "\nReturn ONLY JSON: {\"hook\":\"10-20 spoken words that set up the story\",\"is\":{\"analogy\":\"max 10 words shown on screen\",\"narration\":\"35-55 spoken words about the income statement: money in, costs, what is left\"},\"bs\":{\"analogy\":\"max 10 words\",\"narration\":\"35-55 spoken words about the balance sheet: what they own vs owe, cash vs debt\"},\"cf\":{\"analogy\":\"max 10 words\",\"narration\":\"35-55 spoken words about cash flow: real cash in, what they spent it on, is profit turning into cash\"},\"twist\":{\"onscreen\":\"max 6 words\",\"narration\":\"15-30 spoken words: the one surprising takeaway from all three statements\"}}")
        .then(function (j) { if (!j || !j.is) return [];
          var d = { y: y, q: q };
          return [mk({ type: "stamp", big: "THE MONEY STORY", mood: "neutral", onscreen: "Three statements, one story", narration: j.hook || "Let's read the company's money story." }),
            mk({ type: "is", mood: (y.ni || 0) < 0 ? "bad" : "good", data: Object.assign({ analogy: j.is.analogy }, d), onscreen: "THE INCOME STATEMENT", narration: j.is.narration }),
            mk({ type: "bs", mood: (y.tl || 0) > (y.ta || 1) * .8 ? "bad" : "good", data: Object.assign({ analogy: j.bs.analogy }, d), onscreen: "THE BALANCE SHEET", narration: j.bs.narration }),
            mk({ type: "cf", mood: (y.cfo || 0) < 0 ? "bad" : "good", data: Object.assign({ analogy: j.cf.analogy }, d), onscreen: "THE CASH FLOW", narration: j.cf.narration }),
            mk({ type: "stat", big: j.twist && j.twist.onscreen || "THE TWIST", mood: "neutral", onscreen: "", narration: j.twist && j.twist.narration || "" })].filter(function (z) { return z.narration; }); });
    });
  }
  function stmtHeader(x, W, H, u, tl, title, sub, analogy, col, v) {
    txt(x, title, W / 2, H * .05, (v ? 52 : 58) * u, "#fff", "center", 900, 8 * u); txt(x, sub, W / 2, H * .05 + (v ? 64 : 70) * u, 26 * u, "#a8a29e", "center", 800);
    if (analogy && tl > .5) { var k = back((tl - .5) / .4); x.save(); x.translate(W / 2, H * .05 + (v ? 120 : 128) * u); x.scale(k, k); x.font = "900 " + 30 * u + "px " + FONT; var w = x.measureText("💡 " + analogy).width + 50 * u; x.fillStyle = "#fde047"; roundRect(x, -w / 2, 0, w, 52 * u, 26 * u); x.fill(); txt(x, "💡 " + analogy, 0, 10 * u, 30 * u, "#0c0a09", "center", 900); x.restore(); }
  }
  function yoy(a, b) { return a != null && b ? (a >= b ? "▲ " : "▼ ") + Math.abs((a / b - 1) * 100).toFixed(0) + "% vs last year" : ""; }
  function drawIS(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, y = D.y || {}, q = D.q || {}; if (!y.rev) return; stmtHeader(x, W, H, u, tl, "📄 INCOME STATEMENT", "Money in → costs → what's left (" + y.y + ")", D.analogy, col, v);
    var steps = [["Revenue", y.rev, "#22c55e", 0], ["Cost to make it", -(y.cogs || 0), "#ef4444", 1], ["Research", -(y.rd || 0), "#a78bfa", 1], ["Sales & overhead", -(y.sga || 0), "#f59e0b", 1]].filter(function (z) { return z[1]; });
    var after = steps.reduce(function (a, z) { return a + z[1]; }, 0), other = (y.ni || 0) - after; if (Math.abs(other) > y.rev * .005) steps.push(["Other, interest & tax", other, "#78716c", 1]); steps.push([y.ni >= 0 ? "PROFIT" : "LOSS", y.ni || 0, y.ni >= 0 ? "#22c55e" : "#ef4444", 2]);
    var n = steps.length, L = (v ? 50 : 150) * u, R = W - L, top = H * (v ? .26 : .28), bot = H * (v ? .58 : .64), mx = y.rev, mn = Math.min(0, y.ni || 0), Y = function (val) { return bot - (bot - top) * (val - mn) / (mx - mn || 1); }, bw = (R - L) / n, run = 0, shownN = Math.min(n, Math.floor(p / .6 * n) + 1);
    x.strokeStyle = "rgba(255,255,255,.3)"; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(L, Y(0)); x.lineTo(R, Y(0)); x.stroke();
    steps.forEach(function (z, i) { var k = back((p - i * .6 / n) / (.6 / n)); var a0 = z[3] === 1 ? run : 0, a1 = z[3] === 1 ? run + z[1] : z[1]; if (z[3] !== 1) run = z[1]; else run += z[1]; if (i >= shownN || k <= 0) return;
      var top2 = Y(Math.max(a0, a1)), h2 = Math.max(4 * u, Math.abs(Y(a0) - Y(a1))), bx = L + bw * i + bw * .12; x.fillStyle = z[2]; roundRect(x, bx, top2 + (1 - Math.min(1, k)) * h2 / 2, bw * .76, h2 * Math.min(1, k), 8 * u); x.fill();
      txt(x, (z[1] < 0 ? "−" : "") + fmt(Math.abs(z[1])), bx + bw * .38, top2 - 44 * u, (v ? 24 : 32) * u, "#fff", "center", 900, 6 * u);
      x.font = "800 " + (v ? 18 : 22) * u + "px " + FONT; wrapText(x, z[0].toUpperCase(), bw * .9).slice(0, 2).forEach(function (l, j) { txt(x, l, bx + bw * .38, Y(mn) + 14 * u + j * 26 * u, (v ? 18 : 22) * u, z[3] === 2 ? (z[1] >= 0 ? "#86efac" : "#fca5a5") : "#d6d3d1", "center", 900); }); });
    if (p > .7) { var k2 = back((p - .7) / .2); x.save(); x.translate(W / 2, H * (v ? .7 : .2)); x.scale(k2, k2); var m = y.ni / y.rev * 100; txt(x, "KEEPS " + Math.round(m) + "¢ OF EVERY $1   " + yoy(y.ni, q.ni), 0, 0, 30 * u, m >= 0 ? "#86efac" : "#fca5a5", "center", 900, 6 * u); x.restore(); }
  }
  function drawBS(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, y = D.y || {}, q = D.q || {}; if (!y.ta) return; stmtHeader(x, W, H, u, tl, "⚖️ BALANCE SHEET", "What they own vs. what they owe (" + y.y + ")", D.analogy, col, v);
    var own = y.ta, owe = y.tl || Math.max(0, y.ta - (y.eq || 0)), eq = y.eq != null ? y.eq : own - owe, cx = W / 2, base = H * (v ? .6 : .64), hmax = H * (v ? .28 : .34), bw = (v ? 300 : 360) * u, k = ease(p / .5), tilt = Math.max(-.12, Math.min(.12, (owe - own * .5) / own * .25)) * ease((p - .5) / .3);
    x.save(); x.translate(cx, base - hmax - 40 * u); x.rotate(tilt); x.strokeStyle = "#d6d3d1"; x.lineWidth = 10 * u; x.beginPath(); x.moveTo(-bw * 1.25, 0); x.lineTo(bw * 1.25, 0); x.stroke(); x.restore();
    x.fillStyle = "#d6d3d1"; x.beginPath(); x.moveTo(cx, base - hmax - 40 * u); x.lineTo(cx - 40 * u, base + 20 * u); x.lineTo(cx + 40 * u, base + 20 * u); x.closePath(); x.fill();
    function tower(xc, parts, label) { var tot = parts.reduce(function (a, z) { return a + Math.max(0, z[1]); }, 0), yy = base; txt(x, label, xc, base + 30 * u, (v ? 26 : 32) * u, "#fff", "center", 900, 6 * u);
      parts.forEach(function (z) { if (z[1] <= 0) return; var h = hmax * z[1] / Math.max(own, owe + Math.max(0, eq)) * k; yy -= h; x.fillStyle = z[2]; roundRect(x, xc - bw / 2, yy, bw, Math.max(2 * u, h - 4 * u), 10 * u); x.fill(); if (h > 46 * u) { txt(x, z[0] + " " + fmt(z[1]), xc, yy + h / 2 - 16 * u, (v ? 22 : 26) * u, "#fff", "center", 900, 5 * u); } }); }
    tower(cx - bw * .95, [["Cash", y.cash || 0, "#22c55e"], ["Everything else", own - (y.cash || 0), "#3b82f6"]], "WHAT THEY OWN " + fmt(own));
    tower(cx + bw * .95, [["Debt", y.ltd || 0, "#ef4444"], ["Other bills", Math.max(0, owe - (y.ltd || 0)), "#f97316"], ["Owners' share", Math.max(0, eq), "#a78bfa"]], "OWE + OWNERS " + fmt(owe + Math.max(0, eq)));
    if (p > .7) { var k2 = back((p - .7) / .2); x.save(); x.translate(W / 2, H * (v ? .74 : .2)); x.scale(k2, k2); txt(x, "CASH " + fmt(y.cash) + " (" + (yoy(y.cash, q.cash) || "—") + ")   ·   DEBT " + fmt(y.ltd) + " (" + (yoy(y.ltd, q.ltd) || "—") + ")", 0, 0, (v ? 22 : 28) * u, "#fde047", "center", 900, 6 * u); x.restore(); }
  }
  function drawCF(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, y = D.y || {}, q = D.q || {}; if (y.cfo == null) return; stmtHeader(x, W, H, u, tl, "💵 CASH FLOW", "The real cash that came in and went out (" + y.y + ")", D.analogy, col, v);
    var rows = [["Cash the business made", y.cfo, "in"], ["Spent on buildings & equipment", -(y.capex || 0), "out"], ["Spent buying back its own stock", -(y.buyb || 0), "out"]].filter(function (z) { return z[1]; }), fcf = (y.cfo || 0) - (y.capex || 0);
    var mx = Math.max.apply(null, rows.map(function (z) { return Math.abs(z[1]); }).concat([Math.abs(fcf)])) || 1, L = W * (v ? .5 : .5), half = W * (v ? .4 : .32), top = H * (v ? .3 : .34), rh = (v ? 110 : 120) * u;
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(L, top - 20 * u); x.lineTo(L, top + rows.length * rh * 1.15 + 20 * u); x.stroke();
    rows.forEach(function (z, i) { var k = ease((p - i * .15) / .3); if (k <= 0) return; var y0 = top + i * rh * 1.15, w = half * Math.abs(z[1]) / mx * k, pos = z[1] >= 0; x.fillStyle = pos ? "#22c55e" : "#ef4444"; roundRect(x, pos ? L : L - w, y0, Math.max(6 * u, w), rh * .6, 12 * u); x.fill();
      txt(x, (pos ? "+" : "−") + fmt(Math.abs(z[1])), pos ? L + w + 16 * u : L - w - 16 * u, y0 + rh * .3 - 20 * u, 36 * u, "#fff", pos ? "left" : "right", 900, 6 * u);
      txt(x, (z[2] === "in" ? "⬇️ " : "⬆️ ") + z[0].toUpperCase(), pos ? L - 20 * u : L + 20 * u, y0 + rh * .3 - 14 * u, (v ? 20 : 26) * u, "#e7e5e4", pos ? "right" : "left", 900, 5 * u); });
    if (p > .55) { var k2 = back((p - .55) / .25); x.save(); x.translate(W / 2, top + rows.length * rh * 1.15 + 60 * u); x.scale(k2, k2); txt(x, "FREE CASH FLOW " + (fcf < 0 ? "−" : "") + fmt(Math.abs(fcf)), 0, 0, (v ? 50 : 62) * u, fcf >= 0 ? "#86efac" : "#fca5a5", "center", 900, 9 * u); txt(x, (y.ni != null ? "vs. reported profit " + fmt(y.ni) + "  ·  " : "") + (yoy(y.cfo, q.cfo) ? "cash from business " + yoy(y.cfo, q.cfo) : ""), 0, (v ? 62 : 76) * u, (v ? 22 : 28) * u, "#d6d3d1", "center", 800, 5 * u); x.restore(); }
  }
  // builds scenes for one segment key; returns Promise<array of scenes>
  function buildSeg(c, key, say) {
    var T = c.ticker || c.name, mk = function (o) { o.seg = key; return o; };
    if (key === "candles" || key === "ta" || key === "insiders") return getCandles(c).then(function (K) {
      if (!K) return [mk({ type: "text", narration: "We couldn't load the price chart for this one.", onscreen: "Chart unavailable" })];
      var A = analyze(K), off = (A.last / A.hi - 1) * 100;
      if (key === "candles") return [mk({ type: "candles", mood: off < -20 ? "bad" : "neutral", data: { sup: A.sup, res: A.res, hi: A.hi, lo: A.lo, gaps: A.gaps.map(function (g) { return { t: g.t, pct: g.pct }; }) }, onscreen: "THE CHART",
        narration: "Let's look at the chart. " + T + " trades at " + d$(A.last) + ", " + Math.abs(off).toFixed(0) + " percent " + (off < 0 ? "below" : "above") + " its 52-week high of " + d$(A.hi) + ". Buyers have stepped in near " + A.sup.map(d$).join(" and ") + ", while sellers keep showing up around " + A.res.map(d$).join(" and ") + ". The stock is " + (A.p200 ? (A.last > A.p200 ? "above" : "below") + " its 200-day average, the line traders watch to tell an uptrend from a downtrend." : "too new for a 200-day average.") })];
      if (key === "ta") { var r = A.rsiNow, rs = r > 70 ? "overbought, meaning it ran up fast" : r < 30 ? "oversold, meaning it sold off hard" : "neutral";
        return [mk({ type: "ta", mood: A.trend === "uptrend" ? "good" : A.trend === "downtrend" ? "bad" : "neutral", data: { rsi: r, cross: A.cross, trend: A.trend, spikes: A.spikes.map(function (s) { return { t: s.t, x: s.x }; }) }, onscreen: "THE TECHNICALS",
          narration: "On the technicals: RSI is " + Math.round(r) + ", which is " + rs + ". " + (A.cross ? "MACD crossed " + (A.cross.up ? "up" : "down") + " " + (A.cross.ago ? A.cross.ago + " trading days ago" : "today") + ". " : "") + (A.spikes[0] ? "Volume spiked to " + A.spikes[0].x.toFixed(1) + " times normal on " + dshort(A.spikes[0].t) + ". " : "") + "Overall, this is a " + A.trend + "." })]; }
      return getInsiderTrades(c).then(function (all) { var tr = []; all.forEach(function (x) { var who = x.owners.map(function (o) { return o.name; }).join(", "); x.tx.forEach(function (t) { if (!t.deriv && (t.code === "S" || t.code === "P") && t.price) tr.push({ t: +new Date(t.date), code: t.code, v: t.shares * t.price, who: who }); }); });
        var sold = tr.filter(function (x) { return x.code === "S"; }).reduce(function (a, x) { return a + x.v; }, 0), bought = tr.filter(function (x) { return x.code === "P"; }).reduce(function (a, x) { return a + x.v; }, 0), big = tr.slice().sort(function (a, b) { return b.v - a.v; })[0];
        return [mk({ type: "insiders", mood: sold > bought * 3 && sold > 1e6 ? "bad" : bought > sold ? "good" : "neutral", data: { tr: tr.slice(0, 60) }, onscreen: "WHAT INSIDERS DID",
          narration: tr.length ? "Now watch what insiders did with their own money. In the filings we pulled, insiders sold " + fmt(sold).replace("$", "") + " dollars of stock and bought " + fmt(bought).replace("$", "") + " dollars on the open market" + (big ? ", with the biggest " + (big.code === "S" ? "sale" : "purchase") + " by " + big.who.split(",")[0] + " on " + dshort(big.t) : "") + "." : "Insiders made no open-market buys or sells in the recent filings." })]; });
    });
    if (key === "options") return api("opts", { sym: c.ticker || "" }).then(function (o) {
      if (!o || o.error) return [mk({ type: "text", narration: "", onscreen: "", _skip: (o && o.error) || "no options" })];
      var lean = o.pcOI > 1.2 ? "a bearish lean" : o.pcOI < .7 ? "a bullish lean" : "fairly balanced";
      return [mk({ type: "options", mood: o.pcOI > 1.2 ? "bad" : o.pcOI < .7 ? "good" : "neutral", data: o, onscreen: "WHERE TRADERS ARE BETTING",
        narration: "Here's where options traders are positioned for the " + new Date(o.exp + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" }) + " expiration. The biggest call bets sit at " + d$(o.topCalls[0] && o.topCalls[0].k) + ", and the biggest put bets at " + d$(o.topPuts[0] && o.topPuts[0].k) + ". There are " + o.pcOI.toFixed(2) + " puts for every call, " + lean + ". Options are pricing a move of about " + (o.move / o.price * 100).toFixed(0) + " percent either way by then." })];
    });
    if (key === "story") return storySeg(c, mk, say);
    if (key === "flow") return loadFacts(c).then(function (F) { var y = F && F.years && F.years[F.years.length - 1]; if (!y || !y.rev) return []; var r = y.rev, cg = Math.max(0, y.cogs || 0), rd = Math.max(0, y.rd || 0), sg = Math.max(0, y.sga || 0), ni = y.ni || 0, other = Math.max(0, r - cg - rd - sg - Math.max(0, ni)), p = function (v) { return Math.round(v / r * 100); };
      return [mk({ type: "flow", mood: ni < 0 ? "bad" : "good", data: { y: y.y, rev: r, cogs: cg, rd: rd, sga: sg, other: other, ni: ni }, onscreen: "FOLLOW THE MONEY",
        narration: "Follow the money. Out of every hundred dollars " + T + " brought in last year, " + (cg ? "about " + p(cg) + " went to making what it sells, " : "") + (rd ? p(rd) + " to research, " : "") + (sg ? p(sg) + " to sales and overhead, " : "") + (ni >= 0 ? "and " + p(ni) + " dollars ended up as profit." : "and it still lost " + Math.abs(p(ni)) + " dollars on top of that.") })]; });
    if (key === "earnings") return api("earn", { sym: c.ticker || "" }).then(function (E) { if (!E || E.error || !E.q || !E.q.length) return [mk({ type: "text", narration: "", onscreen: "", _skip: (E && E.error) || "no earnings" })];
      var b = E.q.filter(function (x) { return x.rep >= x.est; }).length, m = E.q.length - b, lst = E.q[E.q.length - 1];
      return [mk({ type: "earnings", mood: b >= m ? "good" : "bad", data: E, onscreen: "THE TRACK RECORD", narration: "Earnings track record: in the last " + E.q.length + " quarters, " + T + " beat Wall Street's estimates " + b + " times and missed " + m + " times. Most recently it " + (lst.rep >= lst.est ? "beat" : "missed") + " by " + Math.abs(lst.sp || 0).toFixed(0) + " percent." })]; });
    if (key === "peers") return aiJSON("List the 3 closest US-listed public competitors of " + c.name + " (" + (c.ticker || "") + ") by business overlap. Return ONLY JSON: [\"TICK1\",\"TICK2\",\"TICK3\"].").then(function (L) {
      L = (Array.isArray(L) ? L : []).filter(function (t) { return /^[A-Z.]{1,6}$/.test(t) && t !== c.ticker; }).slice(0, 3); var all = [{ ticker: c.ticker, cik: c.cik, name: c.name, me: true }];
      return pool(L, 3, function (t) { return api("lookup", { q: t }).then(function (r) { var h = r.hits && r.hits.filter(function (x) { return x.ticker === t; })[0]; if (h) all.push({ ticker: h.ticker, cik: String(h.cik), name: h.name }); }); }).then(function () {
        return pool(all, 3, function (p) { return api("facts", { cik: p.cik }).then(function (F) { var Y = F.years || [], y = Y[Y.length - 1], q = Y[Y.length - 2]; if (y) { p.g = y.rev && q && q.rev ? y.rev / q.rev - 1 : null; p.m = y.rev ? y.ni / y.rev : null; p.d = y.ta ? (y.ltd || 0) / y.ta : null; p.rev = y.rev; p.sh = y.sh; } }); }); }).then(function () {
        all = all.filter(function (p) { return p.g != null || p.m != null; }); if (all.length < 2) return [];
        var me = all[0], best = function (f, hi) { return all.slice().sort(function (a, b) { return hi ? (b[f] || -9) - (a[f] || -9) : (a[f] || 9) - (b[f] || 9); })[0]; };
        return [mk({ type: "peers", mood: "neutral", data: { all: all }, onscreen: "VS. THE COMPETITION", narration: "How does " + T + " stack up against " + all.slice(1).map(function (p) { return p.ticker; }).join(", ") + "? On revenue growth, " + (best("g", 1) === me ? T + " leads the pack" : best("g", 1).ticker + " leads, and " + T + " grew " + pct(me.g)) + ". On profit margin, " + (best("m", 1) === me ? T + " comes out on top" : best("m", 1).ticker + " is the most profitable") + "." })]; }); });
    if (key === "about") { say("Reading the annual report for 'what they do'…"); return Promise.all([tenK(c, 0), loadFacts(c)]).then(function (rs) { var k = rs[0], F = rs[1], txt = k ? section(k.text, /item\s*1\.?\s*business/i, /item\s*1a\.?\s*risk/i) : "";
      return aiJSON("From this annual-report business section, explain what " + c.name + " does for a YouTube audience that has never heard of it. Return ONLY JSON: {\"oneLiner\":\"max 12 words\",\"items\":[{\"emoji\":\"one emoji\",\"name\":\"product/segment, max 4 words\",\"share\":\"share of revenue like 45% if stated, else empty\"}] (3-5 items),\"customers\":\"who pays them, max 12 words\",\"narration1\":\"25-40 spoken words: what they sell and to whom\",\"narration2\":\"20-35 spoken words: how they make money, using only facts in the text\"}\nTEXT:\n" + (txt || "(no 10-K text; use only widely known facts and keep it generic)") + "\nLatest annual revenue: " + fmt(F && F.years && F.years.length ? F.years[F.years.length - 1].rev : null))
        .then(function (j) { if (!j) return []; return [mk({ type: "about", mood: "neutral", data: { one: j.oneLiner, items: j.items || [], cust: j.customers, part: 1 }, onscreen: "WHO IS " + T, narration: j.narration1 }), mk({ type: "about", mood: "neutral", data: { one: j.oneLiner, items: j.items || [], cust: j.customers, part: 2, rev: F && F.years && F.years.length ? F.years[F.years.length - 1].rev : null }, onscreen: "HOW THEY MAKE MONEY", narration: j.narration2 })]; }); }); }
    if (key === "thennow") { say("Comparing an older annual report with today…"); return Promise.all([tenK(c, 2), loadFacts(c)]).then(function (rs) { var k = rs[0], F = rs[1]; if (!k) return [];
      var txt = section(k.text, /management'?s discussion|outlook|strategy|we (?:expect|believe|intend|plan)/i, /quantitative and qualitative|item\s*8/i);
      return aiJSON("From this older " + k.f.form + " (filed " + k.f.date + "), find ONE forward-looking promise or goal management stated, quoted EXACTLY (max 35 words). Compare it with these actual later yearly numbers: " + JSON.stringify((F && F.years || []).slice(-4)) + ". Return ONLY JSON: {\"quote\":\"exact words\",\"then\":\"" + k.f.date.slice(0, 4) + "\",\"now\":\"what actually happened, max 14 words, with a number\",\"verdict\":\"delivered|missed|mixed\",\"narration\":\"30-45 spoken words comparing them, fair and factual\"}\nTEXT:\n" + txt).then(function (j) {
        var norm = function (x) { return String(x || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }; if (!j || !j.quote || norm(k.text).indexOf(norm(j.quote)) < 0) return [];
        return [mk({ type: "thennow", mood: j.verdict === "delivered" ? "good" : j.verdict === "missed" ? "bad" : "neutral", data: { quote: j.quote, then: j.then, now: j.now, verdict: j.verdict, src: k.f.form + " filed " + k.f.date }, onscreen: "THEN VS. NOW", narration: j.narration })]; }); }); }
    if (key === "poll") return aiJSON("For a YouTube investigation of " + c.name + ", write one engaging viewer poll based on this evidence. Return ONLY JSON: {\"q\":\"question, max 12 words\",\"a\":\"option A, max 5 words\",\"b\":\"option B, max 5 words\",\"reveal\":\"one factual line from the evidence, max 18 words\",\"narration\":\"25-35 spoken words: ask the question, tell viewers to comment A or B, then give the reveal\"}\nEVIDENCE:\n" + (evList(c) || c.name).slice(0, 8000)).then(function (j) { return j ? [mk({ type: "poll", mood: "neutral", data: j, onscreen: j.q, narration: j.narration })] : []; });
    if (key === "countdown") return aiJSON("Pick the 3 most important findings for a YouTube countdown about " + c.name + " from this evidence. Order from #3 (least) to #1 (biggest). Each must come from the evidence; include its [S#]. Return ONLY JSON: [{\"n\":3,\"title\":\"max 6 words\",\"src\":\"S#\",\"narration\":\"20-30 spoken words starting with 'Number three'\"},{\"n\":2,...},{\"n\":1,...}]\nEVIDENCE:\n" + (evList(c) || "none").slice(0, 12000)).then(function (L) {
      if (!Array.isArray(L) || !L.length) return []; var out = [mk({ type: "stamp", big: c.fmt === "built" ? "TOP 3" : "TOP 3 RED FLAGS", mood: c.fmt === "built" ? "good" : "bad", onscreen: "Counting down the biggest findings", narration: "Let's count down the " + (c.fmt === "built" ? "three biggest reasons to pay attention." : "three biggest red flags.") })];
      L.slice(0, 3).forEach(function (x) { out.push(mk({ type: "count", mood: c.fmt === "built" ? "good" : "bad", data: { n: x.n, title: x.title }, src: String(x.src || "").replace(/[\[\]]/g, ""), onscreen: x.title, narration: x.narration })); }); return out; });
    if (key === "scorecard") return Promise.all([loadFacts(c), getInsiderTrades(c), loadList(c)]).then(function (rs) { var Y = rs[0] && rs[0].years || [], y = Y[Y.length - 1] || {}, q = Y[Y.length - 2] || {};
      var g = y.rev && q.rev ? y.rev / q.rev - 1 : null, cash = y.cfo != null && y.rev ? y.cfo / y.rev : null, debt = y.ta ? (y.ltd || 0) / y.ta : null, sold = 0, bought = 0;
      (rs[1] || []).forEach(function (x) { x.tx.forEach(function (t) { if (!t.deriv && t.price) { if (t.code === "S") sold += t.shares * t.price; if (t.code === "P") bought += t.shares * t.price; } }); });
      var flags = rs[2] && rs[2].filings ? rs[2].filings.filter(function (f) { var x = formFlag(f); return x && x[0] === "🔥" && new Date(f.date) > new Date(Date.now() - 3 * 365 * 864e5); }).length : 0;
      var G = [["Growth", grade(g, [.2, .08, 0, -.1]), g == null ? "" : "Revenue " + (g >= 0 ? "+" : "") + (g * 100).toFixed(0) + "%"], ["Cash", grade(cash, [.2, .1, .02, -.05]), cash == null ? "" : (cash * 100).toFixed(0) + "¢ cash per $1 sales"], ["Debt", grade(debt == null ? null : -debt, [-.1, -.25, -.4, -.6]), debt == null ? "" : (debt * 100).toFixed(0) + "% of assets"], ["Insiders", bought > sold ? "A" : sold < 1e6 ? "B" : sold < 1e7 ? "C" : sold < 5e7 ? "D" : "F", "Sold " + fmt(sold) + " · Bought " + fmt(bought)], ["Red flags", flags === 0 ? "A" : flags === 1 ? "C" : flags === 2 ? "D" : "F", flags + " serious filing flags in 3 yrs"]];
      return [mk({ type: "scorecard", mood: "neutral", data: { G: G }, onscreen: "THE REPORT CARD", narration: "Final report card. " + G.map(function (x) { return x[0] + ": " + x[1] + "."; }).join(" ") + " Do your own research, and tell me your grade in the comments." })]; });
    return Promise.resolve([]);
  }
  var SEGPOS = { story: .42, about: .1, candles: .3, ta: .32, insiders: .34, options: .36, flow: .5, earnings: .52, peers: .54, thennow: .45, poll: .62, countdown: .82, scorecard: 1 };
  function addSegments(c, keys, say) {
    var B = (c.board || []).filter(function (s) { return !s.seg || keys.indexOf(s.seg) < 0; }), made = {}, skipped = [];
    return pool(keys, 2, function (k) { say("Building " + k + "…"); return buildSeg(c, k, say).then(function (sc) { sc = (sc || []).filter(function (s) { if (s._skip) { skipped.push(k + ": " + s._skip); return false; } return s.narration; }); if (!sc.length && !skipped.some(function (x) { return x.indexOf(k + ":") === 0; })) skipped.push(k + ": not enough data"); made[k] = sc; }).catch(function (e) { skipped.push(k + ": " + e.message); }); })
      .then(function () {
        var base = B.filter(function (s) { return !s.seg; }).length || 1;
        keys.slice().sort(function (a, b) { return SEGPOS[b] - SEGPOS[a]; }).forEach(function (k) { if (!made[k] || !made[k].length) return; var target = SEGPOS[k] >= 1 ? B.length : Math.min(B.length, Math.round(base * SEGPOS[k])), idx = 0, seen = 0;
          for (idx = 0; idx < B.length && seen < target; idx++) if (!B[idx].seg) seen++;
          if (SEGPOS[k] >= 1) { var last = B.length; for (var j = B.length - 1; j >= 0; j--) if (/disclaim|not investment advice|subscribe/i.test(B[j].narration || "")) last = j; idx = last; }
          Array.prototype.splice.apply(B, [idx, 0].concat(made[k])); });
        c.board = retime(B); save(); return skipped; });
  }
  function narrationText(c) { return (c.board || []).map(function (s) { return String(s.narration || "").trim(); }).filter(Boolean).join("\n\n"); }

  /* ---------- renderers for data scenes ---------- */
  function chartBox(W, H, u, v) { return { x0: (v ? 70 : 140) * u, x1: W - (v ? 180 : 260) * u, y0: H * (v ? .2 : .2), y1: H * (v ? .6 : .7) }; }
  function drawCandles(x, W, H, u, tl, p, c, s, col, v, withIns) {
    var K = V.cand; if (!K) return kinetic(x, "CHART LOADING…", W, H, u, tl, col, function () { return false; }, null, 70 * u);
    var A = s.data || {}, N = v ? 70 : 120, all = analyze(K), S = K.slice(-N), off = K.length - S.length, b = chartBox(W, H, u, v), lo = Infinity, hi = -Infinity;
    S.forEach(function (d) { lo = Math.min(lo, d.l); hi = Math.max(hi, d.h); }); (A.sup || []).concat(A.res || []).forEach(function (L) { if (L > lo * .85 && L < hi * 1.15) { lo = Math.min(lo, L); hi = Math.max(hi, L); } }); var pad = (hi - lo) * .06; lo -= pad; hi += pad;
    var X = function (i) { return b.x0 + (b.x1 - b.x0) * (i + .5) / S.length; }, Y = function (val) { return b.y1 - (b.y1 - b.y0) * (val - lo) / (hi - lo); }, cw = Math.max(2 * u, (b.x1 - b.x0) / S.length * .62);
    x.fillStyle = "rgba(0,0,0,.35)"; roundRect(x, b.x0 - 30 * u, b.y0 - 90 * u, b.x1 - b.x0 + 60 * u + (v ? 130 : 200) * u, b.y1 - b.y0 + 160 * u, 20 * u); x.fill();
    txt(x, "$" + c.ticker + " · DAILY CHART", b.x0, b.y0 - 76 * u, 38 * u, "#fff", "left", 900);
    for (var gi = 0; gi <= 4; gi++) { var gv = lo + (hi - lo) * gi / 4, gy = Y(gv); x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 1; x.beginPath(); x.moveTo(b.x0, gy); x.lineTo(b.x1, gy); x.stroke(); txt(x, d$(gv), b.x1 + 14 * u, gy - 15 * u, 28 * u, "#d6d3d1", "left", 800); }
    var shown = Math.floor(S.length * ease(p / .4));
    for (var i = 0; i < shown; i++) { var d = S[i], up = d.c >= d.o, cc = up ? "#22c55e" : "#ef4444"; x.strokeStyle = cc; x.fillStyle = cc; x.lineWidth = Math.max(1, 1.5 * u); x.beginPath(); x.moveTo(X(i), Y(d.h)); x.lineTo(X(i), Y(d.l)); x.stroke(); var yt = Y(Math.max(d.o, d.c)), yb = Y(Math.min(d.o, d.c)); x.fillRect(X(i) - cw / 2, yt, cw, Math.max(1.5 * u, yb - yt)); }
    var mp = ease((p - .4) / .2); [[all.s50, "#38bdf8", "50-DAY"], [all.s200, "#f59e0b", "200-DAY"]].forEach(function (m, mi) { if (mp <= 0) return; x.strokeStyle = m[1]; x.lineWidth = 4 * u; x.beginPath(); var st = false, lastI = Math.floor(S.length * mp) - 1; for (var k = 0; k <= lastI; k++) { var mv = m[0][off + k]; if (mv == null) continue; st ? x.lineTo(X(k), Y(mv)) : x.moveTo(X(k), Y(mv)); st = true; } x.stroke(); var lv = m[0][off + lastI]; if (lv != null && mp >= 1) txt(x, m[2] + " AVG", X(lastI) - 10 * u, Y(lv) + (mi ? 10 : -44) * u, 28 * u, m[1], "right", 900, 6 * u); });
    var lp = ease((p - .58) / .25);
    if (lp > 0) {
      [[A.sup || [], "#22c55e", "SUPPORT"], [A.res || [], "#ef4444", "RESISTANCE"]].forEach(function (g) { g[0].forEach(function (L, j) { if (L < lo || L > hi) return; var yy = Y(L); x.globalAlpha = .18; x.fillStyle = g[1]; x.fillRect(b.x0, yy - 10 * u, (b.x1 - b.x0) * lp, 20 * u); x.globalAlpha = 1; x.setLineDash([14 * u, 8 * u]); x.strokeStyle = g[1]; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(b.x0, yy); x.lineTo(b.x0 + (b.x1 - b.x0) * lp, yy); x.stroke(); x.setLineDash([]); if (lp > .9) { x.fillStyle = g[1]; roundRect(x, b.x0 + 10 * u, yy - 54 * u, 360 * u, 44 * u, 8 * u); x.fill(); txt(x, g[2] + " " + d$(L), b.x0 + 24 * u, yy - 48 * u, 30 * u, "#fff", "left", 900); } }); });
      [[A.hi, "52-WK HIGH"], [A.lo, "52-WK LOW"]].forEach(function (h) { if (!h[0] || h[0] < lo || h[0] > hi) return; var yy = Y(h[0]); x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 2 * u; x.setLineDash([4 * u, 6 * u]); x.beginPath(); x.moveTo(b.x1 - (b.x1 - b.x0) * .3 * lp, yy); x.lineTo(b.x1, yy); x.stroke(); x.setLineDash([]); txt(x, h[1] + " " + d$(h[0]), b.x1 - 10 * u, yy - 38 * u, 26 * u, "#fff", "right", 900, 5 * u); });
      (A.gaps || []).forEach(function (g) { for (var k = 0; k < S.length; k++) if (S[k].t >= g.t) { if (k === 0) return; x.strokeStyle = "#fde047"; x.lineWidth = 3 * u; x.strokeRect(X(k) - cw * 1.5, Y(Math.max(S[k].o, S[k - 1].c)) - 8 * u, cw * 3, Math.abs(Y(S[k].o) - Y(S[k - 1].c)) + 16 * u); txt(x, "GAP " + (g.pct > 0 ? "+" : "") + (g.pct * 100).toFixed(0) + "%", X(k), Y(Math.max(S[k].o, S[k - 1].c)) - 50 * u, 28 * u, "#fde047", "center", 900, 6 * u); return; } });
    }
    if (withIns && A.tr) { var ip = ease((p - .35) / .45); A.tr.forEach(function (t, j) { if (j / A.tr.length > ip) return; for (var k = 0; k < S.length; k++) if (S[k].t >= t.t) { var sell = t.code === "S", yy = sell ? Y(S[k].h) - 30 * u : Y(S[k].l) + 30 * u, r = Math.min(30, 8 + Math.sqrt(t.v / 1e5) * 3) * u; x.fillStyle = sell ? "rgba(239,68,68,.85)" : "rgba(34,197,94,.9)"; x.beginPath(); x.arc(X(k), yy, r, 0, 7); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 2 * u; x.stroke(); if (t.v > 1e6) txt(x, (sell ? "SOLD " : "BOUGHT ") + fmt(t.v), X(k), yy + (sell ? -r - 38 * u : r + 6 * u), 28 * u, "#fff", "center", 900, 6 * u); return; } });
      var ls = b.y1 + 20 * u; x.fillStyle = "rgba(239,68,68,.9)"; x.beginPath(); x.arc(b.x0 + 12 * u, ls + 14 * u, 10 * u, 0, 7); x.fill(); txt(x, "INSIDER SALE", b.x0 + 30 * u, ls - 2 * u, 26 * u, "#fff", "left", 900); x.fillStyle = "rgba(34,197,94,.9)"; x.beginPath(); x.arc(b.x0 + 250 * u, ls + 14 * u, 10 * u, 0, 7); x.fill(); txt(x, "INSIDER BUY", b.x0 + 268 * u, ls - 2 * u, 26 * u, "#fff", "left", 900); }
    var lastD = S[Math.max(0, shown - 1)]; if (lastD && shown) { x.fillStyle = col[0]; roundRect(x, b.x1 + 6 * u, Y(lastD.c) - 24 * u, 150 * u, 48 * u, 8 * u); x.fill(); txt(x, d$(lastD.c), b.x1 + 81 * u, Y(lastD.c) - 17 * u, 30 * u, "#fff", "center", 900); }
  }
  function drawTA(x, W, H, u, tl, p, c, s, col, v) {
    var K = V.cand, D = s.data || {}; if (!K) return kinetic(x, "TECHNICALS", W, H, u, tl, col, function () { return false; }, null, 80 * u);
    var A = analyze(K), N = v ? 70 : 120, off = K.length - N, L = v ? 60 * u : 140 * u, R = W - (v ? 60 : 140) * u, X = function (i) { return L + (R - L) * (i + .5) / N; }, k = ease(p / .5);
    kinetic(x, "THE TECHNICALS", W, H, u, tl, col, function () { return false; }, H * .08, (v ? 58 : 60) * u);
    // RSI panel
    var y0 = H * (v ? .2 : .17), y1 = H * (v ? .33 : .34), Yr = function (r) { return y1 - (y1 - y0) * r / 100; };
    x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(L, y0, R - L, y1 - y0); x.fillStyle = "rgba(239,68,68,.15)"; x.fillRect(L, Yr(100), R - L, Yr(70) - Yr(100)); x.fillStyle = "rgba(34,197,94,.15)"; x.fillRect(L, Yr(30), R - L, Yr(0) - Yr(30));
    txt(x, "RSI " + Math.round(A.rsiNow) + (A.rsiNow > 70 ? " · OVERBOUGHT" : A.rsiNow < 30 ? " · OVERSOLD" : " · NEUTRAL"), L + 14 * u, y0 + 10 * u, 32 * u, A.rsiNow > 70 ? "#fca5a5" : A.rsiNow < 30 ? "#86efac" : "#fff", "left", 900, 5 * u);
    x.strokeStyle = "#a78bfa"; x.lineWidth = 4 * u; x.beginPath(); for (var i = 0; i < N * k; i++) { var r = A.rsi[off + i]; if (r == null) continue; i ? x.lineTo(X(i), Yr(r)) : x.moveTo(X(i), Yr(r)); } x.stroke();
    // MACD histogram
    var m0 = y1 + 40 * u, m1 = m0 + (y1 - y0) * .9, mx = 0; for (i = 0; i < N; i++) mx = Math.max(mx, Math.abs(A.hist[off + i] || 0)); var mid = (m0 + m1) / 2, kk = ease((p - .25) / .4);
    x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(L, m0, R - L, m1 - m0); txt(x, "MACD" + (A.cross ? " · CROSSED " + (A.cross.up ? "UP ▲" : "DOWN ▼") + " " + A.cross.ago + "D AGO" : ""), L + 14 * u, m0 + 10 * u, 32 * u, A.cross ? (A.cross.up ? "#86efac" : "#fca5a5") : "#fff", "left", 900, 5 * u);
    for (i = 0; i < N * kk; i++) { var h = A.hist[off + i] || 0, hh = h / (mx || 1) * (m1 - m0) / 2 * .9; x.fillStyle = h >= 0 ? "rgba(34,197,94,.85)" : "rgba(239,68,68,.85)"; x.fillRect(X(i) - 2 * u, hh >= 0 ? mid - hh : mid, Math.max(2 * u, (R - L) / N * .6), Math.abs(hh)); }
    // volume
    var v0 = m1 + 40 * u, v1 = v0 + (y1 - y0) * .7, vm = 0; for (i = 0; i < N; i++) vm = Math.max(vm, K[off + i].v || 0); var vk = ease((p - .45) / .35);
    txt(x, "VOLUME" + (A.spikes[0] ? " · SPIKE " + A.spikes[0].x.toFixed(1) + "× ON " + dshort(A.spikes[0].t).toUpperCase() : ""), L + 14 * u, v0 - 40 * u, 30 * u, "#fde047", "left", 900, 5 * u);
    for (i = 0; i < N * vk; i++) { var vv = K[off + i].v || 0, sp = A.spikes.some(function (q) { return q.i === off + i; }); x.fillStyle = sp ? "#fde047" : "rgba(255,255,255,.35)"; var bh = vv / (vm || 1) * (v1 - v0); x.fillRect(X(i) - 2 * u, v1 - bh, Math.max(2 * u, (R - L) / N * .6), bh); }
    if (p > .75) { var sk = back((p - .75) / .15), word = A.trend.toUpperCase(), tc = A.trend === "uptrend" ? "#22c55e" : A.trend === "downtrend" ? "#ef4444" : "#f59e0b"; x.save(); x.translate(W / 2, H * (v ? .64 : .5)); x.rotate(-.06); x.scale(sk, sk); x.font = "900 " + 70 * u + "px " + FONT; var ww = x.measureText(word).width + 60 * u; x.fillStyle = "rgba(0,0,0,.75)"; roundRect(x, -ww / 2, -55 * u, ww, 110 * u, 16 * u); x.fill(); x.strokeStyle = tc; x.lineWidth = 8 * u; x.stroke(); txt(x, word, 0, -38 * u, 70 * u, tc, "center", 900); x.restore(); }
  }
  function drawOptions(x, W, H, u, tl, p, c, s, col, v) {
    var o = s.data || {}, S0 = o.strikes || [], S = S0.length > 14 ? S0.filter(function (r, i) { return Math.abs(r.k - o.price) / o.price < .15; }).slice(0, 14) : S0, n = S.length; if (!n) { S = S0.slice(0, 14); n = S.length; } if (!n) return;
    kinetic(x, "WHERE TRADERS ARE BETTING", W, H, u, tl, col, function () { return false; }, H * .06, (v ? 52 : 56) * u);
    var top = H * (v ? .16 : .17), bot = H * (v ? .5 : .56), cx = W / 2, half = (W * (v ? .38 : .3)), mx = 0; S.forEach(function (r) { mx = Math.max(mx, r.c, r.p); });
    var rowH = (bot - top) / n, k = ease(p / .5);
    txt(x, "◀ PUT BETS (bearish)", cx - 20 * u, top - 50 * u, 30 * u, "#fca5a5", "right", 900); txt(x, "CALL BETS (bullish) ▶", cx + 20 * u, top - 50 * u, 30 * u, "#86efac", "left", 900);
    S.slice().reverse().forEach(function (r, i) { var y = top + i * rowH, h = Math.max(4 * u, rowH * .7), near = Math.abs(r.k - o.price) / o.price < .012;
      x.fillStyle = "rgba(239,68,68,.85)"; x.fillRect(cx - 60 * u - half * r.p / mx * k, y, half * r.p / mx * k, h); x.fillStyle = "rgba(34,197,94,.85)"; x.fillRect(cx + 60 * u, y, half * r.c / mx * k, h);
      txt(x, d$(r.k), cx, y + h / 2 - 14 * u, 26 * u, near ? "#fde047" : "#e7e5e4", "center", 900); });
    var py = top + (n - 1 - S.reduce(function (a, r, i) { return Math.abs(r.k - o.price) < Math.abs(S[a].k - o.price) ? i : a; }, 0)) * rowH + rowH * .35;
    if (p > .35) { x.strokeStyle = "#fde047"; x.lineWidth = 3 * u; x.setLineDash([10 * u, 8 * u]); x.beginPath(); x.moveTo(cx - half - 80 * u, py); x.lineTo(cx + half + 80 * u, py); x.stroke(); x.setLineDash([]); txt(x, "PRICE " + d$(o.price), cx + half + 70 * u, py - 38 * u, 30 * u, "#fde047", "right", 900, 6 * u); }
    if (p > .55) { var st = back((p - .55) / .2), by = bot + 30 * u, items = [["PUT/CALL", o.pcOI.toFixed(2), o.pcOI > 1.2 ? "#fca5a5" : o.pcOI < .7 ? "#86efac" : "#fff"], ["EXPECTED MOVE", "±" + (o.move / o.price * 100).toFixed(0) + "%", "#fde047"], ["MAX PAIN", d$(o.maxPain), "#c4b5fd"], ["EXPIRES", new Date(o.exp + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase(), "#fff"]];
      items.forEach(function (it, i) { var bw = (W - 200 * u) / 4, bx = 100 * u + i * bw; x.save(); x.translate(bx + bw / 2, by + 50 * u); x.scale(st, st); x.fillStyle = "rgba(0,0,0,.6)"; roundRect(x, -bw / 2 + 10 * u, -50 * u, bw - 20 * u, 100 * u, 14 * u); x.fill(); txt(x, it[0], 0, -40 * u, (v ? 18 : 20) * u, "#a8a29e", "center", 900); txt(x, it[1], 0, -12 * u, (v ? 34 : 44) * u, it[2], "center", 900); x.restore(); }); }
    txt(x, "Open interest by strike · CBOE delayed data" + (o.asof ? " · " + String(o.asof).slice(0, 10) : ""), W / 2, H - 46 * u, 18 * u, "#78716c", "center", 700);
  }
  function drawAbout(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, it = (D.items || []).slice(0, 5);
    txt(x, (c.ticker ? "$" + c.ticker + " · " : "") + c.name.toUpperCase(), W / 2, H * .08, 30 * u, "#a8a29e", "center", 900);
    x.font = "900 " + (v ? 58 : 64) * u + "px " + FONT; wrapText(x, (D.part === 2 ? "HOW THEY MAKE MONEY" : D.one || "").toUpperCase(), W * .85).slice(0, 2).forEach(function (l, i) { txt(x, l, W / 2, H * .13 + i * 74 * u, (v ? 58 : 64) * u, "#fff", "center", 900, 8 * u); });
    var n = it.length || 1, cols = v ? 1 : Math.min(n, 5), cw = v ? W * .8 : (W - 200 * u) / cols, ch = v ? 150 * u : 300 * u;
    it.forEach(function (q, i) { var k = back((tl - .4 - i * .35) / .4); if (k <= 0) return; var cx = v ? W / 2 : 100 * u + cw * (i + .5), cy = v ? H * .3 + i * 170 * u : H * .5; x.save(); x.translate(cx, cy); x.scale(k, k);
      x.fillStyle = "rgba(255,255,255,.1)"; x.strokeStyle = "rgba(255,255,255,.25)"; x.lineWidth = 2 * u; roundRect(x, -cw / 2 + 14 * u, -ch / 2, cw - 28 * u, ch, 22 * u); x.fill(); x.stroke();
      if (v) { txt(x, q.emoji || "•", -cw / 2 + 50 * u, -40 * u, 70 * u, "#fff", "left", 400); txt(x, String(q.name || "").toUpperCase(), -cw / 2 + 150 * u, -28 * u, 34 * u, "#fff", "left", 900); if (q.share) txt(x, q.share, cw / 2 - 40 * u, -28 * u, 40 * u, col[0], "right", 900); }
      else { txt(x, q.emoji || "•", 0, -ch / 2 + 30 * u, 90 * u, "#fff", "center", 400); x.font = "900 " + 30 * u + "px " + FONT; wrapText(x, String(q.name || "").toUpperCase(), cw - 60 * u).slice(0, 2).forEach(function (l, j) { txt(x, l, 0, 10 * u + j * 36 * u, 30 * u, "#fff", "center", 900); }); if (q.share) txt(x, q.share, 0, ch / 2 - 70 * u, 46 * u, col[0], "center", 900); }
      x.restore(); });
    if (D.part === 2 && p > .5) { var k2 = back((p - .5) / .2); x.save(); x.translate(W / 2, H * (v ? .66 : .72)); x.scale(k2, k2); txt(x, "WHO PAYS: " + String(D.cust || "").toUpperCase(), 0, 0, (v ? 30 : 34) * u, "#fde047", "center", 900, 6 * u); if (D.rev) txt(x, fmt(D.rev) + " A YEAR IN REVENUE", 0, 50 * u, 40 * u, "#fff", "center", 900, 6 * u); x.restore(); }
  }
  function drawFlow(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}; if (!D.rev) return; var parts = [["Making the product", D.cogs, "#64748b"], ["Research", D.rd, "#8b5cf6"], ["Sales & overhead", D.sga, "#f59e0b"], ["Other costs, interest & tax", D.other, "#78716c"], [D.ni >= 0 ? "PROFIT" : "LOSS", Math.abs(D.ni), D.ni >= 0 ? "#22c55e" : "#ef4444"]].filter(function (q) { return q[1] > 0; });
    kinetic(x, "WHERE EVERY $100 GOES", W, H, u, tl, col, function () { return false; }, H * .07, (v ? 56 : 62) * u);
    var x0 = (v ? 70 : 160) * u, x1 = W * (v ? .5 : .55), top = H * .2, hgt = H * (v ? .4 : .5), tot = parts.reduce(function (a, q) { return a + q[1]; }, 0), k = ease(p / .7);
    x.fillStyle = "#e7e5e4"; x.fillRect(x0, top, 40 * u, hgt); x.save(); x.translate(x0 - 20 * u, top + hgt / 2); x.rotate(-Math.PI / 2); txt(x, "REVENUE " + fmt(D.rev) + " (" + D.y + ")", 0, -20 * u, 26 * u, "#fff", "center", 900); x.restore();
    var yL = top, yR = top - 10 * u, gap = 26 * u, hR = hgt - gap * (parts.length - 1);
    parts.forEach(function (q, i) { var h = hgt * q[1] / tot, h2 = hR * q[1] / tot, kk = ease((k * parts.length) - i); if (kk > 0) { var xe = x0 + 40 * u + (x1 - x0 - 40 * u) * kk; x.globalAlpha = .75; x.fillStyle = q[2]; x.beginPath(); x.moveTo(x0 + 40 * u, yL); x.bezierCurveTo((x0 + x1) / 2, yL, (x0 + x1) / 2, yR, xe, yR); x.lineTo(xe, yR + h2); x.bezierCurveTo((x0 + x1) / 2, yR + h2, (x0 + x1) / 2, yL + h, x0 + 40 * u, yL + h); x.closePath(); x.fill(); x.globalAlpha = 1;
        if (kk >= 1) { x.fillStyle = q[2]; x.fillRect(x1, yR, 30 * u, h2); var lab = "$" + Math.round(q[1] / D.rev * 100) + "  " + q[0].toUpperCase(); txt(x, lab, x1 + 50 * u, yR + h2 / 2 - 22 * u, (q[0] === "PROFIT" || q[0] === "LOSS" ? 44 : 32) * u, q[0] === "PROFIT" ? "#86efac" : q[0] === "LOSS" ? "#fca5a5" : "#fff", "left", 900, 6 * u); } }
      yL += h; yR += h2 + gap; });
  }
  function drawEarnings(x, W, H, u, tl, p, c, s, col, v) {
    var Q = (s.data || {}).q || []; if (!Q.length) return; kinetic(x, "BEAT OR MISS?", W, H, u, tl, col, function () { return false; }, H * .07, (v ? 60 : 66) * u);
    var L = (v ? 60 : 160) * u, R = W - L, base = H * (v ? .42 : .46), mh = H * (v ? .16 : .2), mx = 0; Q.forEach(function (q) { mx = Math.max(mx, Math.abs(q.sp || 0)); }); mx = Math.max(mx, 5);
    x.strokeStyle = "rgba(255,255,255,.4)"; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(L, base); x.lineTo(R, base); x.stroke(); txt(x, "ESTIMATE", L, base + 8 * u, 18 * u, "#a8a29e", "left", 800);
    Q.forEach(function (q, i) { var k = back((tl - .3 - i * .25) / .35); if (k <= 0) return; var bw = (R - L) / Q.length, bx = L + bw * i + bw * .2, hh = Math.abs(q.sp || 0) / mx * mh * Math.min(1, k), beat = q.rep >= q.est;
      x.fillStyle = beat ? "#22c55e" : "#ef4444"; roundRect(x, bx, beat ? base - hh : base, bw * .6, Math.max(6 * u, hh), 8 * u); x.fill();
      txt(x, (q.sp >= 0 ? "+" : "") + (q.sp || 0).toFixed(0) + "%", bx + bw * .3, beat ? base - hh - 44 * u : base + hh + 10 * u, (v ? 24 : 30) * u, beat ? "#86efac" : "#fca5a5", "center", 900, 5 * u);
      txt(x, beat ? "BEAT" : "MISS", bx + bw * .3, beat ? base + 14 * u : base - 36 * u, (v ? 16 : 20) * u, "#fff", "center", 900);
      txt(x, String(q.d).slice(2, 7).replace("-", "/"), bx + bw * .3, base + mh + 50 * u, (v ? 16 : 20) * u, "#a8a29e", "center", 800); });
  }
  function drawPeers(x, W, H, u, tl, p, c, s, col, v) {
    var A = (s.data || {}).all || []; if (!A.length) return; var M = [["REVENUE GROWTH", "g"], ["PROFIT MARGIN", "m"], ["DEBT / ASSETS (lower is better)", "d"]], mi = Math.min(2, Math.floor(p * 3)), m = M[mi], lp = (p * 3) % 1;
    kinetic(x, "VS. THE COMPETITION", W, H, u, tl, col, function () { return false; }, H * .07, (v ? 56 : 62) * u);
    txt(x, m[0], W / 2, H * .2, 40 * u, "#fde047", "center", 900, 6 * u);
    var vals = A.map(function (a) { return a[m[1]]; }), mx = Math.max.apply(null, vals.map(function (q) { return Math.abs(q || 0); })) || 1, L = W * (v ? .3 : .28), R = W * .88, top = H * .3, rh = H * (v ? .08 : .1), k = ease(lp / .5);
    A.slice().sort(function (a, b) { return (b[m[1]] || -9) - (a[m[1]] || -9); }).forEach(function (a, i) { var y = top + i * rh * 1.25, val = a[m[1]] || 0, w = (R - L) * Math.abs(val) / mx * k;
      txt(x, "$" + a.ticker, L - 20 * u, y + rh / 2 - 22 * u, (v ? 34 : 40) * u, a.me ? col[0] : "#fff", "right", 900, 5 * u);
      x.fillStyle = a.me ? col[0] : "rgba(255,255,255,.35)"; roundRect(x, L, y, Math.max(8 * u, w), rh, 12 * u); x.fill(); txt(x, (val * 100).toFixed(0) + "%", L + Math.max(8 * u, w) + 16 * u, y + rh / 2 - 20 * u, 36 * u, "#fff", "left", 900, 5 * u); });
  }
  function drawCount(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, k = back(tl / .45), sz = (v ? 360 : 420) * u; x.save(); x.translate(W / 2, H * (v ? .3 : .36)); x.scale(Math.min(1.3, 2.4 - 1.4 * Math.min(1, k)), Math.min(1.3, 2.4 - 1.4 * Math.min(1, k))); x.rotate((1 - Math.min(1, k)) * .3); x.globalAlpha = Math.min(1, tl * 3);
    x.shadowColor = col[0]; x.shadowBlur = 90 * u; txt(x, "#" + D.n, 0, -sz / 2, sz, col[0], "center", 900, 16 * u); x.shadowBlur = 0; x.restore(); x.globalAlpha = 1;
    if (tl > .6) kinetic(x, D.title || s.onscreen, W, H, u, tl - .6, col, function () { return false; }, H * (v ? .5 : .62), (v ? 62 : 66) * u);
    var e = evFor(c, s.src); if (e && p > .5) { x.font = "500 " + 30 * u + "px Georgia,serif"; var L = wrapText(x, "“" + e.text.slice(0, 160) + (e.text.length > 160 ? "…" : "") + "”", W * .7).slice(0, 2); x.globalAlpha = ease((p - .5) / .2); L.forEach(function (l, i) { txt(x, l, W / 2, H * (v ? .62 : .72) + i * 40 * u, 30 * u, "#e7e5e4", "center", 500, 6 * u); }); x.globalAlpha = 1; }
  }
  function drawPoll(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}; txt(x, "🗳️ YOU DECIDE", W / 2, H * .1, 40 * u, "#fde047", "center", 900, 6 * u);
    x.font = "900 " + (v ? 64 : 72) * u + "px " + FONT; wrapText(x, String(D.q || "").toUpperCase(), W * .85).slice(0, 3).forEach(function (l, i) { var k = back((tl - i * .15) / .4); x.save(); x.translate(W / 2, H * .2 + i * 84 * u); x.scale(Math.max(0, k), Math.max(0, k)); txt(x, l, 0, 0, (v ? 64 : 72) * u, "#fff", "center", 900, 9 * u); x.restore(); });
    var rv = p > .62; [["A", D.a, "#38bdf8"], ["B", D.b, "#f472b6"]].forEach(function (o, i) { var k = back((tl - .8 - i * .2) / .35); if (k <= 0) return; var bw = v ? W * .8 : W * .36, bh = 130 * u, bx = v ? W / 2 : W / 2 + (i ? 1 : -1) * (bw / 2 + 30 * u), by = H * (v ? .44 + i * .11 : .52); x.save(); x.translate(bx, by); x.scale(k, k); x.globalAlpha = rv ? .5 : 1;
      x.fillStyle = o[2]; roundRect(x, -bw / 2, -bh / 2, bw, bh, 26 * u); x.fill(); txt(x, o[0], -bw / 2 + 50 * u, -40 * u, 70 * u, "#0c0a09", "left", 900); txt(x, String(o[1] || "").toUpperCase(), 30 * u, -24 * u, (v ? 38 : 44) * u, "#0c0a09", "center", 900); x.restore(); x.globalAlpha = 1; });
    if (!rv && p > .3) { var left = Math.max(0, Math.ceil((.62 - p) * s._dur)); txt(x, "COMMENT A OR B  ·  " + left, W / 2, H * (v ? .64 : .64), 34 * u, "#fde047", "center", 900, 6 * u); }
    if (rv) { var k3 = back((p - .62) / .2); x.save(); x.translate(W / 2, H * (v ? .62 : .6)); x.scale(k3, k3); x.fillStyle = "rgba(0,0,0,.8)"; x.font = "900 " + 40 * u + "px " + FONT; var L2 = wrapText(x, "THE DATA SAYS: " + String(D.reveal || "").toUpperCase(), W * .8).slice(0, 3); roundRect(x, -W * .43, -20 * u, W * .86, L2.length * 50 * u + 40 * u, 18 * u); x.fill(); L2.forEach(function (l, i) { txt(x, l, 0, i * 50 * u, 40 * u, i ? "#fff" : "#fde047", "center", 900); }); x.restore(); }
  }
  function drawScorecard(x, W, H, u, tl, p, c, s, col, v) {
    var G = (s.data || {}).G || []; x.fillStyle = "#f5f5f4"; var cw = v ? W * .88 : W * .62, ch = H * (v ? .58 : .66), cx = (W - cw) / 2, cy = H * (v ? .1 : .07); x.save(); x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 50 * u; roundRect(x, cx, cy, cw, ch, 16 * u); x.fill(); x.restore();
    txt(x, "REPORT CARD", W / 2, cy + 30 * u, (v ? 54 : 56) * u, "#1c1917", "center", 900); txt(x, (c.ticker ? "$" + c.ticker + " · " : "") + c.name, W / 2, cy + 96 * u, 26 * u, "#78716c", "center", 800);
    var rh = (ch - 170 * u) / G.length, gc = { A: "#16a34a", B: "#65a30d", C: "#d97706", D: "#ea580c", F: "#dc2626", "?": "#78716c" };
    G.forEach(function (g, i) { var y = cy + 150 * u + i * rh, k = (p * (G.length + 1)) - i - .5; x.strokeStyle = "rgba(0,0,0,.1)"; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(cx + 40 * u, y + rh - 4 * u); x.lineTo(cx + cw - 40 * u, y + rh - 4 * u); x.stroke();
      txt(x, g[0].toUpperCase(), cx + 50 * u, y + rh / 2 - 34 * u, (v ? 38 : 42) * u, "#1c1917", "left", 900); txt(x, g[2] || "", cx + 50 * u, y + rh / 2 + 14 * u, (v ? 20 : 22) * u, "#78716c", "left", 700);
      if (k > 0) { var sk = back(Math.min(1, k / .6)), sc = 2.5 - 1.5 * Math.min(1, sk); x.save(); x.translate(cx + cw - 110 * u, y + rh / 2); x.rotate(-.12); x.scale(sc, sc); x.globalAlpha = Math.min(1, k * 2); x.strokeStyle = gc[g[1]]; x.lineWidth = 6 * u; x.beginPath(); x.arc(0, 0, 52 * u, 0, 7); x.stroke(); txt(x, g[1], 0, -44 * u, 84 * u, gc[g[1]], "center", 900); x.restore(); x.globalAlpha = 1; } });
  }
  function drawThenNow(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, k1 = ease(tl / .5), k2 = ease((p - .45) / .25), half = v ? W : W / 2;
    x.save(); x.translate(v ? 0 : -(1 - k1) * W * .5, 0); x.fillStyle = "#f5f5f4"; var px = v ? 60 * u : 70 * u, py = v ? H * .12 : H * .2, pw = half - px * 2, ph = v ? H * .32 : H * .52; roundRect(x, px, py, pw, ph, 12 * u); x.fill();
    txt(x, "THEN · " + (D.then || ""), px + 30 * u, py + 24 * u, 30 * u, "#78716c", "left", 900); txt(x, "WHAT THEY SAID", px + 30 * u, py + 64 * u, 40 * u, "#1c1917", "left", 900);
    x.font = "500 " + 32 * u + "px Georgia,serif"; wrapText(x, "“" + (D.quote || "") + "”", pw - 60 * u).slice(0, v ? 5 : 7).forEach(function (l, i) { txt(x, l, px + 30 * u, py + 130 * u + i * 44 * u, 32 * u, "#1c1917", "left", 500); });
    txt(x, "SOURCE: " + (D.src || "").toUpperCase(), px + 30 * u, py + ph - 40 * u, 18 * u, "#a8a29e", "left", 800); x.restore();
    if (k2 > 0) { var nx = v ? 60 * u : half + 70 * u, ny = v ? H * .48 : H * .2, nw = half - (v ? 120 : 140) * u, vc = D.verdict === "delivered" ? "#22c55e" : D.verdict === "missed" ? "#ef4444" : "#f59e0b"; x.save(); x.globalAlpha = k2; x.translate(0, (1 - k2) * 60 * u);
      x.fillStyle = "rgba(0,0,0,.65)"; x.strokeStyle = vc; x.lineWidth = 5 * u; roundRect(x, nx, ny, nw, ph, 12 * u); x.fill(); x.stroke(); txt(x, "NOW", nx + 30 * u, ny + 24 * u, 30 * u, vc, "left", 900); txt(x, "WHAT HAPPENED", nx + 30 * u, ny + 64 * u, 40 * u, "#fff", "left", 900);
      x.font = "900 " + 46 * u + "px " + FONT; wrapText(x, String(D.now || "").toUpperCase(), nw - 60 * u).slice(0, 4).forEach(function (l, i) { txt(x, l, nx + 30 * u, ny + 140 * u + i * 56 * u, 46 * u, "#fff", "left", 900); }); x.restore(); x.globalAlpha = 1;
      if (p > .75) { var sk = back((p - .75) / .15), w = (D.verdict || "mixed").toUpperCase(); x.save(); x.translate(W / 2, v ? H * .86 : H * .84); x.rotate(-.1); x.scale(sk, sk); x.strokeStyle = vc; x.lineWidth = 10 * u; x.font = "900 " + 80 * u + "px " + FONT; var ww = x.measureText(w).width + 60 * u; roundRect(x, -ww / 2, -55 * u, ww, 110 * u, 14 * u); x.stroke(); txt(x, w, 0, -40 * u, 80 * u, vc, "center", 900); x.restore(); } }
  }

  /* ================= 🌅 MORNING WATCHLIST ================= */
  var ETF = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
  function et(t) { var o = {}; ETF.formatToParts(new Date(t)).forEach(function (p) { o[p.type] = p.value; }); var h = +o.hour % 24; return { d: o.year + "-" + o.month + "-" + o.day, m: h * 60 + +o.minute }; }
  function todayET() { return et(Date.now()).d; }
  function niceDay(d) { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); }
  function toOpen() { var n = et(Date.now()), left = 570 - n.m; return left > 0 && left < 600 ? left : 0; }
  function roundLv(p) { var st = p < 20 ? 1 : p < 100 ? 5 : p < 500 ? 10 : 50; return [Math.floor(p / st) * st, Math.ceil(p / st) * st]; }
  function mResearch(sym, say, ecal) {
    var R = { sym: sym, when: Date.now() }, ss = window.stockspotSocial;
    var dP = ss.candles({ symbol: sym, interval: "1d", start: Date.now() - 400 * 864e5, end: Date.now() }).catch(function () { return {}; });
    var iP = ss.candles({ symbol: sym, interval: "5m", start: Date.now() - 4 * 864e5, end: Date.now(), ext: "1" }).catch(function () { return {}; });
    var nP = api("news", { sym: sym }).catch(function () { return {}; });
    var sP = api("lookup", { q: sym }).then(function (r) { var h = r.hits && r.hits.filter(function (x) { return x.ticker === sym; })[0]; if (!h) return null; R.name = h.name; R.cik = String(h.cik);
      return api("list", { cik: h.cik }).then(function (L) { if (L.error) return null; var cut = Date.now() - 6 * 864e5; return L.filings.filter(function (f) { return +new Date(f.date) >= cut; }).slice(0, 12).map(function (f) { var fl = formFlag(f); return { form: f.form, date: f.date, items: f.items, flag: fl ? fl[1] : "", hot: fl ? fl[0] : "", url: secUrl(h.cik, f) }; }); }); }).catch(function () { return null; });
    return Promise.all([dP, iP, nP, sP]).then(function (rs) {
      var today = todayET(), D = (rs[0].candles || []).filter(function (d) { return d.c && d.h; }), I = (rs[1].candles || []).filter(function (d) { return d.c; });
      R.name = R.name || rs[0].name || sym; R.news = (rs[2].items || []).slice(0, 8); R.filings = rs[3] || []; R.earn = ecal && ecal[sym] || null;
      if (D.length < 20) { R.error = "Not enough price history for " + sym; return R; }
      var Dc = D.filter(function (d) { return et(d.t).d < today; }), prev = Dc[Dc.length - 1];
      var byDay = {}; I.forEach(function (b) { var e = et(b.t); (byDay[e.d] = byDay[e.d] || []).push({ b: b, m: e.m }); });
      var tb = byDay[today] || [], pm = tb.filter(function (x) { return x.m >= 240 && x.m < 570; }).map(function (x) { return x.b; }), rth = tb.filter(function (x) { return x.m >= 570 && x.m < 960; }).map(function (x) { return x.b; });
      var last = I.length ? I[I.length - 1].c : prev.c;
      R.prev = { h: prev.h, l: prev.l, c: prev.c, o: prev.o, v: prev.v, d: et(prev.t).d }; R.last = last; R.gap = last / prev.c - 1; R.open = rth.length > 0;
      var pmv = pm.reduce(function (a, b) { return a + (b.v || 0); }, 0), rv = rth.reduce(function (a, b) { return a + (b.v || 0); }, 0);
      R.pm = pm.length ? { h: Math.max.apply(null, pm.map(function (b) { return b.h || b.c; })), l: Math.min.apply(null, pm.map(function (b) { return b.l || b.c; })), v: pmv > 0 ? pmv : null } : null;
      R.todayVol = rth.length && rv > 0 ? rv : null; R.openPx = rth.length ? rth[0].o : null;
      var vols = Dc.map(function (d) { return d.v || 0; }), avg20 = vols.slice(-21, -1).reduce(function (a, b) { return a + b; }, 0) / Math.max(1, Math.min(20, vols.length - 1));
      var l5 = Dc.slice(-5).filter(function (d) { return d.v > 0; });
      R.vol = l5.length && avg20 > 0 && prev.v > 0 ? { last5: l5.map(function (d) { return { d: et(d.t).d, v: d.v, up: d.c >= d.o }; }), avg20: avg20, rvol: prev.v / avg20 } : null;
      var A = analyze(Dc), w5 = Dc.slice(-5), cand = [["Yesterday's high", prev.h], ["Yesterday's low", prev.l], ["Gap fill (yesterday's close)", prev.c], ["5-day high", Math.max.apply(null, w5.map(function (d) { return d.h; }))], ["5-day low", Math.min.apply(null, w5.map(function (d) { return d.l; }))], ["52-week high", A.hi], ["52-week low", A.lo], ["50-day average", A.p50], ["200-day average", A.p200]];
      if (R.pm) { cand.push(["Premarket high", R.pm.h]); cand.push(["Premarket low", R.pm.l]); }
      A.sup.forEach(function (v) { cand.push(["Support (buyers stepped in before)", v]); }); A.res.forEach(function (v) { cand.push(["Resistance (sellers before)", v]); });
      roundLv(last).forEach(function (v) { cand.push(["Round number", v]); });
      var seen = [], lv = cand.filter(function (c2) { return c2[1] && isFinite(c2[1]) && Math.abs(c2[1] / last - 1) < .35; }).sort(function (a, b) { return Math.abs(a[1] - last) - Math.abs(b[1] - last); }).filter(function (c2) { if (seen.some(function (v) { return Math.abs(v / c2[1] - 1) < .004; })) return false; seen.push(c2[1]); return true; });
      R.above = lv.filter(function (c2) { return c2[1] > last; }).slice(0, 4).map(function (c2) { return { label: c2[0], v: +c2[1].toFixed(2) }; });
      R.below = lv.filter(function (c2) { return c2[1] <= last; }).slice(0, 4).map(function (c2) { return { label: c2[0], v: +c2[1].toFixed(2) }; });
      R.trend = A.trend; R.rsi = Math.round(A.rsiNow || 50);
      R.bars = Dc.slice(-30).map(function (d) { return [d.t, +d.o.toFixed(2), +d.h.toFixed(2), +d.l.toFixed(2), +d.c.toFixed(2), d.v || 0]; });
      say("Writing the game plan for " + sym + "…");
      return aiJSON("You are a sharp, energetic day-trading YouTuber recording a pre-market watchlist. Write the plan for " + sym + " (" + R.name + ") using ONLY these facts. Levels must be numbers from the LEVELS list. Never promise outcomes; say 'I'm watching for'. No investment advice.\nFACTS: price " + last.toFixed(2) + " (" + (R.gap * 100).toFixed(1) + "% vs yesterday's close " + prev.c.toFixed(2) + ")" + (R.open ? ", the market is already open" + (R.openPx ? " (opened at " + R.openPx.toFixed(2) + ")" : "") : ", before the open") + (R.pm && R.pm.v ? ", premarket volume " + Math.round(R.pm.v) : "") + (R.todayVol ? ", volume so far today " + Math.round(R.todayVol) : "") + (R.vol ? ", yesterday's volume " + Math.round(prev.v) + " vs 20-day average " + Math.round(R.vol.avg20) : "") + ", daily trend: " + A.trend + ", RSI " + R.rsi + ". Only talk about volume numbers that are listed here; if none are listed, do not mention volume at all. Never say a number is zero or unavailable" + ".\nLEVELS ABOVE: " + R.above.map(function (x) { return x.label + " " + x.v; }).join("; ") + "\nLEVELS BELOW: " + R.below.map(function (x) { return x.label + " " + x.v; }).join("; ") + "\nNEWS (last 48h): " + (R.news.map(function (n) { return "- " + n.title + " (" + n.time + ")"; }).join("\n") || "none") + "\nSEC FILINGS (last 6 days): " + (R.filings.map(function (f) { return f.date + " " + f.form + " " + f.flag; }).join("; ") || "none") + "\nEARNINGS: " + (R.earn ? R.earn.date : "none soon") +
        "\nReturn ONLY JSON: {\"headline\":\"max 6 words\",\"catalyst\":\"max 14 words, or 'No fresh catalyst'\",\"bias\":\"long|short|both|wait\",\"long\":{\"trigger\":\"e.g. Holds above 182.40\",\"target\":\"e.g. 185.10\",\"stop\":\"e.g. Below 181.20\"},\"short\":{\"trigger\":\"...\",\"target\":\"...\",\"stop\":\"...\"},\"n1\":\"18-28 spoken words: what's happening and the catalyst (mention volume only if a volume number is listed in FACTS)\",\"n2\":\"18-28 spoken words: the key levels to watch\",\"n3\":\"20-32 spoken words: the long and short game plan\"}").then(function (j) { R.plan = j || null; return R; });
    });
  }
  function mBoard(M) {
    var L = M.syms.map(function (s) { return M.res[s]; }).filter(function (r) { return r && !r.error && r.plan && r.inc !== false; }), day = niceDay(M.date), B = [];
    var mk = function (o) { o.seg = "m"; return o; };
    if (M.clip) B.push(mk({ type: "myclip", narration: "", onscreen: "" }));
    B.push(mk({ type: "lineup", mood: "neutral", data: { list: L.map(function (r) { return { sym: r.sym, gap: r.gap, head: r.plan.headline }; }), open: toOpen(), day: day }, onscreen: "TODAY'S WATCHLIST", narration: "Good morning! It's " + day.split(",")[0] + ", and here's my watchlist before the bell: " + L.map(function (r) { return r.sym; }).join(", ") + ". Levels, catalysts, and the game plan for each. Let's go." }));
    if (M.mkt && M.mkt.length) B.push(mk({ type: "market", mood: M.mkt[0].gap >= 0 ? "good" : "bad", data: { list: M.mkt }, onscreen: "THE MARKET", narration: "First, the market. " + M.mkt.map(function (q) { return q.sym + " is " + (q.gap >= 0 ? "up " : "down ") + Math.abs(q.gap * 100).toFixed(1) + " percent"; }).join(", and ") + " in the premarket." }));
    L.forEach(function (r) { var d = { sym: r.sym, r: { sym: r.sym, name: r.name, last: r.last, gap: r.gap, pm: r.pm, vol: r.vol, todayVol: r.todayVol, above: r.above, below: r.below, bars: r.bars, plan: r.plan, trend: r.trend, rsi: r.rsi } };
      B.push(mk({ type: "mcard", mood: r.gap >= 0 ? "good" : "bad", data: d, onscreen: r.plan.headline, narration: r.plan.n1 }));
      B.push(mk({ type: "mlevels", mood: "neutral", data: d, onscreen: "KEY LEVELS", narration: r.plan.n2 }));
      B.push(mk({ type: "mplan", mood: r.plan.bias === "short" ? "bad" : r.plan.bias === "long" ? "good" : "neutral", data: d, onscreen: "THE GAME PLAN", narration: r.plan.n3 })); });
    B.push(mk({ type: "text", mood: "neutral", onscreen: "WHICH ONE ARE YOU TRADING?", narration: "That's the list. Which one are you trading today? Tell me in the comments. This is not financial advice, and I may trade these stocks today. See you at the bell." }));
    return retime(B);
  }
  function pMorning(el) {
    var M = S.morning = S.morning && S.morning.date === todayET() ? S.morning : { date: todayET(), syms: (S.morning && S.morning.syms) || [], res: {} };
    var left = toOpen();
    el.innerHTML = '<div class="ff-help"><b class="h">📍 Your morning routine (about 10 minutes)</b><ol style="list-style:none;padding-left:0"><li>1. Add today\'s tickers: type them, or click <b>📥 Pick from my Trading day list</b>.</li><li>2. Click <b>🔎 Research all</b>. Revatour finds levels, premarket moves, volume, news, SEC filings and earnings dates, then writes a long/short game plan for each.</li><li>3. Check the plans and edit anything (it\'s your call).</li><li>4. Click <b>🎬 Build today\'s video</b>. It opens in 🎥 Make Video, where <b>🤖 Make AI voice</b> narrates it automatically. Then export.</li><li>5. Make a Short per ticker with the buttons at the bottom.</li></ol></div>' +
      '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0">🌅 Morning Watchlist · ' + esc(niceDay(M.date)) + '</h2><span class="ff-tag" style="font-size:.9rem">' + (left ? "🔔 Market opens in " + Math.floor(left / 60) + "h " + (left % 60) + "m" : "Market hours / after the open") + '</span></div>' +
      '<div class="ff-row" style="margin-top:12px"><input type="text" id="mAdd" placeholder="Type tickers, e.g. NVDA TSLA SMCI" style="max-width:420px"><button class="ff-btn" id="mAddB">+ Add</button><button class="ff-btn ghost" id="mWL">📥 Pick from my Trading day list</button><button class="ff-btn ghost sm" id="mClr">Clear all</button></div><div id="mWLbox" style="display:none;margin-top:10px"></div>' +
      '<div class="ff-chips" style="margin-top:12px">' + (M.syms.length ? M.syms.map(function (s2) { return '<button class="on" data-mrm="' + s2 + '" title="Remove">' + s2 + ' ✕</button>'; }).join("") : '<span class="ff-sub">No tickers yet.</span>') + '</div>' +
      '<div class="ff-row" style="margin-top:12px"><button class="ff-btn red" id="mGo">🔎 Research all (' + M.syms.length + ')</button><span class="ff-sub" id="mMsg" style="margin:0"></span></div></div>' +
      clipCard(M) + '<div id="mList">' + M.syms.map(function (s2) { return mCardHtml(M.res[s2], s2); }).join("") + '</div>' +
      (Object.keys(M.res).some(function (k) { return M.res[k] && M.res[k].plan; }) ? '<div class="ff-card"><h2>🎬 Make the video</h2><div class="ff-row"><button class="ff-btn red" id="mBuild">🎬 Build today\'s video</button><span class="ff-sub" style="margin:0">Then in 🎥 Make Video: <b>🤖 Make AI voice</b> → <b>▶ Play</b> → <b>⬇ Export</b>.</span></div><h3>📱 Shorts (one per ticker)</h3><div class="ff-row">' + M.syms.filter(function (s2) { return M.res[s2] && M.res[s2].plan; }).map(function (s2) { return '<button class="ff-btn ghost sm" data-msh="' + s2 + '">📱 $' + s2 + ' Short</button>'; }).join("") + '</div><h3>📝 YouTube title & description</h3><textarea id="mDesc" style="min-height:200px">' + esc(mDesc(M)) + '</textarea><div class="ff-row" style="margin-top:6px"><button class="ff-btn ghost sm" id="mCpD">Copy</button></div></div>' : '');
    function addSyms(t) { String(t || "").toUpperCase().split(/[\s,;]+/).forEach(function (x) { x = x.replace(/^\$/, ""); if (/^[A-Z][A-Z.]{0,5}$/.test(x) && M.syms.indexOf(x) < 0 && M.syms.length < 12) M.syms.push(x); }); save(); paint(); }
    $("#mAddB").onclick = function () { addSyms($("#mAdd").value); }; $("#mAdd").onkeydown = function (e) { if (e.key === "Enter") addSyms(this.value); };
    $("#mClr").onclick = function () { M.syms = []; M.res = {}; save(); paint(); };
    $$("[data-mrm]").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-mrm"); M.syms = M.syms.filter(function (x) { return x !== k; }); delete M.res[k]; save(); paint(); }; });
    $("#mWL").onclick = function () { var box = $("#mWLbox"); box.style.display = "block"; box.innerHTML = '<span class="ff-spin"></span> Loading your Trading day list…';
      var SD = window.StockDay, okSym = function (x) { return /^[A-Z]{1,5}(\.[A-Z])?$/.test(x); };
      Promise.all([SD && SD.alLoad ? SD.alLoad().catch(function () {}) : null, window.StockWatch && window.StockWatch.load ? window.StockWatch.load().catch(function () {}) : null, typeof wlLoad === "function" ? Promise.resolve(wlLoad()).catch(function () {}) : null]).then(function () {
        var board = SD && SD.al ? (SD.al().board || {}) : {}, tk = SD && SD.todayISO ? SD.todayISO() : todayET(), day = tk, items = (board[tk] && board[tk].items) || [];
        if (!items.length) { var ks = Object.keys(board).filter(function (k) { return board[k] && board[k].items && board[k].items.length; }).sort(); if (ks.length) { day = ks[ks.length - 1]; items = board[day].items; } }
        var dayL = items.map(function (i) { return String(i.sym || "").toUpperCase(); }).filter(okSym), main = ((window.StockWatch && window.StockWatch.list && window.StockWatch.list()) || (window.WL && window.WL.syms) || []).filter(function (x) { return okSym(x) && dayL.indexOf(x) < 0; });
        if (!dayL.length && !main.length) { box.innerHTML = '<p class="ff-sub">Your Trading day list and main watchlist are both empty. Type tickers above instead.</p>'; return; }
        var chips = function (L, on) { return '<div class="ff-chips">' + L.map(function (s2) { return '<button data-mwl="' + s2 + '" class="' + ((on || M.syms.indexOf(s2) > -1) ? "on" : "") + '">' + s2 + '</button>'; }).join("") + '</div>'; };
        box.innerHTML = (dayL.length ? '<p class="ff-sub" style="margin:0 0 6px"><b>📅 Trading day list' + (day === tk ? " (today)" : " (from " + esc(day) + ")") + '</b>. All selected; click any to unselect:</p>' + chips(dayL, true) : '<p class="ff-sub">Nothing on today\'s Trading day list yet.</p>') +
          (main.length ? '<p class="ff-sub" style="margin:10px 0 6px"><b>⭐ Main watchlist</b>. Click to add:</p>' + chips(main, false) : '') + '<button class="ff-btn sm" id="mWLok" style="margin-top:8px">Add selected</button>';
        $$("[data-mwl]").forEach(function (b2) { b2.onclick = function () { b2.classList.toggle("on"); }; });
        $("#mWLok").onclick = function () { addSyms($$("[data-mwl].on").map(function (b2) { return b2.getAttribute("data-mwl"); }).join(" ")); }; }); };
    $("#mGo").onclick = function () {
      if (!M.syms.length) return toast("Add at least one ticker."); var msg = $("#mMsg"), b = $("#mGo"); b.disabled = true; msg.innerHTML = '<span class="ff-spin"></span> Getting the earnings calendar…';
      api("ecal", { syms: M.syms.join(",") }).catch(function () { return {}; }).then(function (ec) { var done = 0;
        var mkt = ["SPY", "QQQ"].map(function (sy) { return window.stockspotSocial.candles({ symbol: sy, interval: "5m", start: Date.now() - 4 * 864e5, end: Date.now(), ext: "1" }).then(function (r) { var I = (r.candles || []).filter(function (d) { return d.c; }); var d1 = window.stockspotSocial.candles({ symbol: sy, interval: "1d", start: Date.now() - 10 * 864e5, end: Date.now() }); return d1.then(function (dd) { var D = (dd.candles || []).filter(function (d) { return d.c && et(d.t).d < todayET(); }); var pc = D.length ? D[D.length - 1].c : null, last = I.length ? I[I.length - 1].c : pc; return pc ? { sym: sy, gap: last / pc - 1, last: last } : null; }); }).catch(function () { return null; }); });
        Promise.all(mkt).then(function (m) { M.mkt = m.filter(Boolean); save(); });
        return pool(M.syms.slice(), 2, function (sy) { msg.innerHTML = '<span class="ff-spin"></span> Researching ' + sy + '… (' + done + '/' + M.syms.length + ' done)'; return mResearch(sy, function (t) { msg.innerHTML = '<span class="ff-spin"></span> ' + esc(t); }, ec && ec.dates).then(function (R) { M.res[sy] = R; done++; save(); var slot = $('[data-mcard="' + sy + '"]'); if (slot) slot.outerHTML = mCardHtml(R, sy); }).catch(function (e) { M.res[sy] = { sym: sy, error: e.message }; done++; }); });
      }).then(function () { b.disabled = false; save(); paint(); toast("Research done. Check the plans, then build the video."); });
    };
    $$("[data-mpe]").forEach(function (inp) { inp.onchange = function () { var a = inp.getAttribute("data-mpe").split("|"), r = M.res[a[0]]; if (!r || !r.plan) return; if (a[2]) r.plan[a[1]][a[2]] = inp.value; else r.plan[a[1]] = inp.value; save(); }; });
    $$("[data-minc]").forEach(function (cb) { cb.onchange = function () { var r = M.res[cb.getAttribute("data-minc")]; if (r) { r.inc = cb.checked; save(); } }; });
    $$("[data-mredo]").forEach(function (b) { b.onclick = function () { var sy = b.getAttribute("data-mredo"); b.disabled = true; b.textContent = "Researching…"; mResearch(sy, function () {}, null).then(function (R) { M.res[sy] = R; save(); paint(); }); }; });
    var bb = $("#mBuild"); if (bb) bb.onclick = function () { var k = "m-" + M.date, B2 = mBoard(M); if (!B2.length) return toast("Research the tickers first.");
      Object.keys(S.cases).filter(function (k2) { return /^m-\d{4}/.test(k2) && k2 !== k; }).sort().reverse().slice(2).forEach(function (k2) { delete S.cases[k2]; }); S.recent = S.recent.filter(function (r2) { return !/^m-/.test(r2.cik) || S.cases[r2.cik]; });
      S.cases[k] = { cik: k, kind: "morning", ticker: "", name: "Morning Watchlist " + M.date, board: B2, ev: [], links: [], chk: {}, fmt: "morning", vopt: { vertical: false, from: 1, to: B2.length, title: "Morning Watchlist · " + niceDay(M.date).split(",").slice(1).join(",").trim(), pos: "I may trade these stocks today. Not financial advice.", music: true, musicMood: "upbeat", photos: false } };
      S.cur = k; S.tab = "make"; save(); paint(); window.scrollTo(0, 0); toast("Video built. Now click 🤖 Make AI voice."); };
    $$("[data-msh]").forEach(function (b) { b.onclick = function () { var sy = b.getAttribute("data-msh"), k = "m-" + M.date, c2 = S.cases[k]; if (!c2) return toast("Click 🎬 Build today's video first.");
      var idx = c2.board.map(function (s2, i) { return s2.data && s2.data.sym === sy ? i : -1; }).filter(function (i) { return i > -1; }); if (!idx.length) return toast("That ticker isn't in the built video. Build again.");
      c2.vopt.vertical = true; c2.vopt.from = idx[0] + 1; c2.vopt.to = idx[idx.length - 1] + 1; c2.vopt.title = "$" + sy + " · Today's game plan"; S.cur = k; S.tab = "make"; V.auto = {}; save(); paint(); window.scrollTo(0, 0); toast("Short set up for $" + sy + ". Make AI voice (if needed), then Export."); }; });
    bindClip(M);
    var cp = $("#mCpD"); if (cp) cp.onclick = function () { navigator.clipboard && navigator.clipboard.writeText($("#mDesc").value); toast("Copied"); };
  }
  function mDesc(M) { var L = M.syms.filter(function (s2) { return M.res[s2] && M.res[s2].plan; }), d = niceDay(M.date);
    return "TITLE: Stocks to Watch Today (" + d.split(",").slice(1).join(",").trim() + "): " + L.slice(0, 4).map(function (s2) { return "$" + s2; }).join(", ") + " | Levels & Game Plan\n\nMy pre-market watchlist for " + d + ": key levels, catalysts, volume and my long/short game plan for each ticker.\n\n" + L.map(function (s2) { var r = M.res[s2]; return "$" + s2 + ": " + r.plan.headline + "\n  Above: " + r.above.map(function (x) { return x.v; }).join(" / ") + "\n  Below: " + r.below.map(function (x) { return x.v; }).join(" / ") + (r.news[0] ? "\n  News: " + r.news[0].title + " " + r.news[0].url : ""); }).join("\n\n") +
      "\n\nDISCLOSURE: Educational content, not financial advice. I am a day trader and may trade any of these stocks today, long or short. Levels and plans can change fast; do your own research and manage your risk.\n\n#stockmarket #daytrading #stockstowatch " + L.map(function (s2) { return "#" + s2; }).join(" "); }
  function mCardHtml(r, sym) {
    if (!r) return '<div class="ff-card" data-mcard="' + sym + '"><h2>$' + sym + '</h2><p class="ff-sub">Not researched yet.</p></div>';
    if (r.error) return '<div class="ff-card" data-mcard="' + sym + '"><h2>$' + sym + '</h2><div class="ff-warn">' + esc(r.error) + '</div><button class="ff-btn sm" data-mredo="' + sym + '">Try again</button></div>';
    var p = r.plan || {}, gp = (r.gap * 100).toFixed(1), fld = function (side, k, lab) { return '<label class="ff-lab">' + lab + '</label><input type="text" data-mpe="' + sym + '|' + side + '|' + k + '" value="' + esc(p[side] && p[side][k] || "") + '">'; };
    return '<div class="ff-card" data-mcard="' + sym + '"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0">$' + sym + ' <span class="ff-sub">' + esc(r.name || "") + '</span></h2><div class="ff-row"><label class="ff-row"><input type="checkbox" data-minc="' + sym + '"' + (r.inc === false ? "" : " checked") + '> In the video</label><button class="ff-btn ghost sm" data-mredo="' + sym + '">↻ Refresh</button></div></div>' +
      '<div class="ff-grid ff-g4" style="margin-top:10px"><div class="ff-gauge"><div class="lab">Price</div><b>' + d$(r.last) + '</b><span class="v ' + (r.gap >= 0 ? "good" : "bad") + '">' + (r.gap >= 0 ? "+" : "") + gp + '% vs close</span></div><div class="ff-gauge"><div class="lab">Premarket range</div><b style="font-size:1.2rem">' + (r.pm ? "H " + d$(r.pm.h) + " · L " + d$(r.pm.l) : "—") + '</b>' + (r.pm && r.pm.v ? '<span class="ff-sub">Vol ' + fmt(r.pm.v).replace("$", "") + '</span>' : r.todayVol ? '<span class="ff-sub">Today so far: ' + fmt(r.todayVol).replace("$", "") + ' shares</span>' : '') + '</div><div class="ff-gauge"><div class="lab">Volume (yesterday vs avg)</div>' + (r.vol ? '<b>' + r.vol.rvol.toFixed(1) + '×</b><span class="ff-sub">' + r.vol.last5.map(function (x) { return fmt(x.v).replace("$", ""); }).join(" · ") + '</span>' : '<span class="ff-sub">No volume data for this one.</span>') + '</div><div class="ff-gauge"><div class="lab">Trend · RSI · Earnings</div><b style="font-size:1.05rem">' + esc(r.trend) + ' · ' + r.rsi + '</b><span class="ff-sub">' + (r.earn ? "📅 Earnings " + esc(r.earn.date) : "No earnings in 3 months") + '</span></div></div>' +
      '<div class="ff-grid ff-g2" style="margin-top:12px"><div><h3>📏 Levels</h3><table class="ff-table">' + r.above.slice().reverse().map(function (x) { return '<tr><td style="color:#ef4444">▲ ' + d$(x.v) + '</td><td>' + esc(x.label) + '</td></tr>'; }).join("") + '<tr><td><b>● ' + d$(r.last) + '</b></td><td><b>Now</b></td></tr>' + r.below.map(function (x) { return '<tr><td style="color:#22c55e">▼ ' + d$(x.v) + '</td><td>' + esc(x.label) + '</td></tr>'; }).join("") + '</table></div>' +
      '<div><h3>⚡ Catalysts</h3>' + (r.news.length ? r.news.slice(0, 5).map(function (n) { return '<div class="ff-ev" style="border-left-color:#f59e0b"><a href="' + esc(n.url) + '" target="_blank" rel="noopener">' + esc(n.title) + ' ↗</a><small>' + esc(n.source || "") + ' · ' + esc(String(n.time).slice(0, 22)) + '</small></div>'; }).join("") : '<p class="ff-sub">No headlines found.</p>') + (r.filings.length ? '<p class="ff-sub" style="margin-top:6px"><b>New SEC filings:</b> ' + r.filings.map(function (f) { return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + (f.hot || "") + ' ' + esc(f.form) + ' ' + esc(f.date) + '</a>'; }).join(" · ") + '</p>' : '') + '</div></div>' +
      (r.plan ? '<h3>🎯 Game plan (edit anything)</h3><div class="ff-grid ff-g2"><div><label class="ff-lab">Headline</label><input type="text" data-mpe="' + sym + '|headline" value="' + esc(p.headline || "") + '"><label class="ff-lab" style="margin-top:6px">Catalyst</label><input type="text" data-mpe="' + sym + '|catalyst" value="' + esc(p.catalyst || "") + '"></div><div><label class="ff-lab">Bias</label><select data-mpe="' + sym + '|bias">' + ["long", "short", "both", "wait"].map(function (b) { return '<option' + (p.bias === b ? " selected" : "") + '>' + b + '</option>'; }).join("") + '</select></div>' +
        '<div style="border-left:4px solid #22c55e;padding-left:10px"><b style="color:#22c55e">LONG</b>' + fld("long", "trigger", "Trigger") + fld("long", "target", "Target") + fld("long", "stop", "Stop / invalidation") + '</div><div style="border-left:4px solid #ef4444;padding-left:10px"><b style="color:#ef4444">SHORT</b>' + fld("short", "trigger", "Trigger") + fld("short", "target", "Target") + fld("short", "stop", "Stop / invalidation") + '</div></div>' +
        '<label class="ff-lab" style="margin-top:8px">🎙️ What the narrator says (3 parts)</label>' + ["n1", "n2", "n3"].map(function (k) { return '<textarea data-mpe="' + sym + '|' + k + '" style="min-height:44px;margin-bottom:6px">' + esc(p[k] || "") + '</textarea>'; }).join("") : '<div class="ff-warn">The AI plan didn\'t come back. Click ↻ Refresh.</div>') + '</div>';
  }
  /* ---- morning renderers ---- */
  function drawLineup(x, W, H, u, tl, p, c, s, col, v) {
    var D = s.data || {}, L = D.list || []; txt(x, "☀️ " + String(D.day || "").toUpperCase(), W / 2, H * .07, 30 * u, "#fde047", "center", 900, 6 * u);
    kinetic(x, "TODAY'S WATCHLIST", W, H, u, tl, col, function () { return false; }, H * .12, (v ? 76 : 90) * u);
    if (D.open) { var k0 = back((tl - .4) / .4); x.save(); x.translate(W / 2, H * .3); x.scale(k0, k0); x.fillStyle = "#e11d48"; roundRect(x, -230 * u, -30 * u, 460 * u, 60 * u, 30 * u); x.fill(); txt(x, "🔔 OPEN IN " + Math.floor(D.open / 60) + "H " + (D.open % 60) + "M", 0, -18 * u, 32 * u, "#fff", "center", 900); x.restore(); }
    var n = L.length, cols = v ? 1 : Math.min(n, 4), rowsN = Math.ceil(n / cols), cw = v ? W * .82 : (W - 200 * u) / cols, ch = v ? 120 * u : 220 * u;
    L.forEach(function (q, i) { var k = back((tl - .8 - i * .3) / .35); if (k <= 0) return; var cx = v ? W / 2 : 100 * u + cw * ((i % cols) + .5), cy = v ? H * .4 + i * 140 * u : H * (rowsN > 1 ? .45 : .55) + Math.floor(i / cols) * (ch + 30 * u), up = q.gap >= 0;
      x.save(); x.translate(cx, cy); x.scale(k, k); x.fillStyle = "rgba(0,0,0,.55)"; x.strokeStyle = up ? "#22c55e" : "#ef4444"; x.lineWidth = 4 * u; roundRect(x, -cw / 2 + 14 * u, -ch / 2, cw - 28 * u, ch, 22 * u); x.fill(); x.stroke();
      if (v) { txt(x, "$" + q.sym, -cw / 2 + 50 * u, -30 * u, 56 * u, "#fff", "left", 900); txt(x, (up ? "+" : "") + (q.gap * 100).toFixed(1) + "%", cw / 2 - 50 * u, -30 * u, 52 * u, up ? "#86efac" : "#fca5a5", "right", 900); }
      else { txt(x, "$" + q.sym, 0, -ch / 2 + 26 * u, 64 * u, "#fff", "center", 900); txt(x, (up ? "▲ +" : "▼ ") + (q.gap * 100).toFixed(1) + "%", 0, -ch / 2 + 100 * u, 44 * u, up ? "#86efac" : "#fca5a5", "center", 900); x.font = "800 " + 22 * u + "px " + FONT; wrapText(x, String(q.head || "").toUpperCase(), cw - 60 * u).slice(0, 1).forEach(function (l) { txt(x, l, 0, -ch / 2 + 160 * u, 22 * u, "#d6d3d1", "center", 800); }); }
      x.restore(); });
  }
  function drawMarket(x, W, H, u, tl, p, c, s, col, v) {
    var L = (s.data || {}).list || []; kinetic(x, "THE MARKET THIS MORNING", W, H, u, tl, col, function () { return false; }, H * .1, (v ? 64 : 72) * u);
    L.forEach(function (q, i) { var k = back((tl - .5 - i * .35) / .4); if (k <= 0) return; var up = q.gap >= 0, cx = v ? W / 2 : W * (i + 1) / (L.length + 1), cy = v ? H * (.35 + i * .2) : H * .5; x.save(); x.translate(cx, cy); x.scale(k, k);
      x.fillStyle = up ? "rgba(34,197,94,.18)" : "rgba(239,68,68,.18)"; x.strokeStyle = up ? "#22c55e" : "#ef4444"; x.lineWidth = 5 * u; roundRect(x, -260 * u, -140 * u, 520 * u, 280 * u, 30 * u); x.fill(); x.stroke();
      txt(x, q.sym, 0, -110 * u, 60 * u, "#fff", "center", 900); txt(x, (up ? "+" : "") + (q.gap * 100).toFixed(2) + "%", 0, -30 * u, 100 * u, up ? "#86efac" : "#fca5a5", "center", 900, 8 * u); txt(x, "PREMARKET", 0, 90 * u, 24 * u, "#d6d3d1", "center", 900); x.restore(); });
  }
  function drawMCard(x, W, H, u, tl, p, c, s, col, v) {
    var r = (s.data || {}).r || {}, P2 = r.plan || {}, up = r.gap >= 0, k = back(tl / .5);
    x.save(); x.translate(W / 2, H * (v ? .12 : .14)); x.scale(Math.min(1.2, k), Math.min(1.2, k)); txt(x, "$" + r.sym, 0, 0, (v ? 140 : 150) * u, "#fff", "center", 900, 12 * u); x.restore();
    txt(x, String(r.name || "").toUpperCase().slice(0, 40), W / 2, H * (v ? .12 : .14) + (v ? 160 : 170) * u, 26 * u, "#a8a29e", "center", 800);
    var chips = [[d$(r.last), "#fff", "PRICE"], [(up ? "+" : "") + (r.gap * 100).toFixed(1) + "%", up ? "#86efac" : "#fca5a5", "VS. CLOSE"]];
    if (r.pm && r.pm.v) chips.push([fmt(r.pm.v).replace("$", ""), "#fde047", "PREMARKET VOL"]); else if (r.todayVol) chips.push([fmt(r.todayVol).replace("$", ""), "#fde047", "VOLUME TODAY"]);
    if (r.vol) chips.push([r.vol.rvol.toFixed(1) + "×", "#c4b5fd", "YESTERDAY VS AVG"]); var nC = chips.length;
    chips.forEach(function (ch, i) { var kk = back((tl - .5 - i * .2) / .35); if (kk <= 0) return; var bw = v ? W * .42 : (W - 260 * u) / nC, cx = v ? W / 2 + (i % 2 ? 1 : -1) * (bw / 2 + 12 * u) : 130 * u + bw * (i + .5), cy = v ? H * .32 + Math.floor(i / 2) * 150 * u : H * .44;
      x.save(); x.translate(cx, cy); x.scale(kk, kk); x.fillStyle = "rgba(0,0,0,.55)"; roundRect(x, -bw / 2 + 10 * u, -60 * u, bw - 20 * u, 120 * u, 18 * u); x.fill(); txt(x, ch[0], 0, -46 * u, 54 * u, ch[1], "center", 900); txt(x, ch[2], 0, 20 * u, 20 * u, "#a8a29e", "center", 900); x.restore(); });
    var V5 = r.vol && r.vol.last5 || [], vm = Math.max.apply(null, V5.map(function (q) { return q.v; }).concat([r.vol ? r.vol.avg20 : 1])) || 1, bx0 = W * (v ? .1 : .15), bw2 = W * (v ? .8 : .3) / Math.max(1, V5.length), by = H * (v ? .64 : .7), bh = H * .12;
    if (tl > 1 && V5.length && r.vol) { txt(x, "VOLUME · LAST 5 DAYS", bx0, by - bh - 44 * u, 22 * u, "#d6d3d1", "left", 900); V5.forEach(function (q, i) { var kk = ease((tl - 1 - i * .15) / .4), h = bh * q.v / vm * kk; x.fillStyle = q.up ? "#22c55e" : "#ef4444"; x.fillRect(bx0 + i * bw2 + 4 * u, by - h, bw2 - 8 * u, h); }); var ay = by - bh * (r.vol.avg20 / vm); x.setLineDash([8 * u, 6 * u]); x.strokeStyle = "#fde047"; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(bx0, ay); x.lineTo(bx0 + bw2 * V5.length, ay); x.stroke(); x.setLineDash([]); txt(x, "AVG", bx0 + bw2 * V5.length + 8 * u, ay - 12 * u, 20 * u, "#fde047", "left", 900); }
    if (!v && p > .35) { var kk2 = back((p - .35) / .2); x.save(); x.translate(W * .7, H * .66); x.scale(kk2, kk2); x.fillStyle = "rgba(253,224,71,.95)"; roundRect(x, -330 * u, -70 * u, 660 * u, 140 * u, 18 * u); x.fill(); txt(x, "⚡ CATALYST", -300 * u, -56 * u, 22 * u, "#0c0a09", "left", 900); x.font = "900 " + 30 * u + "px " + FONT; wrapText(x, String(P2.catalyst || "No fresh catalyst").toUpperCase(), 600 * u).slice(0, 2).forEach(function (l, i) { txt(x, l, -300 * u, -20 * u + i * 36 * u, 30 * u, "#0c0a09", "left", 900); }); x.restore(); }
  }
  function drawMLevels(x, W, H, u, tl, p, c, s, col, v) {
    var r = (s.data || {}).r || {}, K = (r.bars || []).map(function (b) { return { t: b[0], o: b[1], h: b[2], l: b[3], c: b[4] }; }).slice(v ? -20 : -30); if (!K.length) return;
    var last = r.last, near = function (q) { return Math.abs(q.v / last - 1) < .12; };
    var Lv = (r.above || []).filter(near).slice(0, 3).map(function (q) { return { q: q, col: "#ef4444", up: true }; }).concat((r.below || []).filter(near).slice(0, 3).map(function (q) { return { q: q, col: "#22c55e", up: false }; }));
    var lo = Infinity, hi = -Infinity; K.slice(-15).forEach(function (d) { lo = Math.min(lo, d.l); hi = Math.max(hi, d.h); }); Lv.forEach(function (o) { lo = Math.min(lo, o.q.v); hi = Math.max(hi, o.q.v); }); lo = Math.min(lo, last); hi = Math.max(hi, last); var pad = (hi - lo) * .08 || last * .01; lo -= pad; hi += pad;
    var x0 = (v ? 40 : 90) * u, x1 = W * (v ? .5 : .5), y0 = H * .16, y1 = H * (v ? .66 : .7), n = K.length + 3, X = function (i) { return x0 + (x1 - x0) * (i + .5) / n; }, Y = function (val) { return y1 - (y1 - y0) * (val - lo) / (hi - lo); }, cw = (x1 - x0) / n * .62, sh = Math.floor(K.length * ease(p / .3));
    txt(x, "$" + r.sym + " · KEY LEVELS", x0, y0 - 76 * u, 42 * u, "#fff", "left", 900, 6 * u);
    x.save(); x.beginPath(); x.rect(x0 - 10 * u, y0 - 10 * u, x1 - x0 + 20 * u, y1 - y0 + 20 * u); x.clip();
    for (var i = 0; i < sh; i++) { var d = K[i]; if (d.h < lo || d.l > hi) continue; var upc = d.c >= d.o; x.strokeStyle = x.fillStyle = upc ? "#22c55e" : "#ef4444"; x.lineWidth = 2.5 * u; x.beginPath(); x.moveTo(X(i), Y(d.h)); x.lineTo(X(i), Y(d.l)); x.stroke(); var yt = Y(Math.max(d.o, d.c)); x.fillRect(X(i) - cw / 2, yt, cw, Math.max(2 * u, Y(Math.min(d.o, d.c)) - yt)); }
    x.restore();
    // levels: lines on the chart + labels in a tidy column, each with a connector so nothing overlaps
    var lp = ease((p - .3) / .25), gap = (v ? 64 : 70) * u, lx = x1 + (v ? 60 : 110) * u, lw = W - (v ? 40 : 90) * u - lx;
    Lv.forEach(function (o) { o.y = Y(o.q.v); o.ly = o.y; }); Lv.sort(function (a, b) { return a.y - b.y; });
    for (var j = 1; j < Lv.length; j++) if (Lv[j].ly < Lv[j - 1].ly + gap) Lv[j].ly = Lv[j - 1].ly + gap;
    var over = Lv.length ? Lv[Lv.length - 1].ly - (y1 + 40 * u) : 0; if (over > 0) Lv.forEach(function (o) { o.ly -= over; });
    for (j = Lv.length - 2; j >= 0; j--) if (Lv[j].ly > Lv[j + 1].ly - gap) Lv[j].ly = Lv[j + 1].ly - gap;
    Lv.forEach(function (o, k) { var kk = ease((p - .3 - k * .05) / .15); if (kk <= 0) return; var yy = o.y;
      x.globalAlpha = kk; x.strokeStyle = o.col; x.lineWidth = 3 * u; x.setLineDash(/Premarket/.test(o.q.label) ? [12 * u, 8 * u] : []); x.beginPath(); x.moveTo(x0, yy); x.lineTo(x0 + (x1 - x0) * kk, yy); x.stroke(); x.setLineDash([]);
      if (kk >= 1) { x.strokeStyle = o.col; x.lineWidth = 2 * u; x.beginPath(); x.moveTo(x1, yy); x.lineTo(lx - 14 * u, o.ly); x.stroke(); x.fillStyle = o.col; x.beginPath(); x.arc(lx - 14 * u, o.ly, 5 * u, 0, 7); x.fill();
        x.fillStyle = "rgba(0,0,0,.7)"; roundRect(x, lx, o.ly - 26 * u, lw, 52 * u, 12 * u); x.fill(); x.fillStyle = o.col; roundRect(x, lx, o.ly - 26 * u, (v ? 140 : 170) * u, 52 * u, 12 * u); x.fill();
        txt(x, d$(o.q.v), lx + (v ? 70 : 85) * u, o.ly - 19 * u, (v ? 28 : 34) * u, "#fff", "center", 900);
        x.font = "800 " + (v ? 20 : 24) * u + "px " + FONT; txt(x, (wrapText(x, o.q.label.replace(/\s*\(.*\)$/, "").toUpperCase(), lw - (v ? 160 : 195) * u)[0] || ""), lx + (v ? 154 : 188) * u, o.ly - 13 * u, (v ? 20 : 24) * u, "#fff", "left", 800); }
      x.globalAlpha = 1; });
    if (sh >= K.length) { var px = X(K.length + 1), py = Y(last); x.setLineDash([6 * u, 6 * u]); x.strokeStyle = "#fde047"; x.lineWidth = 2.5 * u; x.beginPath(); x.moveTo(X(K.length - 1), Y(K[K.length - 1].c)); x.lineTo(px, py); x.stroke(); x.setLineDash([]); x.fillStyle = "#fde047"; x.beginPath(); x.arc(px, py, 13 * u, 0, 7); x.fill(); x.fillStyle = "#0c0a09"; roundRect(x, px - 80 * u, py + 20 * u, 160 * u, 40 * u, 10 * u); x.fill(); txt(x, "NOW " + d$(last), px, py + 26 * u, 24 * u, "#fde047", "center", 900); }
  }
  function drawMPlan(x, W, H, u, tl, p, c, s, col, v) {
    var r = (s.data || {}).r || {}, P2 = r.plan || {}; txt(x, "$" + r.sym + " · THE GAME PLAN", W / 2, H * .06, (v ? 50 : 56) * u, "#fff", "center", 900, 8 * u);
    [["long", "LONG", "#22c55e", "▲"], ["short", "SHORT", "#ef4444", "▼"]].forEach(function (sd, i) { var k = ease((tl - .3 - i * .5) / .5); if (k <= 0) return; var q = P2[sd[0]] || {}, bw = v ? W * .86 : W * .42, bh = v ? H * .27 : H * .56, bx = v ? (W - bw) / 2 : (i ? W / 2 + 20 * u : W / 2 - 20 * u - bw), by = v ? H * (.14 + i * .3) : H * .16;
      x.save(); x.globalAlpha = k; x.translate((1 - k) * (i ? 80 : -80) * u, 0); x.fillStyle = "rgba(0,0,0,.6)"; x.strokeStyle = sd[2]; x.lineWidth = 6 * u; roundRect(x, bx, by, bw, bh, 26 * u); x.fill(); x.stroke();
      x.fillStyle = sd[2]; roundRect(x, bx, by, bw, (v ? 64 : 80) * u, 26 * u); x.fill(); txt(x, sd[3] + " " + sd[1] + " IF…", bx + bw / 2, by + (v ? 12 : 16) * u, (v ? 40 : 48) * u, "#fff", "center", 900);
      [["TRIGGER", q.trigger], ["TARGET", q.target], ["STOP", q.stop]].forEach(function (row, j) { var ry = by + (v ? 84 : 110) * u + j * (v ? 72 : 120) * u; txt(x, row[0], bx + 30 * u, ry, (v ? 18 : 22) * u, "#a8a29e", "left", 900); x.font = "900 " + (v ? 30 : 38) * u + "px " + FONT; txt(x, (wrapText(x, String(row[1] || "—").toUpperCase(), bw - 60 * u)[0] || ""), bx + 30 * u, ry + (v ? 22 : 28) * u, (v ? 30 : 38) * u, "#fff", "left", 900); });
      x.restore(); x.globalAlpha = 1; });
    if (p > .7 && P2.bias) { var sk = back((p - .7) / .15), b = String(P2.bias).toUpperCase(), bc = P2.bias === "long" ? "#22c55e" : P2.bias === "short" ? "#ef4444" : "#f59e0b"; x.save(); x.translate(W / 2, v ? H * .74 : H * .75); x.rotate(-.06); x.scale(sk, sk); x.font = "900 " + 46 * u + "px " + FONT; var ww = x.measureText("MY LEAN: " + b).width + 60 * u; x.fillStyle = "rgba(0,0,0,.85)"; roundRect(x, -ww / 2, -40 * u, ww, 80 * u, 14 * u); x.fill(); x.strokeStyle = bc; x.lineWidth = 6 * u; x.stroke(); txt(x, "MY LEAN: " + b, 0, -26 * u, 46 * u, bc, "center", 900); x.restore(); }
  }

  /* ---- 🤖 auto voice (ElevenLabs via the site): one clip per scene, joined with tiny gaps, exact scene timing ---- */
  function wavFromBuffer(buf) { var ch = buf.numberOfChannels, len = buf.length * ch * 2 + 44, ab = new ArrayBuffer(len), dv = new DataView(ab), w = function (o, s2) { for (var i = 0; i < s2.length; i++) dv.setUint8(o + i, s2.charCodeAt(i)); };
    w(0, "RIFF"); dv.setUint32(4, len - 8, true); w(8, "WAVE"); w(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, buf.sampleRate, true); dv.setUint32(28, buf.sampleRate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, "data"); dv.setUint32(40, len - 44, true);
    var data = []; for (var c2 = 0; c2 < ch; c2++) data.push(buf.getChannelData(c2)); var off = 44; for (var i = 0; i < buf.length; i++) for (c2 = 0; c2 < ch; c2++) { var smp = Math.max(-1, Math.min(1, data[c2][i])); dv.setInt16(off, smp < 0 ? smp * 32768 : smp * 32767, true); off += 2; } return new Blob([ab], { type: "audio/wav" }); }
  function spokenText(s2) { return String(s2.narration || "").replace(/\[S\d+\]/g, "").replace(/\s+/g, " ").trim(); }
  function makeVoice(c, voice, model, say) {
    var B = c.board || [], ac = audioGraph(), gap = .3; V.vcache = V.vcache || {}; var need = B.filter(function (s2) { return spokenText(s2) && !V.vcache[voice + model + spokenText(s2)]; }).length, done = 0;
    return pool(B.slice(), 3, function (s2) { sid(s2); var t = spokenText(s2), key = voice + model + t; if (!t || V.vcache[key]) return Promise.resolve();
      return window.stockspotSocial.filingsPost("tts", { text: t, voice: voice, model: model }).then(function (r) { if (!r || !r.blob) throw new Error((r && r.error) || "Voice failed"); return r.blob.arrayBuffer(); }).then(function (ab) { return ac.decodeAudioData(ab); }).then(function (buf) { V.vcache[key] = buf; done++; say("Recording the voice… " + done + "/" + need); }); })
      .then(function () { var sr = ac.sampleRate, parts = B.map(function (s2) { var t = spokenText(s2); return t ? V.vcache[voice + model + t] : null; }), total = parts.reduce(function (a, b) { return a + (b ? b.duration + gap : 0); }, 0) + .5;
        var out = ac.createBuffer(1, Math.ceil(total * sr), sr), d = out.getChannelData(0), pos = 0, map = { starts: {}, durs: {}, texts: {}, cik: c.cik, total: total };
        B.forEach(function (s2, i) { var b = parts[i]; if (!b) return; var src = b.getChannelData(0), off = Math.round(pos * sr); for (var j = 0; j < src.length && off + j < d.length; j++) d[off + j] = src[j]; map.starts[s2.id] = pos; map.durs[s2.id] = b.duration; map.texts[s2.id] = spokenText(s2); pos += b.duration + gap; });
        var blob = wavFromBuffer(out), a = new Audio(URL.createObjectURL(blob)); a.preload = "auto"; V.audio = a; V.audioName = "AI voice (" + Math.round(total) + " sec)"; V.src = null; V.vmap = map; V.vblob = blob;
        return new Promise(function (res) { a.onloadedmetadata = function () { res(total); }; setTimeout(function () { res(total); }, 1500); }); });
  }

  /* ---- 🎬 your own intro clip (screen/camera recording or upload), saved in this browser ---- */
  function idb() { return new Promise(function (res, rej) { var r = indexedDB.open("ff-media", 1); r.onupgradeneeded = function () { r.result.createObjectStore("clips"); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function idbPut(k, v) { return idb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction("clips", "readwrite"); t.objectStore("clips").put(v, k); t.oncomplete = res; t.onerror = function () { rej(t.error); }; }); }); }
  function idbGet(k) { return idb().then(function (db) { return new Promise(function (res) { var t = db.transaction("clips", "readonly"), g = t.objectStore("clips").get(k); g.onsuccess = function () { res(g.result || null); }; g.onerror = function () { res(null); }; }); }).catch(function () { return null; }); }
  function idbDel(k) { return idb().then(function (db) { var t = db.transaction("clips", "readwrite"); t.objectStore("clips").delete(k); }).catch(function () {}); }
  function clipFromBlob(blob, dur) { var el = document.createElement("video"); el.playsInline = true; el.preload = "auto"; el.src = URL.createObjectURL(blob); return new Promise(function (res) {
      var done = function (d) { V.myClip = { el: el, dur: Math.max(1, d), blob: blob }; res(V.myClip); };
      el.onloadedmetadata = function () { if (isFinite(el.duration) && el.duration > 0) return done(el.duration); if (dur) return done(dur); el.currentTime = 1e9; el.ontimeupdate = function () { el.ontimeupdate = null; var d = el.duration; el.currentTime = 0; done(isFinite(d) ? d : 30); }; };
      el.onerror = function () { res(null); }; }); }
  function loadClip(key) { if (V.myClip && V.myClip.key === key) return Promise.resolve(V.myClip); return idbGet(key).then(function (rec) { if (!rec) { V.myClip = null; return null; } return clipFromBlob(rec.blob, rec.dur).then(function (cl) { if (cl) cl.key = key; return cl; }); }); }
  function clipCard(M) {
    var has = !!M.clip;
    return '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0">🎬 Your intro clip (optional)</h2>' + (has ? '<span class="ff-tag">✅ ' + Math.round(M.clip.dur) + ' sec saved</span>' : '') + '</div><p class="ff-sub">Record yourself finding today\'s stocks (your scanner, your charts, your voice). The video <b>opens with your clip</b>, then flows into the levels, catalysts and game plan for each ticker. Tip: say each ticker clearly, keep it under 2 minutes.</p>' +
      '<div class="ff-row"><button class="ff-btn red" id="mRecS">🔴 Record my screen + voice</button><button class="ff-btn" id="mRecC">📷 Record my camera + voice</button><label class="ff-btn ghost" style="cursor:pointer">📁 Upload a clip<input type="file" id="mClipF" accept="video/*" style="display:none"></label>' + (has ? '<button class="ff-btn ghost sm" id="mClipDel">🗑 Remove clip</button>' : '') + '</div>' +
      '<div id="mRecBox" style="margin-top:10px"></div>' + (has ? '<video id="mClipV" controls style="width:100%;max-width:640px;border-radius:12px;margin-top:10px;background:#000"></video>' : '') + '</div>';
  }
  function bindClip(M) {
    var key = "clip-" + M.date, box = $("#mRecBox");
    function saved(blob, dur, name) { return idbPut(key, { blob: blob, dur: dur }).then(function () { return clipFromBlob(blob, dur); }).then(function (cl) { if (!cl) throw new Error("That video couldn't be read. Try MP4 or WebM."); cl.key = key; M.clip = { dur: cl.dur, name: name }; save();
      var c2 = S.cases["m-" + M.date]; if (c2 && !(c2.board || []).some(function (q) { return q.type === "myclip"; })) { c2.board.unshift({ type: "myclip", narration: "", onscreen: "", seg: "m" }); retime(c2.board); c2.vopt.to = c2.board.length; save(); }
      toast("Clip saved. It will open today's video."); paint(); }).catch(function (e) { box.innerHTML = '<div class="ff-warn">' + esc(e.message || "Could not save the clip.") + '</div>'; }); }
    function record(kind) {
      if (!navigator.mediaDevices) return toast("This browser can't record. Use Google Chrome or Microsoft Edge.");
      var vidP = kind === "screen" ? navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }) : navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
      vidP.then(function (vs) { return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).catch(function () { return null; }).then(function (mic) {
        var ac = new (window.AudioContext || window.webkitAudioContext)(), dest = ac.createMediaStreamDestination();
        if (vs.getAudioTracks().length) ac.createMediaStreamSource(new MediaStream(vs.getAudioTracks())).connect(dest); if (mic) ac.createMediaStreamSource(mic).connect(dest);
        var stream = new MediaStream(vs.getVideoTracks().concat(dest.stream.getAudioTracks())), types = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"], mt = types.filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); })[0];
        var chunks = [], rec = new MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 6000000 }), t0 = Date.now(), timer;
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () { clearInterval(timer); vs.getTracks().forEach(function (t) { t.stop(); }); if (mic) mic.getTracks().forEach(function (t) { t.stop(); }); ac.close(); var dur = (Date.now() - t0) / 1000; box.innerHTML = '<span class="ff-spin"></span> Saving your clip…'; saved(new Blob(chunks, { type: mt.split(";")[0] }), dur, (kind === "screen" ? "Screen" : "Camera") + " recording"); };
        vs.getVideoTracks()[0].onended = function () { if (rec.state === "recording") rec.stop(); };
        rec.start(1000);
        box.innerHTML = '<div class="ff-row" style="padding:12px;border-radius:12px;background:#450a0a;color:#fff"><b>🔴 Recording <span id="mRecT">0:00</span></b>' + (mic ? '' : ' <span style="color:#fca5a5">(no microphone found, recording without your voice)</span>') + '<button class="ff-btn red" id="mRecStop">⏹ Stop recording</button></div>';
        timer = setInterval(function () { var t = Math.floor((Date.now() - t0) / 1000), el = $("#mRecT"); if (el) el.textContent = Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }, 500);
        $("#mRecStop").onclick = function () { if (rec.state === "recording") rec.stop(); };
      }); }).catch(function (e) { box.innerHTML = '<div class="ff-warn">Recording didn\'t start' + (e && e.name === "NotAllowedError" ? ": you clicked Cancel or blocked permission. Click the button again and choose <b>Allow</b> / <b>Share</b>." : ": " + esc(e && e.message || "")) + '</div>'; });
    }
    $("#mRecS").onclick = function () { box.innerHTML = '<div class="ff-help" style="margin:0"><b class="h">What happens next</b><ol><li>Chrome asks <b>what to share</b>. Pick <b>Entire screen</b> (or the window with your scanner). Tick <b>Share audio</b> if you see it.</li><li>Chrome asks to use your <b>microphone</b>: click <b>Allow</b>.</li><li>Talk through your stocks. Come back here and click <b>⏹ Stop recording</b>, or click <b>Stop sharing</b> on Chrome\'s bar at the bottom.</li></ol></div>'; setTimeout(function () { record("screen"); }, 50); };
    $("#mRecC").onclick = function () { record("camera"); };
    $("#mClipF").onchange = function () { var f = this.files[0]; if (!f) return; box.innerHTML = '<span class="ff-spin"></span> Saving your clip…'; saved(f, 0, f.name); };
    var del = $("#mClipDel"); if (del) del.onclick = function () { idbDel(key); delete M.clip; V.myClip = null; var c2 = S.cases["m-" + M.date]; if (c2) { c2.board = (c2.board || []).filter(function (q) { return q.type !== "myclip"; }); retime(c2.board); c2.vopt.to = c2.board.length; } save(); paint(); };
    var pv = $("#mClipV"); if (pv) loadClip(key).then(function (cl) { if (cl) pv.src = cl.el.src; });
  }
  function drawMyClip(x, W, H, u, tl, p, c, s, col, v) {
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H); var cl = V.myClip;
    if (!cl || !cl.el || !(cl.el.videoWidth)) { kinetic(x, "YOUR CLIP PLAYS HERE", W, H, u, tl, col, function () { return false; }, null, 70 * u); return; }
    var e = cl.el, sc = Math.min(W / e.videoWidth, H / e.videoHeight), w = e.videoWidth * sc, h = e.videoHeight * sc; x.drawImage(e, (W - w) / 2, (H - h) / 2, w, h);
  }

  function pMake(el) {
    if (needCase(el)) return; var c = C(), B = c.board || []; c.vopt = c.vopt || { vertical: false, from: 1, to: B.length, title: "", pos: "" };
    var o = c.vopt; if (cleanBoard(B)) save();
    var clipKey = /^m-\d{4}-\d{2}-\d{2}$/.test(c.cik) ? "clip-" + c.cik.slice(2) : null; if (clipKey && B.some(function (q) { return q.type === "myclip"; }) && !(V.myClip && V.myClip.key === clipKey)) loadClip(clipKey).then(function (cl) { if (cl && S.tab === "make" && C() === c) paint(); }); if (!o.to || o.to > B.length) o.to = B.length; if (o.music == null) o.music = true; if (!o.musicMood) o.musicMood = c.fmt === "built" ? "upbeat" : "tense"; if (o.photos == null) o.photos = true;
    V.auto = V.autoCase === c.cik ? (V.auto || {}) : {}; V.autoCase = c.cik; if (V.priceCase !== c.cik) { V.price = null; V.priceCase = c.cik; }
    el.innerHTML = '<div class="ff-card"><h2>🎥 Make Video</h2><p class="ff-sub">Turns your storyboard into a cinematic video: real photos with slow zooms, filing pages flying in with highlights and red circles, giant numbers that slam in, RED FLAG stamps, the stock chart drawing itself, an evidence board with red strings, word-by-word captions, music and sound effects. You only add the voiceover.</p>' +
      (!B.length ? '<div class="ff-warn">No storyboard yet. Go to <b>🎞️ Storyboard</b> and click <b>🎬 Build storyboard from script</b> first.</div>' : '') +
      '<div class="ff-grid ff-g2"><div>' +
      '<h3>1️⃣ Voiceover</h3><div class="ff-gauge" style="margin-bottom:8px"><div class="lab">🤖 Automatic AI voice (ElevenLabs)</div><div class="ff-row" style="margin-top:6px"><select id="vVoice" style="width:auto;max-width:260px;padding:7px 10px"><option value="">Loading voices…</option></select><select id="vModel" style="width:auto;padding:7px 10px"><option value="flash"' + (S.vmodel !== "v2" ? " selected" : "") + '>Fast & cheaper</option><option value="v2"' + (S.vmodel === "v2" ? " selected" : "") + '>Best quality</option></select><button class="ff-btn red" id="vAI">🤖 Make AI voice</button></div><div class="ff-sub" id="vAIMsg" style="margin:6px 0 0"></div></div>' +
      '<div class="ff-row"><label class="ff-btn ghost" style="cursor:pointer">…or choose your own MP3<input type="file" id="vAud" accept="audio/*" style="display:none"></label><span class="ff-sub" style="margin:0" id="vAudN">' + (V.audio ? "✅ " + esc(V.audioName) : "No voice yet (you can preview without it)") + '</span>' + (V.vblob ? ' <a class="ff-btn ghost sm" id="vSaveV" href="#">⬇ Save voice file</a>' : '') + '</div>' +
      '<h3>2️⃣ Size</h3><div class="ff-chips"><button data-vz="0" class="' + (o.vertical ? "" : "on") + '">🖥️ YouTube video (wide)</button><button data-vz="1" class="' + (o.vertical ? "on" : "") + '">📱 Short (vertical)</button></div>' +
      '<h3>3️⃣ Music & photos</h3><div class="ff-chips"><button data-mu="tense" class="' + (o.music && o.musicMood === "tense" ? "on" : "") + '">🕵️ Tense investigation music</button><button data-mu="upbeat" class="' + (o.music && o.musicMood === "upbeat" ? "on" : "") + '">🚀 Upbeat (great company)</button><button data-mu="off" class="' + (o.music ? "" : "on") + '">🔇 No music</button></div><label class="ff-row" style="margin-top:6px"><input type="checkbox" id="vPh"' + (o.photos ? " checked" : "") + '> Add real photos automatically (free, from Pixabay)</label><div class="ff-sub" id="vPhNote" style="margin:4px 0 0"></div>' +
      '<h3>4️⃣ Which scenes</h3><div class="ff-row"><span>From scene</span><input type="number" id="vFrom" min="1" max="' + B.length + '" value="' + o.from + '" style="width:90px"><span>to</span><input type="number" id="vTo" min="1" max="' + B.length + '" value="' + o.to + '" style="width:90px"><span class="ff-sub" style="margin:0">of ' + B.length + ' (all = full video; ~6–9 scenes = a Short)</span></div>' +
      '<h3>5️⃣ Title on the intro</h3><input type="text" id="vTitle" placeholder="' + esc(c.name) + '" value="' + esc(o.title) + '">' +
      '<h3>6️⃣ Your position (shown at the end)</h3><input type="text" id="vPos" placeholder="We hold no position in this stock." value="' + esc(o.pos) + '">' +
      '<div class="ff-row" style="margin-top:14px"><button class="ff-btn red" id="vExp">⬇ Export video</button><button class="ff-btn ghost" id="vStop">⏹ Stop</button><button class="ff-btn ghost" id="vCopyVO">📋 Copy voiceover text</button></div><p class="ff-sub" style="margin:6px 0 0">Use the player under the video to watch, pause, drag and skip. Export always records the whole thing from the start.</p><div class="ff-sub" id="vMsg" style="margin-top:8px"></div>' +
      '</div><div id="vStage" class="ff-stage"><canvas id="vCan" style="width:100%;border-radius:14px;background:#000;display:block;cursor:pointer" title="Click to play or pause"></canvas>' +
      '<div class="ff-player"><button class="ff-btn sm" id="vStart" title="Back to start">⏮</button><button class="ff-btn sm" id="vBack" title="Back 5 seconds">⏪ 5s</button><button class="ff-btn red sm" id="vPlay" style="min-width:96px">▶ Play</button><button class="ff-btn sm" id="vFwd" title="Forward 5 seconds">5s ⏩</button><input type="range" id="vScrub" min="0" max="10" step="0.05" value="0" style="flex:1;min-width:160px;accent-color:#e11d48"><span id="vTime" class="ff-sub" style="margin:0;font-variant-numeric:tabular-nums;min-width:90px;text-align:right">0:00 / 0:00</span><select id="vSpeed" style="width:auto;padding:5px 8px"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><button class="ff-btn sm" id="vFull" title="Full screen">⛶ Full screen</button></div>' +
      '<div class="ff-chips" style="margin-top:8px">' + B.map(function (s2, i) { return '<button data-jump="' + i + '" title="' + esc((s2.narration || "").slice(0, 80)) + '">' + (i + 1) + ' ' + (ICON[s2.type] || "🎬") + '</button>'; }).join("") + '</div><p class="ff-sub" style="margin-top:8px">💡 Want even more variety? In 🎞️ Storyboard, click 🎬 Build again: new storyboards use stamps, giant numbers, price charts, timelines and evidence boards.</p></div></div></div>' +
      '<div class="ff-card"><h2>🖼️ Scenes: drag to rearrange, edit anything</h2><p class="ff-sub"><b>⠿ Drag</b> a scene up or down (or use ↑ ↓). <b>🎙️ Spoken</b> is what the narrator says. <b>🔤 On screen</b> is the big words shown. <b>🎬 Direction</b> is just a note for you and is never shown or spoken. <b>⏸ Hold</b> keeps a chart on screen longer after the narrator finishes. If you change spoken words, make the voiceover again (📋 Copy voiceover text).</p><div id="vRows">' +
      B.map(function (s, i) { sid(s); var m = V.media[s.id]; return '<div class="ff-scene ff-row-ed" draggable="true" data-row="' + i + '"><div style="text-align:center"><div class="ff-grip" title="Drag to move">⠿</div><div class="t">#' + (i + 1) + '</div><div class="ty">' + (m ? "🖼️" : (ICON[s.type] || "🎬")) + '</div><div class="ff-row" style="justify-content:center;gap:2px;margin-top:4px"><button class="ff-btn ghost sm" data-up="' + i + '" title="Move up">↑</button><button class="ff-btn ghost sm" data-dn="' + i + '" title="Move down">↓</button></div></div><div>' +
        '<label class="ff-lab">🎙️ Spoken</label><textarea data-nar="' + i + '" style="min-height:48px">' + esc(s.narration || "") + '</textarea>' +
        '<div class="ff-grid" style="grid-template-columns:1fr auto auto;gap:8px;margin-top:6px;align-items:end"><div><label class="ff-lab">🔤 On screen (short)</label><input type="text" data-on="' + i + '" value="' + esc(s.onscreen || "") + '" placeholder="2–6 big words"></div><div><label class="ff-lab">Style</label>' + (s.seg ? '<div class="ff-tag" style="padding:9px 12px">' + (ICON[s.type] || "") + ' data segment</div>' : '<select data-st="' + i + '" style="width:auto;padding:8px 10px">' + [["text", "🔤 Big text"], ["filing", "📄 Filing page"], ["stat", "💥 Giant number"], ["stamp", "🚩 Stamp"], ["chart", "📊 Score gauges"], ["price", "📈 Stock chart"], ["timeline", "🗓️ Timeline"], ["board", "🕵️ Evidence board"], ["broll", "🎥 Photo/clip"]].map(function (t) { return '<option value="' + t[0] + '"' + ((s.type === t[0] || (t[0] === "board" && s.type === "map")) ? " selected" : "") + '>' + t[1] + '</option>'; }).join("") + '</select>') + '</div><div><label class="ff-lab">⏸ Hold</label><select data-hold="' + i + '" style="width:auto;padding:8px 10px">' + [["", "Auto"], ["0", "0 s"], ["2", "+2 s"], ["4", "+4 s"], ["6", "+6 s"], ["10", "+10 s"]].map(function (h) { return '<option value="' + h[0] + '"' + (String(s.hold == null ? "" : s.hold) === h[0] ? " selected" : "") + '>' + h[1] + '</option>'; }).join("") + '</select></div></div>' +
        (s.direction ? '<p class="ff-sub" style="margin:6px 0 0">🎬 <i>' + esc(s.direction) + '</i> (note only, never shown)</p>' : '') +
        '<div class="ff-row" style="margin-top:8px"><label class="ff-btn ghost sm" style="cursor:pointer">' + (m ? "✅ " + esc(m.name) + " (change)" : "+ picture/clip") + '<input type="file" data-vm="' + i + '" accept="image/*,video/*" style="display:none"></label><button class="ff-btn ghost sm" data-dup="' + i + '">⧉ Duplicate</button><button class="ff-btn ghost sm" data-del="' + i + '">🗑 Delete</button><button class="ff-btn ghost sm" data-see="' + i + '">👁 Watch this scene</button></div></div></div>'; }).join("") + '</div></div>';
    var can = $("#vCan"), W = o.vertical ? 1080 : 1920, H = o.vertical ? 1920 : 1080; can.width = W; can.height = H; if (o.vertical) can.style.maxWidth = "380px";
    var x = can.getContext("2d"), audDur = V.audio ? V.audio.duration || 0 : 0, P = plan(c, o, audDur); if (B.length) drawFrame(x, W, H, c, P, 1.6, o);
    function upd() { o.from = Math.max(1, Math.min(B.length, +$("#vFrom").value || 1)); o.to = Math.max(o.from, Math.min(B.length, +$("#vTo").value || B.length)); o.title = $("#vTitle").value; o.pos = $("#vPos").value; save(); }
    ["#vFrom", "#vTo", "#vTitle", "#vPos"].forEach(function (q) { $(q).onchange = function () { upd(); P = plan(c, o, audDur); msg(); }; });
    function msg(t) { $("#vMsg").innerHTML = t || ("Video length: <b>" + Math.floor(P.total / 60) + ":" + String(Math.round(P.total % 60)).padStart(2, "0") + "</b>" + (V.audio ? "" : " (timing from the storyboard; add the voiceover for perfect timing)")); }
    msg(); if (V.noPhotos) $("#vPhNote").innerHTML = /PHOTO_KEY/.test(V.noPhotos) ? "⚠️ Photos need a free Pixabay key added to the site. Steps are in 🎓 Start Here → step 6." : "";
    $$("[data-vz]").forEach(function (b) { b.onclick = function () { if (V.running) return; o.vertical = b.getAttribute("data-vz") === "1"; V.auto = {}; save(); paint(); }; });
    $$("[data-mu]").forEach(function (b) { b.onclick = function () { var m = b.getAttribute("data-mu"); o.music = m !== "off"; if (m !== "off") o.musicMood = m; save(); paint(); }; });
    $("#vPh").onchange = function () { o.photos = this.checked; save(); };
    $("#vCopyVO").onclick = function () { var t = narrationText(c); if (!t) return toast("Build the storyboard first."); navigator.clipboard && navigator.clipboard.writeText(t); toast("Copied the voiceover text"); };
    function reorder(from, to) { if (to < 0 || to >= B.length || from === to) return; var it = B.splice(from, 1)[0]; B.splice(to, 0, it); retime(B); save(); paint(); }
    function rowAt(e) { var r = e.target.closest && e.target.closest("[data-row]"); return r ? +r.getAttribute("data-row") : null; }
    var rows = $("#vRows"), dragFrom = null;
    if (rows) { rows.addEventListener("dragstart", function (e) { if (/TEXTAREA|INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); return; } dragFrom = rowAt(e); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", String(dragFrom)); } catch (er) {} });
      rows.addEventListener("dragover", function (e) { e.preventDefault(); $$("[data-row]").forEach(function (r) { r.classList.remove("ff-drop"); }); var r = e.target.closest && e.target.closest("[data-row]"); if (r) r.classList.add("ff-drop"); });
      rows.addEventListener("drop", function (e) { e.preventDefault(); var to = rowAt(e); if (dragFrom != null && to != null) reorder(dragFrom, to); dragFrom = null; }); }
    $$("[data-up]").forEach(function (b2) { b2.onclick = function () { var i = +b2.getAttribute("data-up"); reorder(i, i - 1); }; });
    $$("[data-dn]").forEach(function (b2) { b2.onclick = function () { var i = +b2.getAttribute("data-dn"); reorder(i, i + 1); }; });
    $$("[data-del]").forEach(function (b2) { b2.onclick = function () { var i = +b2.getAttribute("data-del"); if (!confirmDel(i)) return; B.splice(i, 1); retime(B); save(); paint(); }; });
    function confirmDel(i) { var b3 = $('[data-del="' + i + '"]'); if (b3.getAttribute("data-sure")) return true; b3.setAttribute("data-sure", 1); b3.textContent = "Click again to delete"; setTimeout(function () { if (b3) { b3.removeAttribute("data-sure"); b3.textContent = "🗑 Delete"; } }, 3000); return false; }
    $$("[data-dup]").forEach(function (b2) { b2.onclick = function () { var i = +b2.getAttribute("data-dup"), cp = JSON.parse(JSON.stringify(B[i])); cp.id = null; sid(cp); B.splice(i + 1, 0, cp); retime(B); save(); paint(); }; });
    $$("[data-nar]").forEach(function (t2) { t2.onchange = function () { B[+t2.getAttribute("data-nar")].narration = t2.value; save(); P = plan(c, o, audDur); msg(); toast("Saved. Remember to remake the voiceover if you changed spoken words."); }; });
    $$("[data-on]").forEach(function (t2) { t2.onchange = function () { B[+t2.getAttribute("data-on")].onscreen = t2.value; save(); }; });
    $$("[data-hold]").forEach(function (t2) { t2.onchange = function () { var sc2 = B[+t2.getAttribute("data-hold")]; sc2.hold = t2.value === "" ? null : +t2.value; save(); P = plan(c, o, audDur); $("#vScrub").max = P.total; msg(); }; });
    $$("[data-see]").forEach(function (b2) { b2.onclick = function () { var i = +b2.getAttribute("data-see"), q = P.scenes.filter(function (z) { return z.i === i; })[0]; if (!q) return toast("That scene is outside the From/To range."); window.scrollTo({ top: 0, behavior: "smooth" }); seek(q.start + .01); }; });
    $$("[data-st]").forEach(function (sel) { sel.onchange = function () { B[+sel.getAttribute("data-st")].type = sel.value; save(); P = plan(c, o, audDur); var q = P.scenes.filter(function (z) { return z.i === +sel.getAttribute("data-st"); })[0]; if (q) show(q.start + q.dur * .7); }; });
    (function () { var sel = $("#vVoice"), m2 = $("#vAIMsg"); function fill(r) { if (!r || r.error) { sel.innerHTML = '<option value="">—</option>'; m2.innerHTML = /ELEVENLABS_KEY/.test(r && r.error || "") ? '⚠️ One-time setup: add your ElevenLabs key to Vercel. <a href="#" id="vKeyHelp">Show me how</a>' : esc((r && r.error) || "Couldn't load voices."); var h = $("#vKeyHelp"); if (h) h.onclick = function (e) { e.preventDefault(); m2.innerHTML = '<ol style="margin:4px 0 0;padding-left:18px;line-height:1.7"><li>Go to <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noopener"><b>elevenlabs.io/app/settings/api-keys</b></a> (log in) and click <b>Create API Key</b>. Name it <b>revatour</b>, leave permissions as they are, click <b>Create</b>, then <b>Copy</b>.</li><li>Go to <a href="https://vercel.com/dashboard" target="_blank" rel="noopener"><b>vercel.com/dashboard</b></a> → <b>Revatour</b> → <b>Settings</b> → <b>Environment Variables</b>. Key: <code>ELEVENLABS_KEY</code>, Value: paste → <b>Save</b>.</li><li><b>Deployments</b> → <b>⋯</b> on the top row → <b>Redeploy</b> → wait for <b>Ready</b>, then click the browser\'s refresh button.</li></ol>'; }; return; }
      MEM.voices = r; sel.innerHTML = r.voices.map(function (vv) { return '<option value="' + esc(vv.id) + '"' + (S.voiceId === vv.id ? " selected" : "") + '>' + esc(vv.name) + (vv.desc ? " · " + esc(vv.desc.slice(0, 40)) : "") + '</option>'; }).join(""); if (!S.voiceId && r.voices[0]) S.voiceId = r.voices[0].id;
      if (V.vmap && V.vmap.cik === c.cik && !P.exact) m2.innerHTML = "⚠️ You changed some spoken words. Click 🤖 Make AI voice again (only the changed scenes cost credits)."; }
      if (MEM.voices) fill(MEM.voices); else api("voices").then(fill).catch(function () { fill({ error: "Couldn't load voices." }); });
      sel.onchange = function () { S.voiceId = sel.value; save(); }; $("#vModel").onchange = function () { S.vmodel = this.value; save(); };
      $("#vAI").onclick = function () { if (!B.length) return toast("Build the storyboard first."); if (!sel.value) return toast("Pick a voice first (or finish the one-time setup)."); stopAll(); var bt = $("#vAI"); bt.disabled = true; m2.innerHTML = '<span class="ff-spin"></span> Recording the voice…';
        makeVoice(c, sel.value, S.vmodel === "v2" ? "v2" : "flash", function (t) { m2.innerHTML = '<span class="ff-spin"></span> ' + esc(t); }).then(function (tot) { bt.disabled = false; audDur = V.audio.duration || tot; P = plan(c, o, audDur); $("#vScrub").max = P.total; m2.innerHTML = "✅ Voice ready (" + Math.round(tot) + " sec). Scene timing now matches the voice exactly. Click ▶ Play."; $("#vAudN").textContent = "✅ " + V.audioName; msg(); show(0); }).catch(function (e) { bt.disabled = false; m2.textContent = "Voice failed: " + e.message; }); };
      var sv = $("#vSaveV"); if (sv) sv.onclick = function (e) { e.preventDefault(); var a2 = document.createElement("a"); a2.href = URL.createObjectURL(V.vblob); a2.download = (c.ticker || "video") + "-voice.wav"; document.body.appendChild(a2); a2.click(); a2.remove(); };
    })();
    $("#vAud").onchange = function () { V.vmap = null; V.vblob = null; var f = this.files[0]; if (!f) return; var a = new Audio(URL.createObjectURL(f)); a.preload = "auto"; a.onloadedmetadata = function () { V.audio = a; V.audioName = f.name; V.src = null; audDur = a.duration; P = plan(c, o, audDur); $("#vAudN").textContent = "✅ " + f.name + " (" + Math.round(a.duration) + " sec)"; msg(); }; };
    $$("[data-vm]").forEach(function (inp) { inp.onchange = function () { var f = inp.files[0]; if (!f) return; var sc2 = B[+inp.getAttribute("data-vm")], url = URL.createObjectURL(f), vid = /^video/.test(f.type), m = vid ? document.createElement("video") : new Image(); if (vid) { m.muted = true; m.loop = true; m.playsInline = true; } m.src = url; V.media[sid(sc2)] = { el: m, name: f.name, vid: vid }; toast("Added to scene " + (+inp.getAttribute("data-vm") + 1)); setTimeout(paint, 300); }; });
    /* ---- player: play/pause, scrub, ±5s, speed, scene jumps; export always renders from 0 at 1× ---- */
    var PL = V.pl = { T: 0, playing: false, speed: 1, rec: null };
    function stopAll() { PL.playing = false; clearTimeout(V.timer); if (V.audio) V.audio.pause(); if (V.myClip) V.myClip.el.pause(); V.stopSound && V.stopSound(); V.stopSound = null; setBtn(); }
    function setBtn() { var b = $("#vPlay"); if (b) b.innerHTML = PL.playing ? "⏸ Pause" : "▶ Play"; }
    function fmtT(t) { t = Math.max(0, t); return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0"); }
    function show(T) { PL.T = Math.max(0, Math.min(P.total, T)); if (!PL.playing) syncClip(); drawFrame(x, W, H, c, P, PL.T, o); var sc = $("#vScrub"); if (sc && !PL.dragging) sc.value = PL.T; var tl = $("#vTime"); if (tl) tl.textContent = fmtT(PL.T) + " / " + fmtT(P.total); $$("[data-jump]").forEach(function (j) { var q = P.scenes[+j.getAttribute("data-jump")]; j.classList.toggle("on", !!q && PL.T >= q.start && PL.T < q.start + q.dur); }); }
    function voiceAt(T) { var o2 = null; P.scenes.forEach(function (q) { if (T >= q.start && T < q.start + q.dur) o2 = q; }); if (!o2) return null; var tl = T - o2.start; return { o: o2, tl: tl, inV: !o2.silent && tl < o2.vd, at: P.aStart + o2.vstart + Math.min(tl, o2.vd) }; }
    function syncAudio(force) { var a = V.audio; if (!a) return; var v = voiceAt(PL.T); if (PL.playing && v && v.inV) { a.playbackRate = PL.speed; if (force || Math.abs(a.currentTime - v.at) > .3) { try { a.currentTime = v.at; } catch (e) {} } if (a.paused) a.play(); } else if (!a.paused) a.pause(); }
    function startMusic() { V.stopSound && V.stopSound(); V.stopSound = null; if (!o.music || PL.speed !== 1) return; var ac = audioGraph(); ac.resume(); var nodes = scheduleSound(ac, P, o, ac.currentTime + .05 - PL.T, PL.T), outG = nodes[0], base = o.musicVol == null ? .5 : o.musicVol, tz = ac.currentTime + .05 - PL.T; P.scenes.forEach(function (z) { if (!z.clip) return; var a1 = tz + z.start, b1 = a1 + z.dur; if (b1 < ac.currentTime) return; outG.gain.setValueAtTime(.06, Math.max(ac.currentTime, a1)); outG.gain.setValueAtTime(base, Math.max(ac.currentTime, b1)); }); V.stopSound = function () { nodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (e) {} }); try { nodes[0] && nodes[0].disconnect(); } catch (e) {} }; }
    function hookClip() { var cl = V.myClip; if (cl && !cl.node) { try { var ac = audioGraph(); cl.node = ac.createMediaElementSource(cl.el); cl.node.connect(V.master); } catch (e) {} } }
    function syncClip() { var cl = V.myClip; if (!cl) return; var q = null; P.scenes.forEach(function (z) { if (z.clip && PL.T >= z.start && PL.T < z.start + z.dur) q = z; });
      if (q && PL.playing) { var tl = PL.T - q.start; if (Math.abs(cl.el.currentTime - tl) > .35) cl.el.currentTime = tl; cl.el.playbackRate = PL.speed; if (cl.el.paused) cl.el.play().catch(function () {}); }
      else { if (!cl.el.paused) cl.el.pause(); if (q) { var t2 = PL.T - q.start; if (Math.abs(cl.el.currentTime - t2) > .2) cl.el.currentTime = t2; } } }
    function hookVoice() { var a = V.audio; if (a && !V.src) { try { var ac = audioGraph(); V.src = ac.createMediaElementSource(a); V.src.connect(V.master); } catch (e) {} } }
    function loop(last) {
      if (!PL.playing) return; var now = performance.now(), dt = (now - last) / 1000 * PL.speed;
      PL.T += dt; var a = V.audio, vv = a ? voiceAt(PL.T) : null;
      if (a && PL.speed === 1 && !a.paused && vv && vv.inV && vv.tl > .3 && vv.tl < vv.o.vd - .15) PL.T = vv.o.start + (a.currentTime - P.aStart - vv.o.vstart); // follow the voice exactly
      if (a) syncAudio(); syncClip();
      show(PL.T);
      if (PL.rec) $("#vMsg").innerHTML = "🔴 Recording… " + Math.floor(PL.T) + " / " + Math.round(P.total) + " sec. <b>Keep this tab open and on screen.</b>";
      if (PL.T >= P.total) { stopAll(); if (PL.rec) { var r = PL.rec; PL.rec = null; r.stop(); } return; }
      V.timer = setTimeout(function () { loop(now); }, 1000 / 30);
    }
    function play() { if (!B.length) return toast("Build the storyboard first."); if (PL.playing) return; upd(); audDur = V.audio ? V.audio.duration : 0; var keepT = PL.T; P = plan(c, o, audDur); if (keepT >= P.total - .1) keepT = 0; PL.T = keepT;
      if (!V.assetsReady) { $("#vMsg").textContent = "Getting things ready…"; } prepAssets(c, P, o, function (t) { $("#vMsg").textContent = t; }).then(function () { V.assetsReady = true; msg(); hookVoice(); hookClip(); audioGraph().resume(); PL.playing = true; setBtn(); syncAudio(true); startMusic(); loop(performance.now()); }); }
    function seek(T) { show(T); if (PL.playing) { syncAudio(true); startMusic(); } }
    $("#vPlay").onclick = function () { if (PL.rec) return; if (PL.playing) stopAll(); else play(); };
    $("#vBack").onclick = function () { if (!PL.rec) seek(PL.T - 5); }; $("#vFwd").onclick = function () { if (!PL.rec) seek(PL.T + 5); };
    $("#vStart").onclick = function () { if (!PL.rec) seek(0); };
    $("#vSpeed").onchange = function () { PL.speed = +this.value; if (V.audio) V.audio.playbackRate = PL.speed; if (PL.playing) { syncAudio(); startMusic(); } if (PL.speed !== 1 && o.music) toast("Music is muted while previewing at " + PL.speed + "×"); };
    var sc = $("#vScrub"); sc.max = P.total; sc.oninput = function () { if (PL.rec) return; PL.dragging = true; show(+sc.value); }; sc.onchange = function () { PL.dragging = false; if (!PL.rec) seek(+sc.value); };
    $$("[data-jump]").forEach(function (j) { j.onclick = function () { if (PL.rec) return; var q = P.scenes[+j.getAttribute("data-jump")]; if (q) seek(q.start + .01); }; });
    can.onclick = function () { $("#vPlay").click(); };
    $("#vFull").onclick = function () { var st = $("#vStage"); if (document.fullscreenElement) { document.exitFullscreen(); return; } (st.requestFullscreen || st.webkitRequestFullscreen).call(st); };
    document.onfullscreenchange = function () { var b2 = $("#vFull"); if (b2) b2.textContent = document.fullscreenElement ? "✕ Exit full screen" : "⛶ Full screen"; };
    $("#vExp").onclick = function () {
      if (!B.length) return toast("Build the storyboard first."); if (PL.rec) return; stopAll(); upd(); audDur = V.audio ? V.audio.duration : 0; P = plan(c, o, audDur); sc.max = P.total; PL.T = 0; PL.speed = 1; $("#vSpeed").value = "1";
      $("#vMsg").textContent = "Getting things ready…";
      prepAssets(c, P, o, function (t) { $("#vMsg").textContent = t; }).then(function () { V.assetsReady = true; hookVoice(); hookClip(); var ac = audioGraph(); ac.resume();
        var stream = can.captureStream(30); try { stream.addTrack(V.dest.stream.getAudioTracks()[0]); } catch (e) {}
        var types = ["video/mp4;codecs=avc1,mp4a", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"], mt = types.filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); })[0];
        if (!mt) return toast("This browser can't record video. Use Google Chrome or Microsoft Edge.");
        var chunks = [], rec = new MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 10000000 }); rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () { var ext = /mp4/.test(mt) ? "mp4" : "webm", blob = new Blob(chunks, { type: mt.split(";")[0] }), aa = document.createElement("a"); aa.href = URL.createObjectURL(blob); aa.download = (c.ticker || "case") + (o.vertical ? "-short" : "") + "-video." + ext; document.body.appendChild(aa); aa.click(); aa.remove(); $("#vMsg").innerHTML = "✅ Done! <b>" + aa.download + "</b> is in your Downloads folder (" + Math.round(blob.size / 1e6) + " MB). Upload it at <a href='https://studio.youtube.com' target='_blank' rel='noopener'>studio.youtube.com</a>." + (V.auto && Object.keys(V.auto).length ? "<br>Photo credits: " + esc(Object.keys(V.auto).map(function (k) { return V.auto[k].by; }).filter(function (b, i, A) { return b && A.indexOf(b) === i; }).join(", ")) + " (put this in your description)." : ""); };
        rec.start(1000); PL.rec = rec; PL.playing = true; setBtn(); syncAudio(true); startMusic(); loop(performance.now()); });
    };
    $("#vStop").onclick = function () { if (PL.rec) { var r = PL.rec; PL.rec = null; stopAll(); r.stop(); $("#vMsg").textContent = "Export stopped early. The part recorded so far was downloaded."; } else { stopAll(); show(0); msg("Stopped."); } };
    show(1.6);
  }

  window.FilingFiles = { mount: mount, _V: V, _S: function () { return S; }, _t: { voiceOnly: voiceOnly, plan: plan, scores: scores, formFlag: formFlag, excerpt: excerpt, riskHtml: riskHtml, f4Text: f4Text } };
})();
