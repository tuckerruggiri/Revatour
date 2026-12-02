/* Money › Budget Review
   Reads bank files (Bank of America CSV and most other banks) or a linked bank (Plaid), sorts every purchase,
   finds spending you can cut, and turns the money found into goals (investing, a second home, an emergency fund).
   Data lives in the user's own Supabase rows (ss_budget, ss_budget_tx; RLS). Long digit runs are removed before saving. */
(function () {
  "use strict";
  var host = null, API = function () { return window.stockspotSocial && window.stockspotSocial.budget; };
  var ST = { tab: "overview", tx: [], D: null, loaded: false, err: "", demo: false, month: "", q: "", fcat: "", pend: null, bank: null, busy: "" };
  try { var lt = localStorage.getItem("ss-budget-tab"); if (lt) ST.tab = lt; } catch (e) {}

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function $m(x, d) { var n = Math.abs(x), s = n >= 1000 || d === 0 ? Math.round(n).toLocaleString() : n.toFixed(2); return (x < 0 ? "−" : "") + "$" + s; }
  function pct(x) { return (x * 100).toFixed(0) + "%"; }
  function ym(d) { return String(d).slice(0, 7); }
  function mName(k, short) { var p = k.split("-"); return new Date(+p[0], +p[1] - 1, 1).toLocaleString("en-US", { month: short ? "short" : "long", year: short ? "2-digit" : "numeric" }); }
  function hash(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
  function clean(s) { return String(s || "").replace(/\d{4,}/g, "•••").replace(/X{4,}\S*/gi, "•••").replace(/\s+/g, " ").trim().slice(0, 200); }
  function fv(m, years, r) { var i = r / 100 / 12, n = years * 12; return i ? m * (Math.pow(1 + i, n) - 1) / i : m * n; }
  function toast(t) { var w = document.querySelector(".bu-toasts"); if (!w) { w = document.createElement("div"); w.className = "bu-toasts"; document.body.appendChild(w); } var d = document.createElement("div"); d.className = "bu-toast"; d.textContent = t; w.appendChild(d); setTimeout(function () { d.classList.add("out"); }, 2200); setTimeout(function () { d.remove(); }, 2700); }

  /* ---------- categories ---------- */
  // id: [emoji, group, color]   group: need | want | save | income | refund | skip
  var CATS = {
    "Income": ["💵", "income", "#16a34a"], "Refund": ["↩️", "refund", "#22c55e"],
    "Housing": ["🏠", "need", "#0ea5e9"], "Utilities": ["💡", "need", "#06b6d4"], "Phone & internet": ["📶", "need", "#14b8a6"], "Groceries": ["🛒", "need", "#10b981"],
    "Gas & auto": ["⛽", "need", "#64748b"], "Insurance": ["🛡️", "need", "#6366f1"], "Health & fitness": ["💪", "need", "#8b5cf6"], "Education & loans": ["🎓", "need", "#3b82f6"], "Taxes": ["🏛️", "need", "#475569"],
    "Dining out": ["🍽️", "want", "#f97316"], "Food delivery": ["🛵", "want", "#ef4444"], "Coffee": ["☕", "want", "#a16207"], "Shopping": ["🛍️", "want", "#ec4899"], "Subscriptions": ["🔁", "want", "#d946ef"],
    "Entertainment": ["🎟️", "want", "#f59e0b"], "Travel": ["✈️", "want", "#0284c7"], "Rides & transit": ["🚕", "want", "#eab308"], "Betting & gaming": ["🎲", "want", "#dc2626"], "Personal care": ["💇", "want", "#db2777"],
    "Giving": ["🎁", "want", "#84cc16"], "Cash & ATM": ["🏧", "want", "#78716c"], "Fees": ["🚩", "want", "#b91c1c"], "Other": ["📦", "want", "#94a3b8"],
    "Investing": ["📈", "save", "#15803d"], "Savings": ["🏦", "save", "#059669"],
    "Transfer": ["🔄", "skip", "#9ca3af"], "Card payment": ["💳", "skip", "#9ca3af"]
  };
  var CAT_LIST = Object.keys(CATS);
  var RULES = [
    [/OVERDRAFT|\bNSF\b|MONTHLY MAINTENANCE|MAINTENANCE FEE|SERVICE FEE|ATM FEE|NON-?BOFA ATM|NON-BANK OF AMERICA ATM|FOREIGN TRANSACTION|INTL TRANSACTION FEE|LATE FEE|INTEREST CHARGE|ANNUAL FEE|WIRE.*FEE|RETURNED ITEM|EXTENDED OD/, "Fees"],
    [/BANK OF AMERICA CREDIT CARD|BA ELECTRONIC PAYMENT|CREDIT CA?R?D.*(PAYMENT|PMT)|PAYMENT\s*-\s*THANK YOU|ONLINE PAYMENT.*THANK|AUTOPAY|CAPITAL ONE.*(PMT|PYMT)|CHASE CREDIT|AMEX EPAYMENT|AMERICAN EXPRESS.*PMT|DISCOVER.*(PAYMENT|PYMT)|CITI.*(PAYMENT|AUTOPAY)|CARDMEMBER SERV|APPLECARD GSBANK/, "Card payment"],
    [/TRANSFER TO SAV|TO SAVINGS|KEEP THE CHANGE|SAVINGS TRANSFER/, "Savings"],
    [/FIDELITY|VANGUARD|SCHWAB|ROBINHOOD|E\*?TRADE|WEBULL|BETTERMENT|WEALTHFRONT|ACORNS|M1 FINANCE|COINBASE|TASTYTRADE|MERRILL|PUBLIC\.COM|STASH/, "Investing"],
    [/ONLINE BANKING TRANSFER|ONLINE TRANSFER|TRANSFER FROM|TRANSFER TO|VENMO|CASH APP|PAYPAL TRANSFER|ZELLE/, "Transfer"],
    [/PAYROLL|DIRECT DEP|DIR DEP|SALARY|PAYCHECK|\bADP\b|GUSTO|PAYCHEX|INTEREST EARNED|INTEREST PAYMENT|DIVIDEND|CASH ?BACK|REWARDS REDEMPTION/, "Income"],
    [/MORTGAGE|\bRENT\b|APARTMENT|APTS|PROPERTY MGMT|PROPERTY MANAGEMENT|HOA\b|HOMEOWNERS ASSOC|LOAN SERVICING|ROCKET MORT|MR\.? COOPER/, "Housing"],
    [/EVERSOURCE|CON ?ED|NATIONAL GRID|PSE&G|PSEG|DUKE ENERGY|ELECTRIC|WATER (CO|DEPT|UTIL)|GAS CO|UTILIT|ILLUMINATING|PG&E|DOMINION|XCEL|AVANGRID|SOUTHERN CT GAS/, "Utilities"],
    [/VERIZON|AT&T|\bATT\b|T-MOBILE|TMOBILE|XFINITY|COMCAST|SPECTRUM|OPTIMUM|COX COMM|FRONTIER COMM|MINT MOBILE|GOOGLE ?FI|VISIBLE|STARLINK/, "Phone & internet"],
    [/GEICO|PROGRESSIVE|STATE FARM|ALLSTATE|LIBERTY MUTUAL|INSURANCE|LEMONADE|USAA|NATIONWIDE|TRAVELERS/, "Insurance"],
    [/DOORDASH|UBER\s*\*?\s*EATS|UBEREATS|GRUBHUB|POSTMATES|SEAMLESS|CAVIAR|GOPUFF/, "Food delivery"],
    [/NETFLIX|SPOTIFY|HULU|DISNEY|HBO|\bMAX\.COM|PARAMOUNT|PEACOCK|APPLE\.COM\/BILL|APPLE COM BILL|ITUNES|YOUTUBE|AMAZON PRIME|PRIME VIDEO|AUDIBLE|SIRIUS|PATREON|CHATGPT|OPENAI|ANTHROPIC|CLAUDE\.AI|MICROSOFT\*|MSFT\*|ADOBE|DROPBOX|ICLOUD|NYTIMES|WSJ|PELOTON|CLASSPASS|DUOLINGO|CANVA|LINKEDIN|TRADINGVIEW|DISCORD|TWITCH|XBOX|PLAYSTATION|NINTENDO|GOOGLE \*?(STORAGE|ONE|PLAY)|SUBSTACK|EXPERIAN|NORTON|MCAFEE/, "Subscriptions"],
    [/DRAFTKINGS|FANDUEL|BETMGM|CAESARS SPORT|FANATICS (SPORTS|BET)|PRIZEPICKS|UNDERDOG|CASINO|LOTTERY|LOTTO|BET365|ESPN ?BET|HARD ROCK BET|STEAM ?GAMES|STEAMPOWERED/, "Betting & gaming"],
    [/STARBUCKS|DUNKIN|PEET|TIM HORTONS|DUTCH BROS|BLUE BOTTLE|COFFEE|ESPRESSO|\bCAFE\b/, "Coffee"],
    [/WHOLE ?FOODS|WHOLEFDS|TRADER JOE|STOP & SHOP|STOP&SHOP|SHOPRITE|KROGER|SAFEWAY|PUBLIX|ALDI|WEGMANS|HANNAFORD|BIG Y|COSTCO|SAMS ?CLUB|\bBJS\b|BJ'S|INSTACART|H-E-B|FOOD LION|GIANT|MARKET BASKET|PRICE CHOPPER|STEW LEONARD|GROCER|SUPERMARKET|SPROUTS/, "Groceries"],
    [/AIRLINE|DELTA AIR|UNITED AIR|UNITED \d|AMERICAN AIR|JETBLUE|SOUTHWEST|SPIRIT AIR|MARRIOTT|HILTON|HYATT|AIRBNB|EXPEDIA|BOOKING\.COM|HOTEL|AMTRAK|HERTZ|AVIS|ENTERPRISE RENT|VRBO/, "Travel"],
    [/\bUBER\b|\bLYFT\b|\bCURB\b|TAXI|\bMTA\b|NJ TRANSIT|METRO-?NORTH|PARKMOBILE|PARKING|\bTOLL|E-?ZPASS/, "Rides & transit"],
    [/SHELL|EXXON|MOBIL|CHEVRON|\bBP\b|SUNOCO|CITGO|GULF OIL|SPEEDWAY|WAWA|GETTY|VALERO|MARATHON PETRO|CUMBERLAND|FUEL|JIFFY|AUTOZONE|PEP BOYS|SUPERCHARG|CAR WASH|\bDMV\b|ADVANCE AUTO|FIRESTONE|VALVOLINE/, "Gas & auto"],
    [/CVS|WALGREENS|RITE AID|PHARMACY|DENTAL|DOCTOR|MEDICAL|HOSPITAL|CLINIC|HEALTH|LABCORP|QUEST DIAG|\bGYM\b|FITNESS|EQUINOX|ORANGETHEORY|CRUNCH|\bYMCA\b|OPTOMETR|URGENT CARE/, "Health & fitness"],
    [/AMAZON|AMZN|TARGET|WALMART|WAL-MART|BEST BUY|HOME DEPOT|LOWE'?S|IKEA|TJ ?MAXX|MARSHALLS|NORDSTROM|MACY|ETSY|EBAY|SHEIN|TEMU|NIKE|LULULEMON|APPLE STORE|SEPHORA|ULTA|OLD NAVY|\bGAP\b|ZARA|H&M|WAYFAIR|CHEWY|PETSMART|PETCO|DICK'?S SPORT|KOHL|BED BATH|DOLLAR (TREE|GENERAL)|5 BELOW|FIVE BELOW|STAPLES/, "Shopping"],
    [/RESTAURANT|GRILL|PIZZ|SUSHI|TACO|BURGER|MCDONALD|CHIPOTLE|SWEETGREEN|CHICK-?FIL|WENDY|SUBWAY|PANERA|SHAKE SHACK|FIVE GUYS|DOMINO|POPEYE|\bKFC\b|DINER|\bBAR\b|\bPUB\b|TAVERN|KITCHEN|BISTRO|STEAKHOUSE|TST\*|TOAST|CHEESECAKE|OLIVE GARDEN|APPLEBEE|CAVA|BRUEGGER|BAGEL|DELI|WINGSTOP|BUFFALO WILD/, "Dining out"],
    [/AMC|REGAL|TICKETMASTER|STUBHUB|SEATGEEK|LIVE NATION|BOWL|TOPGOLF|\bGOLF\b|MOVIE|THEATER|THEATRE|CONCERT|MUSEUM/, "Entertainment"],
    [/SALON|BARBER|\bSPA\b|NAIL|HAIR/, "Personal care"],
    [/DONATION|CHARITY|GOFUNDME|CHURCH|RED CROSS|UNICEF|ST JUDE/, "Giving"],
    [/\bIRS\b|TREAS TAX|US TREASURY|STATE TAX|DEPT OF REVENUE|DEPT REVENUE|TAX PMT|TAXPAYMENT/, "Taxes"],
    [/TUITION|UNIVERSITY|COLLEGE|STUDENT LN|STUDENT LOAN|NAVIENT|NELNET|MOHELA|SALLIE MAE|AIDVANTAGE|UDEMY|COURSERA/, "Education & loans"],
    [/ATM WITHDRAWAL|BKOFAMERICA ATM|WITHDRWL|CASH WITHDRAWAL|\bATM\b/, "Cash & ATM"]
  ];
  var PFC = { INCOME: "Income", TRANSFER_IN: "Transfer", TRANSFER_OUT: "Transfer", LOAN_PAYMENTS: "Education & loans", BANK_FEES: "Fees", ENTERTAINMENT: "Entertainment", FOOD_AND_DRINK: "Dining out",
    GENERAL_MERCHANDISE: "Shopping", HOME_IMPROVEMENT: "Shopping", MEDICAL: "Health & fitness", PERSONAL_CARE: "Personal care", GENERAL_SERVICES: "Other", GOVERNMENT_AND_NON_PROFIT: "Giving",
    TRANSPORTATION: "Rides & transit", TRAVEL: "Travel", RENT_AND_UTILITIES: "Utilities" };
  var PREFIX = /^(CHECKCARD|PURCHASE|POS|DEBIT CARD|DEBIT|CARD PURCHASE|RECURRING|ONLINE|PREAUTHORIZED|PURCHASE AUTHORIZED ON|SQ\s*\*|TST\*\s*|SP\s+|PAYPAL\s*\*|PP\*|DD\s*\*|IN\s*\*|PY\s*\*)\s*/;
  var GENERIC = /^(RESTAURANT|GRILL|PIZZ|SUSHI|TACO|BURGER|DINER|BAR|PUB|TAVERN|KITCHEN|BISTRO|STEAKHOUSE|DELI|BAGEL|COFFEE|ESPRESSO|CAFE|HOTEL|AIRLINE|PARKING|TOLL|TAXI|FUEL|GROCER|SUPERMARKET|INSURANCE|PHARMACY|DENTAL|DOCTOR|MEDICAL|HOSPITAL|CLINIC|HEALTH|GYM|FITNESS|SALON|BARBER|SPA|NAIL|HAIR|ELECTRIC|UTILIT|RENT|MORTGAGE|APARTMENT|APTS|ATM|DONATION|CHARITY|CHURCH|TUITION|UNIVERSITY|COLLEGE|MOVIE|THEATER|THEATRE|CONCERT|MUSEUM|BOWL|GOLF|CASINO|LOTTERY|LOTTO|TOAST|TST|PAYROLL|DIRECT DEP|DIR DEP|SALARY|PAYCHECK|DIVIDEND|CASH ?BACK|GAS CO|WATER.*|.*TRANSFER.*|.*FEE.*|.*PAYMENT.*|.*PMT.*|.*TAX.*|.*INTEREST.*|.*WITHDRAWAL.*|WITHDRWL|HOA)$/;
  function mkey(descr) {
    var s = String(descr || "").toUpperCase(), prev;
    for (var r = 0; r < RULES.length; r++) { var mm = s.match(RULES[r][0]); if (mm) { var b = mm[0].replace(/[^A-Z&' ]/g, " ").replace(/\s+/g, " ").trim(); if (b.length >= 3 && !GENERIC.test(b)) return b; break; } }
    s = s.split(/\s+DES:/)[0];
    do { prev = s; s = s.replace(PREFIX, "").replace(/^\d{2}\/\d{2}\s+/, "").replace(/^[•#*\-\s]+/, ""); } while (s !== prev);
    s = s.replace(/\.COM\b/g, "").replace(/[•#*]/g, " ").replace(/\d+/g, " ").replace(/[^A-Z&' ]/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/\s+(RECURRING|PURCHASE|ONLINE|[A-Z]{2})$/g, "").trim();
    var w = s.split(" ").filter(function (x) { return x.length > 1 || x === "&"; }).slice(0, 2).join(" ");
    return w || "OTHER";
  }
  var ALIAS = { "WHOLEFDS": "Whole Foods", "WHOLE FOODS": "Whole Foods", "BKOFAMERICA ATM": "Bank of America ATM", "AMZN": "Amazon", "AMAZON": "Amazon", "DOORDASH": "DoorDash", "UBER EATS": "Uber Eats", "UBEREATS": "Uber Eats", "TJMAXX": "TJ Maxx", "AT&T": "AT&T", "ATT": "AT&T", "T MOBILE": "T-Mobile", "TMOBILE": "T-Mobile", "MCDONALD": "McDonald's", "DRAFTKINGS": "DraftKings", "FANDUEL": "FanDuel", "PAYPAL": "PayPal" };
  function nice(k) { if (ALIAS[k]) return ALIAS[k]; return k.toLowerCase().replace(/(^|[\s&-])[a-z]/g, function (c) { return c.toUpperCase(); }); }
  function categorize(t) {
    var D = ST.D || {}, rules = D.rules || {}, k = mkey(t.descr);
    if (rules[k]) return rules[k];
    var s = String(t.descr).toUpperCase();
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(s)) {
      var c = RULES[i][1];
      if (c === "Income" && t.amt < 0) continue;
      if (t.amt > 0 && (CATS[c][1] === "need" || CATS[c][1] === "want")) return "Refund";
      return c;
    }
    if (t.pcat && PFC[t.pcat]) { var p = PFC[t.pcat]; if (t.amt > 0 && CATS[p][1] !== "income" && CATS[p][1] !== "skip") return "Refund"; return p; }
    if (t.amt > 0) return /REFUND|RETURN|REVERSAL|CREDIT|ADJUSTMENT/.test(s) ? "Refund" : "Income";
    return "Other";
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    var rows = [], row = [], f = "", q = false;
    text = String(text).replace(/^﻿/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
      else f += c;
    }
    if (f.length || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); });
  }
  function num(s) { s = String(s == null ? "" : s).trim(); if (!s) return NaN; var neg = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/[$\s]/g, "")); var n = parseFloat(s.replace(/[^0-9.]/g, "")); return isNaN(n) ? NaN : neg ? -n : n; }
  function dateISO(s) {
    s = String(s || "").trim(); var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) { var y = m[3].length === 2 ? "20" + m[3] : m[3]; return y + "-" + ("0" + m[1]).slice(-2) + "-" + ("0" + m[2]).slice(-2); }
    return "";
  }
  function readBankFile(text, name) {
    var rows = parseCSV(text), H = -1, col = {};
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var r = rows[i].map(function (x) { return String(x).trim().toLowerCase(); });
      var di = r.findIndex(function (x) { return /^(posted date|posting date|transaction date|trans\. date|date)$/.test(x); });
      var ai = r.findIndex(function (x) { return /^(amount|amt|transaction amount)$/.test(x); });
      var de = r.findIndex(function (x) { return /^(debit|withdrawals?|money out)$/.test(x); }), cr = r.findIndex(function (x) { return /^(credit|deposits?|money in)$/.test(x); });
      var ds = r.findIndex(function (x) { return /^(description|payee|name|merchant|memo|details|transaction description)$/.test(x); });
      if (di > -1 && ds > -1 && (ai > -1 || de > -1 || cr > -1)) { H = i; col = { d: di, a: ai, de: de, cr: cr, s: ds, card: r.indexOf("payee") > -1 || r.indexOf("posted date") > -1 || /card|visa|mastercard|amex/i.test(name || "") }; break; }
    }
    if (H < 0) return { error: "Couldn't find the Date / Description / Amount columns. Make sure you picked “Microsoft Excel Format” (a .csv file) when downloading." };
    var out = [];
    rows.slice(H + 1).forEach(function (r) {
      var d = dateISO(r[col.d]), s = String(r[col.s] || "").trim(), a;
      if (col.a > -1) a = num(r[col.a]); else { var o = num(r[col.de]), n = num(r[col.cr]); a = (isNaN(n) ? 0 : Math.abs(n)) - (isNaN(o) ? 0 : Math.abs(o)); if (isNaN(o) && isNaN(n)) a = NaN; }
      if (!d || !s || isNaN(a) || /^beginning balance|^ending balance/i.test(s)) return;
      out.push({ d: d, descr: clean(s), amt: Math.round(a * 100) / 100 });
    });
    if (!out.length) return { error: "That file had no transactions in it." };
    var pos = out.filter(function (t) { return t.amt > 0; }).length;
    return { rows: out, card: !!col.card, flip: !!col.card && pos / out.length > 0.7 };
  }
  function withIds(rows, acct, flip) {
    var seen = {};
    return rows.map(function (t) {
      var amt = flip ? -t.amt : t.amt, base = acct + "|" + t.d + "|" + amt.toFixed(2) + "|" + t.descr.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 40);
      seen[base] = (seen[base] || 0) + 1;
      var x = { id: "c_" + hash(base) + "_" + seen[base], d: t.d, descr: t.descr, amt: amt, acct: acct, src: "csv" }; x.cat = categorize(x); return x;
    });
  }

  /* ---------- analysis ---------- */
  function months() { var s = {}; ST.tx.forEach(function (t) { s[ym(t.d)] = 1; }); return Object.keys(s).sort(); }
  function fullMonths() { // months with data on both early and late days; else all
    var ms = months(); if (ms.length <= 1) return ms;
    var span = {}; ST.tx.forEach(function (t) { var k = ym(t.d), dd = +t.d.slice(8); span[k] = span[k] || [99, 0]; span[k][0] = Math.min(span[k][0], dd); span[k][1] = Math.max(span[k][1], dd); });
    var f = ms.filter(function (k) { return span[k][0] <= 7 && span[k][1] >= 24; }); return f.length ? f : ms;
  }
  function sumMonth(k) {
    var o = { income: 0, spend: 0, need: 0, want: 0, save: 0, refund: 0, cats: {}, n: 0 };
    ST.tx.forEach(function (t) {
      if (k && ym(t.d) !== k) return; var c = CATS[t.cat] ? t.cat : "Other", g = CATS[c][1];
      if (g === "skip") return; o.n++;
      if (g === "income") { o.income += t.amt; return; }
      if (g === "refund") { o.refund += t.amt; o.spend -= t.amt; return; }
      if (g === "save") { o.save += -t.amt; o.cats[c] = (o.cats[c] || 0) + -t.amt; return; }
      o.spend += -t.amt; o[g] += -t.amt; o.cats[c] = (o.cats[c] || 0) + -t.amt;
    });
    return o;
  }
  function avgMonth() {
    var fm = fullMonths().slice(-3), n = fm.length || 1, o = { income: 0, spend: 0, need: 0, want: 0, save: 0, cats: {}, n: fm.length };
    fm.forEach(function (k) { var s = sumMonth(k); ["income", "spend", "need", "want", "save"].forEach(function (x) { o[x] += s[x] / n; }); Object.keys(s.cats).forEach(function (c) { o.cats[c] = (o.cats[c] || 0) + s.cats[c] / n; }); });
    return o;
  }
  function recurring() {
    var by = {};
    ST.tx.forEach(function (t) { if (t.amt >= 0) return; var g = CATS[t.cat] ? CATS[t.cat][1] : "want"; if (g === "skip" || g === "save") return; var k = mkey(t.descr); (by[k] = by[k] || []).push(t); });
    var out = [];
    Object.keys(by).forEach(function (k) {
      var L = by[k].slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; }); if (L.length < 2) return;
      var gaps = []; for (var i = 1; i < L.length; i++) gaps.push((Date.parse(L[i].d) - Date.parse(L[i - 1].d)) / 864e5);
      gaps.sort(function (a, b) { return a - b; }); var g = gaps[Math.floor(gaps.length / 2)];
      var amts = L.map(function (t) { return -t.amt; }), last = amts[amts.length - 1], avg = amts.reduce(function (a, b) { return a + b; }, 0) / amts.length;
      var steady = amts.every(function (a) { return Math.abs(a - last) <= Math.max(2, last * 0.2); });
      var cad = g >= 25 && g <= 35 ? 1 : g >= 5 && g <= 9 ? 30.4 / 7 : g >= 12 && g <= 17 ? 2 : g >= 350 && g <= 380 ? 1 / 12 : 0;
      if (!cad || !steady) return;
      var prev = amts.length > 1 ? amts[amts.length - 2] : last;
      out.push({ key: k, name: nice(k), cat: L[L.length - 1].cat, last: last, monthly: last * cad, n: L.length, lastDate: L[L.length - 1].d, up: last > prev * 1.04 && last - prev >= 0.5 ? prev : 0, ids: L.map(function (t) { return t.id; }) });
    });
    return out.sort(function (a, b) { return b.monthly - a.monthly; });
  }
  function scan() {
    var fm = fullMonths(), n = Math.max(1, fm.slice(-3).length), recent = fm.slice(-3), inRecent = function (t) { return recent.indexOf(ym(t.d)) > -1; };
    var avg = avgMonth(), F = [], rec = recurring();
    function catTx(c) { return ST.tx.filter(function (t) { return t.cat === c && t.amt < 0 && inRecent(t); }); }
    function per(L) { return L.reduce(function (a, t) { return a - t.amt; }, 0) / n; }
    rec.forEach(function (r) {
      var g = CATS[r.cat] ? CATS[r.cat][1] : "want";
      if (g === "want" && !/Fees|Cash & ATM|Coffee|Food delivery|Dining out|Rides & transit|Groceries|Gas & auto|Shopping/.test(r.cat)) F.push({ key: "sub:" + r.key, icon: "🔁", kind: "Subscription", title: r.name, monthly: r.monthly, detail: $m(r.last) + " " + (r.monthly > r.last * 1.5 ? "each time · about " + $m(r.monthly) + "/mo" : "a month") + " · charged " + r.n + " times" + (r.up ? " · ⬆️ went up from " + $m(r.up) : ""), opts: [["keep", "Keep", 0], ["cut", "Cancel it", 1]], tip: "Still using it every week? If not, cancel. You can always sign up again." });
      else if (g === "need" && /Phone & internet|Insurance|Utilities/.test(r.cat)) F.push({ key: "bill:" + r.key, icon: "📞", kind: "Bill to lower", title: r.name, monthly: r.monthly, detail: $m(r.monthly) + " a month (" + r.cat + ")", opts: [["keep", "Keep", 0], ["q", "Lower it 15%", 0.15], ["h", "Lower it 25%", 0.25]], tip: "Call and ask for a better rate, or compare 2 other providers. Pick the % you think you can get." });
    });
    [["Food delivery", "🛵", "Delivery adds fees, tips and markups. Pick up or cook on weeknights."], ["Coffee", "☕", "Brew at home most days, keep 1–2 café treats a week."], ["Dining out", "🍽️", "Set a weekly dining budget and plan 2 meals out instead of 5."], ["Rides & transit", "🚕", "Walk, bike or take transit for short trips; save rides for late nights."], ["Betting & gaming", "🎲", "This is money you could be investing. Set a hard monthly limit or stop."], ["Entertainment", "🎟️", "Look for free or cheaper nights out."]].forEach(function (x) {
      var L = catTx(x[0]).filter(function (t) { return !rec.some(function (r) { return r.ids.indexOf(t.id) > -1 && CATS[t.cat][1] === "want"; }); }), m = per(L);
      if (m >= 25) F.push({ key: "cat:" + x[0], icon: x[1], kind: "Habit", title: x[0], monthly: m, detail: (function (c) { return c <= 1 ? "About once a month" : c + " times a month"; })(Math.round(L.length / n)) + " · about " + $m(m, 0) + "/mo", opts: [["keep", "Keep", 0], ["q", "Cut 25%", 0.25], ["h", "Cut in half", 0.5], ["cut", "Stop", 1]], tip: x[2] });
    });
    var small = catTx("Shopping").filter(function (t) { return -t.amt < 60; });
    if (small.length / n >= 5) F.push({ key: "impulse", icon: "🛍️", kind: "Impulse buys", title: "Lots of small purchases", monthly: per(small), detail: Math.round(small.length / n) + " purchases under $60 a month (" + $m(per(small), 0) + "/mo)", opts: [["keep", "Keep", 0], ["q", "Cut 25%", 0.25], ["h", "Cut in half", 0.5]], tip: "Try the 48-hour rule: leave it in the cart for two days. Most of it you won't miss." });
    var fees = catTx("Fees"); if (fees.length) F.push({ key: "fees", icon: "🚩", kind: "Avoidable fees", title: "Bank & card fees", monthly: per(fees), detail: fees.length + " fees in the last " + n + " month" + (n > 1 ? "s" : "") + ": " + Array.from(new Set(fees.map(function (t) { return nice(mkey(t.descr)); }))).slice(0, 3).join(", "), opts: [["keep", "Keep", 0], ["cut", "Stop them", 1]], tip: "Turn on low-balance alerts, use your own bank's ATMs, pay cards in full by the due date, and ask the bank to refund a first-time fee." });
    var cash = catTx("Cash & ATM"), cm = per(cash); if (cm >= 80) F.push({ key: "cash", icon: "🏧", kind: "Untracked cash", title: "ATM cash", monthly: cm, detail: $m(cm, 0) + "/mo in cash you can't see where it went", opts: [["keep", "Keep", 0], ["q", "Cut 25%", 0.25], ["h", "Cut in half", 0.5]], tip: "Pay by card for a month so every dollar shows up here." });
    var dup = [], seen = {};
    ST.tx.filter(function (t) { return t.amt < 0 && CATS[t.cat] && CATS[t.cat][1] !== "skip"; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).forEach(function (t) {
      var k = mkey(t.descr) + "|" + t.amt.toFixed(2), p = seen[k];
      if (p && (Date.parse(t.d) - Date.parse(p.d)) / 864e5 <= 2 && -t.amt >= 5 && p.acct === t.acct) dup.push([p, t]); seen[k] = t;
    });
    dup.slice(-8).forEach(function (pr) { F.push({ key: "dup:" + pr[1].id, icon: "👯", kind: "Possible double charge", title: nice(mkey(pr[1].descr)), monthly: 0, once: -pr[1].amt, detail: $m(-pr[1].amt) + " on " + pr[0].d + " and " + pr[1].d, opts: [["keep", "It's fine", 0], ["cut", "I'll dispute it", 1]], tip: "If you only bought it once, call the merchant or tap “dispute” in the Bank of America app." }); });
    return { flags: F.sort(function (a, b) { return (b.monthly || 0) - (a.monthly || 0); }), rec: rec, avg: avg };
  }
  function found(S) {
    var dec = (ST.D && ST.D.decisions) || {}, m = 0, once = 0;
    S.flags.forEach(function (f) { var d = dec[f.key]; if (!d) return; var o = f.opts.filter(function (x) { return x[0] === d; })[0]; if (!o) return; if (f.once) once += f.once * o[2]; else m += f.monthly * o[2]; });
    return { monthly: m, once: once };
  }
  function score(avg, S) {
    if (!avg.income) return null;
    var rate = (avg.income - avg.spend) / avg.income, subs = (avg.cats["Subscriptions"] || 0) / avg.income, fees = avg.cats["Fees"] || 0;
    var p = Math.max(0, Math.min(40, rate / 0.2 * 40)) + (fees < 1 ? 15 : fees < 20 ? 8 : 0) + (subs <= 0.03 ? 15 : subs <= 0.06 ? 8 : 0) + (avg.want / avg.income <= 0.3 ? 15 : avg.want / avg.income <= 0.4 ? 8 : 0) + (avg.need / avg.income <= 0.5 ? 15 : avg.need / avg.income <= 0.6 ? 8 : 0);
    p = Math.round(p); return { p: p, label: p >= 85 ? "Elite saver 🏆" : p >= 70 ? "Strong 💪" : p >= 50 ? "Getting there 🚶" : "Leaky bucket 🪣", rate: rate };
  }

  /* ---------- storage ---------- */
  var saveT = null;
  function saveD() { if (ST.demo) return; clearTimeout(saveT); saveT = setTimeout(function () { API().save(ST.D).catch(function (e) { toast(tableMsg(e)); }); }, 700); }
  function tableMsg(e) { var m = String((e && e.message) || e || ""); return /ss_budget|relation|does not exist|schema cache/.test(m) ? "One-time setup needed: run supabase/budget.sql in Supabase (steps on the Add data tab)." : "Couldn't save: " + m.slice(0, 120); }
  function defaults() { return { v: 1, rules: {}, decisions: {}, budgets: {}, goals: [], rate: 7, years: 10 }; }
  function load() {
    var A = API(); if (!A) { ST.err = "Please log in to use Budget Review."; ST.loaded = true; paint(); return; }
    Promise.all([A.load().catch(function (e) { ST.err = tableMsg(e); return null; }), A.txList().catch(function (e) { ST.err = tableMsg(e); return []; })]).then(function (r) {
      ST.D = Object.assign(defaults(), r[0] || {}); ST.tx = r[1].map(function (t) { t.amt = +t.amt; return t; }); ST.loaded = true;
      var ms = months(); ST.month = ms[ms.length - 1] || ""; paint(); bankStatus();
    });
  }

  /* ---------- render ---------- */
  var TABS = [["overview", "📊", "Overview"], ["add", "📥", "Add data"], ["scan", "🔍", "Spend scanner"], ["tx", "🧾", "Transactions"], ["budgets", "🎯", "Budgets"], ["goals", "🏡", "Goals"]];
  function mount(el) {
    host = el; css();
    el.innerHTML = '<div class="bu"><header class="bu-hero"><div><p class="bu-eye">Money</p><h1>Budget <span>Review</span></h1><p class="bu-sub">Drop in your bank statement. We sort every purchase, find the money you’re leaking, and point it at your goals: investing, a second home, and a cushion for the unexpected.</p></div><div class="bu-hscore"></div></header>' +
      '<nav class="bu-tabs">' + TABS.map(function (t) { return '<button type="button" data-btab="' + t[0] + '"><i>' + t[1] + '</i>' + t[2] + '</button>'; }).join("") + '</nav><div class="bu-demo" hidden></div><div class="bu-body"><p class="bu-note">Loading your budget…</p></div></div>';
    if (!ST.loaded) load(); else paint();
  }
  function paint() {
    if (!host) return;
    [].forEach.call(host.querySelectorAll("[data-btab]"), function (b) { b.classList.toggle("on", b.dataset.btab === ST.tab); });
    var dm = host.querySelector(".bu-demo"); dm.hidden = !ST.demo; dm.innerHTML = ST.demo ? '🧪 You’re looking at <b>sample data</b>. Nothing is saved. <button type="button" class="bu-link" data-demo-off>Exit sample</button>' : "";
    var b = host.querySelector(".bu-body");
    if (!ST.loaded) return;
    if (ST.err && !ST.tx.length && ST.tab !== "add") { b.innerHTML = '<section class="bu-card"><p class="bu-warn">' + esc(ST.err) + '</p><button class="bu-btn" data-btab="add" type="button">See setup steps →</button></section>'; hscore(); return; }
    if (!ST.tx.length && ST.tab !== "add") { b.innerHTML = empty(); hscore(); return; }
    var S = ST.tx.length ? scan() : null;
    b.innerHTML = ({ overview: pOverview, add: pAdd, scan: pScan, tx: pTx, budgets: pBudgets, goals: pGoals })[ST.tab](S);
    hscore(S);
  }
  function hscore(S) {
    var h = host.querySelector(".bu-hscore"); if (!h) return;
    if (!S) { h.innerHTML = ""; return; }
    var sc = score(S.avg, S), f = found(S);
    h.innerHTML = sc ? '<div class="bu-ring" style="--p:' + sc.p + '"><b>' + sc.p + '</b><small>score</small></div><div><b>' + sc.label + '</b><small>Saving ' + pct(Math.max(0, sc.rate)) + ' of income' + (f.monthly ? ' · +' + $m(f.monthly, 0) + '/mo found' : '') + '</small></div>' : '<div><b>Add a month with your paycheck</b><small>to see your score</small></div>';
  }
  function empty() {
    return '<section class="bu-card bu-empty"><div class="bu-emo">🧾➡️💰</div><h2>Let’s find your money</h2><p class="bu-lead">Add your Bank of America transactions and this page fills itself in: where every dollar went, what you can cut, and how fast you can hit your goals.</p><div class="bu-row center"><button class="bu-btn big" type="button" data-btab="add">📥 Add my transactions</button><button class="bu-btn ghost" type="button" data-demo-on>🧪 Try it with sample data</button></div></section>';
  }

  function monthPicker() {
    var ms = months(); if (!ms.length) return "";
    return '<div class="bu-months">' + ms.slice(-12).map(function (k) { return '<button type="button" data-month="' + k + '" class="' + (k === ST.month ? "on" : "") + '">' + mName(k, true) + '</button>'; }).join("") + '</div>';
  }
  function pOverview(S) {
    var m = sumMonth(ST.month), avg = S.avg, f = found(S), net = m.income - m.spend, sr = m.income ? net / m.income : 0;
    var cats = Object.keys(m.cats).filter(function (c) { return CATS[c][1] !== "save"; }).sort(function (a, b) { return m.cats[b] - m.cats[a]; });
    var tot = cats.reduce(function (a, c) { return a + m.cats[c]; }, 0) || 1, B = (ST.D.budgets || {});
    var donut = (function () { var a = 0, R = 70, C = 2 * Math.PI * R; return '<svg viewBox="0 0 180 180" class="bu-donut" aria-label="Spending by category"><circle cx="90" cy="90" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="26"/>' + cats.map(function (c) { var f2 = m.cats[c] / tot, s = '<circle cx="90" cy="90" r="' + R + '" fill="none" stroke="' + CATS[c][2] + '" stroke-width="26" stroke-dasharray="' + (f2 * C) + ' ' + C + '" stroke-dashoffset="' + (-a * C) + '" transform="rotate(-90 90 90)"><title>' + esc(c) + ' ' + $m(m.cats[c], 0) + '</title></circle>'; a += f2; return s; }).join("") + '<text x="90" y="86" text-anchor="middle" class="bu-dt">' + $m(m.spend, 0) + '</text><text x="90" y="106" text-anchor="middle" class="bu-ds">spent</text></svg>'; })();
    var ms = months().slice(-6), mx = 1, rows = ms.map(function (k) { var s = sumMonth(k); mx = Math.max(mx, s.income, s.spend); return [k, s]; });
    var trend = '<div class="bu-trend">' + rows.map(function (r) { return '<div class="bu-tcol' + (r[0] === ST.month ? " on" : "") + '" data-month="' + r[0] + '"><div class="bu-tbars"><i class="bi" style="height:' + (r[1].income / mx * 100) + '%" title="Income ' + $m(r[1].income, 0) + '"></i><i class="bo" style="height:' + (r[1].spend / mx * 100) + '%" title="Spent ' + $m(r[1].spend, 0) + '"></i></div><small>' + mName(r[0], true) + '</small></div>'; }).join("") + '</div><div class="bu-legend"><span><i class="bi"></i>Income</span><span><i class="bo"></i>Spent</span></div>';
    var top = {}; ST.tx.forEach(function (t) { if (ym(t.d) !== ST.month || t.amt >= 0 || !CATS[t.cat] || /skip|save/.test(CATS[t.cat][1])) return; var k = mkey(t.descr); top[k] = (top[k] || 0) - t.amt; });
    var topL = Object.keys(top).sort(function (a, b) { return top[b] - top[a]; }).slice(0, 8);
    return monthPicker() +
      '<div class="bu-kpis"><div class="bu-kpi in"><small>Money in</small><b>' + $m(m.income, 0) + '</b></div><div class="bu-kpi out"><small>Spent</small><b>' + $m(m.spend, 0) + '</b></div><div class="bu-kpi ' + (net >= 0 ? "pos" : "neg") + '"><small>Left over</small><b>' + $m(net, 0) + '</b><em>' + (m.income ? pct(sr) + " of income" : "") + '</em></div><div class="bu-kpi sv"><small>Invested & saved</small><b>' + $m(m.save, 0) + '</b></div><div class="bu-kpi gold" data-btab="scan"><small>Money found ✨</small><b>' + $m(f.monthly, 0) + '<span>/mo</span></b><em>' + (f.monthly ? $m(fv(f.monthly, ST.D.years || 10, ST.D.rate || 7), 0) + " in " + (ST.D.years || 10) + " yrs if invested" : "Open the scanner →") + '</em></div></div>' +
      '<div class="bu-grid2"><section class="bu-card"><h3>Where it went in ' + mName(ST.month) + '</h3><div class="bu-split">' + donut + '<div class="bu-cats">' + cats.slice(0, 10).map(function (c) { var bud = B[c]; return '<div class="bu-catrow"><span class="dot" style="background:' + CATS[c][2] + '"></span><span class="nm">' + CATS[c][0] + ' ' + esc(c) + '</span><b>' + $m(m.cats[c], 0) + '</b>' + (bud ? '<div class="bu-mini"><i style="width:' + Math.min(100, m.cats[c] / bud * 100) + '%;background:' + (m.cats[c] > bud ? "#ef4444" : CATS[c][2]) + '"></i></div>' : "") + '</div>'; }).join("") + '</div></div></section>' +
      '<section class="bu-card"><h3>Last 6 months</h3>' + trend + '<h3 style="margin-top:18px">50 / 30 / 20 check</h3>' + rule503020(m) + '</section></div>' +
      '<div class="bu-grid2"><section class="bu-card"><h3>Top places your money went</h3><div class="bu-top">' + topL.map(function (k, i) { return '<div><span>' + (i + 1) + '</span><b>' + esc(nice(k)) + '</b><em>' + $m(top[k], 0) + '</em></div>'; }).join("") + '</div></section>' +
      '<section class="bu-card"><h3>Your top 3 moves 🚀</h3>' + moves(S) + '</section></div>';
  }
  function rule503020(m) {
    if (!m.income) return '<p class="bu-note">Needs a paycheck in this month.</p>';
    var parts = [["Needs", m.need / m.income, 0.5, "#0ea5e9"], ["Wants", m.want / m.income, 0.3, "#f97316"], ["Saved", Math.max(0, (m.income - m.spend) / m.income), 0.2, "#16a34a"]];
    return parts.map(function (p) { var ok = p[0] === "Saved" ? p[1] >= p[2] : p[1] <= p[2]; return '<div class="bu-503"><span>' + p[0] + '</span><div class="bu-bar"><i style="width:' + Math.min(100, p[1] * 100) + '%;background:' + p[3] + '"></i><u style="left:' + p[2] * 100 + '%"></u></div><b class="' + (ok ? "ok" : "no") + '">' + pct(p[1]) + '</b><small>goal ' + (p[0] === "Saved" ? "≥ " : "≤ ") + pct(p[2]) + '</small></div>'; }).join("") + '<p class="bu-note">A simple guide: about half your take-home on needs, under a third on wants, and at least a fifth saved or invested.</p>';
  }
  function moves(S) {
    var dec = ST.D.decisions || {}, open = S.flags.filter(function (f) { return !dec[f.key] && f.monthly; }).slice(0, 3);
    if (!open.length) return '<p class="bu-ok">You’ve reviewed everything the scanner found. 🎉 Head to Goals to put the money to work.</p><button class="bu-btn" type="button" data-btab="goals">Go to Goals →</button>';
    return '<div class="bu-moves">' + open.map(function (f) { return '<div class="bu-move" data-btab="scan"><i>' + f.icon + '</i><div><b>' + esc(f.title) + '</b><small>' + esc(f.kind) + ' · ' + $m(f.monthly, 0) + '/mo · ' + $m(f.monthly * 12, 0) + '/yr</small></div><span>→</span></div>'; }).join("") + '</div>';
  }

  function pScan(S) {
    var dec = ST.D.decisions || {}, f = found(S), done = S.flags.filter(function (x) { return dec[x.key]; }).length;
    var yrs = ST.D.years || 10, rate = ST.D.rate || 7;
    return '<section class="bu-card bu-scanhead"><div><h2>Spend scanner 🔍</h2><p class="bu-lead">We looked at your last ' + Math.min(3, fullMonths().length) + ' month(s) for subscriptions, habits, fees and double charges. For each one, pick what you’ll do. Every “cut” adds to <b>Money found</b>.</p><p class="bu-note">' + done + ' of ' + S.flags.length + ' reviewed</p></div>' +
      '<div class="bu-found"><small>Money found</small><b data-countup="' + f.monthly.toFixed(0) + '">' + $m(f.monthly, 0) + '</b><span>per month · ' + $m(f.monthly * 12, 0) + ' a year</span>' + (f.once ? '<span>+ ' + $m(f.once) + ' to get back from double charges</span>' : '') +
      '<div class="bu-grow"><small>If you invest it for <select data-set="years">' + [5, 10, 15, 20, 30].map(function (y) { return '<option' + (y === yrs ? " selected" : "") + '>' + y + '</option>'; }).join("") + '</select> years at <select data-set="rate">' + [4, 5, 6, 7, 8, 10].map(function (y) { return '<option' + (y === rate ? " selected" : "") + '>' + y + '</option>'; }).join("") + '</select>% a year</small><b>' + $m(fv(f.monthly, yrs, rate), 0) + '</b><em>Assumed return for illustration, not a promise.</em></div></div></section>' +
      (S.flags.length ? '<div class="bu-flags">' + S.flags.map(function (x) { var d = dec[x.key]; return '<div class="bu-flag' + (d ? (d === "keep" ? " kept" : " cut") : "") + '"><div class="bu-fh"><i>' + x.icon + '</i><div><small>' + esc(x.kind) + '</small><b>' + esc(x.title) + '</b></div><em>' + (x.once ? $m(x.once) : $m(x.monthly, 0) + '<small>/mo</small>') + '</em></div><p>' + esc(x.detail) + '</p><p class="bu-tip">💡 ' + esc(x.tip) + '</p><div class="bu-opts">' + x.opts.map(function (o) { return '<button type="button" data-dec="' + esc(x.key) + '|' + o[0] + '" class="' + (d === o[0] ? "on" : "") + '">' + esc(o[1]) + (o[2] && !x.once ? ' <small>+' + $m(x.monthly * o[2], 0) + '</small>' : '') + '</button>'; }).join("") + '</div></div>'; }).join("") + '</div>'
        : '<section class="bu-card"><p class="bu-ok">Nothing jumped out. Your spending is tight! Add more months for a deeper scan.</p></section>') +
      '<section class="bu-card"><h3>Recurring charges we found</h3><table class="bu-t"><thead><tr><th>Merchant</th><th>Category</th><th class="r">Each time</th><th class="r">Per month</th><th class="r">Last charged</th></tr></thead><tbody>' + S.rec.map(function (r) { return '<tr><td><b>' + esc(r.name) + '</b></td><td>' + (CATS[r.cat] ? CATS[r.cat][0] : "") + ' ' + esc(r.cat) + '</td><td class="r">' + $m(r.last) + '</td><td class="r">' + $m(r.monthly) + '</td><td class="r">' + r.lastDate + '</td></tr>'; }).join("") + '</tbody></table></section>';
  }

  function pTx() {
    var q = ST.q.toLowerCase(), L = ST.tx.filter(function (t) { return (!ST.month || ST.fall || ym(t.d) === ST.month) && (!ST.fcat || t.cat === ST.fcat) && (!q || (t.descr + " " + t.cat + " " + (t.acct || "")).toLowerCase().indexOf(q) > -1); });
    var tot = L.reduce(function (a, t) { return a + t.amt; }, 0);
    return monthPicker() + '<section class="bu-card"><div class="bu-row"><input class="bu-in" data-q placeholder="🔎 Search: Amazon, Uber, rent…" value="' + esc(ST.q) + '" style="flex:1;min-width:220px"><select class="bu-in" data-fcat style="max-width:240px"><option value="">All categories</option>' + CAT_LIST.map(function (c) { return '<option' + (c === ST.fcat ? " selected" : "") + '>' + esc(c) + '</option>'; }).join("") + '</select><label class="bu-chk"><input type="checkbox" data-fall' + (ST.fall ? " checked" : "") + '> All months</label></div>' +
      (ST.ask ? (function () { var tx = ST.tx.filter(function (x) { return x.id === ST.ask.id; })[0]; return tx ? '<div class="bu-ask">Always put <b>' + esc(nice(mkey(tx.descr))) + '</b> in <b>' + esc(ST.ask.cat) + '</b>? It fixes past ones too. <button class="bu-btn" type="button" data-always>Yes, always</button><button class="bu-btn ghost" type="button" data-askno>Just this one</button></div>' : ""; })() : "") +
      '<p class="bu-note">' + L.length + ' transactions · net ' + $m(tot) + '. Change a category to fix it; you can teach it for next time.</p><div class="bu-tw"><table class="bu-t"><thead><tr><th>Date</th><th>Description</th><th>Account</th><th>Category</th><th class="r">Amount</th></tr></thead><tbody>' +
      L.slice(0, 600).map(function (t) { return '<tr><td>' + t.d.slice(5) + '</td><td class="bu-desc">' + esc(t.descr) + '</td><td><small>' + esc(t.acct || "") + '</small></td><td><select data-tcat="' + esc(t.id) + '">' + CAT_LIST.map(function (c) { return '<option' + (c === t.cat ? " selected" : "") + '>' + CATS[c][0] + ' ' + esc(c) + '</option>'; }).join("") + '</select></td><td class="r ' + (t.amt > 0 ? "bu-g" : "") + '">' + $m(t.amt) + '</td></tr>'; }).join("") + '</tbody></table></div>' + (L.length > 600 ? '<p class="bu-note">Showing the first 600. Search to narrow it down.</p>' : "") + '</section>';
  }

  function pBudgets(S) {
    var avg = S.avg, B = ST.D.budgets || {}, m = sumMonth(ST.month), dec = ST.D.decisions || {};
    var cats = CAT_LIST.filter(function (c) { return /need|want/.test(CATS[c][1]) && ((avg.cats[c] || 0) > 0 || B[c]); }).sort(function (a, b) { return (avg.cats[b] || 0) - (avg.cats[a] || 0); });
    var cut = {}; S.flags.forEach(function (f) { var d = dec[f.key]; if (!d) return; var o = f.opts.filter(function (x) { return x[0] === d; })[0]; if (!o || f.once) return; var c = f.key.indexOf("cat:") === 0 ? f.key.slice(4) : f.key === "fees" ? "Fees" : f.key === "impulse" ? "Shopping" : f.key === "cash" ? "Cash & ATM" : null; if (!c) { var r = S.rec.filter(function (r) { return "sub:" + r.key === f.key || "bill:" + r.key === f.key; })[0]; c = r && r.cat; } if (c) cut[c] = (cut[c] || 0) + f.monthly * o[2]; });
    var totB = cats.reduce(function (a, c) { return a + (B[c] || 0); }, 0);
    return monthPicker() + '<section class="bu-card"><div class="bu-row between"><div><h2>Monthly budgets 🎯</h2><p class="bu-lead">Set a limit for each category. The bar shows ' + mName(ST.month) + '. Turns red when you go over.</p></div><button class="bu-btn" type="button" data-autobud>✨ Suggest budgets for me</button></div>' +
      '<div class="bu-buds">' + cats.map(function (c) { var spent = m.cats[c] || 0, b = B[c] || 0, over = b && spent > b; return '<div class="bu-bud' + (over ? " over" : "") + '"><div class="bu-bh"><span>' + CATS[c][0] + ' <b>' + esc(c) + '</b></span><label>$<input type="number" min="0" step="10" data-bud="' + esc(c) + '" value="' + (b ? Math.round(b) : "") + '" placeholder="' + Math.round(avg.cats[c] || 0) + '"></label></div><div class="bu-bar big"><i style="width:' + (b ? Math.min(100, spent / b * 100) : 0) + '%;background:' + (over ? "#ef4444" : CATS[c][2]) + '"></i></div><small>' + $m(spent, 0) + ' spent' + (b ? ' of ' + $m(b, 0) + (over ? ' · ' + $m(spent - b, 0) + ' over' : ' · ' + $m(b - spent, 0) + ' left') : '') + ' · usually ' + $m(avg.cats[c] || 0, 0) + (cut[c] ? ' · you chose to cut ' + $m(cut[c], 0) : '') + '</small></div>'; }).join("") + '</div>' +
      '<p class="bu-note">Total budgeted: <b>' + $m(totB, 0) + '</b> a month · usual income ' + $m(avg.income, 0) + ' · that leaves <b>' + $m(avg.income - totB, 0) + '</b> for saving and investing.</p></section>';
  }

  var GPRE = { invest: ["📈", "Invest every month", "Roth IRA or brokerage. Time in the market does the heavy lifting."], home: ["🏡", "Second home", "Down payment plus closing costs for another home or a rental."], emerg: ["🛟", "Emergency fund", "Several months of needs in savings so a surprise never becomes debt."], custom: ["⭐", "Custom goal", "A car, a trip, a wedding, anything."] };
  function pGoals(S) {
    var avg = S.avg, f = found(S), G = ST.D.goals || [], base = Math.max(0, avg.income - avg.spend), pool = base + f.monthly, used = G.reduce(function (a, g) { return a + (+g.monthly || 0); }, 0);
    return '<section class="bu-card bu-pool"><div><small>Usually left over</small><b>' + $m(base, 0) + '</b></div><span>+</span><div class="gold"><small>Money found</small><b>' + $m(f.monthly, 0) + '</b></div><span>=</span><div class="big"><small>You can put toward goals</small><b>' + $m(pool, 0) + '<em>/mo</em></b></div><div class="' + (used > pool ? "neg" : "") + '"><small>Planned</small><b>' + $m(used, 0) + '</b><em>' + (used > pool ? "more than you have" : $m(pool - used, 0) + " not assigned") + '</em></div></section>' +
      '<div class="bu-gadd">' + Object.keys(GPRE).map(function (k) { return '<button type="button" data-gadd="' + k + '"><i>' + GPRE[k][0] + '</i><b>+ ' + GPRE[k][1] + '</b><small>' + GPRE[k][2] + '</small></button>'; }).join("") + '</div>' +
      (G.length ? '<div class="bu-goals">' + G.map(function (g, i) { return goalCard(g, i, avg); }).join("") + '</div>' : '<section class="bu-card"><p class="bu-lead">Add a goal above to start. Tip: most people start with an emergency fund, then invest every month, then save for the big stuff like a second home.</p></section>') +
      '<p class="bu-note">Projections assume steady contributions and the return you pick. Real markets go up and down. This is a planning tool, not financial advice.</p>';
  }
  function goalCard(g, i, avg) {
    var p = GPRE[g.kind] || GPRE.custom, mo = +g.monthly || 0, have = +g.have || 0, tgt = goalTarget(g, avg), left = Math.max(0, tgt - have), n = mo > 0 ? Math.ceil(left / mo) : Infinity;
    var when = !tgt ? "" : left <= 0 ? "🎉 Done!" : isFinite(n) ? (function () { var d = new Date(); d.setMonth(d.getMonth() + n); return "Ready by " + d.toLocaleString("en-US", { month: "long", year: "numeric" }) + " (" + (n >= 12 ? (n / 12).toFixed(1) + " yrs" : n + " mo") + ")"; })() : "Add a monthly amount to see when";
    var f = function (k, lab, v, step, hint) { return '<label><span>' + lab + '</span><input class="bu-in" type="number" min="0" step="' + (step || 50) + '" data-g="' + i + '|' + k + '" value="' + (v == null ? "" : v) + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; };
    var fields = g.kind === "home" ? f("price", "Home price $", g.price, 5000) + f("down", "Down payment %", g.down == null ? 20 : g.down, 1) + f("close", "Closing costs %", g.close == null ? 3 : g.close, 0.5, "Estimate, often a few % of the price") + f("have", "Saved so far $", g.have) + f("monthly", "Each month $", g.monthly)
      : g.kind === "emerg" ? f("months", "Months of needs", g.months == null ? 6 : g.months, 1, "Your needs are about " + $m(avg.need, 0) + "/mo") + f("have", "Saved so far $", g.have) + f("monthly", "Each month $", g.monthly)
        : g.kind === "invest" ? f("have", "Invested so far $", g.have) + f("monthly", "Each month $", g.monthly)
          : '<label><span>Name</span><input class="bu-in" data-g="' + i + '|name" value="' + esc(g.name || "") + '"></label>' + f("target", "Target $", g.target) + f("have", "Saved so far $", g.have) + f("monthly", "Each month $", g.monthly);
    var prog = tgt ? Math.min(100, have / tgt * 100) : 0, r = ST.D.rate || 7;
    var extra = g.kind === "invest" ? '<div class="bu-proj">' + [10, 20, 30].map(function (y) { return '<div><small>In ' + y + ' yrs</small><b>' + $m(fv(mo, y, r) + have * Math.pow(1 + r / 100, y), 0) + '</b></div>'; }).join("") + '</div><p class="bu-note">At ' + r + '% a year (change it in the scanner). Roth IRA limits apply: check the current yearly max.</p>' : '<div class="bu-bar big"><i style="width:' + prog + '%;background:linear-gradient(90deg,#16a34a,#facc15)"></i></div><p class="bu-gwhen"><b>' + $m(have, 0) + '</b> of <b>' + $m(tgt, 0) + '</b> · ' + when + '</p>';
    return '<section class="bu-card bu-goal"><div class="bu-row between"><h3>' + p[0] + ' ' + esc(g.kind === "custom" ? (g.name || "Custom goal") : p[1]) + '</h3><button type="button" class="bu-x" data-gdel="' + i + '" aria-label="Remove goal">✕</button></div><div class="bu-gf">' + fields + '</div>' + extra + '</section>';
  }
  function goalTarget(g, avg) {
    if (g.kind === "home") return (+g.price || 0) * (((g.down == null ? 20 : +g.down) + (g.close == null ? 3 : +g.close)) / 100);
    if (g.kind === "emerg") return (g.months == null ? 6 : +g.months) * (avg.need || 0);
    if (g.kind === "invest") return 0;
    return +g.target || 0;
  }

  function pAdd() {
    var b = ST.bank, pend = ST.pend;
    return '<div class="bu-grid2"><section class="bu-card"><h2>📄 Upload your bank file</h2><p class="bu-lead">Works with Bank of America checking, savings and credit cards, plus most other banks’ CSV files. Add as many as you want; duplicates are skipped.</p>' +
      '<label class="bu-drop" data-drop><input type="file" accept=".csv,text/csv" multiple data-file hidden><i>⬆️</i><b>Drag your .csv file here</b><span>or click to choose it</span></label>' +
      (pend ? '<div class="bu-pend">' + pend.files.map(function (p, i) { return '<div class="bu-pf"><b>📄 ' + esc(p.name) + '</b>' + (p.error ? '<p class="bu-warn">' + esc(p.error) + '</p>' : '<p>' + p.rows.length + ' transactions · ' + p.rows[p.rows.length - 1].d + ' → ' + p.rows[0].d + ' · <b>' + p.fresh + ' new</b></p><div class="bu-row"><label>Account name <input class="bu-in" data-pacct="' + i + '" value="' + esc(p.acct) + '" maxlength="30"></label><label class="bu-chk"><input type="checkbox" data-pflip="' + i + '"' + (p.flip ? " checked" : "") + '> Purchases show as positive numbers (flip signs)</label></div>') + '</div>'; }).join("") + '<div class="bu-row"><button class="bu-btn big" type="button" data-import>✅ Add to my budget</button><button class="bu-btn ghost" type="button" data-pcancel>Cancel</button></div></div>' : '') +
      (ST.busy ? '<p class="bu-note">' + esc(ST.busy) + '</p>' : '') +
      '<details class="bu-how" open><summary>How to download it from Bank of America (2 minutes)</summary><ol>' +
      '<li>On your computer, go to <a href="https://www.bankofamerica.com" target="_blank" rel="noopener">bankofamerica.com</a> and sign in.</li>' +
      '<li>Click the account you want (start with your <b>checking</b>; do your <b>credit card</b> too if you use one).</li>' +
      '<li>Above the list of transactions, click <b>Download</b>.</li>' +
      '<li>For <b>Transaction period</b>, pick a date range. The last 3–6 months is perfect.</li>' +
      '<li>For <b>File type</b>, pick <b>Microsoft Excel Format</b>. (This saves a .csv file.)</li>' +
      '<li>Click <b>Download transactions</b>. The file goes to your <b>Downloads</b> folder.</li>' +
      '<li>Come back here and drag that file into the box above. Done!</li></ol><p class="bu-note">Don’t open and re-save the file in Excel first; upload it as downloaded. We remove long numbers (like card or account numbers) from descriptions before saving.</p></details></section>' +
      '<section class="bu-card"><h2>🔗 Link your bank (live)</h2>' + bankCard(b) + '</section></div>' +
      (ST.tx.length && !ST.demo ? '<section class="bu-card"><h3>Your data</h3><p class="bu-note">' + ST.tx.length + ' transactions saved to your private account (only you can see them). From ' + ST.tx[ST.tx.length - 1].d + ' to ' + ST.tx[0].d + '.</p><button class="bu-btn danger" type="button" data-wipe>🗑️ Delete all my budget data</button></section>' : '') +
      (ST.err ? '<section class="bu-card"><h3>One-time setup</h3><p class="bu-warn">' + esc(ST.err) + '</p></section>' : '');
  }
  function bankCard(b) {
    if (ST.demo) return '<p class="bu-note">Exit the sample to link a bank.</p>';
    if (!b) return '<p class="bu-note">Checking…</p>';
    if (b.error) return '<p class="bu-warn">' + esc(b.error) + '</p>';
    if (!b.configured) return '<p class="bu-lead">Live linking pulls new transactions straight from Bank of America, so you never download files again.</p><p class="bu-warn">Not turned on yet. The site owner needs to add bank-link keys first. Until then, the file upload on the left does the same job.</p>';
    if (!b.connected) return '<p class="bu-lead">Connect once and new transactions show up whenever you press Sync. You sign in on Bank of America’s own secure screen; this site never sees your password.</p><button class="bu-btn big" type="button" data-plaid>🏦 Connect Bank of America</button>' + (b.env === "sandbox" ? '<p class="bu-note">Test mode: use the test bank (user_good / pass_good).</p>' : '');
    return '<p class="bu-ok">✅ Connected to <b>' + esc(b.bank || "your bank") + '</b>' + (b.synced ? ' · last synced ' + new Date(b.synced).toLocaleString() : '') + '</p><div class="bu-row"><button class="bu-btn" type="button" data-sync>🔄 Sync now</button><button class="bu-btn ghost" type="button" data-unlink>Disconnect</button></div>' + (b.accounts ? '<div class="bu-accts">' + b.accounts.map(function (a) { return '<div><b>' + esc(a.name) + '</b><small>' + esc(a.type || "") + '</small>' + (a.bal != null ? '<em>' + $m(a.bal) + '</em>' : '') + '</div>'; }).join("") + '</div>' : '');
  }

  /* ---------- actions ---------- */
  function bankStatus() { var A = API(); if (!A || ST.demo) return; A.bank("status").then(function (j) { ST.bank = j; if (ST.tab === "add") paint(); }).catch(function () { ST.bank = { error: "Couldn't check the bank link." }; }); }
  function plaidScript() { return new Promise(function (ok, no) { if (window.Plaid) return ok(); var s = document.createElement("script"); s.src = "https://cdn.plaid.com/link/v2/stable/link-initialize.js"; s.onload = ok; s.onerror = function () { no(new Error("Couldn't load the bank sign-in window.")); }; document.head.appendChild(s); }); }
  function connect() {
    var A = API(); ST.busy = "Opening the secure bank sign-in…"; paint();
    Promise.all([plaidScript(), A.bank("link", {})]).then(function (r) {
      var j = r[1]; if (!j.link_token) throw new Error(j.error || "Couldn't start the bank link.");
      ST.busy = ""; paint();
      window.Plaid.create({ token: j.link_token,
        onSuccess: function (pt, meta) { ST.busy = "Saving the connection…"; paint(); A.bank("exchange", { public_token: pt, bank: meta && meta.institution ? meta.institution.name : "" }).then(function (x) { if (x.error) throw new Error(x.error); toast("🏦 Bank connected!"); return sync(); }).catch(function (e) { ST.busy = ""; toast(e.message); bankStatus(); }); },
        onExit: function (err) { ST.busy = ""; paint(); if (err && err.display_message) toast(err.display_message); } }).open();
    }).catch(function (e) { ST.busy = ""; paint(); toast(e.message); });
  }
  function sync(round) {
    var A = API(); ST.busy = "Pulling new transactions…"; paint();
    return A.bank("sync", {}).then(function (j) {
      if (j.error) throw new Error(j.error);
      var rows = (j.added || []).concat(j.modified || []).map(function (t) { var x = { id: t.id, d: t.d, descr: clean(t.descr), amt: +t.amt, acct: t.acct, src: "plaid", pcat: t.pcat }; x.cat = categorize(x); delete x.pcat; return x; });
      var p = Promise.resolve();
      if (rows.length) p = p.then(function () { return A.txUpsert(rows); });
      if ((j.removed || []).length) p = p.then(function () { return A.txDelete(j.removed); });
      return p.then(function () {
        var map = {}; ST.tx.forEach(function (t) { map[t.id] = t; }); rows.forEach(function (t) { map[t.id] = t; }); (j.removed || []).forEach(function (id) { delete map[id]; });
        ST.tx = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; });
        ST.bank = Object.assign({}, ST.bank, { connected: true, bank: j.bank, synced: new Date().toISOString(), accounts: j.accounts });
        if (!ST.month) ST.month = months().slice(-1)[0] || "";
        if (j.more && (round || 0) < 5) return sync((round || 0) + 1);
        ST.busy = ""; toast("🔄 " + rows.length + " transactions updated"); paint();
      });
    }).catch(function (e) { ST.busy = ""; paint(); toast(e.message); });
  }
  function handleFiles(files) {
    var list = [].slice.call(files || []).filter(function (f) { return /\.csv$/i.test(f.name) || /csv|text/.test(f.type); });
    if (!list.length) { toast("Pick the .csv file from Bank of America (Microsoft Excel Format)."); return; }
    Promise.all(list.map(function (f) { return f.text().then(function (t) { return { name: f.name, text: t }; }); })).then(function (fs) {
      var have = {}; ST.tx.forEach(function (t) { have[t.id] = 1; });
      ST.pend = { files: fs.map(function (f) {
        var r = readBankFile(f.text, f.name); if (r.error) return { name: f.name, error: r.error };
        var acct = r.card ? "Credit card" : /sav/i.test(f.name) ? "Savings" : "Checking", rows = withIds(r.rows, acct, r.flip);
        return { name: f.name, raw: r.rows, rows: rows, acct: acct, flip: r.flip, fresh: rows.filter(function (x) { return !have[x.id]; }).length };
      }) };
      paint();
    });
  }
  function reprep(i) { var p = ST.pend.files[i], have = {}; ST.tx.forEach(function (t) { have[t.id] = 1; }); p.rows = withIds(p.raw, p.acct, p.flip); p.fresh = p.rows.filter(function (x) { return !have[x.id]; }).length; }
  function doImport() {
    var rows = []; ST.pend.files.forEach(function (p) { if (!p.error) rows = rows.concat(p.rows); });
    if (!rows.length) return;
    var fin = function () {
      var map = {}; ST.tx.forEach(function (t) { map[t.id] = t; }); var added = 0; rows.forEach(function (t) { if (!map[t.id]) added++; map[t.id] = t; });
      ST.tx = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; });
      ST.pend = null; ST.busy = ""; ST.err = ""; ST.month = months().slice(-1)[0]; ST.tab = "overview"; toast("✅ Added " + added + " new transactions"); paint();
    };
    if (ST.demo) { ST.demo = false; ST.tx = []; }
    ST.busy = "Saving " + rows.length + " transactions…"; paint();
    ST.D = ST.D || defaults();
    API().txUpsert(rows).then(function () { return API().save(ST.D); }).then(fin).catch(function (e) { ST.busy = ""; ST.err = tableMsg(e); paint(); toast(ST.err); });
  }
  function setCat(id, cat, always) {
    var t = ST.tx.filter(function (x) { return x.id === id; })[0]; if (!t) return;
    var targets = [t];
    if (always) { var k = mkey(t.descr); ST.D.rules = ST.D.rules || {}; ST.D.rules[k] = cat; targets = ST.tx.filter(function (x) { return mkey(x.descr) === k; }); saveD(); }
    targets.forEach(function (x) { x.cat = cat; });
    if (!ST.demo) Promise.all(targets.slice(0, 200).map(function (x) { return API().txUpdate(x.id, { cat: cat }); })).catch(function (e) { toast(tableMsg(e)); });
    if (always) toast("Got it: " + nice(mkey(t.descr)) + " → " + cat + " (" + targets.length + ")"); paint();
  }
  function autoBudgets(S) {
    var avg = S.avg, dec = ST.D.decisions || {}, B = {};
    Object.keys(avg.cats).forEach(function (c) { if (!/need|want/.test(CATS[c] ? CATS[c][1] : "")) return; B[c] = avg.cats[c]; });
    S.flags.forEach(function (f) { var d = dec[f.key]; if (!d || f.once) return; var o = f.opts.filter(function (x) { return x[0] === d; })[0]; if (!o) return; var c = f.key.indexOf("cat:") === 0 ? f.key.slice(4) : f.key === "fees" ? "Fees" : f.key === "impulse" ? "Shopping" : f.key === "cash" ? "Cash & ATM" : (S.rec.filter(function (r) { return "sub:" + r.key === f.key || "bill:" + r.key === f.key; })[0] || {}).cat; if (c && B[c] != null) B[c] = Math.max(0, B[c] - f.monthly * o[2]); });
    Object.keys(B).forEach(function (c) { B[c] = Math.ceil(B[c] / 10) * 10; if (!B[c]) delete B[c]; });
    ST.D.budgets = B; saveD(); toast("✨ Budgets set from your last months, minus what you chose to cut"); paint();
  }

  /* ---------- sample data ---------- */
  function demoData() {
    var out = [], now = new Date(), r = 7; function rnd() { r = (r * 9301 + 49297) % 233280; return r / 233280; }
    function add(d, s, a, acct) { var x = { id: "d_" + out.length, d: d, descr: s, amt: a, acct: acct || "Checking", src: "demo" }; x.cat = categorize(x); out.push(x); }
    for (var mo = 4; mo >= 1; mo--) {
      var y = new Date(now.getFullYear(), now.getMonth() - mo, 1), Y = y.getFullYear(), M = ("0" + (y.getMonth() + 1)).slice(-2), day = function (n) { return Y + "-" + M + "-" + ("0" + n).slice(-2); };
      add(day(1), "ACME CORP DES:PAYROLL ID:••• INDN:YOU", 3150); add(day(15), "ACME CORP DES:PAYROLL ID:••• INDN:YOU", 3150);
      add(day(1), "SUNRISE APARTMENTS DES:RENT", -1950); add(day(3), "EVERSOURCE DES:ELEC PYMT", -(95 + rnd() * 40)); add(day(5), "VERIZON WIRELESS DES:PAYMENTREC", -128.4);
      add(day(6), "GEICO DES:AUTO PMT", -142); add(day(8), "XFINITY DES:CABLE", -89.99); add(day(2), "FIDELITY DES:MONEYLINE", -300);
      add(day(4), "CHECKCARD NETFLIX.COM LOS GATOS CA RECURRING", -15.49, "Credit card"); add(day(9), "CHECKCARD SPOTIFY USA RECURRING", -11.99, "Credit card");
      add(day(12), "CHECKCARD HULU 877-8244858 CA RECURRING", -17.99, "Credit card"); add(day(14), "CHECKCARD PLANET FITNESS RECURRING", -24.99, "Credit card");
      add(day(18), "CHECKCARD PELOTON MEMBERSHIP RECURRING", mo <= 2 ? -44 : -39, "Credit card");
      for (var i = 0; i < 16; i++) add(day(1 + Math.floor(rnd() * 27)), "CHECKCARD STARBUCKS STORE ••• NEW YORK NY", -(5 + rnd() * 3).toFixed(2) * 1, "Credit card");
      for (i = 0; i < 6; i++) add(day(1 + Math.floor(rnd() * 27)), "CHECKCARD DOORDASH*" + ["CHIPOTLE", "SWEETGREEN", "THAI PALACE"][i % 3] + " SAN FRANCISCO CA", -(28 + rnd() * 25).toFixed(2) * 1, "Credit card");
      for (i = 0; i < 5; i++) add(day(1 + Math.floor(rnd() * 27)), "CHECKCARD UBER *TRIP HELP.UBER.COM CA", -(14 + rnd() * 20).toFixed(2) * 1, "Credit card");
      for (i = 0; i < 4; i++) add(day(3 + i * 7), "CHECKCARD WHOLEFDS NYC ••• NEW YORK NY", -(85 + rnd() * 60).toFixed(2) * 1, "Credit card");
      for (i = 0; i < 9; i++) add(day(1 + Math.floor(rnd() * 27)), "CHECKCARD AMAZON MKTPL*••• AMZN.COM/BILL WA", -(12 + rnd() * 40).toFixed(2) * 1, "Credit card");
      for (i = 0; i < 4; i++) add(day(2 + i * 7), "CHECKCARD TST* JOE'S PIZZA NEW YORK NY", -(30 + rnd() * 50).toFixed(2) * 1, "Credit card");
      add(day(20), "CHECKCARD DRAFTKINGS BOSTON MA", -(40 + rnd() * 60).toFixed(2) * 1, "Credit card"); add(day(11), "CHECKCARD SHELL OIL •••", -(45 + rnd() * 15).toFixed(2) * 1, "Credit card");
      if (mo === 2) { add(day(22), "CHECKCARD BEST BUY •••", -129.99, "Credit card"); add(day(23), "CHECKCARD BEST BUY •••", -129.99, "Credit card"); }
      if (mo % 2) add(day(17), "NON-BANK OF AMERICA ATM FEE", -2.5); add(day(17), "BKOFAMERICA ATM ••• WITHDRWL", -100);
      add(day(25), "BANK OF AMERICA CREDIT CARD BILL PAYMENT", -1200);
    }
    return out.sort(function (a, b) { return a.d < b.d ? 1 : -1; });
  }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target, el;
    if ((el = t.closest("[data-btab]"))) { ST.tab = el.dataset.btab; try { localStorage.setItem("ss-budget-tab", ST.tab); } catch (x) {} paint(); if (ST.tab === "add" && !ST.bank) bankStatus(); return; }
    if ((el = t.closest("[data-month]"))) { ST.month = el.dataset.month; return paint(); }
    if (t.closest("[data-demo-on]")) { ST.real = { tx: ST.tx, D: ST.D }; ST.demo = true; ST.D = defaults(); ST.tx = demoData(); ST.month = months().slice(-1)[0]; ST.tab = "overview"; toast("🧪 Sample data loaded"); return paint(); }
    if (t.closest("[data-demo-off]")) { ST.demo = false; if (ST.real) { ST.tx = ST.real.tx; ST.D = ST.real.D; } ST.month = months().slice(-1)[0] || ""; return paint(); }
    if ((el = t.closest("[data-dec]"))) { var p = el.dataset.dec.split("|"); ST.D.decisions = ST.D.decisions || {}; if (ST.D.decisions[p[0]] === p[1]) delete ST.D.decisions[p[0]]; else ST.D.decisions[p[0]] = p[1]; saveD(); if (p[1] !== "keep") toast("✨ Nice. Added to Money found"); return paint(); }
    if (t.closest("[data-autobud]")) return autoBudgets(scan());
    if (t.closest("[data-always]")) { var a = ST.ask; ST.ask = null; if (a) setCat(a.id, a.cat, true); return; }
    if (t.closest("[data-askno]")) { ST.ask = null; return paint(); }
    if ((el = t.closest("[data-gadd]"))) { var k = el.dataset.gadd; ST.D.goals = ST.D.goals || []; ST.D.goals.push({ kind: k, monthly: 0, have: 0 }); saveD(); return paint(); }
    if ((el = t.closest("[data-gdel]"))) { ST.D.goals.splice(+el.dataset.gdel, 1); saveD(); return paint(); }
    if (t.closest("[data-import]")) return doImport();
    if (t.closest("[data-pcancel]")) { ST.pend = null; return paint(); }
    if (t.closest("[data-plaid]")) return connect();
    if (t.closest("[data-sync]")) return sync();
    if (t.closest("[data-unlink]")) { if (!confirmBox("Disconnect your bank? Transactions already added stay here.")) return; API().bank("disconnect", {}).then(function (j) { ST.bank = j; toast("Disconnected"); paint(); }); return; }
    if (t.closest("[data-wipe]")) { if (!confirmBox("Delete ALL your budget transactions, budgets and goals? This can't be undone.")) return; var ids = ST.tx.map(function (x) { return x.id; }); API().txDelete(ids).then(function () { ST.tx = []; ST.D = defaults(); return API().save(ST.D); }).then(function () { toast("🗑️ All budget data deleted"); paint(); }).catch(function (x) { toast(tableMsg(x)); }); return; }
  });
  function confirmBox(msg) { return window.confirm(msg); }
  document.addEventListener("change", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target;
    if (t.hasAttribute("data-file")) return handleFiles(t.files);
    if (t.dataset.tcat) { var cat = t.value.replace(/^\S+\s/, ""); ST.ask = { id: t.dataset.tcat, cat: cat }; return setCat(t.dataset.tcat, cat, false); }
    if (t.hasAttribute("data-fcat")) { ST.fcat = t.value; return paint(); }
    if (t.hasAttribute("data-fall")) { ST.fall = t.checked; return paint(); }
    if (t.dataset.set) { ST.D[t.dataset.set] = +t.value; saveD(); return paint(); }
    if (t.dataset.pflip != null) { ST.pend.files[+t.dataset.pflip].flip = t.checked; reprep(+t.dataset.pflip); return paint(); }
    if (t.dataset.pacct != null) { var f = ST.pend.files[+t.dataset.pacct]; f.acct = t.value.trim().slice(0, 30) || "Checking"; reprep(+t.dataset.pacct); return paint(); }
    if (t.dataset.bud) { var v = +t.value; ST.D.budgets = ST.D.budgets || {}; if (v > 0) ST.D.budgets[t.dataset.bud] = v; else delete ST.D.budgets[t.dataset.bud]; saveD(); return paint(); }
    if (t.dataset.g) { var gp = t.dataset.g.split("|"), g = ST.D.goals[+gp[0]]; g[gp[1]] = gp[1] === "name" ? t.value.slice(0, 40) : (t.value === "" ? null : +t.value); saveD(); return paint(); }
  });
  var qT = null;
  document.addEventListener("input", function (e) { if (!host || !host.contains(e.target)) return; if (e.target.hasAttribute("data-q")) { ST.q = e.target.value; clearTimeout(qT); qT = setTimeout(function () { var pos = e.target.selectionStart; paint(); var i = host.querySelector("[data-q]"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 250); } });
  ["dragover", "dragenter"].forEach(function (ev) { document.addEventListener(ev, function (e) { var d = e.target.closest && e.target.closest("[data-drop]"); if (!d || !host || !host.contains(d)) return; e.preventDefault(); d.classList.add("hot"); }); });
  document.addEventListener("dragleave", function (e) { var d = e.target.closest && e.target.closest("[data-drop]"); if (d) d.classList.remove("hot"); });
  document.addEventListener("drop", function (e) { var d = e.target.closest && e.target.closest("[data-drop]"); if (!d || !host || !host.contains(d)) return; e.preventDefault(); d.classList.remove("hot"); handleFiles(e.dataTransfer.files); });

  /* ---------- styles ---------- */
  function css() {
    if (document.getElementById("bu-css")) return;
    var F = '"Instrument Sans",sans-serif';
    var c = '#budgetv{max-width:none!important;width:100%;box-sizing:border-box;padding-left:28px;padding-right:28px}@media(max-width:760px){#budgetv{padding-left:12px;padding-right:12px}}' +
      '.bu{width:100%;padding:8px 0 40px;font-family:' + F + ';color:var(--ink)}' +
      '.bu-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:20px;padding:30px 32px;border-radius:24px;color:#fff;background:radial-gradient(900px 300px at 0% 0%,#34d39955,transparent),radial-gradient(700px 300px at 100% 100%,#facc1544,transparent),linear-gradient(135deg,#042f2e,#064e3b 55%,#0b2f22);position:relative;overflow:hidden}' +
      '.bu-hero::after{content:"$";position:absolute;right:18px;top:-50px;font:800 220px/1 ' + F + ';color:#ffffff0d}.bu-hero>div{position:relative;z-index:1}' +
      '.bu-eye{margin:0 0 6px;font:800 .72rem ' + F + ';letter-spacing:.18em;text-transform:uppercase;color:#6ee7b7}.bu-hero h1{margin:0;font:800 clamp(2rem,4vw,3.2rem)/1.02 ' + F + ';letter-spacing:-.02em}.bu-hero h1 span{background:linear-gradient(90deg,#6ee7b7,#fde047);-webkit-background-clip:text;background-clip:text;color:transparent}.bu-sub{margin:12px 0 0;max-width:760px;font-size:1.05rem;line-height:1.5;color:#d1fae5}' +
      '.bu-hscore{display:flex;align-items:center;gap:14px;min-width:240px;background:#ffffff14;border:1px solid #ffffff2a;border-radius:18px;padding:14px 16px}.bu-hscore:empty{display:none}.bu-hscore b{display:block}.bu-hscore small{color:#bbf7d0}' +
      '.bu-ring{--p:0;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;align-content:center;background:conic-gradient(#facc15 calc(var(--p)*1%),#ffffff22 0);position:relative}.bu-ring::before{content:"";position:absolute;inset:6px;border-radius:50%;background:#064e3b}.bu-ring b,.bu-ring small{position:relative;line-height:1;text-align:center}.bu-ring b{font-size:1.3rem}.bu-ring small{font-size:.6rem}' +
      '.bu-tabs{position:sticky;top:0;z-index:5;display:flex;gap:8px;overflow-x:auto;padding:14px 2px;margin:4px 0 6px;background:var(--bg);scrollbar-width:none}.bu-tabs button{flex:none;display:flex;gap:8px;align-items:center;padding:11px 18px;border-radius:999px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .95rem ' + F + ';cursor:pointer;transition:transform .15s}.bu-tabs button i{font-style:normal}.bu-tabs button:hover{transform:translateY(-2px);border-color:#10b981}.bu-tabs button.on{background:#059669;border-color:#059669;color:#fff;box-shadow:0 6px 18px #05966955}' +
      '.bu-demo{margin:0 0 12px;padding:12px 16px;border-radius:14px;background:#facc1526;border:1px dashed #ca8a04;font-weight:600}.bu-link{border:0;background:none;color:#059669;font:800 1em ' + F + ';cursor:pointer;text-decoration:underline}' +
      '.bu-body{animation:buIn .3s ease}@keyframes buIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}' +
      '.bu-card{background:var(--panel);border:1px solid var(--line);border-radius:22px;padding:22px 24px;margin:0 0 16px}.bu-card h2{margin:0 0 6px;font:800 1.4rem ' + F + '}.bu-card h3{margin:0 0 12px;font:800 1.08rem ' + F + '}.bu-lead{margin:0 0 14px;color:var(--mute);line-height:1.55;font-size:1.02rem}.bu-lead b{color:var(--ink)}.bu-note{color:var(--mute);font-size:.88rem;line-height:1.5}' +
      '.bu-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px}.bu-grid2>.bu-card{margin:0 0 16px}' +
      '.bu-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.bu-row.center{justify-content:center}.bu-row.between{justify-content:space-between;align-items:flex-start}' +
      '.bu-btn{padding:11px 20px;border:0;border-radius:12px;background:#059669;color:#fff;font:800 .95rem ' + F + ';cursor:pointer;transition:transform .15s,box-shadow .15s}.bu-btn:hover{transform:translateY(-2px);box-shadow:0 8px 20px #05966944}.bu-btn.big{padding:14px 26px;font-size:1.05rem}.bu-btn.ghost{background:transparent;color:var(--ink);border:1.5px solid var(--line)}.bu-btn.danger{background:#dc2626}' +
      '.bu-in{box-sizing:border-box;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:600 .95rem ' + F + '}.bu-in:focus{outline:0;border-color:#10b981}.bu-chk{display:flex;gap:6px;align-items:center;font-weight:600;font-size:.9rem}' +
      '.bu-ok,.bu-warn{padding:12px 14px;border-radius:12px;font-weight:600;line-height:1.5}.bu-ok{background:#10b98118;border-left:4px solid #10b981}.bu-warn{background:#ef44441a;border-left:4px solid #ef4444}' +
      '.bu-empty{text-align:center;padding:48px 24px}.bu-emo{font-size:3.4rem;margin-bottom:8px}.bu-empty .bu-lead{max-width:640px;margin:0 auto 20px}' +
      '.bu-months{display:flex;gap:6px;overflow-x:auto;margin:2px 0 14px;scrollbar-width:none}.bu-months button{flex:none;padding:8px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .85rem ' + F + ';cursor:pointer}.bu-months button.on{background:var(--ink);color:var(--panel);border-color:var(--ink)}' +
      '.bu-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:16px}.bu-kpi{padding:18px;border-radius:20px;background:var(--panel);border:1px solid var(--line);animation:buIn .4s both}.bu-kpi small{display:block;color:var(--mute);font-weight:800;font-size:.72rem;text-transform:uppercase;letter-spacing:.1em}.bu-kpi b{display:block;font-size:1.8rem;margin-top:4px}.bu-kpi b span{font-size:.9rem;color:var(--mute)}.bu-kpi em{display:block;font-style:normal;color:var(--mute);font-size:.82rem;margin-top:2px}' +
      '.bu-kpi.in b{color:#059669}.bu-kpi.out b{color:#ea580c}.bu-kpi.pos{background:linear-gradient(135deg,#10b98122,var(--panel))}.bu-kpi.neg{background:linear-gradient(135deg,#ef444422,var(--panel))}.bu-kpi.sv b{color:#0284c7}.bu-kpi.gold{cursor:pointer;background:linear-gradient(135deg,#facc1533,var(--panel));border-color:#eab30877}.bu-kpi.gold:hover{transform:translateY(-2px)}' +
      '.bu-split{display:grid;grid-template-columns:200px 1fr;gap:18px;align-items:center}.bu-donut{width:200px;height:200px}.bu-donut circle{transition:stroke-dasharray .6s}.bu-dt{font:800 20px ' + F + ';fill:var(--ink)}.bu-ds{font:700 11px ' + F + ';fill:var(--mute)}' +
      '.bu-cats{display:flex;flex-direction:column;gap:7px}.bu-catrow{display:grid;grid-template-columns:12px 1fr auto;gap:4px 10px;align-items:center}.bu-catrow .dot{width:12px;height:12px;border-radius:4px}.bu-catrow .nm{font-weight:600;font-size:.92rem}.bu-mini{grid-column:2/4;height:5px;border-radius:5px;background:var(--line);overflow:hidden}.bu-mini i{display:block;height:100%}' +
      '.bu-trend{display:flex;gap:10px;align-items:flex-end;height:170px}.bu-tcol{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;cursor:pointer}.bu-tcol small{font-weight:700;font-size:.75rem;color:var(--mute)}.bu-tcol.on small{color:var(--ink)}.bu-tbars{flex:1;width:100%;display:flex;gap:4px;align-items:flex-end;justify-content:center}.bu-tbars i{width:38%;max-width:26px;border-radius:7px 7px 3px 3px;animation:buGrow .6s both}.bu-tbars i,.bu-legend i{border:0!important;box-shadow:none!important}.bu-tbars .bi,.bu-legend .bi{background:#10b981}.bu-tbars .bo,.bu-legend .bo{background:#fb923c}.bu-tcol.on .bu-tbars{background:color-mix(in srgb,var(--ink) 5%,transparent);border-radius:8px}@keyframes buGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}.bu-tbars i{transform-origin:bottom}' +
      '.bu-legend{display:flex;gap:16px;margin-top:8px;font-size:.82rem;font-weight:700;color:var(--mute)}.bu-legend span{display:inline-flex;align-items:center}.bu-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px}' +
      '.bu-503{display:grid;grid-template-columns:70px 1fr 50px 80px;gap:10px;align-items:center;margin:8px 0}.bu-503 span{font-weight:700}.bu-503 b.ok{color:#059669}.bu-503 b.no{color:#dc2626}.bu-503 small{color:var(--mute)}' +
      '.bu-bar{position:relative;height:12px;border-radius:12px;background:var(--line);overflow:visible}.bu-bar i{display:block;height:100%;border-radius:12px;transition:width .5s}.bu-bar u{position:absolute;top:-4px;bottom:-4px;width:2px;background:var(--ink);opacity:.5}.bu-bar.big{height:14px;margin:8px 0 6px}' +
      '.bu-top{display:flex;flex-direction:column;gap:6px}.bu-top div{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;padding:8px 10px;border-radius:12px;background:color-mix(in srgb,var(--ink) 3%,transparent)}.bu-top span{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#05966922;font-weight:800;font-size:.8rem}.bu-top em{font-style:normal;font-weight:800}' +
      '.bu-moves{display:flex;flex-direction:column;gap:10px}.bu-move{display:grid;grid-template-columns:44px 1fr auto;gap:12px;align-items:center;padding:14px;border-radius:16px;border:1.5px solid var(--line);cursor:pointer;transition:transform .15s}.bu-move:hover{transform:translateX(4px);border-color:#eab308}.bu-move i{font-style:normal;font-size:1.8rem}.bu-move small{display:block;color:var(--mute)}.bu-move span{font-size:1.3rem;color:var(--mute)}' +
      '.bu-scanhead{display:grid;grid-template-columns:1fr minmax(280px,420px);gap:20px;align-items:center}.bu-found{padding:20px;border-radius:20px;background:linear-gradient(135deg,#facc1533,#10b98122);border:1.5px solid #eab30866}.bu-found>small{font-weight:800;text-transform:uppercase;letter-spacing:.1em;font-size:.72rem;color:var(--mute)}.bu-found>b{display:block;font-size:2.6rem;line-height:1.1}.bu-found>span{display:block;color:var(--mute);font-weight:600}' +
      '.bu-grow{margin-top:12px;padding-top:12px;border-top:1px dashed #ca8a0466}.bu-grow small{color:var(--mute);font-weight:600}.bu-grow select{width:auto!important;display:inline-block!important;margin:0 4px;font:700 .9rem ' + F + ';border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);padding:2px 4px}.bu-grow b{display:block;font-size:1.7rem;color:#059669}.bu-grow em{font-style:normal;font-size:.75rem;color:var(--mute)}' +
      '.bu-flags{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px;margin-bottom:16px}.bu-flag{padding:18px;border-radius:20px;border:1.5px solid var(--line);background:var(--panel);transition:border-color .2s,opacity .2s;animation:buIn .35s both}.bu-flag.cut{border-color:#10b981;background:linear-gradient(135deg,#10b98114,var(--panel))}.bu-flag.kept{opacity:.6}' +
      '.bu-fh{display:grid;grid-template-columns:42px 1fr auto;gap:10px;align-items:center}.bu-fh i{font-style:normal;font-size:1.8rem}.bu-fh small{display:block;font-weight:800;text-transform:uppercase;letter-spacing:.08em;font-size:.68rem;color:var(--mute)}.bu-fh b{font-size:1.05rem}.bu-fh em{font-style:normal;font-weight:800;font-size:1.25rem}.bu-fh em small{display:inline;font-size:.75rem}' +
      '.bu-flag p{margin:10px 0 0;line-height:1.45}.bu-tip{color:var(--mute);font-size:.88rem}.bu-opts{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.bu-opts button{padding:8px 12px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .85rem ' + F + ';cursor:pointer}.bu-opts button small{color:#059669}.bu-opts button:hover{border-color:#10b981}.bu-opts button.on{background:#059669;color:#fff;border-color:#059669}.bu-opts button.on small{color:#d1fae5}' +
      '.bu-tw{overflow-x:auto;border:1px solid var(--line);border-radius:16px}.bu-t{width:100%;border-collapse:collapse;font-size:.92rem}.bu-t th{text-align:left;padding:10px 12px;font:800 .7rem ' + F + ';letter-spacing:.08em;text-transform:uppercase;color:var(--mute);border-bottom:1px solid var(--line);white-space:nowrap}.bu-t td{padding:8px 12px;border-bottom:1px solid var(--line)}.bu-t .r{text-align:right;white-space:nowrap}.bu-t select{font:600 .85rem ' + F + ';padding:5px 6px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);max-width:200px}.bu-desc{max-width:520px;word-break:break-word}.bu-g{color:#059669;font-weight:700}' +
      '.bu-buds{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}.bu-bud{padding:14px 16px;border-radius:16px;border:1.5px solid var(--line)}.bu-bud.over{border-color:#ef444488}.bu-bh{display:flex;justify-content:space-between;align-items:center;gap:8px}.bu-bh label{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:4px;font-weight:700;margin:0}.bu-bh input{width:90px;padding:6px 8px;border:1.5px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:700 .9rem ' + F + '}.bu-bud small{color:var(--mute);line-height:1.4}' +
      '.bu-pool{display:flex;flex-wrap:wrap;gap:14px;align-items:center}.bu-pool>div{padding:14px 18px;border-radius:16px;background:color-mix(in srgb,var(--ink) 4%,transparent)}.bu-pool>div.gold{background:#facc1533}.bu-pool>div.big{background:linear-gradient(135deg,#10b98133,#facc1522)}.bu-pool>div.neg b{color:#dc2626}.bu-pool small{display:block;font-weight:800;font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;color:var(--mute)}.bu-pool b{font-size:1.5rem}.bu-pool .big b{font-size:2rem}.bu-pool em{font-style:normal;font-size:.8rem;color:var(--mute);display:block}.bu-pool b em{display:inline}.bu-pool>span{font-size:1.5rem;color:var(--mute);font-weight:800}' +
      '.bu-gadd{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:16px}.bu-gadd button{display:flex;flex-direction:column;gap:4px;align-items:flex-start;text-align:left;padding:16px;border-radius:18px;border:1.5px dashed var(--line);background:var(--panel);color:var(--ink);cursor:pointer;transition:transform .15s}.bu-gadd button:hover{transform:translateY(-3px);border-color:#10b981}.bu-gadd i{font-style:normal;font-size:1.8rem}.bu-gadd small{color:var(--mute);line-height:1.4}' +
      '.bu-goals{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px}.bu-goal h3{margin:0}.bu-gf{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}.bu-gf label{display:flex;flex-direction:column;gap:4px;font-weight:700;font-size:.82rem}.bu-gf small{font-weight:500;color:var(--mute)}.bu-gwhen{margin:4px 0 0}' +
      '.bu-proj{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.bu-proj div{padding:12px;border-radius:14px;background:linear-gradient(135deg,#10b98122,transparent)}.bu-proj small{display:block;color:var(--mute);font-weight:700}.bu-proj b{font-size:1.3rem;color:#059669}.bu-x{width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:var(--panel);color:var(--ink);cursor:pointer}' +
      '.bu-drop{display:flex;flex-direction:column;align-items:center;gap:6px;padding:34px;border:2.5px dashed #10b98188;border-radius:20px;cursor:pointer;background:#10b9810d;transition:background .2s,transform .2s;text-align:center}.bu-drop:hover,.bu-drop.hot{background:#10b98122;transform:scale(1.01)}.bu-drop i{font-style:normal;font-size:2.4rem}.bu-drop b{font-size:1.1rem}.bu-drop span{color:var(--mute)}' +
      '.bu label{text-align:left}.bu input[type=checkbox]{width:auto!important;height:auto;margin:0;accent-color:#059669}.bu-pf label,.bu-chk{display:inline-flex!important;flex-direction:row!important;align-items:center;gap:8px;margin:0}.bu-pf .bu-in{width:auto}.bu-pend{margin:14px 0;display:flex;flex-direction:column;gap:10px}.bu-pf{padding:14px;border-radius:14px;border:1.5px solid #10b98166}.bu-pf p{margin:6px 0}.bu-pf label{display:flex;gap:6px;align-items:center;font-weight:600;font-size:.88rem}' +
      '.bu-how{margin-top:16px;border:1px solid var(--line);border-radius:16px;padding:12px 16px}.bu-how summary{cursor:pointer;font-weight:800}.bu-how ol{line-height:1.8;padding-left:22px}.bu-how a{color:#059669;font-weight:700}' +
      '.bu-ask{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0;padding:12px 14px;border-radius:14px;background:#10b9811a;border:1.5px solid #10b98166;font-weight:600}.bu-accts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-top:12px}.bu-accts div{padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--ink) 4%,transparent)}.bu-accts small{display:block;color:var(--mute)}.bu-accts em{font-style:normal;font-weight:800}' +
      '.bu-toasts{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}.bu-toast{padding:12px 16px;border-radius:14px;background:#064e3b;color:#fff;font:800 .95rem ' + F + ';box-shadow:0 10px 30px #0005;animation:buIn .3s}.bu-toast.out{opacity:0;transition:.4s}' +
      '@media(max-width:760px){.bu-hero{padding:22px 18px}.bu-card{padding:18px 14px}.bu-grid2{grid-template-columns:1fr}.bu-split{grid-template-columns:1fr;justify-items:center}.bu-scanhead{grid-template-columns:1fr}.bu-goals{grid-template-columns:1fr}.bu-503{grid-template-columns:60px 1fr 44px}.bu-503 small{display:none}}' +
      '@media(prefers-reduced-motion:reduce){.bu *{animation:none!important;transition:none!important}}';
    var st = document.createElement("style"); st.id = "bu-css"; st.textContent = c; document.head.appendChild(st);
  }

  window.Budget = { mount: mount, _css: css, _parse: readBankFile, _mkey: mkey, _nice: nice, _cats: CATS, _data: function () { return { tx: ST.tx, D: ST.D, demo: ST.demo }; }, _demo: demoData, _cat: function (d, a) { return categorize({ descr: d, amt: a }); } };
})();
