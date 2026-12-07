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
  function aiInto(box, prompt, done) { box.style.display = "block"; box.innerHTML = '<span class="ff-spin"></span> Working…'; var last = ""; return ai(prompt, function (t) { last = t; box.innerHTML = md(t); }).then(function (r) { var t = (r && r.text) || last; done && done(t); return t; }).catch(function (e) { box.textContent = "Couldn't reach the AI: " + e.message; }); }

  /* ---------- red-flag words to highlight in filings ---------- */
  var FLAGS = [
    ["🔥", "Going concern", /substantial doubt|going concern/gi],
    ["🔥", "Restatement", /restate(?:d|ment)|should no longer be relied upon|non-reliance/gi],
    ["🔥", "Material weakness", /material weakness(?:es)?/gi],
    ["🔥", "Investigation", /subpoena|wells notice|grand jury|department of justice|SEC investigation|formal order of investigation|whistleblower/gi],
    ["⚠️", "Auditor change", /dismissed .{0,40}(?:auditor|accounting firm)|resigned as .{0,30}(?:auditor|accounting firm)|change in (?:our )?(?:independent )?(?:registered public )?accounting firm/gi],
    ["⚠️", "Related party", /related[- ]part(?:y|ies)|controlled by (?:our|the) (?:chief|ceo|chairman|founder)|entity (?:owned|controlled) by/gi],
    ["⚠️", "Exec departure", /resign(?:ed|ation)|terminated .{0,20}(?:chief|officer)|separation agreement/gi],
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
    '.ff-toasts{position:fixed;right:18px;bottom:18px;z-index:10000;display:grid;gap:8px}.ff-toast{background:#0c0a09;color:#fff;padding:11px 16px;border-radius:12px;font:800 .86rem sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}';

  /* ---------- shell ---------- */
  var TABS = [["start", "🎓 Start Here"], ["case", "🗂️ Case Board"], ["flags", "🚩 Red Flags"], ["web", "🕸️ Insiders & Connections"], ["script", "🎬 Script Studio"], ["board", "🎞️ Storyboard"], ["make", "🎥 Make Video"], ["pub", "✅ Publish"], ["track", "📈 Track Record"], ["play", "📚 Playbook"]];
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
      '<div class="ff-tabs">' + TABS.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? "on" : "") + '">' + t[1] + '</button>'; }).join("") + (c ? '<span class="ff-sub" style="margin:0 0 0 auto;align-self:center">Case: <b>' + esc(c.ticker || "") + '</b> ' + esc(c.name) + ' · ' + (c.ev || []).length + ' pieces of evidence</span>' : '') + '</div><div id="ffBody"></div></div>';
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
    ({ start: pStart, make: pMake, case: pCase, flags: pFlags, web: pWeb, script: pScript, board: pBoard, pub: pPub, track: pTrack, play: pPlay }[S.tab] || pCase)(body);
  }
  function openCase(cik) { S.cur = String(cik); if (S.tab === "play" || S.tab === "track" || S.tab === "start") S.tab = "case"; save(); paint(); }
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
  function addEv(c, text, src, note) { c.ev = c.ev || []; c.ev.push({ id: Date.now(), text: String(text).trim().slice(0, 1500), src: src, note: note || "" }); save(); toast("📌 Added to the evidence locker (" + c.ev.length + ")"); }
  function evList(c) { return (c.ev || []).map(function (e, i) { return "[S" + (i + 1) + "] " + (e.src && e.src.label || "") + " " + (e.src && e.src.url || "") + "\n\"" + e.text + "\"" + (e.note ? "\nMy note: " + e.note : ""); }).join("\n\n"); }

  /* ================= CASE BOARD ================= */
  function pCase(el) {
    if (needCase(el)) { if (ready && !MEM.status) ready.then(function () { if (!C()) paint(); }); return; }
    var c = C();
    el.innerHTML = setupBox() + '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><div><h2 style="margin:0">' + esc(c.name) + ' <span class="ff-sub">' + esc(c.ticker || "") + ' · CIK ' + c.cik + '</span></h2><div class="ff-sub" id="ffCo" style="margin:4px 0 0">Loading the company\'s filings from the SEC…</div></div>' +
      '<div class="ff-row"><a class="ff-btn ghost sm" target="_blank" rel="noopener" href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=' + c.cik + '&type=&dateb=&owner=include&count=40">Open on SEC.gov ↗</a><button class="ff-btn red sm" id="ffAuto">🕵️ Auto-investigate</button></div></div><div class="ff-out" id="ffAutoOut" style="display:none;margin-top:12px"></div></div>' +
      '<div class="ff-split"><div class="ff-card"><h2>🧾 Filing timeline</h2><div class="ff-chips" id="ffFil"></div><div class="ff-tl" id="ffTl"><div class="ff-empty"><span class="ff-spin"></span></div></div></div>' +
      '<div><div class="ff-card"><div class="ff-row" style="justify-content:space-between"><h2 style="margin:0" id="ffDocT">📄 Pick a filing on the left</h2><div class="ff-row" id="ffDocBtns"></div></div><div class="ff-chips" id="ffFlagChips" style="margin-top:10px"></div><div class="ff-read" id="ffRead">Click any filing to read it here. Red-flag words light up automatically. <b>Highlight any sentence with your mouse, then click 📌 Add selection to evidence.</b></div><div class="ff-out" id="ffDocAI" style="display:none;margin-top:10px"></div></div>' +
      '<div class="ff-card"><h2>📌 Evidence locker <span class="ff-sub">(' + (c.ev || []).length + ')</span></h2><p class="ff-sub">Every claim in your video must point to one of these. The script cites them as S1, S2…</p><div id="ffEv">' + evHtml(c) + '</div></div></div></div>';
    bindEv(el, c);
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
    $("#ffDocBtns").innerHTML = '<a class="ff-btn ghost sm" href="' + url + '" target="_blank" rel="noopener">Original ↗</a><button class="ff-btn sm" id="ffPin">📌 Add selection to evidence</button><button class="ff-btn red sm" id="ffDig">🤖 Dig into this filing</button>';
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
    $("#ffPin").onclick = function () { var s = String(window.getSelection() || "").trim(); if (s.length < 15) return toast("Highlight a sentence in the filing first."); var note = prompt("Optional: why does this matter? (leave blank to skip)") || ""; addEv(c, s, { label: f.form + " filed " + f.date, url: url }, note); $("#ffEv").innerHTML = evHtml(c); bindEv(host, c); };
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
    return "You are the head writer of the #1 investigative finance YouTube channel (think Coffeezilla meets Bloomberg Originals meets Hindenburg research), writing for an AI-narrated cinematic video.\n\nFORMAT: " + FORMATS[c.fmt][0] + ". " + FORMATS[c.fmt][1] + "\nLENGTH: " + LEN[c.len] + "\nCOMPANY: " + c.name + " (" + (c.ticker || "") + "), " + (co.sicDesc || "") + (co.formerNames && co.formerNames.length ? ". Former names: " + co.formerNames.join("; ") : "") + "\nFORENSIC SCORES: " + sc + "\nMY ANGLE: " + (c.angle || "(find the strongest one in the evidence)") + "\nMANUAL CONNECTIONS:\n" + ((c.links || []).map(function (l) { return "- " + l.a + " → " + l.b + ": " + l.w + (l.s ? " (" + l.s + ")" : ""); }).join("\n") || "none") + "\n\nEVIDENCE LOCKER (cite as [S#]):\n" + (evList(c) || "(empty: rely only on the scores above and say the video is preliminary)") +
      "\n\nRULES:\n- Hook in the first 5 seconds with the single most shocking verified fact.\n- Structure with labeled sections: [COLD OPEN], [TITLE CARD], [ACT 1: THE SETUP], [ACT 2: THE RECEIPTS], [ACT 3: THE TWIST / CONNECTIONS], [THE OTHER SIDE] (strongest counter-argument, mandatory), [VERDICT & OPEN QUESTIONS], [OUTRO + CTA]. For Shorts, compress to hook → 3 beats → payoff.\n- Every factual sentence ends with its source tag [S#]. Never invent facts, numbers or quotes. If evidence is thin, say so on screen.\n- Under each paragraph add a line starting 'VISUAL:' describing what's on screen (filing excerpt highlight, chart, map, text card, or AI b-roll of places/objects; never fake footage of real people).\n- Words: 'the filings show', 'which raises the question', 'in our opinion'. Never call anyone a fraud, criminal or Ponzi scheme as fact.\n- End with the disclaimer line: 'This is opinion and research based on public filings, not investment advice. We [do/do not] hold a position.'\n- Make it gripping: short sentences, cliffhangers between acts, a recurring motif.";
  }

  /* ================= STORYBOARD ================= */
  var ICON = { filing: "📄", chart: "📊", map: "🕸️", text: "🔤", broll: "🎥", host: "🎙️" };
  function pBoard(el) {
    if (needCase(el)) return; var c = C(), B = c.board || [];
    el.innerHTML = '<div class="ff-card"><div class="ff-row" style="justify-content:space-between"><div><h2 style="margin:0">🎞️ Storyboard</h2><p class="ff-sub" style="margin:4px 0 0">Turns your script into scenes: narration, what\'s on screen, and ready-to-paste prompts for AI video tools.</p></div><div class="ff-row"><button class="ff-btn red" id="ffSb">🎬 Build storyboard from script</button><button class="ff-btn ghost" id="ffExp">⬇ Download production package</button></div></div>' + (!c.script ? '<div class="ff-warn" style="margin-top:10px">No script yet. Write one in 🎬 Script Studio first.</div>' : '') + '<div id="ffSbOut" style="margin-top:12px">' + sceneHtml(B) + '</div></div>' +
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
        ai("Turn this part of a YouTube script into storyboard scenes. Output ONE scene per line as a JSON object, and nothing else (no list brackets, no code fences, no commentary). Keys: \"sec\" (4-10), \"type\" (filing|chart|map|text|broll|host), \"narration\" (exact words spoken, copied from the script), \"onscreen\" (what the viewer sees), \"prompt\" (broll: a cinematic AI video prompt of places/objects/abstract scenes, NEVER real identifiable people; filing: which document and sentence to highlight; chart: what to plot), \"src\" (the [S#] tag if the line has one, without brackets), \"music\" (mood, 1-3 words). Skip lines starting with VISUAL: as narration but use them for onscreen/prompt. Keep each line short.\n\nSCRIPT PART " + (i + 1) + " OF " + parts.length + ":\n" + parts[i]).then(function (r) {
          var got = parseScenes(r && r.text || ""); if (!got.length) fails++; all = all.concat(got); i++; step();
        }).catch(function (e) { box.innerHTML = '<div class="ff-warn">Couldn\'t reach the AI: ' + esc(e.message) + '</div>' + (all.length ? sceneHtml(retime(all)) : ""); if (all.length) { c.board = retime(all); save(); } });
      }
      step();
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
      "In Revatour's <b>🎬 Script Studio</b>, click <b>📋 Copy voice-only script</b>. That copies just the spoken words (no VISUAL lines, no [S1] tags).",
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
      "The finished video downloads to your <b>Downloads</b> folder as <b>…-video.webm</b>."], "make"],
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
  var V = { media: {}, audio: null, audioName: "", running: false };
  function voiceOnly(t) { return String(t || "").split(/\n/).filter(function (l) { return !/^\s*(VISUAL|ON ?SCREEN|MUSIC|SFX)\s*:/i.test(l); }).join("\n").replace(/\[S\d+\]/g, "").replace(/^\s*\[[A-Z0-9 :&\/+'-]+\]\s*$/gm, "").replace(/\*\*/g, "").replace(/^#+\s*/gm, "").replace(/\n{3,}/g, "\n\n").trim(); }
  function wrapText(x, text, maxW) { var words = String(text || "").split(/\s+/), lines = [], cur = ""; words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  function evFor(c, src) { var m = /S?(\d+)/.exec(String(src || "")); var e = m && (c.ev || [])[+m[1] - 1]; return e || null; }
  function plan(c, opt, audioDur) {
    var B = (c.board || []).slice(Math.max(0, opt.from - 1), opt.to || undefined), intro = 3.5, outro = 6;
    var wc = B.map(function (s) { return Math.max(3, (String(s.narration || "").match(/\S+/g) || []).length); }), tw = wc.reduce(function (a, b) { return a + b; }, 0) || 1;
    var full = (c.board || []).map(function (s) { return Math.max(3, (String(s.narration || "").match(/\S+/g) || []).length); }), fw = full.reduce(function (a, b) { return a + b; }, 0) || 1;
    var before = full.slice(0, Math.max(0, opt.from - 1)).reduce(function (a, b) { return a + b; }, 0);
    var aStart = audioDur ? audioDur * before / fw : 0, aLen = audioDur ? audioDur * tw / fw : 0;
    var t = intro, sc = B.map(function (s, i) { var d = audioDur ? aLen * wc[i] / tw : Math.max(3, +s.sec || 6); var o = { s: s, i: (opt.from - 1) + i, start: t, dur: d }; t += d; return o; });
    return { intro: intro, outro: outro, scenes: sc, total: t + outro, aStart: aStart, aLen: aLen };
  }
  function drawFrame(x, W, H, c, P, T, opt) {
    var v = opt.vertical, u = Math.min(W, H) / 1080;
    // background
    var g = x.createRadialGradient(W * (.3 + .2 * Math.sin(T / 7)), H * .2, 50 * u, W / 2, H / 2, Math.max(W, H));
    g.addColorStop(0, "#3b0a14"); g.addColorStop(.5, "#120808"); g.addColorStop(1, "#050505"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalAlpha = .06; x.strokeStyle = "#fff"; x.lineWidth = 1; for (var gx = (T * 12) % (80 * u); gx < W; gx += 80 * u) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); } for (var gy = 0; gy < H; gy += 80 * u) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); } x.globalAlpha = 1;
    var cur = null; P.scenes.forEach(function (o) { if (T >= o.start && T < o.start + o.dur) cur = o; });
    x.textBaseline = "top";
    if (T < P.intro) { // intro card
      var k = Math.min(1, T / 1.2); x.globalAlpha = k; x.fillStyle = "#fb7185"; x.font = "900 " + 34 * u + "px Inter,Arial"; x.textAlign = "center"; x.fillText("FILING FILES", W / 2, H * .3);
      x.fillStyle = "#fff"; x.font = "900 " + (v ? 74 : 88) * u + "px Inter,Arial"; var L = wrapText(x, opt.title || c.name, W * .82); L.forEach(function (l, i) { x.fillText(l, W / 2, H * .38 + i * (v ? 86 : 100) * u); });
      x.fillStyle = "#a8a29e"; x.font = "600 " + 30 * u + "px Inter,Arial"; x.fillText("An investigation using public SEC filings", W / 2, H * .38 + L.length * (v ? 86 : 100) * u + 30 * u); x.globalAlpha = 1; x.textAlign = "left"; return;
    }
    if (!cur) { // outro
      x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "900 " + 60 * u + "px Inter,Arial"; x.fillText("Read the filings yourself:", W / 2, H * .3); x.fillStyle = "#fb7185"; x.font = "800 " + 40 * u + "px Inter,Arial"; x.fillText("Sources in the description", W / 2, H * .3 + 90 * u);
      x.fillStyle = "#a8a29e"; x.font = "500 " + 26 * u + "px Inter,Arial"; wrapText(x, "This video is opinion and research based on public SEC filings. Not investment advice. Do your own research. " + (opt.pos || "We hold no position in this stock."), W * .8).forEach(function (l, i) { x.fillText(l, W / 2, H * .55 + i * 38 * u); });
      x.fillStyle = "#fff"; x.font = "900 " + 34 * u + "px Inter,Arial"; x.fillText("SUBSCRIBE  ·  FILING FILES", W / 2, H * .82); x.textAlign = "left"; return;
    }
    var s = cur.s, p = (T - cur.start) / cur.dur, med = V.media[cur.i], pad = 70 * u;
    if (med && med.el && (med.el.naturalWidth || med.el.videoWidth)) { // user picture/clip with slow zoom
      var iw = med.el.naturalWidth || med.el.videoWidth, ih = med.el.naturalHeight || med.el.videoHeight, sc = Math.max(W / iw, H / ih) * (1.04 + .08 * p);
      if (med.vid && med.el.paused) { try { med.el.currentTime = 0; med.el.play(); } catch (e) {} }
      x.drawImage(med.el, (W - iw * sc) / 2, (H - ih * sc) / 2, iw * sc, ih * sc); x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(0, 0, W, H);
      bigText(x, s.onscreen, W, H, u, p, v);
    } else if (s.type === "filing") {
      var e = evFor(c, s.src), q = e ? e.text : (s.onscreen || s.narration), lab = e && e.src ? e.src.label : "SEC filing";
      var cw = W - pad * 2, ch = H * (v ? .5 : .62), cx = pad, cy = H * (v ? .2 : .14) + (1 - Math.min(1, p * 4)) * 40 * u;
      x.font = "500 " + 44 * u + "px Georgia,serif"; var L2 = wrapText(x, "“" + q.slice(0, 520) + (q.length > 520 ? "…" : "") + "”", cw - 72 * u), lh = 60 * u, maxL = Math.floor((ch - 130 * u) / lh); L2 = L2.slice(0, maxL);
      ch = Math.min(ch, 150 * u + L2.length * lh); cy = H * (v ? .42 : .44) - ch / 2 + (1 - Math.min(1, p * 4)) * 40 * u;
      x.fillStyle = "#f5f5f4"; x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 40 * u; roundRect(x, cx, cy, cw, ch, 18 * u); x.fill(); x.shadowBlur = 0;
      x.fillStyle = "#e11d48"; x.font = "800 " + 24 * u + "px Inter,Arial"; x.fillText("📄  " + lab.toUpperCase(), cx + 36 * u, cy + 28 * u);
      x.font = "500 " + 44 * u + "px Georgia,serif";
      var shown = Math.floor(Math.min(1, p * 1.7) * L2.join(" ").length), used = 0, hl = Math.max(0, Math.min(1, (p - .45) * 2.2));
      L2.forEach(function (l, i) { var yy = cy + 80 * u + i * lh, w = x.measureText(l).width; if (hl > 0) { x.fillStyle = "rgba(253,224,71,.85)"; x.fillRect(cx + 34 * u, yy - 4 * u, w * Math.min(1, Math.max(0, hl * L2.length - i)), lh - 6 * u); } var vis = Math.max(0, Math.min(l.length, shown - used)); used += l.length + 1; x.fillStyle = "#1c1917"; x.fillText(l.slice(0, vis), cx + 36 * u, yy); });
      x.fillStyle = "#78716c"; x.font = "600 " + 20 * u + "px Inter,Arial"; x.fillText("Source: sec.gov" + (s.src ? "  ·  " + String(s.src) : ""), cx + 36 * u, cy + ch - 40 * u);
    } else if (s.type === "chart" && c.sc) {
      var items = [["Beneish M-Score", c.sc.M, -4, 1, -1.78, "above = manipulation zone"], ["Altman Z-Score", c.sc.Z, -2, 6, 1.1, "below = distress zone"], ["Piotroski F-Score", c.sc.F, 0, 9, 4, "out of 9"]].filter(function (it) { return it[1] != null; });
      x.fillStyle = "#fff"; x.font = "900 " + 52 * u + "px Inter,Arial"; wrapText(x, s.onscreen || "The numbers", W - pad * 2).slice(0, 2).forEach(function (l, i) { x.fillText(l, pad, H * .12 + i * 62 * u); });
      items.forEach(function (it, i) { var y0 = H * (v ? .32 : .36) + i * (v ? 210 : 150) * u, bw = W - pad * 2, f = Math.max(0, Math.min(1, (it[1] - it[2]) / (it[3] - it[2]))) * Math.min(1, p * 2.5 - i * .3);
        x.fillStyle = "#d6d3d1"; x.font = "800 " + 28 * u + "px Inter,Arial"; x.fillText(it[0] + "  (" + it[5] + ")", pad, y0); x.fillStyle = "rgba(255,255,255,.12)"; roundRect(x, pad, y0 + 44 * u, bw, 46 * u, 23 * u); x.fill();
        var bad = i === 0 ? it[1] > it[4] : i === 1 ? it[1] < it[4] : it[1] < it[4]; x.fillStyle = bad ? "#e11d48" : "#22c55e"; roundRect(x, pad, y0 + 44 * u, Math.max(46 * u, bw * f), 46 * u, 23 * u); x.fill();
        x.fillStyle = "#fff"; x.font = "900 " + 34 * u + "px Inter,Arial"; x.fillText(String(Math.round(it[1] * 100) / 100), pad + Math.max(46 * u, bw * f) + 14 * u, y0 + 48 * u); });
    } else if (s.type === "map") {
      var ppl = (MEM["ppl" + c.cik] || []).slice(0, 8), n = Math.max(ppl.length, 6), cx2 = W / 2, cy2 = H * .45, R = Math.min(W, H) * .3;
      for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2 + T * .08, px = cx2 + Math.cos(a) * R, py = cy2 + Math.sin(a) * R * .8, k2 = Math.min(1, Math.max(0, p * 3 - i * .15));
        x.globalAlpha = k2; x.strokeStyle = "#e11d48"; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(cx2, cy2); x.lineTo(px, py); x.stroke(); x.fillStyle = "#fb7185"; x.beginPath(); x.arc(px, py, 22 * u, 0, 7); x.fill();
        if (ppl[i]) { x.fillStyle = "#fff"; x.font = "700 " + 22 * u + "px Inter,Arial"; x.textAlign = "center"; x.fillText(ppl[i].name.slice(0, 22), px, py + 30 * u); x.textAlign = "left"; } x.globalAlpha = 1; }
      x.fillStyle = "#fff"; x.beginPath(); x.arc(cx2, cy2, 60 * u, 0, 7); x.fill(); x.fillStyle = "#0c0a09"; x.font = "900 " + 30 * u + "px Inter,Arial"; x.textAlign = "center"; x.fillText(c.ticker || "?", cx2, cy2 - 16 * u); x.textAlign = "left";
      bigText(x, s.onscreen, W, H, u, p, v, true);
    } else bigText(x, s.onscreen || s.narration, W, H, u, p, v);
    // chrome: channel bug, ticker, progress, captions
    x.fillStyle = "#e11d48"; roundRect(x, 30 * u, 30 * u, 190 * u, 44 * u, 10 * u); x.fill(); x.fillStyle = "#fff"; x.font = "900 " + 22 * u + "px Inter,Arial"; x.fillText("FILING FILES", 48 * u, 41 * u);
    if (c.ticker) { x.fillStyle = "rgba(255,255,255,.9)"; x.font = "900 " + 26 * u + "px Inter,Arial"; x.textAlign = "right"; x.fillText("$" + c.ticker, W - 36 * u, 38 * u); x.textAlign = "left"; }
    x.fillStyle = "rgba(255,255,255,.15)"; x.fillRect(0, H - 8 * u, W, 8 * u); x.fillStyle = "#e11d48"; x.fillRect(0, H - 8 * u, W * T / P.total, 8 * u);
    var words = String(s.narration || "").split(/\s+/).filter(Boolean), per = 7, chunks = Math.max(1, Math.ceil(words.length / per)), ci = Math.min(chunks - 1, Math.floor(p * chunks)), cap = words.slice(ci * per, ci * per + per).join(" ");
    if (cap) { x.font = "900 " + (v ? 50 : 46) * u + "px Inter,Arial"; x.textAlign = "center"; var CL = wrapText(x, cap, W * .86), by = H * (v ? .78 : .84) - (CL.length - 1) * 56 * u; CL.forEach(function (l, i) { x.lineWidth = 10 * u; x.strokeStyle = "rgba(0,0,0,.9)"; x.strokeText(l, W / 2, by + i * 58 * u); x.fillStyle = i === CL.length - 1 ? "#fde047" : "#fff"; x.fillText(l, W / 2, by + i * 58 * u); }); x.textAlign = "left"; }
  }
  function bigText(x, t, W, H, u, p, v, top) {
    x.textAlign = "center"; x.fillStyle = "#fff"; x.font = "900 " + (v ? 72 : 76) * u + "px Inter,Arial"; var L = wrapText(x, String(t || "").replace(/\[S\d+\]/g, "").slice(0, 140), W * .84).slice(0, 4), y0 = top ? H * .08 : H * .5 - L.length * 44 * u - 60 * u;
    L.forEach(function (l, i) { var k = Math.max(0, Math.min(1, p * 5 - i * .4)); x.globalAlpha = k; x.fillText(l, W / 2, y0 + i * 90 * u + (1 - k) * 30 * u); }); x.globalAlpha = 1; x.textAlign = "left";
  }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function pMake(el) {
    if (needCase(el)) return; var c = C(), B = c.board || []; c.vopt = c.vopt || { vertical: false, from: 1, to: B.length, title: "", pos: "" };
    var o = c.vopt; if (!o.to || o.to > B.length) o.to = B.length;
    el.innerHTML = '<div class="ff-card"><h2>🎥 Make Video</h2><p class="ff-sub">Revatour turns your storyboard into a finished video: animated filing quotes with highlights, score charts, the connections map, big text scenes, captions, an intro and an outro. You only add the voiceover.</p>' +
      (!B.length ? '<div class="ff-warn">No storyboard yet. Go to <b>🎞️ Storyboard</b> and click <b>🎬 Build storyboard from script</b> first.</div>' : '') +
      '<div class="ff-grid ff-g2"><div>' +
      '<h3>1️⃣ Voiceover (MP3 from ElevenLabs or your recording)</h3><div class="ff-row"><label class="ff-btn red" style="cursor:pointer">Choose voiceover file<input type="file" id="vAud" accept="audio/*" style="display:none"></label><span class="ff-sub" style="margin:0" id="vAudN">' + (V.audio ? "✅ " + esc(V.audioName) : "No file yet (you can preview without it)") + '</span></div>' +
      '<h3>2️⃣ Size</h3><div class="ff-chips"><button data-vz="0" class="' + (o.vertical ? "" : "on") + '">🖥️ YouTube video (wide)</button><button data-vz="1" class="' + (o.vertical ? "on" : "") + '">📱 Short (vertical)</button></div>' +
      '<h3>3️⃣ Which scenes</h3><div class="ff-row"><span>From scene</span><input type="number" id="vFrom" min="1" max="' + B.length + '" value="' + o.from + '" style="width:90px"><span>to</span><input type="number" id="vTo" min="1" max="' + B.length + '" value="' + o.to + '" style="width:90px"><span class="ff-sub" style="margin:0">of ' + B.length + ' (use all for the full video; pick ~6–9 for a Short)</span></div>' +
      '<h3>4️⃣ Title on the intro card</h3><input type="text" id="vTitle" placeholder="' + esc(c.name) + '" value="' + esc(o.title) + '">' +
      '<h3>5️⃣ Your position (shown on the outro)</h3><input type="text" id="vPos" placeholder="We hold no position in this stock." value="' + esc(o.pos) + '">' +
      '<div class="ff-row" style="margin-top:14px"><button class="ff-btn" id="vPrev">▶ Preview</button><button class="ff-btn ghost" id="vStop">⏹ Stop</button><button class="ff-btn red" id="vExp">⬇ Export video</button></div><div class="ff-sub" id="vMsg" style="margin-top:8px"></div>' +
      '</div><div><canvas id="vCan" style="width:100%;border-radius:14px;background:#000;display:block"></canvas></div></div></div>' +
      '<div class="ff-card"><h2>🖼️ Scenes</h2><p class="ff-sub">Every scene already gets an automatic visual. Want a real picture instead (a filing screenshot, a photo of the building, an AI clip)? Click <b>+ picture/clip</b> on that scene. Pictures stay until you refresh the page.</p>' +
      B.map(function (s, i) { return '<div class="ff-scene"><div><div class="t">#' + (i + 1) + ' · ' + esc(s.t || "") + '</div><div class="ty">' + (V.media[i] ? "🖼️" : (ICON[s.type] || "🎬")) + '</div></div><div><b>🎙️ ' + esc(s.narration || "") + '</b><p class="ff-sub" style="margin:4px 0 6px">👁️ ' + esc(s.onscreen || "") + '</p><label class="ff-btn ghost sm" style="cursor:pointer">' + (V.media[i] ? "✅ " + esc(V.media[i].name) + " (change)" : "+ picture/clip") + '<input type="file" data-vm="' + i + '" accept="image/*,video/*" style="display:none"></label></div></div>'; }).join("") + '</div>';
    var can = $("#vCan"), W = o.vertical ? 1080 : 1920, H = o.vertical ? 1920 : 1080; can.width = W; can.height = H; if (o.vertical) can.style.maxWidth = "380px";
    var x = can.getContext("2d"), audDur = V.audio ? V.audio.duration || 0 : 0, P = plan(c, o, audDur); if (B.length) drawFrame(x, W, H, c, P, 0.8, o);
    function upd() { o.from = Math.max(1, Math.min(B.length, +$("#vFrom").value || 1)); o.to = Math.max(o.from, Math.min(B.length, +$("#vTo").value || B.length)); o.title = $("#vTitle").value; o.pos = $("#vPos").value; save(); }
    ["#vFrom", "#vTo", "#vTitle", "#vPos"].forEach(function (q) { $(q).onchange = function () { upd(); P = plan(c, o, audDur); msg(); }; });
    function msg(t) { $("#vMsg").innerHTML = t || ("Video length: <b>" + Math.floor(P.total / 60) + ":" + String(Math.round(P.total % 60)).padStart(2, "0") + "</b>" + (V.audio ? "" : " (timing from the storyboard; add the voiceover for perfect timing)")); }
    msg();
    $$("[data-vz]").forEach(function (b) { b.onclick = function () { if (V.running) return; o.vertical = b.getAttribute("data-vz") === "1"; save(); paint(); }; });
    $("#vAud").onchange = function () { var f = this.files[0]; if (!f) return; var a = new Audio(URL.createObjectURL(f)); a.preload = "auto"; a.onloadedmetadata = function () { V.audio = a; V.audioName = f.name; audDur = a.duration; P = plan(c, o, audDur); $("#vAudN").textContent = "✅ " + f.name + " (" + Math.round(a.duration) + " sec)"; msg(); }; };
    $$("[data-vm]").forEach(function (inp) { inp.onchange = function () { var f = inp.files[0]; if (!f) return; var i = +inp.getAttribute("data-vm"), url = URL.createObjectURL(f), vid = /^video/.test(f.type), m = vid ? document.createElement("video") : new Image(); if (vid) { m.muted = true; m.loop = true; m.playsInline = true; } m.src = url; V.media[i] = { el: m, name: f.name, vid: vid }; toast("Added to scene " + (i + 1)); setTimeout(paint, 300); }; });
    function run(record) {
      if (!B.length) return toast("Build the storyboard first."); if (V.running) return; upd(); audDur = V.audio ? V.audio.duration : 0; P = plan(c, o, audDur);
      V.running = true; var t0 = performance.now(), rec = null, chunks = [], ac = null, a = V.audio;
      if (a) { a.pause(); a.currentTime = P.aStart; }
      if (record) {
        var stream = can.captureStream(30);
        if (a) { try { ac = V.ac || (V.ac = new (window.AudioContext || window.webkitAudioContext)()); if (!V.src) { V.src = ac.createMediaElementSource(a); V.dest = ac.createMediaStreamDestination(); V.src.connect(V.dest); V.src.connect(ac.destination); } ac.resume(); stream.addTrack(V.dest.stream.getAudioTracks()[0]); } catch (e) { toast("Audio couldn't be added: " + e.message); } }
        var types = ["video/mp4;codecs=avc1,mp4a", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"], mt = types.filter(function (t) { return window.MediaRecorder && MediaRecorder.isTypeSupported(t); })[0];
        if (!mt) { V.running = false; return toast("This browser can't record video. Use Google Chrome or Microsoft Edge."); }
        rec = new MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 8000000 }); rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () { var ext = /mp4/.test(mt) ? "mp4" : "webm", blob = new Blob(chunks, { type: mt.split(";")[0] }), aa = document.createElement("a"); aa.href = URL.createObjectURL(blob); aa.download = (c.ticker || "case") + (o.vertical ? "-short" : "") + "-video." + ext; document.body.appendChild(aa); aa.click(); aa.remove(); msg("✅ Done! <b>" + aa.download + "</b> is in your Downloads folder (" + Math.round(blob.size / 1e6) + " MB). Upload it at <a href='https://studio.youtube.com' target='_blank' rel='noopener'>studio.youtube.com</a>."); };
        rec.start(1000);
      }
      var audioStarted = false;
      function tick() {
        if (!V.running) return; var T = (performance.now() - t0) / 1000;
        if (a && !audioStarted && T >= P.intro) { audioStarted = true; a.play(); }
        if (a && audioStarted && a.currentTime - P.aStart > P.aLen + .2) a.pause();
        drawFrame(x, W, H, c, P, T, o);
        if (record) msg("🔴 Recording… " + Math.floor(T) + " / " + Math.round(P.total) + " sec. <b>Keep this tab open and on screen.</b>");
        if (T >= P.total) { V.running = false; if (a) a.pause(); if (rec) rec.stop(); else msg(); return; }
        V.timer = setTimeout(tick, 1000 / 30);
      }
      tick();
    }
    $("#vPrev").onclick = function () { run(false); };
    $("#vExp").onclick = function () { run(true); };
    $("#vStop").onclick = function () { if (!V.running) return; V.running = false; clearTimeout(V.timer); if (V.audio) V.audio.pause(); msg("Stopped."); };
  }

  window.FilingFiles = { mount: mount, _V: V, _S: function () { return S; }, _t: { voiceOnly: voiceOnly, plan: plan, scores: scores, formFlag: formFlag, excerpt: excerpt, riskHtml: riskHtml, f4Text: f4Text } };
})();
