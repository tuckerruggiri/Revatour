/* Money › Budget Review
   Reads bank files (Bank of America CSV and most other banks) or a linked bank (Plaid), sorts every purchase,
   finds spending you can cut, and turns the money found into goals (investing, a second home, an emergency fund).
   Data lives in the user's own Supabase rows (ss_budget, ss_budget_tx; RLS). Long digit runs are removed before saving. */
(function () {
  "use strict";
  var host = null, API = function () { return window.stockspotSocial && window.stockspotSocial.budget; };
  var ST = { tab: "overview", tx: [], D: null, loaded: false, err: "", demo: false, month: "", q: "", fcat: "", pend: null, bank: null, busy: "" };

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
  var WAIT = [], LOADING = false;
  function ensure(cb) { if (ST.loaded) return cb(); WAIT.push(cb); if (!LOADING) load(); }
  function load() {
    LOADING = true;
    var A = API(); if (!A) { ST.err = "Please log in to use Budget Review."; ST.loaded = true; LOADING = false; paint(); WAIT.splice(0).forEach(function (f) { f(); }); return; }
    Promise.all([A.load().catch(function (e) { ST.err = tableMsg(e); return null; }), A.txList().catch(function (e) { ST.err = tableMsg(e); return []; })]).then(function (r) {
      ST.D = Object.assign(defaults(), r[0] || {}); ST.tx = r[1].map(function (t) { t.amt = +t.amt; return t; }); ST.loaded = true;
      var ms = months(); ST.month = ms[ms.length - 1] || ""; LOADING = false; paint(); bankStatus(); WAIT.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
    });
  }

  /* ---------- render (simple, one page) ---------- */
  var SKIP_CARD = { "Subscriptions": 1 };
  var TIPS = { "Food delivery": "Pick it up yourself or cook on weeknights. Delivery adds fees and tips.", "Coffee": "Brew at home most days; keep a café treat for Fridays.", "Dining out": "Plan 2 meals out a week instead of 5.", "Shopping": "Leave it in the cart for 48 hours. Most of it you won't miss.", "Rides & transit": "Walk or take transit for short trips.", "Betting & gaming": "That's money that could be compounding for you instead.", "Entertainment": "Hunt for free or cheaper nights out.", "Fees": "Turn on low-balance alerts and use your own bank's ATMs.", "Cash & ATM": "Pay by card for a month so you can see where it goes.", "Travel": "Book earlier, travel off-peak.", "Personal care": "Stretch the time between appointments a little.", "Giving": "Generous! Keep it if it matters to you.", "Other": "Tap “See all transactions” to sort these into the right type." };
  var MILES = [50, 100, 250, 500, 1000, 2000];
  function recentMonths() { return fullMonths().slice(-3); }
  function isTyp() { return !ST.view || ST.view === "typical"; }
  function bm() { return isTyp() ? recentMonths() : [ST.view]; }
  function avgOf(keys) {
    var n = keys.length || 1, o = { income: 0, spend: 0, need: 0, want: 0, save: 0, cats: {}, n: keys.length };
    keys.forEach(function (k) { var x = sumMonth(k); ["income", "spend", "need", "want", "save"].forEach(function (f) { o[f] += x[f] / n; }); Object.keys(x.cats).forEach(function (c) { o.cats[c] = (o.cats[c] || 0) + x.cats[c] / n; }); });
    return o;
  }
  function mLabel() { return isTyp() ? "a typical month" : mName(ST.view); }
  function monthBar() {
    var ms = months().slice(-12).reverse();
    return '<div class="bu-mbarwrap"><span>📅 Show me</span><div class="bu-mpills"><button type="button" data-act="view" data-v="typical" class="' + (isTyp() ? "on" : "") + '">✨ Typical month</button>' + ms.map(function (k) { return '<button type="button" data-act="view" data-v="' + k + '" class="' + (ST.view === k ? "on" : "") + '">' + mName(k, true) + '</button>'; }).join("") + '</div></div>';
  }
  function deck() {
    var rm = bm(), avg = avgOf(rm), n = Math.max(1, rm.length);
    return Object.keys(avg.cats).filter(function (c) { return CATS[c] && CATS[c][1] === "want" && !SKIP_CARD[c] && avg.cats[c] >= 5; })
      .sort(function (a, b) { return avg.cats[b] - avg.cats[a]; }).map(function (c) {
        var L = ST.tx.filter(function (t) { return t.cat === c && t.amt < 0 && rm.indexOf(ym(t.d)) > -1; }), by = {};
        L.forEach(function (t) { var k = mkey(t.descr); by[k] = (by[k] || 0) - t.amt; });
        return { key: "cat:" + c, cat: c, monthly: avg.cats[c], times: Math.round(L.length / n), top: Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 3).map(nice) };
      });
  }
  function subs() {
    var rec = {}; recurring().forEach(function (r) { rec[r.key] = r; });
    var last = ST.tx.reduce(function (a, t) { return t.d > a ? t.d : a; }, "0"), cut = new Date(Date.parse(last) - 75 * 864e5).toISOString().slice(0, 10), by = {}, mo = isTyp() ? null : ST.view;
    ST.tx.forEach(function (t) { if (t.cat !== "Subscriptions" || t.amt >= 0) return; var k = mkey(t.descr); (by[k] = by[k] || []).push(t); });
    return Object.keys(by).map(function (k) {
      var L = by[k].sort(function (a, b) { return a.d < b.d ? -1 : 1; }), lt = L[L.length - 1];
      if (mo) { var inM = L.filter(function (t) { return ym(t.d) === mo; }); if (!inM.length) return null; lt = inM[inM.length - 1]; } else if (lt.d < cut) return null;
      var r = rec[k]; return { key: "sub:" + k, name: nice(k), last: -lt.amt, lastDate: lt.d, monthly: r ? r.monthly : -lt.amt, n: L.length, up: r && r.up ? r.up : 0 };
    }).filter(Boolean).sort(function (a, b) { return b.monthly - a.monthly; });
  }
  function savings() {
    var dec = (ST.D && ST.D.decisions) || {}, s = 0;
    deck().forEach(function (c) { var d = dec[c.key]; if (d === "cut") s += c.monthly; else if (d === "half") s += c.monthly / 2; });
    subs().forEach(function (x) { if (dec[x.key] === "cut") s += x.monthly; });
    return s;
  }
  function mount(el) {
    host = el; css();
    el.innerHTML = '<div class="bu"><div class="bu-body"><p class="bu-note">Loading your budget…</p></div></div>';
    if (!ST.loaded) ensure(function () {}); else paint();
  }
  function paint() {
    if (!host || !ST.loaded) return;
    tpClose(); var b = host.querySelector(".bu-body"), has = ST.tx.length > 0;
    b.innerHTML = (ST.demo ? '<div class="bu-demo">🧪 You’re playing with <b>sample data</b>. Nothing is saved. <button type="button" class="bu-link" data-act="demo-off">Use my own data</button></div>' : '') +
      hero(has) + (has ? monthBar() + alertsView() + glance() + game() + subsView() + addsUp() : '') +
      '<div class="bu-more"><button type="button" class="bu-pill' + (ST.showAdd || !has ? " on" : "") + '" data-act="toggle-add">📥 Add or update transactions</button>' + (has ? '<button type="button" class="bu-pill' + (ST.showTx ? " on" : "") + '" data-act="toggle-tx">🧾 Sort transactions' + (needQueue().length ? ' <b class="bu-badge">' + needQueue().length + '</b>' : '') + '</button><button type="button" class="bu-pill" data-act="whatif">🔮 What If…</button>' : '') + '</div>' +
      (ST.showAdd || !has ? addPanel() : '') + (ST.showTx && has ? txPanel() : '');
    countUp();
  }
  function hero(has) {
    if (!has) return '<header class="bu-hero"><div class="bu-hl"><p class="bu-eye">Money · Budget Review</p><h1>How much could you <span>save?</span></h1><p class="bu-sub">Add your bank transactions, then swipe through your spending. Cut what you don’t need and watch your savings pile up.</p><div class="bu-row"><button class="bu-btn gold big" type="button" data-act="demo-on">🧪 Try it with sample data</button></div></div><div class="bu-jarwrap">' + jar(0) + '</div></header>' + (ST.err ? '<p class="bu-warn">' + esc(ST.err) + '</p>' : '');
    var s = savings(), extras = deck().reduce(function (a, c) { return a + c.monthly; }, 0) + subs().reduce(function (a, c) { return a + c.monthly; }, 0), f = extras ? Math.min(1, s / extras) : 0;
    var next = MILES.filter(function (m) { return m > s; })[0];
    return '<header class="bu-hero"><div class="bu-hl"><p class="bu-eye">💰 ' + (isTyp() ? 'You could save' : 'In ' + mName(ST.view) + ' you could have saved') + '</p><h1 class="bu-save"><b data-count="' + s.toFixed(2) + '">' + $m(ST.lastSave || 0, 0) + '</b><span>/ month</span></h1>' +
      '<p class="bu-sub">That’s <b>' + $m(s * 12, 0) + '</b> a year. Invested for 10 years at 7% a year (an assumption, not a promise), about <b>' + $m(fv(s, 10, 7), 0) + '</b>.</p>' +
      (next ? '<div class="bu-mile"><div class="bu-mbar"><i style="width:' + Math.min(100, s / next * 100) + '%"></i></div><small>' + (s ? $m(next - s, 0) + ' more to reach the <b>$' + next + '/mo club</b> 🏅' : 'Cut your first thing below to start saving 👇') + '</small></div>' : '<p class="bu-sub">🏆 You’re in the $2,000/mo club!</p>') +
      '</div><div class="bu-jarwrap">' + jar(f) + '<small>' + (extras ? Math.round(f * 100) + '% of your extras cut' : '') + '</small></div></header>';
  }
  function jar(f) {
    var h = 150 * f, y = 190 - h, coins = ""; for (var i = 0; i < Math.round(f * 14); i++) coins += '<circle cx="' + (60 + (i * 37) % 90) + '" cy="' + (186 - (i * 11) % Math.max(10, h - 6)) + '" r="9" fill="#facc15" stroke="#ca8a04" stroke-width="2"/>';
    return '<svg class="bu-jar" viewBox="0 0 220 210" aria-label="Savings jar ' + Math.round(f * 100) + '% full"><rect x="70" y="8" width="80" height="18" rx="6" fill="#a7f3d0"/><path d="M50 30h120c10 0 16 8 16 18v128c0 14-10 24-24 24H58c-14 0-24-10-24-24V48c0-10 6-18 16-18z" fill="#ffffff18" stroke="#a7f3d0" stroke-width="4"/>' +
      '<clipPath id="bujc"><path d="M52 34h116c8 0 12 6 12 14v128c0 11-8 19-19 19H59c-11 0-19-8-19-19V48c0-8 4-14 12-14z"/></clipPath><g clip-path="url(#bujc)"><rect class="bu-fill" x="30" y="' + y + '" width="160" height="' + (h + 10) + '" fill="#34d399"/>' + coins + '</g><text x="110" y="125" text-anchor="middle" font-size="44">' + (f >= 0.5 ? "🤑" : f > 0 ? "😊" : "🐷") + '</text></svg>';
  }
  function glance() {
    var a = avgOf(bm()), cats = Object.keys(a.cats).filter(function (c) { return CATS[c] && /need|want/.test(CATS[c][1]); }).sort(function (x, y) { return a.cats[y] - a.cats[x]; }), mx = a.cats[cats[0]] || 1;
    var tile = function (cls, ico, lab, v, sub) { return '<div class="bu-tile ' + cls + '"><i>' + ico + '</i><small>' + lab + '</small><b>' + $m(v, 0) + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; };
    var left = a.income - a.spend;
    return '<section class="bu-card"><h2>' + (isTyp() ? 'Your typical month 📅' : mName(ST.view) + ' 📅') + '</h2><p class="bu-note">' + (isTyp() ? 'Average of your last ' + recentMonths().length + ' month(s).' : 'Just this month.') + '</p><div class="bu-tiles">' +
      tile("in", "💵", "Coming in", a.income) + tile("need", "🏠", "Must-haves", a.need, "rent, bills, groceries…") + tile("want", "🎉", "Extras", a.want, "the fun stuff") + tile("sv", "📈", "Saved & invested", a.save) + tile(left >= 0 ? "pos" : "neg", left >= 0 ? "😎" : "😬", "Left over", left) +
      '</div><div class="bu-types">' + cats.slice(0, 12).map(function (c, i) { return '<div class="bu-type" style="--d:' + i * 50 + 'ms"><span>' + CATS[c][0] + '</span><b>' + esc(c) + '</b><div class="bu-tbar"><i style="width:' + (a.cats[c] / mx * 100) + '%;background:' + CATS[c][2] + '"></i></div><em>' + $m(a.cats[c], 0) + '</em><small>' + (CATS[c][1] === "need" ? "must-have" : "extra") + '</small></div>'; }).join("") + '</div></section>';
  }
  function game() {
    var D = deck(), dec = ST.D.decisions || {}, left = D.filter(function (c) { return !dec[c.key]; }), cur = left[0];
    var chips = D.filter(function (c) { return dec[c.key]; }).map(function (c) { var d = dec[c.key]; return '<button type="button" class="bu-chip ' + d + '" data-act="undo" data-key="' + esc(c.key) + '" title="Tap to undo">' + CATS[c.cat][0] + ' ' + esc(c.cat) + ' · ' + (d === "cut" ? "✂️ cut" : d === "half" ? "½ half" : "💚 keep") + '</button>'; }).join("");
    var body = cur ? '<div class="bu-deck">' + (left[2] ? '<div class="bu-ghost g2"></div>' : '') + (left[1] ? '<div class="bu-ghost g1"></div>' : '') +
      '<div class="bu-swcard" data-swipe="' + esc(cur.key) + '" tabindex="0" style="--c:' + CATS[cur.cat][2] + '"><span class="bu-stamp cut">CUT ✂️</span><span class="bu-stamp keep">KEEP 💚</span><div class="bu-swemo">' + CATS[cur.cat][0] + '</div><h3>' + esc(cur.cat) + '</h3><b class="bu-swamt">' + $m(cur.monthly, 0) + '<small>/month</small></b><p>' + (cur.times <= 1 ? "About once a month" : cur.times + " times a month") + ' · ' + $m(cur.monthly * 12, 0) + ' a year</p>' + (cur.top.length ? '<p class="bu-swtop">Mostly: ' + cur.top.map(esc).join(", ") + '</p>' : '') + '<p class="bu-swtip">💡 ' + esc(TIPS[cur.cat] || "Do you really need this every month?") + '</p></div></div>' +
      '<div class="bu-swbtns"><button type="button" class="cut" data-act="dec" data-key="' + esc(cur.key) + '" data-v="cut">✂️ Cut it<small>+' + $m(cur.monthly, 0) + '</small></button><button type="button" class="half" data-act="dec" data-key="' + esc(cur.key) + '" data-v="half">½ Cut in half<small>+' + $m(cur.monthly / 2, 0) + '</small></button><button type="button" class="keep" data-act="dec" data-key="' + esc(cur.key) + '" data-v="keep">💚 Keep it</button></div><p class="bu-note center">Swipe the card ← to cut or → to keep. Arrow keys work too.</p>'
      : '<div class="bu-done"><div>🎉</div><h3>All done!</h3><p>You went through all ' + D.length + ' types of extra spending.</p><button class="bu-btn" type="button" data-act="restart">🔁 Start over</button></div>';
    return '<section class="bu-card bu-game"><div class="bu-row between"><div><h2>Cut it or keep it? ✂️💚</h2><p class="bu-note">Your extras, biggest first. ' + (D.length - left.length) + ' of ' + D.length + ' done.</p></div><div class="bu-prog"><i style="width:' + (D.length ? (D.length - left.length) / D.length * 100 : 0) + '%"></i></div></div>' + body + (chips ? '<div class="bu-chips">' + chips + '</div>' : '') + '</section>';
  }
  function subsView() {
    var L = subs(), dec = ST.D.decisions || {}, tot = L.reduce(function (a, s) { return a + s.monthly; }, 0), off = L.filter(function (s) { return dec[s.key] === "cut"; }).reduce(function (a, s) { return a + s.monthly; }, 0);
    return '<section class="bu-card"><div class="bu-row between"><div><h2>Your subscriptions 🔁</h2><p class="bu-note">' + L.length + ' subscriptions · ' + $m(tot) + ' a month · ' + $m(tot * 12, 0) + ' a year. Flip the switch off on anything you’d cancel.</p></div>' + (off ? '<div class="bu-subsave">+' + $m(off) + '/mo saved</div>' : '') + '</div>' +
      (L.length ? '<div class="bu-subs">' + L.map(function (s, i) { var on = dec[s.key] !== "cut"; return '<label class="bu-subrow' + (on ? "" : " off") + '" style="--d:' + i * 40 + 'ms"><span class="bu-logo">' + esc(s.name.charAt(0)) + '</span><span class="bu-sname"><b>' + esc(s.name) + '</b><small>' + $m(s.last) + (s.monthly > s.last * 1.5 ? " each time" : " a month") + ' · last ' + new Date(s.lastDate + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) + (s.up ? ' · ⬆️ was ' + $m(s.up) : '') + '</small></span><em>' + (on ? $m(s.monthly) + '/mo' : '+' + $m(s.monthly) + ' saved') + '</em><input type="checkbox" data-sub="' + esc(s.key) + '"' + (on ? " checked" : "") + '><span class="bu-switch"></span></label>'; }).join("") + '</div>' : '<p class="bu-ok">No subscriptions found. Nice and lean! (If one is missing, open “See all transactions” and set its type to Subscriptions.)</p>') + '</section>';
  }
  function addsUp() {
    var s = savings(), a = avgOf(bm()), day = a.income / 21.7;
    var comp = [];
    if (s && a.cats["Housing"]) comp.push(["🏠", (s * 12 / a.cats["Housing"]).toFixed(1) + " months of rent a year"]);
    if (s && a.cats["Groceries"]) comp.push(["🛒", (s * 12 / a.cats["Groceries"]).toFixed(1) + " months of groceries a year"]);
    if (s && day) comp.push(["💼", (s * 12 / day).toFixed(1) + " days of work you get back each year"]);
    var t = function (lab, v, sub) { return '<div class="bu-up"><small>' + lab + '</small><b>' + $m(v, 0) + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; };
    return '<section class="bu-card bu-adds"><h2>What it adds up to 🚀</h2>' + (s ? '<div class="bu-ups">' + t("Every month", s) + t("Every year", s * 12) + t("5 years, invested", fv(s, 5, 7), "you put in " + $m(s * 60, 0)) + t("10 years, invested", fv(s, 10, 7), "you put in " + $m(s * 120, 0)) + t("30 years, invested", fv(s, 30, 7), "you put in " + $m(s * 360, 0)) + '</div>' + (comp.length ? '<div class="bu-comps">' + comp.map(function (c) { return '<span><i>' + c[0] + '</i>' + c[1] + '</span>'; }).join("") + '</div>' : '') + '<p class="bu-note">“Invested” assumes 7% a year. Real markets go up and down; this is for planning, not financial advice.</p>'
      : '<p class="bu-lead">Cut or switch off something above and watch this fill up. 👆</p>') + '</section>';
  }
  function stores() {
    var by = {};
    var mo = isTyp() ? null : ST.view; ST.tx.forEach(function (t) { if (mo && ym(t.d) !== mo) return; var k = mkey(t.descr); var o = by[k] = by[k] || { key: k, n: 0, tot: 0, cats: {}, ex: t.descr }; o.n++; o.tot += t.amt; o.cats[t.cat] = (o.cats[t.cat] || 0) + 1; });
    return Object.keys(by).map(function (k) { var o = by[k], cs = Object.keys(o.cats).sort(function (a, b) { return o.cats[b] - o.cats[a]; }); o.cat = cs[0]; o.mixed = cs.length > 1; o.set = !!((ST.D.rules || {})[k]); return o; });
  }
  /* alerts: things to look into */
  function alerts() {
    var dis = (ST.D && ST.D.dismissed) || {}, out = [], last = ST.tx.reduce(function (a, t) { return t.d > a ? t.d : a; }, "0");
    var from = isTyp() ? new Date(Date.parse(last) - 90 * 864e5).toISOString().slice(0, 10) : ST.view + "-01", to = isTyp() ? "9999" : ST.view + "-31";
    var inW = function (t) { return t.d >= from && t.d <= to; };
    var outs = ST.tx.filter(function (t) { return t.amt < 0 && CATS[t.cat] && CATS[t.cat][1] !== "skip" && CATS[t.cat][1] !== "save"; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    var seen = {};
    outs.forEach(function (t) { var k = mkey(t.descr) + "|" + t.amt.toFixed(2), p = seen[k];
      if (p && p.acct === t.acct && (Date.parse(t.d) - Date.parse(p.d)) / 864e5 <= 3 && -t.amt >= 5 && inW(t)) out.push({ id: "dup:" + t.id, ico: "👯", kind: "Possible duplicate", store: mkey(t.descr), title: nice(mkey(t.descr)) + " charged " + $m(-t.amt) + " twice", detail: "On " + fmtD(p.d) + " and " + fmtD(t.d) + ". If you only bought it once, call the store or dispute it in the Bank of America app.", amt: -t.amt });
      seen[k] = t; });
    var first = {}, cnt = {}; ST.tx.forEach(function (t) { if (t.cat !== "Subscriptions" || t.amt >= 0) return; var k = mkey(t.descr); if (!first[k] || t.d < first[k].d) first[k] = t; cnt[k] = (cnt[k] || 0) + 1; });
    var newCut = new Date(Date.parse(last) - 40 * 864e5).toISOString().slice(0, 10), dataStart = ST.tx.reduce(function (a, t) { return t.d < a ? t.d : a; }, "9999");
    Object.keys(first).forEach(function (k) { var t = first[k]; if (t.d >= newCut && t.d > dataStart && inW(t) && (Date.parse(t.d) - Date.parse(dataStart)) / 864e5 > 35) out.push({ id: "new:" + k, ico: "🆕", kind: "New subscription", store: k, title: nice(k) + " started charging you", detail: "First charge " + $m(-t.amt) + " on " + fmtD(t.d) + ". Did you mean to sign up?", amt: -t.amt }); });
    outs.filter(function (t) { return t.cat === "Fees" && inW(t); }).forEach(function (t) { out.push({ id: "fee:" + t.id, ico: "🚩", kind: "Bank fee", store: mkey(t.descr), title: $m(-t.amt) + " fee: " + nice(mkey(t.descr)), detail: fmtD(t.d) + ". Ask the bank to refund it, and turn on low-balance alerts.", amt: -t.amt }); });
    var by = {}; outs.forEach(function (t) { var k = mkey(t.descr); (by[k] = by[k] || []).push(-t.amt); });
    outs.forEach(function (t) { var L = (by[mkey(t.descr)] || []).slice().sort(function (a, b) { return a - b; }); if (L.length < 3 || !inW(t)) return; var med = L[Math.floor(L.length / 2)];
      if (-t.amt >= 30 && -t.amt > med * 2.5) out.push({ id: "big:" + t.id, ico: "💥", kind: "Bigger than usual", store: mkey(t.descr), title: $m(-t.amt) + " at " + nice(mkey(t.descr)), detail: "You usually spend about " + $m(med) + " there. " + fmtD(t.d) + ".", amt: -t.amt }); });
    return out.filter(function (a) { return !dis[a.id]; }).sort(function (a, b) { var o = { "Possible duplicate": 0, "New subscription": 1, "Bigger than usual": 2, "Bank fee": 3 }; return o[a.kind] - o[b.kind]; });
  }
  function fmtD(d) { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  function alertsView() {
    var A = alerts(); if (!A.length) return '<div class="bu-allgood">✅ Nothing weird found ' + (isTyp() ? 'in the last 90 days' : 'in ' + mName(ST.view)) + '. No duplicates, new subscriptions, fees or odd charges.</div>';
    var open = ST.alertsOpen !== false, show = open ? A : [];
    return '<section class="bu-card bu-alerts"><button type="button" class="bu-ahead" data-act="alerts"><span class="bu-bell">🔔<b>' + A.length + '</b></span><span><b>' + A.length + ' thing' + (A.length > 1 ? "s" : "") + ' to look into</b><small>' + Array.from(new Set(A.map(function (a) { return a.kind; }))).join(" · ") + '</small></span><i>' + (open ? "▲" : "▼") + '</i></button>' +
      (open ? '<div class="bu-alist">' + show.map(function (a) { return '<div class="bu-alert"><i>' + a.ico + '</i><div><small>' + esc(a.kind) + '</small><b>' + esc(a.title) + '</b><p>' + esc(a.detail) + '</p></div><div class="bu-abtns"><button type="button" class="bu-btn ghost" data-act="aview" data-store="' + esc(a.store) + '">🔎 See it</button><button type="button" class="bu-btn" data-act="adismiss" data-id="' + esc(a.id) + '">✓ Looks fine</button></div></div>'; }).join("") + '</div>' : '') + '</section>';
  }
  /* quick sort: one purchase at a time */
  function needQueue() {
    var R = (ST.D && ST.D.rules) || {}, ok = (ST.D && ST.D.ok) || {}, seen = {}, mo = isTyp() ? null : ST.view;
    return ST.tx.filter(function (t) { if (mo && ym(t.d) !== mo) return false; var k = mkey(t.descr); if (R[k] || ok[t.id]) return false; return true; })
      .sort(function (a, b) { var ua = a.cat === "Other" ? 0 : 1, ub = b.cat === "Other" ? 0 : 1; return (ua - ub) || (a.d < b.d ? 1 : -1); })
      .filter(function (t) { if (ST.qsAll === false) return true; var k = mkey(t.descr); if (seen[k]) return false; seen[k] = 1; return true; });
  }
  function guesses(t) {
    var cnt = {}; ST.tx.forEach(function (x) { if ((x.amt > 0) === (t.amt > 0)) cnt[x.cat] = (cnt[x.cat] || 0) + 1; });
    var base = t.amt > 0 ? ["Income", "Refund", "Transfer", "Savings", "Investing", "Other"] : ["Shopping", "Dining out", "Groceries", "Subscriptions", "Transfer", "Other"];
    var L = [t.cat].concat(Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }), base).filter(function (c, i, arr) { return CATS[c] && arr.indexOf(c) === i; });
    return L.slice(0, 6);
  }
  function quickSort() {
    var Q = needQueue(), t = Q[0];
    if (!t) return '<div class="bu-qdone"><div>🎉</div><h3>Everything’s sorted!</h3><p>' + (isTyp() ? 'Every store has a type you picked.' : 'Everything in ' + mName(ST.view) + ' is sorted.') + ' New uploads will use your choices automatically.</p></div>';
    var k = mkey(t.descr), same = ST.tx.filter(function (x) { return mkey(x.descr) === k; }).length, G = guesses(t);
    return '<div class="bu-qs"><div class="bu-qtop"><b>' + Q.length + '</b> ' + (ST.qsAll === false ? 'purchases' : 'stores') + ' left to check' + '<div class="bu-prog"><i style="width:' + Math.max(4, 100 - Q.length / Math.max(Q.length, ST.qsStart || Q.length) * 100) + '%"></i></div></div>' +
      '<div class="bu-qcard" data-qid="' + esc(t.id) + '"><div class="bu-qmeta"><span>' + fmtD(t.d) + '</span><span>' + esc(t.acct || "") + '</span><b class="' + (t.amt > 0 ? "bu-g" : "") + '">' + $m(t.amt) + '</b></div><h3>' + esc(nice(k)) + '</h3><p class="bu-qdesc">' + esc(t.descr) + '</p>' +
      '<p class="bu-qguess">Our guess: <b>' + CATS[t.cat][0] + ' ' + esc(t.cat) + '</b>. Is that right?</p>' +
      '<div class="bu-qbtns">' + G.map(function (c, i) { return '<button type="button" data-act="qpick" data-cat="' + esc(c) + '" class="' + (c === t.cat ? "guess" : "") + '" style="--c:' + CATS[c][2] + '"><kbd>' + (i + 1) + '</kbd><span>' + CATS[c][0] + '</span>' + esc(c) + (c === t.cat ? '<small>✓ looks right</small>' : '') + '</button>'; }).join("") + '</div>' +
      '<div class="bu-qsearch"><input class="bu-in" data-qsearch placeholder="🔎 Something else? Type it: gym, rent, uber…  (press / to jump here)" autocomplete="off"><div class="bu-qres"></div></div>' +
      '<div class="bu-row between"><label class="bu-chk"><input type="checkbox" data-qsall' + (ST.qsAll === false ? "" : " checked") + '> Do the same for all ' + same + ' from ' + esc(nice(k)) + '</label><button type="button" class="bu-btn ghost" data-act="qskip">Skip →</button></div></div>' +
      '<p class="bu-note center">Tip: press <kbd>1</kbd>–<kbd>6</kbd> to pick, <kbd>/</kbd> to search, <kbd>→</kbd> to skip.</p></div>';
  }
  function qPick(cat) {
    var t = needQueue()[0]; if (!t) return;
    var card = host.querySelector(".bu-qcard"); if (card) card.classList.add("out");
    setTimeout(function () {
      if (ST.qsAll === false) { ST.D.ok = ST.D.ok || {}; ST.D.ok[t.id] = 1; setCat(t.id, cat, false); saveD(); }
      else setStoreCat(mkey(t.descr), cat);
    }, 180);
  }
  function tpBtn(kind, id, cat) { var c = CATS[cat] ? cat : "Other"; return '<button type="button" class="bu-tp" data-tp="' + kind + '|' + esc(id) + '" data-cur="' + esc(c) + '" style="--c:' + CATS[c][2] + '"><span>' + CATS[c][0] + ' ' + esc(c) + '</span><i>▾</i></button>'; }
  function txPanel() {
    var mode = ST.txMode || "quick", q = ST.q.toLowerCase(), byStore = mode === "store";
    var seg = '<div class="bu-seg2"><button type="button" data-act="txmode" data-v="quick" class="' + (mode === "quick" ? "on" : "") + '">⚡ Quick sort</button><button type="button" data-act="txmode" data-v="store" class="' + (byStore ? "on" : "") + '">🏪 By store</button><button type="button" data-act="txmode" data-v="all" class="' + (mode === "all" ? "on" : "") + '">🧾 Every purchase</button></div>';
    if (mode === "quick") { if (!ST.qsStart) ST.qsStart = needQueue().length; return '<section class="bu-card"><div class="bu-row between"><div><h2>Sort your spending 🧾</h2><p class="bu-note">One at a time. Tap the right type and the next one pops up.</p></div>' + seg + '</div>' + quickSort() + '</section>'; }
    var mo = isTyp() ? null : ST.view;
    var head = '<section class="bu-card"><div class="bu-row between"><div><h2>Sort your spending 🧾</h2><p class="bu-note">' + (byStore ? 'Pick a type for a store once and every purchase from it is fixed, now and in future uploads. Tip: click a type, then just start typing (“gym”, “food”, “uber”…) and press Enter.' : 'Changing one here fixes just that purchase. Use “By store” to fix them all at once.') + '</p></div>' + seg + '</div>' +
      '<input class="bu-in" data-q placeholder="🔎 Search: Amazon, Uber, rent…" value="' + esc(ST.q) + '" style="width:100%;margin:6px 0 10px">';
    if (byStore) {
      var L = stores().filter(function (o) { return !q || (nice(o.key) + " " + o.ex + " " + o.cat).toLowerCase().indexOf(q) > -1; })
        .sort(function (a, b) { var ua = a.cat === "Other" ? 0 : 1, ub = b.cat === "Other" ? 0 : 1; return (ua - ub) || (b.n - a.n); });
      return head + '<p class="bu-note">' + L.length + ' stores · ones we couldn’t sort (📦 Other) are at the top.</p><div class="bu-stores">' + L.slice(0, 300).map(function (o) {
        return '<div class="bu-store' + (o.cat === "Other" ? " unsure" : "") + '"><div class="bu-sinfo"><b>' + esc(nice(o.key)) + (o.set ? ' <span class="bu-lock" title="You picked this">✓</span>' : '') + '</b><small>' + o.n + ' purchase' + (o.n > 1 ? "s" : "") + ' · ' + $m(Math.abs(o.tot), 0) + (o.mixed ? ' · mixed types' : '') + '</small><small class="bu-ex">' + esc(o.ex) + '</small></div>' + tpBtn("store", o.key, o.cat) + '</div>'; }).join("") + '</div></section>';
    }
    var T = ST.tx.filter(function (t) { return (!mo || ym(t.d) === mo) && (!q || (t.descr + " " + t.cat).toLowerCase().indexOf(q) > -1); });
    return head + '<p class="bu-note">' + T.length + ' purchases.</p><div class="bu-tw"><table class="bu-t"><thead><tr><th>Date</th><th>Description</th><th>Type</th><th class="r">Amount</th></tr></thead><tbody>' +
      T.slice(0, 400).map(function (t) { return '<tr><td>' + t.d.slice(5) + '</td><td class="bu-desc">' + esc(t.descr) + '</td><td>' + tpBtn("tx", t.id, t.cat) + '</td><td class="r ' + (t.amt > 0 ? "bu-g" : "") + '">' + $m(t.amt) + '</td></tr>'; }).join("") + '</tbody></table></div></section>';
  }
  /* type picker: click, type to jump, Enter to pick */
  var SYN = { "Income": "pay paycheck salary deposit wages", "Refund": "return credit back", "Housing": "rent mortgage home apartment hoa landlord", "Utilities": "electric water power energy gas heat bill sewer trash", "Phone & internet": "cell mobile wifi cable internet phone tv",
    "Groceries": "food grocery supermarket market costco", "Gas & auto": "car fuel gasoline repair oil auto vehicle", "Insurance": "car home life renters", "Health & fitness": "gym doctor medical pharmacy dentist workout fitness", "Education & loans": "school student loan tuition class",
    "Taxes": "irs tax", "Dining out": "restaurant food eat lunch dinner bar drinks", "Food delivery": "doordash ubereats takeout grubhub food", "Coffee": "cafe starbucks dunkin", "Shopping": "amazon store clothes target stuff walmart",
    "Subscriptions": "streaming netflix membership app monthly", "Entertainment": "movies fun concert tickets games events", "Travel": "flight hotel airbnb trip vacation airline", "Rides & transit": "uber lyft taxi train subway bus parking toll",
    "Betting & gaming": "bets casino sportsbook gambling lottery draftkings fanduel", "Personal care": "hair salon barber nails beauty", "Giving": "gift donation charity church", "Cash & ATM": "cash atm withdrawal",
    "Fees": "fee charge overdraft interest penalty", "Other": "misc unknown", "Investing": "stocks brokerage roth ira fidelity invest", "Savings": "save savings", "Transfer": "zelle venmo move transfer paypal", "Card payment": "credit card payment bill" };
  function tpMatch(q) {
    q = q.trim().toLowerCase(); if (!q) return CAT_LIST.slice();
    return CAT_LIST.map(function (c) { var n = c.toLowerCase(), s = (SYN[c] || "").split(" "), sc = 0;
      if (n.indexOf(q) === 0) sc = 100; else if (n.split(/[\s&]+/).some(function (w) { return w.indexOf(q) === 0; })) sc = 80; else if (n.indexOf(q) > -1) sc = 60; else if (s.indexOf(q) > -1) sc = 50; else if (s.some(function (w) { return w.indexOf(q) === 0; })) sc = 40; else if (s.some(function (w) { return w.indexOf(q) > -1; })) sc = 20;
      return [c, sc]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return x[0]; });
  }
  var TP = null;
  function tpClose() { if (TP && TP.el) TP.el.remove(); TP = null; }
  function tpOpen(btn) {
    tpClose();
    var r = btn.getBoundingClientRect(), el = document.createElement("div"); el.className = "bu-tpop";
    el.innerHTML = '<input class="bu-in" placeholder="Type to find… (gym, food, uber)" autocomplete="off"><div class="bu-tlist"></div><small>↑ ↓ to move · Enter to pick · Esc to close</small>';
    document.body.appendChild(el);
    var top = r.bottom + window.scrollY + 6, left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - 300);
    el.style.top = top + "px"; el.style.left = Math.max(8, left) + "px";
    TP = { el: el, btn: btn, idx: 0, list: [] };
    var inp = el.querySelector("input"); inp.focus();
    tpList("");
    inp.addEventListener("input", function () { TP.idx = 0; tpList(inp.value); });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); TP.idx = Math.min(TP.list.length - 1, TP.idx + 1); tpList(inp.value, true); }
      else if (e.key === "ArrowUp") { e.preventDefault(); TP.idx = Math.max(0, TP.idx - 1); tpList(inp.value, true); }
      else if (e.key === "Enter") { e.preventDefault(); if (TP.list[TP.idx]) tpPick(TP.list[TP.idx]); }
      else if (e.key === "Escape" || e.key === "Tab") { tpClose(); }
    });
  }
  function tpList(q, keep) {
    var cur = TP.btn.dataset.cur; TP.list = tpMatch(q); if (!keep && !q) TP.idx = Math.max(0, TP.list.indexOf(cur));
    var box = TP.el.querySelector(".bu-tlist");
    box.innerHTML = TP.list.length ? TP.list.map(function (c, i) { return '<button type="button" data-tpick="' + esc(c) + '" class="' + (i === TP.idx ? "hi " : "") + (c === cur ? "cur" : "") + '"><span>' + CATS[c][0] + '</span>' + esc(c) + '<em>' + (CATS[c][1] === "need" ? "must-have" : CATS[c][1] === "want" ? "extra" : CATS[c][1] === "save" ? "saving" : CATS[c][1] === "skip" ? "not spending" : "money in") + '</em></button>'; }).join("") : '<p class="bu-note">No match. Try another word.</p>';
    var hi = box.querySelector(".hi"); if (hi) hi.scrollIntoView({ block: "nearest" });
  }
  function tpPick(cat) {
    var p = TP.btn.dataset.tp.split("|"), kind = p[0], id = p.slice(1).join("|"); tpClose();
    if (kind === "store") setStoreCat(id, cat); else setCat(id, cat, false);
  }
  document.addEventListener("click", function (e) {
    var pk = e.target.closest && e.target.closest("[data-tpick]"); if (pk && TP) { tpPick(pk.dataset.tpick); return; }
    if (TP && !e.target.closest(".bu-tpop")) { var same = e.target.closest("[data-tp]") === TP.btn; tpClose(); if (same) return; }
    var b = e.target.closest && e.target.closest("[data-tp]"); if (b && host && host.contains(b)) tpOpen(b);
  });
  window.addEventListener("resize", tpClose);
  function addPanel() {
    var pend = ST.pend;
    return '<div class="bu-grid2"><section class="bu-card"><h2>📄 Upload your bank file</h2><p class="bu-note">Bank of America checking, savings or credit card (most other banks work too). Duplicates are skipped.</p>' +
      '<label class="bu-drop" data-drop><input type="file" accept=".csv,text/csv" multiple data-file hidden><i>⬆️</i><b>Drag your .csv file here</b><span>or click to choose it</span></label>' +
      (pend ? '<div class="bu-pend">' + pend.files.map(function (p, i) { return '<div class="bu-pf"><b>📄 ' + esc(p.name) + '</b>' + (p.error ? '<p class="bu-warn">' + esc(p.error) + '</p>' : '<p>' + p.rows.length + ' transactions · ' + p.rows[p.rows.length - 1].d + ' → ' + p.rows[0].d + ' · <b>' + p.fresh + ' new</b></p><div class="bu-row"><label>Account <input class="bu-in" data-pacct="' + i + '" value="' + esc(p.acct) + '" maxlength="30"></label><label class="bu-chk"><input type="checkbox" data-pflip="' + i + '"' + (p.flip ? " checked" : "") + '> Purchases show as positive (flip)</label></div>') + '</div>'; }).join("") + '<div class="bu-row"><button class="bu-btn big" type="button" data-act="import">✅ Add to my budget</button><button class="bu-btn ghost" type="button" data-act="pcancel">Cancel</button></div></div>' : '') +
      (ST.busy ? '<p class="bu-note">' + esc(ST.busy) + '</p>' : '') +
      '<details class="bu-how"><summary>How to download it from Bank of America (2 minutes)</summary><ol>' +
      '<li>Go to <a href="https://www.bankofamerica.com" target="_blank" rel="noopener">bankofamerica.com</a> and sign in.</li><li>Click your <b>checking</b> account (do your <b>credit card</b> too).</li><li>Above the transactions, click <b>Download</b>.</li><li><b>Transaction period</b>: the last 3–6 months.</li><li><b>File type</b>: <b>Microsoft Excel Format</b>.</li><li>Click <b>Download transactions</b>. It goes to your Downloads folder.</li><li>Drag that file into the box above.</li></ol></details>' +
      (ST.tx.length && !ST.demo ? '<p class="bu-note">' + ST.tx.length + ' transactions saved privately. <button type="button" class="bu-link danger" data-act="wipe">Delete all my budget data</button></p>' : '') + '</section>' +
      '<section class="bu-card"><h2>🔗 Link your bank (live)</h2>' + bankCard(ST.bank) + '</section></div>';
  }
  function bankCard(b) {
    if (ST.demo) return '<p class="bu-note">Use your own data to link a bank.</p>';
    if (!b) return '<p class="bu-note">Checking…</p>';
    if (b.error) return '<p class="bu-warn">' + esc(b.error) + '</p>';
    if (!b.configured) return '<p class="bu-note">Live linking pulls new transactions straight from Bank of America. It isn’t turned on yet (the site needs Plaid keys). The file upload does the same job.</p>';
    if (!b.connected) return '<p class="bu-note">Sign in on Bank of America’s own secure screen. This site never sees your password.</p><button class="bu-btn big" type="button" data-act="plaid">🏦 Connect Bank of America</button>' + (b.env === "sandbox" ? '<p class="bu-note">Test mode: use user_good / pass_good.</p>' : '');
    return '<p class="bu-ok">✅ Connected to <b>' + esc(b.bank || "your bank") + '</b>' + (b.synced ? ' · synced ' + new Date(b.synced).toLocaleString() : '') + '</p><div class="bu-row"><button class="bu-btn" type="button" data-act="sync">🔄 Sync now</button><button class="bu-btn ghost" type="button" data-act="unlink">Disconnect</button></div>';
  }
  function countUp() {
    var el = host.querySelector("[data-count]"); if (!el) return;
    var to = +el.dataset.count, from = ST.lastSave || 0, t0 = performance.now();
    if (Math.abs(to - from) < 0.5) { el.textContent = $m(to, 0); ST.lastSave = to; return; }
    (function step(now) { var f = Math.min(1, (now - t0) / 700), e = 1 - Math.pow(1 - f, 3); el.textContent = $m(from + (to - from) * e, 0); if (f < 1) requestAnimationFrame(step); })(t0);
    MILES.forEach(function (m) { if (from < m && to >= m && ST.lastSave != null) { confetti(); toast("🏅 Welcome to the $" + m + "/mo club!"); } });
    ST.lastSave = to;
  }
  function confetti() {
    var c = ["#16a34a", "#f59e0b", "#2563eb", "#ec4899", "#a855f7", "#14b8a6"], w = document.createElement("div"); w.className = "bu-conf";
    for (var i = 0; i < 70; i++) { var s = document.createElement("i"); s.style.left = Math.random() * 100 + "%"; s.style.background = c[i % c.length]; s.style.animationDelay = Math.random() * .5 + "s"; w.appendChild(s); }
    document.body.appendChild(w); setTimeout(function () { w.remove(); }, 2600);
  }
  function decide(key, v, dir) {
    var card = host.querySelector('[data-swipe="' + key + '"]');
    var go = function () { ST.D.decisions = ST.D.decisions || {}; ST.D.decisions[key] = v; saveD(); if (v !== "keep") toast(v === "cut" ? "✂️ Cut! More money for you" : "½ Halved. Nice balance"); paint(); };
    if (card) { card.classList.add(dir || (v === "keep" ? "fly-r" : "fly-l")); setTimeout(go, 260); } else go();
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
      ST.pend = null; ST.busy = ""; ST.err = ""; ST.month = months().slice(-1)[0]; ST.showAdd = false; toast("✅ Added " + added + " new transactions"); paint();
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
  function setStoreCat(k, cat) {
    ST.D.rules = ST.D.rules || {}; ST.D.rules[k] = cat; saveD();
    var targets = ST.tx.filter(function (x) { return mkey(x.descr) === k; });
    targets.forEach(function (x) { x.cat = cat; });
    if (!ST.demo && targets.length) API().txUpsert(targets.map(function (x) { return { id: x.id, d: x.d, descr: x.descr, amt: x.amt, cat: x.cat, acct: x.acct || null, src: x.src || null, note: x.note || null }; })).catch(function (e) { toast(tableMsg(e)); });
    toast(CATS[cat][0] + " " + nice(k) + " → " + cat + (targets.length > 1 ? " (all " + targets.length + ")" : "")); paint();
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
    if (!host || !host.contains(e.target)) return; var t = e.target, el = t.closest("[data-act]"); if (!el) return;
    var a = el.dataset.act;
    if (a === "dec") return decide(el.dataset.key, el.dataset.v);
    if (a === "undo") { delete ST.D.decisions[el.dataset.key]; saveD(); return paint(); }
    if (a === "restart") { Object.keys(ST.D.decisions || {}).forEach(function (k) { if (k.indexOf("cat:") === 0) delete ST.D.decisions[k]; }); saveD(); return paint(); }
    if (a === "toggle-add") { ST.showAdd = !ST.showAdd; if (ST.showAdd && !ST.bank) bankStatus(); paint(); if (ST.showAdd) { var p = host.querySelector(".bu-drop"); if (p) p.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
    if (a === "toggle-tx") { ST.showTx = !ST.showTx; paint(); if (ST.showTx) { var q = host.querySelector("[data-q]"); if (q) q.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
    if (a === "whatif") { var w = document.getElementById("navwhatif"); if (w) w.click(); return; }
    if (a === "demo-on") { ST.real = { tx: ST.tx, D: ST.D }; ST.demo = true; ST.D = defaults(); ST.tx = demoData(); ST.lastSave = 0; ST.showAdd = false; toast("🧪 Sample data loaded. Start swiping!"); return paint(); }
    if (a === "demo-off") { ST.demo = false; if (ST.real) { ST.tx = ST.real.tx; ST.D = ST.real.D; } ST.lastSave = 0; if (!ST.tx.length) ST.showAdd = true; return paint(); }
    if (a === "txmode") { ST.txMode = el.dataset.v; ST.qsStart = 0; return paint(); }
    if (a === "view") { ST.view = el.dataset.v; ST.qsStart = 0; ST.lastSave = null; return paint(); }
    if (a === "alerts") { ST.alertsOpen = ST.alertsOpen === false; return paint(); }
    if (a === "adismiss") { ST.D.dismissed = ST.D.dismissed || {}; ST.D.dismissed[el.dataset.id] = 1; saveD(); toast("👍 Marked as fine"); return paint(); }
    if (a === "aview") { ST.showTx = true; ST.txMode = "all"; ST.q = nice(el.dataset.store).split(" ")[0]; paint(); var tb = host.querySelector(".bu-t"); if (tb) tb.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (a === "qpick") return qPick(el.dataset.cat);
    if (a === "qskip") { var t0 = needQueue()[0]; if (t0) { ST.D.ok = ST.D.ok || {}; if (ST.qsAll === false) ST.D.ok[t0.id] = 1; else ST.tx.forEach(function (x) { if (mkey(x.descr) === mkey(t0.descr)) ST.D.ok[x.id] = 1; }); saveD(); } return paint(); }
    if (a === "always") { var k = ST.ask; ST.ask = null; if (k) setCat(k.id, k.cat, true); return; }
    if (a === "askno") { ST.ask = null; return paint(); }
    if (a === "import") return doImport();
    if (a === "pcancel") { ST.pend = null; return paint(); }
    if (a === "plaid") return connect();
    if (a === "sync") return sync();
    if (a === "unlink") { if (!window.confirm("Disconnect your bank? Transactions already added stay here.")) return; API().bank("disconnect", {}).then(function (j) { ST.bank = j; toast("Disconnected"); paint(); }); return; }
    if (a === "wipe") { if (!window.confirm("Delete ALL your budget transactions and choices? This can't be undone.")) return; var ids = ST.tx.map(function (x) { return x.id; }); API().txDelete(ids).then(function () { ST.tx = []; ST.D = defaults(); ST.lastSave = 0; return API().save(ST.D); }).then(function () { toast("🗑️ All budget data deleted"); paint(); }).catch(function (x) { toast(tableMsg(x)); }); return; }
  });
  document.addEventListener("change", function (e) {
    if (!host || !host.contains(e.target)) return; var t = e.target;
    if (t.hasAttribute("data-file")) return handleFiles(t.files);
    if (t.hasAttribute("data-qsall")) { ST.qsAll = t.checked; ST.qsStart = 0; return paint(); }
    if (t.dataset.sub) { ST.D.decisions = ST.D.decisions || {}; if (t.checked) delete ST.D.decisions[t.dataset.sub]; else { ST.D.decisions[t.dataset.sub] = "cut"; toast("🔕 Cancelled! That's money back every month"); } saveD(); return paint(); }
    if (t.dataset.tcat) { var cat = t.value.replace(/^\S+\s/, ""); ST.ask = { id: t.dataset.tcat, cat: cat }; return setCat(t.dataset.tcat, cat, false); }
    if (t.dataset.pflip != null) { ST.pend.files[+t.dataset.pflip].flip = t.checked; reprep(+t.dataset.pflip); return paint(); }
    if (t.dataset.pacct != null) { var f = ST.pend.files[+t.dataset.pacct]; f.acct = t.value.trim().slice(0, 30) || "Checking"; reprep(+t.dataset.pacct); return paint(); }
  });
  document.addEventListener("input", function (e) {
    if (!host || !e.target.hasAttribute || !e.target.hasAttribute("data-qsearch")) return;
    var L = tpMatch(e.target.value).slice(0, 6), box = host.querySelector(".bu-qres");
    box.innerHTML = e.target.value.trim() ? (L.length ? L.map(function (c, i) { return '<button type="button" data-act="qpick" data-cat="' + esc(c) + '" class="' + (i === 0 ? "hi" : "") + '">' + CATS[c][0] + ' ' + esc(c) + (i === 0 ? ' <small>↵ Enter</small>' : '') + '</button>'; }).join("") : '<p class="bu-note">No match. Try another word.</p>') : "";
  });
  document.addEventListener("keydown", function (e) {
    if (!host || host.hidden || !host.querySelector(".bu-qcard")) return;
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute("data-qsearch")) { if (e.key === "Enter") { e.preventDefault(); var L = tpMatch(t.value); if (t.value.trim() && L[0]) qPick(L[0]); } else if (e.key === "Escape") { t.value = ""; host.querySelector(".bu-qres").innerHTML = ""; t.blur(); } return; }
    if (/INPUT|SELECT|TEXTAREA/.test(t.tagName || "") || TP) return;
    if (e.key === "/") { e.preventDefault(); var i = host.querySelector("[data-qsearch]"); if (i) i.focus(); return; }
    if (/^[1-6]$/.test(e.key)) { var bt = host.querySelectorAll('.bu-qbtns [data-act="qpick"]')[+e.key - 1]; if (bt) { e.preventDefault(); bt.classList.add("press"); qPick(bt.dataset.cat); } return; }
    var qc = host.querySelector(".bu-qcard").getBoundingClientRect(); if (e.key === "ArrowRight" && qc.top < window.innerHeight && qc.bottom > 0) { e.preventDefault(); var sk = host.querySelector('[data-act="qskip"]'); if (sk) sk.click(); }
  });
  var qT = null;
  document.addEventListener("input", function (e) { if (!host || !host.contains(e.target)) return; if (e.target.hasAttribute("data-q")) { ST.q = e.target.value; clearTimeout(qT); qT = setTimeout(function () { var pos = e.target.selectionStart; paint(); var i = host.querySelector("[data-q]"); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 250); } });
  ["dragover", "dragenter"].forEach(function (ev) { document.addEventListener(ev, function (e) { var d = e.target.closest && e.target.closest("[data-drop]"); if (!d || !host || !host.contains(d)) return; e.preventDefault(); d.classList.add("hot"); }); });
  document.addEventListener("dragleave", function (e) { var d = e.target.closest && e.target.closest("[data-drop]"); if (d) d.classList.remove("hot"); });
  document.addEventListener("drop", function (e) { var d = e.target.closest && e.target.closest("[data-drop]"); if (!d || !host || !host.contains(d)) return; e.preventDefault(); d.classList.remove("hot"); handleFiles(e.dataTransfer.files); });
  // swipe the card
  var drag = null;
  document.addEventListener("pointerdown", function (e) { var c = e.target.closest && e.target.closest("[data-swipe]"); if (!c || !host || !host.contains(c)) return; drag = { c: c, x: e.clientX, dx: 0 }; c.setPointerCapture && c.setPointerCapture(e.pointerId); c.classList.add("drag"); });
  document.addEventListener("pointermove", function (e) { if (!drag) return; drag.dx = e.clientX - drag.x; var c = drag.c; c.style.transform = "translateX(" + drag.dx + "px) rotate(" + drag.dx / 18 + "deg)"; c.style.setProperty("--cut", Math.max(0, Math.min(1, -drag.dx / 120))); c.style.setProperty("--keep", Math.max(0, Math.min(1, drag.dx / 120))); });
  document.addEventListener("pointerup", function () { if (!drag) return; var d = drag; drag = null; d.c.classList.remove("drag"); if (d.dx < -110) decide(d.c.dataset.swipe, "cut", "fly-l"); else if (d.dx > 110) decide(d.c.dataset.swipe, "keep", "fly-r"); else { d.c.style.transform = ""; d.c.style.setProperty("--cut", 0); d.c.style.setProperty("--keep", 0); } });
  document.addEventListener("keydown", function (e) { if (!host || host.hidden || !host.querySelector(".bu") || /INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ""))) return; var c = host.querySelector("[data-swipe]"); if (!c) return; var r = c.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) return; var qq = host.querySelector(".bu-qcard"); if (qq) { var qr = qq.getBoundingClientRect(); if (qr.top < window.innerHeight && qr.bottom > 0) return; } if (e.key === "ArrowLeft") { e.preventDefault(); decide(c.dataset.swipe, "cut", "fly-l"); } else if (e.key === "ArrowRight") { e.preventDefault(); decide(c.dataset.swipe, "keep", "fly-r"); } });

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
      '.bu-hero{align-items:center;margin-bottom:16px}.bu-hl{flex:1;min-width:300px}.bu-save{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}.bu-save b{font-size:clamp(3rem,7vw,5.2rem);line-height:1;background:linear-gradient(90deg,#6ee7b7,#fde047);-webkit-background-clip:text;background-clip:text;color:transparent}.bu-save span{font-size:1.3rem;color:#a7f3d0}.bu-sub b{color:#fff}' +
      '.bu-mile{margin-top:14px;max-width:560px}.bu-mbar{height:12px;border-radius:12px;background:#ffffff22;overflow:hidden}.bu-mbar i{display:block;height:100%;border-radius:12px;background:linear-gradient(90deg,#34d399,#fde047);transition:width .7s cubic-bezier(.2,.8,.2,1)}.bu-mile small{display:block;margin-top:6px;color:#d1fae5;font-weight:600}' +
      '.bu-jarwrap{display:flex;flex-direction:column;align-items:center;gap:4px}.bu-jarwrap small{color:#bbf7d0;font-weight:700}.bu-jar{width:190px;height:180px}.bu-fill{transition:y .8s cubic-bezier(.2,.8,.2,1),height .8s}.bu-btn.gold{background:linear-gradient(90deg,#facc15,#f59e0b);color:#422006}' +
      '.bu-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:12px 0 18px}.bu-tile{position:relative;padding:16px 18px;border-radius:18px;border:1px solid var(--line);overflow:hidden;animation:buIn .4s both}.bu-tile i{position:absolute;right:12px;top:10px;font-style:normal;font-size:1.8rem}.bu-tile small{display:block;font-weight:800;font-size:.7rem;text-transform:uppercase;letter-spacing:.1em;color:var(--mute)}.bu-tile b{display:block;font-size:1.7rem;margin-top:4px}.bu-tile em{font-style:normal;font-size:.8rem;color:var(--mute)}' +
      '.bu-tile.in{background:#10b98114}.bu-tile.in b{color:#059669}.bu-tile.need{background:#0ea5e914}.bu-tile.want{background:#f9731614}.bu-tile.want b{color:#ea580c}.bu-tile.sv{background:#0284c714}.bu-tile.pos{background:linear-gradient(135deg,#10b98122,transparent)}.bu-tile.neg{background:linear-gradient(135deg,#ef444422,transparent)}' +
      '.bu-types{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:8px 24px}.bu-type{display:grid;grid-template-columns:30px 140px 1fr 70px 70px;gap:10px;align-items:center;animation:buIn .4s both;animation-delay:var(--d)}.bu-type span{font-size:1.3rem}.bu-type b{font-size:.92rem}.bu-tbar{height:14px;border-radius:14px;background:color-mix(in srgb,var(--ink) 6%,transparent);overflow:hidden}.bu-tbar i{display:block;height:100%;border-radius:14px;transform-origin:left;animation:buGrowX .7s both}@keyframes buGrowX{from{transform:scaleX(0)}to{transform:scaleX(1)}}.bu-type em{font-style:normal;font-weight:800;text-align:right}.bu-type small{color:var(--mute);font-size:.75rem}' +
      '.bu-game{overflow:hidden}.bu-prog{width:220px;height:10px;border-radius:10px;background:var(--line);overflow:hidden;margin-top:10px}.bu-prog i{display:block;height:100%;background:linear-gradient(90deg,#10b981,#facc15);transition:width .5s}' +
      '.bu-deck{position:relative;width:min(440px,100%);height:330px;margin:18px auto 14px}.bu-ghost{position:absolute;inset:0;border-radius:26px;background:var(--panel);border:1.5px solid var(--line)}.bu-ghost.g1{transform:translateY(10px) scale(.96)}.bu-ghost.g2{transform:translateY(20px) scale(.92);opacity:.6}' +
      '.bu-swcard{--cut:0;--keep:0;position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:22px;border-radius:26px;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 22%,var(--panel)),var(--panel) 70%);border:2px solid color-mix(in srgb,var(--c) 60%,transparent);box-shadow:0 18px 40px #0002;cursor:grab;touch-action:pan-y;user-select:none;transition:transform .25s cubic-bezier(.2,.8,.2,1),opacity .25s;animation:buPop .35s}.bu-swcard.drag{transition:none;cursor:grabbing}.bu-swcard:focus{outline:3px solid #10b98188;outline-offset:4px}@keyframes buPop{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}' +
      '.bu-swcard.fly-l{transform:translateX(-140%) rotate(-24deg)!important;opacity:0}.bu-swcard.fly-r{transform:translateX(140%) rotate(24deg)!important;opacity:0}.bu-swemo{font-size:4.2rem;line-height:1}.bu-swcard h3{margin:8px 0 4px;font:800 1.6rem ' + F + '}.bu-swamt{font-size:2.6rem;color:var(--ink)}.bu-swamt small{font-size:1rem;color:var(--mute)}.bu-swcard p{margin:6px 0 0;color:var(--mute);font-weight:600}.bu-swtop{font-size:.88rem}.bu-swtip{font-size:.9rem;color:var(--ink)!important;font-weight:500!important}' +
      '.bu-stamp{position:absolute;top:22px;padding:6px 14px;border:4px solid;border-radius:12px;font:900 1.4rem ' + F + ';letter-spacing:.06em;pointer-events:none}.bu-stamp.cut{right:22px;color:#dc2626;border-color:#dc2626;transform:rotate(12deg);opacity:var(--cut)}.bu-stamp.keep{left:22px;color:#059669;border-color:#059669;transform:rotate(-12deg);opacity:var(--keep)}' +
      '.bu-swbtns{display:flex;justify-content:center;gap:12px;flex-wrap:wrap}.bu-swbtns button{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:140px;padding:14px 18px;border-radius:18px;border:2px solid var(--line);background:var(--panel);color:var(--ink);font:800 1.05rem ' + F + ';cursor:pointer;transition:transform .12s}.bu-swbtns button:hover{transform:translateY(-3px) scale(1.03)}.bu-swbtns small{font-size:.8rem;color:#059669}.bu-swbtns .cut{border-color:#ef4444;background:#ef444412}.bu-swbtns .half{border-color:#f59e0b;background:#f59e0b12}.bu-swbtns .keep{border-color:#10b981;background:#10b98112}.bu-note.center{text-align:center}' +
      '.bu-done{text-align:center;padding:30px}.bu-done div{font-size:4rem;animation:buPop .5s}.bu-done h3{font:800 1.6rem ' + F + ';margin:6px 0}' +
      '.bu-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;padding-top:14px;border-top:1px dashed var(--line)}.bu-chip{padding:8px 12px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .85rem ' + F + ';cursor:pointer}.bu-chip.cut{background:#ef444414;border-color:#ef444466}.bu-chip.half{background:#f59e0b14;border-color:#f59e0b66}.bu-chip.keep{background:#10b98114;border-color:#10b98166}.bu-chip:hover{text-decoration:line-through}' +
      '.bu-subsave{padding:10px 16px;border-radius:99px;background:#10b98122;color:#059669;font-weight:800;animation:buPop .3s}.bu-subs{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:10px;margin-top:10px}' +
      '.bu-subrow{display:grid!important;grid-template-columns:44px 1fr auto 54px;gap:12px;align-items:center;padding:12px 14px;border-radius:16px;border:1.5px solid var(--line);cursor:pointer;animation:buIn .35s both;animation-delay:var(--d);transition:background .2s,opacity .2s}.bu-subrow input{position:absolute;opacity:0;pointer-events:none}.bu-logo{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,#d946ef,#7c3aed);color:#fff;font:800 1.2rem ' + F + '}.bu-sname small{display:block;color:var(--mute)}.bu-subrow em{font-style:normal;font-weight:800}' +
      '.bu-switch{position:relative;width:52px;height:30px;border-radius:30px;background:#10b981;transition:background .2s}.bu-switch::after{content:"";position:absolute;top:3px;left:25px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 6px #0003;transition:left .2s}.bu-subrow.off{background:#10b98110;border-color:#10b98166}.bu-subrow.off .bu-switch{background:#cbd5e1}.bu-subrow.off .bu-switch::after{left:3px}.bu-subrow.off .bu-sname b{text-decoration:line-through;opacity:.6}.bu-subrow.off em{color:#059669}' +
      '.bu-adds h2{margin-bottom:12px}.bu-ups{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.bu-up{padding:16px;border-radius:18px;background:linear-gradient(160deg,#10b98122,transparent);border:1px solid #10b98144;animation:buIn .4s both}.bu-up small{display:block;font-weight:800;color:var(--mute);font-size:.75rem;text-transform:uppercase;letter-spacing:.08em}.bu-up b{display:block;font-size:1.8rem;color:#059669}.bu-up em{font-style:normal;font-size:.8rem;color:var(--mute)}' +
      '.bu-comps{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.bu-comps span{display:inline-flex;gap:8px;align-items:center;padding:10px 14px;border-radius:99px;background:#facc1526;font-weight:700}.bu-comps i{font-style:normal;font-size:1.2rem}' +
      '.bu-more{display:flex;flex-wrap:wrap;gap:10px;margin:4px 0 16px}.bu-pill{padding:12px 18px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:800 .95rem ' + F + ';cursor:pointer}.bu-pill.on{background:var(--ink);color:var(--panel);border-color:var(--ink)}.bu-link.danger{color:#dc2626}' +
      '.bu-seg2{display:flex;gap:4px;padding:4px;border-radius:99px;background:color-mix(in srgb,var(--ink) 6%,transparent)}.bu-seg2 button{padding:9px 16px;border:0;border-radius:99px;background:transparent;color:var(--ink);font:800 .9rem ' + F + ';cursor:pointer}.bu-seg2 button.on{background:var(--panel);box-shadow:0 2px 8px #0002}' +
      '.bu-stores{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:10px}.bu-store{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1.5px solid var(--line)}.bu-store.unsure{border-color:#f59e0b88;background:#f59e0b0f}.bu-sinfo{min-width:0}.bu-sinfo b{display:block;font-size:1rem}.bu-sinfo small{display:block;color:var(--mute)}.bu-ex{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:.75rem;opacity:.8}.bu-lock{color:#059669;font-size:.85rem}' +
      '.bu-tp{flex:none;display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;border:1.5px solid color-mix(in srgb,var(--c) 55%,transparent);background:color-mix(in srgb,var(--c) 12%,var(--panel));color:var(--ink);font:700 .88rem ' + F + ';cursor:pointer;white-space:nowrap}.bu-tp:hover{transform:translateY(-1px)}.bu-tp i{font-style:normal;color:var(--mute);font-size:.75rem}' +
      '.bu-tpop{position:absolute;z-index:9999;width:290px;padding:10px;border-radius:16px;background:var(--panel,#fff);color:var(--ink,#111);border:1px solid var(--line,#ddd);box-shadow:0 20px 50px #0004;font-family:' + F + ';animation:buIn .15s}.bu-tpop .bu-in{width:100%;box-sizing:border-box;margin-bottom:8px}.bu-tlist{max-height:300px;overflow-y:auto;display:flex;flex-direction:column;gap:2px}.bu-tlist button{display:grid;grid-template-columns:26px 1fr auto;gap:8px;align-items:center;text-align:left;padding:8px 10px;border:0;border-radius:10px;background:transparent;color:var(--ink,#111);font:700 .9rem ' + F + ';cursor:pointer}.bu-tlist button:hover,.bu-tlist button.hi{background:#10b98122}.bu-tlist button.cur{outline:2px solid #10b98166}.bu-tlist em{font-style:normal;font-weight:600;font-size:.72rem;color:var(--mute,#777)}.bu-tpop small{display:block;margin-top:6px;color:var(--mute,#777);font-size:.72rem}' +
      '.bu-mbarwrap{display:flex;align-items:center;gap:12px;margin:0 0 14px}.bu-mbarwrap>span{font-weight:800;white-space:nowrap}.bu-mpills{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.bu-mpills button{flex:none;padding:9px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:800 .88rem ' + F + ';cursor:pointer}.bu-mpills button.on{background:#059669;border-color:#059669;color:#fff}' +
      '.bu-allgood{margin:0 0 14px;padding:12px 16px;border-radius:14px;background:#10b98114;border:1px solid #10b98144;font-weight:700}' +
      '.bu-alerts{border:2px solid #ef444466;background:linear-gradient(135deg,#ef44440d,var(--panel))}.bu-ahead{display:flex;width:100%;align-items:center;gap:14px;border:0;background:none;color:var(--ink);text-align:left;cursor:pointer;padding:0;font-family:' + F + '}.bu-ahead b{font-size:1.15rem}.bu-ahead small{display:block;color:var(--mute);font-weight:600}.bu-ahead i{margin-left:auto;font-style:normal;color:var(--mute)}' +
      '.bu-bell{position:relative;font-size:1.8rem;animation:buRing 1.6s ease 2}.bu-bell b{position:absolute;top:-6px;right:-10px;min-width:22px;height:22px;border-radius:11px;background:#ef4444;color:#fff;font-size:.75rem!important;display:grid;place-items:center;padding:0 5px}@keyframes buRing{0%,100%{transform:rotate(0)}10%,30%{transform:rotate(14deg)}20%,40%{transform:rotate(-14deg)}50%{transform:rotate(0)}}' +
      '.bu-alist{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:10px;margin-top:14px}.bu-alert{display:grid;grid-template-columns:40px 1fr auto;gap:12px;align-items:center;padding:14px;border-radius:16px;background:var(--panel);border:1px solid var(--line);animation:buIn .3s both}.bu-alert>i{font-style:normal;font-size:1.8rem}.bu-alert small{display:block;font-weight:800;font-size:.68rem;text-transform:uppercase;letter-spacing:.08em;color:#dc2626}.bu-alert p{margin:4px 0 0;color:var(--mute);font-size:.88rem;line-height:1.4}.bu-abtns{display:flex;flex-direction:column;gap:6px}.bu-abtns .bu-btn{padding:8px 12px;font-size:.85rem;white-space:nowrap}' +
      '.bu-badge{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;margin-left:4px;border-radius:11px;background:#ef4444;color:#fff;font-size:.75rem}' +
      '.bu-qs{max-width:760px;margin:10px auto 0}.bu-qtop{display:flex;align-items:center;gap:10px;justify-content:center;font-weight:700;color:var(--mute);margin-bottom:12px}.bu-qtop b{color:var(--ink);font-size:1.2rem}.bu-qtop .bu-prog{margin:0}' +
      '.bu-qcard{padding:22px;border-radius:24px;border:2px solid var(--line);background:var(--panel);box-shadow:0 14px 34px #0001;animation:buPop .25s;transition:transform .18s,opacity .18s}.bu-qcard.out{transform:translateX(-60px);opacity:0}.bu-qmeta{display:flex;gap:12px;align-items:center;color:var(--mute);font-weight:700}.bu-qmeta b{margin-left:auto;font-size:1.6rem;color:var(--ink)}.bu-qcard h3{margin:6px 0 2px;font:800 1.8rem ' + F + '}.bu-qdesc{margin:0;color:var(--mute);font-size:.85rem;word-break:break-word}.bu-qguess{margin:14px 0 10px;font-weight:600}' +
      '.bu-qbtns{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.bu-qbtns button{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:16px 10px;border-radius:18px;border:2px solid color-mix(in srgb,var(--c) 45%,transparent);background:color-mix(in srgb,var(--c) 9%,var(--panel));color:var(--ink);font:800 .98rem ' + F + ';cursor:pointer;transition:transform .12s}.bu-qbtns button:hover{transform:translateY(-3px)}.bu-qbtns button span{font-size:1.8rem}.bu-qbtns button.guess{border-width:3px;box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 20%,transparent)}.bu-qbtns small{font-size:.75rem;color:#059669}.bu-qbtns kbd,.bu-note kbd{position:absolute;top:8px;left:10px;font:800 .72rem ' + F + ';padding:1px 6px;border-radius:6px;background:var(--line);color:var(--mute)}.bu-note kbd{position:static}.bu-qbtns button.press{transform:scale(.94)}' +
      '.bu-qsearch{margin:12px 0}.bu-qsearch .bu-in{width:100%}.bu-qres{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.bu-qres button{padding:9px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:700 .9rem ' + F + ';cursor:pointer}.bu-qres button.hi{background:#059669;border-color:#059669;color:#fff}.bu-qres small{opacity:.8}' +
      '.bu-qdone{text-align:center;padding:30px}.bu-qdone div{font-size:3.6rem;animation:buPop .5s}.bu-qdone h3{font:800 1.5rem ' + F + ';margin:6px 0}' +
      '@media(max-width:760px){.bu-qbtns{grid-template-columns:1fr 1fr}.bu-alist{grid-template-columns:1fr}.bu-alert{grid-template-columns:34px 1fr}.bu-abtns{grid-column:1/3;flex-direction:row}}' +
      '.bu-conf{position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden}.bu-conf i{position:absolute;top:-12px;width:9px;height:14px;border-radius:2px;animation:buFall 2.2s ease-in forwards}@keyframes buFall{to{top:105%;transform:rotate(720deg) translateX(40px)}}' +
      '@media(max-width:760px){.bu-type{grid-template-columns:26px 1fr 60px;}.bu-type .bu-tbar{grid-column:1/4;order:5}.bu-type small{display:none}.bu-types{grid-template-columns:1fr}.bu-jar{width:140px;height:130px}}' +
      '@media(max-width:760px){.bu-hero{padding:22px 18px}.bu-card{padding:18px 14px}.bu-grid2{grid-template-columns:1fr}.bu-split{grid-template-columns:1fr;justify-items:center}.bu-scanhead{grid-template-columns:1fr}.bu-goals{grid-template-columns:1fr}.bu-503{grid-template-columns:60px 1fr 44px}.bu-503 small{display:none}}' +
      '@media(prefers-reduced-motion:reduce){.bu *{animation:none!important;transition:none!important}}';
    var st = document.createElement("style"); st.id = "bu-css"; st.textContent = c; document.head.appendChild(st);
  }

  window.Budget = { mount: mount, _css: css, _ensure: ensure, _save: function () { saveD(); }, _avg: function () { return avgOf(recentMonths()); }, _recurring: function () { return recurring(); }, _ready: function () { return ST.loaded; }, _err: function () { return ST.err; }, _parse: readBankFile, _mkey: mkey, _nice: nice, _cats: CATS, _data: function () { return { tx: ST.tx, D: ST.D, demo: ST.demo }; }, _demo: demoData, _cat: function (d, a) { return categorize({ descr: d, amt: a }); } };
})();
