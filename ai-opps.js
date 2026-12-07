/* AI Lab › 🌍 Opportunity Scanner
   A researched, ranked list of AI business opportunities anywhere in the world (US, Panama, LatAm),
   scored on what the business needs to do (not on Tucker's background): real demand, a path to the income goal,
   startup cost, part-time doable, run-from-anywhere, moat and big-tech risk.
   Includes the #1 pick with a 90-day launch plan, a Panama-only list, an income calculator and an AI "scan for more".
   Research done Dec 2026; every number links to its source. */
(function () {
  "use strict";
  var SRC = {
    rec: ["CloudTalk: virtual receptionist statistics 2026", "https://www.cloudtalk.io/blog/virtual-receptionist-statistics/"],
    miss: ["Pipelineon: AI receptionists for contractors 2026", "https://pipelineon.com/blog/ai-receptionist-contractor/"],
    price: ["Superdupr: AI receptionist cost 2026", "https://superdupr.com/blog/how-much-does-an-ai-receptionist-cost"],
    home: ["Techloy: 8 best AI receptionists for home services", "https://www.techloy.com/8-best-ai-receptionists-for-home-services-in-2026/"],
    lat: ["Stanford GSB: State of Latino Entrepreneurship 2026", "https://gsb.stanford.edu/insights/latino-business-owners-talk-about-ai-vc-inflation"],
    brook: ["Brookings: Latino entrepreneurs (May 2026)", "https://www.brookings.edu/wp-content/uploads/2026/05/2026-05-18-Latino-Entrepreneurs.pdf"],
    geo: ["MarTech Series: BrightLocal & SOCi 2026 AI local search data", "https://martechseries.com/?p=403699"],
    pa: ["OmniMD: AI prior authorization tools 2026", "https://omnimd.com/blog/ai-prior-authorization-tools/"],
    wa: ["Aurora Inbox: WhatsApp Business statistics 2026", "https://www.aurorainbox.com/en/2026/03/01/whatsapp-business-2025-statistics/?tp=1"],
    meta: ["TechCrunch: Meta's AI agent for WhatsApp Business goes global", "https://www.techcrunch.com/2026/06/03/metas-ai-agent-for-whatsapp-business-is-now-available-globally/"],
    tour: ["La Prensa: Panama 1.75M visitors in H1 2026 (+17.4%)", "https://www.prensa.com/economia/panama-recibe-175-millones-de-visitantes-y-crece-174-en-primer-semestre/"],
    cruise: ["News in America: Panama cruise passengers +21.6% (2026)", "https://newsinamerica.com/en/travel/2026/cruise-tourism-in-panama-is-projected-to-increase-by-21-6-by-2026-reaching-nearly-500000-passengers-according-to-the-panama-maritime-authority-amp/"],
    log: ["U.S. Trade.gov: Panama country commercial guide", "https://www.trade.gov/country-commercial-guides/panama-investment-climate-statement"],
    canal: ["Expat.com: best sectors to invest in Panama 2026", "https://www.expat.com/en/expat-mag/12827-best-sectors-to-invest-in-panama-2026-business-opportunities-and-growth.html"],
    pyme: ["La Estrella: Panama banks and AI for SMEs", "https://www.laestrella.com.pa/economia/banca-panamena-apuesta-a-la-ia-para-pymes-y-sector-informal-GC25058248"],
    ilia: ["La Estrella: Panama in the 2026 Latin American AI Index", "https://www.laestrella.com.pa/economia/que-lugar-ocupa-panama-en-inteligencia-artificial-KF26675069"],
    enia: ["La Estrella: Panama approves its National AI Strategy", "https://www.laestrella.com.pa/opinion/columnistas/que-esta-haciendo-panama-para-avanzar-en-ia-HL27687617"],
    train: ["La Prensa: Panama–David train still has no financing", "https://www.prensa.com/politica/el-tren-panama-david-aun-no-tiene-financiamiento-pero-ya-suma-142-millones-en-estudios/"],
    train2: ["Telemetro: train tender could start in 2027", "https://www.telemetro.com/nacionales/tren-panama-david-podria-iniciar-construccion-2027-esto-se-sabe-n6076610"],
    roof: ["ConstructConnect: AI takeoff & estimating players 2026", "https://www.constructconnect.com/blog/ai-powered-takeoff-and-estimating-software-a-contractors-guide-to-the-top-players-in-2026"],
    agents: ["Voronoi: the periodic table of AI startups (Feb 2025–Feb 2026)", "https://www.voronoiapp.com/investing/The-Periodic-Table-of-AI-Startups--14-categories-of-AI-companies-foundedfunded-Feb-2025-Feb-2026-7663"],
    tico: ["Tico Times: Panama's tourism surge in 2025", "https://ticotimes.net/2026/03/09/panamas-tourism-surge-in-2025-puts-costa-rica-on-notice"],
    gdp: ["Catalan trade portal: Panama economic overview", "https://tradeportal.accio.gencat.cat/ca/mercats-potencials/panama/visio-economica"],
    oecd: ["OECD Latin American Economic Outlook 2026: Panama", "https://www.oecd.org/en/publications/latin-american-economic-outlook-2026_83a299be-en/full-report/panama_d09963bf.html"],
    feie: ["IRS: Foreign earned income exclusion", "https://www.irs.gov/individuals/international-taxpayers/figuring-the-foreign-earned-income-exclusion"]
  };
  // scores 1–5: d demand proof, p path to income goal, c fits $5–50K, pt doable part-time (20 h/wk), l run from anywhere / Panama, m moat, b safe from big tech, bg uses your background
  var OPPS = [
    { id: "contesta", e: "📞", t: "Bilingual AI front office for Latino-owned contractors (US)", one: "An AI that answers every call and text in Spanish or English, books the job, and sends the owner a WhatsApp summary. Built Spanish-first for the owner, not just the caller.", who: "Latino-owned plumbing, HVAC, roofing, landscaping, remodeling and cleaning companies in the US", price: 249, unit: "/mo per business", margin: .7, region: "US · run from anywhere", conf: "Researched", d: 5, p: 4, c: 5, pt: 4, l: 5, m: 3, b: 2, bg: 2,
      ev: [["Contractors missing 5–10 calls a week lose an estimated $45K–$120K a year (industry survey)", "miss"], ["AI receptionists: $2.7B in 2025, forecast $31.3B by 2035", "rec"], ["Latino-owned construction businesses grew 86% (2017–2023); Latino owners doubled AI adoption since 2024", "lat"], ["~496,000 Latino-owned employer firms with $730B+ revenue", "brook"], ["Home-service AI receptionists range from $49/mo self-serve to an estimated $1,000–$3,000/mo for ServiceTitan-grade tools", "home"]],
      risks: ["Crowded: lots of $49–$199 AI receptionists already exist. You win only if Spanish-first setup, support and owner experience are clearly better.", "Call-recording consent and text-message (TCPA) rules: use a compliant phone provider and opt-ins.", "Jobber/ServiceTitan add-ons could undercut you; integrate with them instead of fighting them."],
      test: "Call 30 Latino-owned contractors from Google Maps this week. Ask: 'How many calls do you miss when you're on a job?' Offer a free 14-day pilot. Goal: 5 yeses." },
    { id: "geo", e: "🔎", t: "'Get recommended by ChatGPT' service for local businesses", one: "Done-for-you AI visibility: fix a business's listings, reviews and website so ChatGPT, Gemini and Perplexity recommend it. Monthly report shows where it now shows up.", who: "Local service businesses: contractors, clinics, lawyers, restaurants, realtors", price: 600, unit: "/mo retainer", margin: .6, region: "Anywhere", conf: "Researched", d: 5, p: 5, c: 5, pt: 3, l: 5, m: 2, b: 2, bg: 2,
      ev: [["45% of consumers used AI tools to find local businesses in the past year, up from 6%", "geo"], ["ChatGPT recommends just 1.2% of 350,000+ local business locations studied", "geo"]],
      risks: ["New field: results are hard to guarantee and measure; promise effort and reporting, not rankings.", "HubSpot and SEO agencies are adding 'AEO' tools; this is a service business first, software later."],
      test: "Pick 10 local businesses, ask ChatGPT 'best [trade] in [city]', screenshot who shows up, and send owners a free 1-page 'AI visibility report'. Goal: 2 paid retainers." },
    { id: "logi", e: "🚢", t: "Trade-document AI agent for Panama freight forwarders & customs brokers", one: "Reads invoices, packing lists and bills of lading, fills customs declarations and checks for errors before filing. Spanish and English.", who: "Freight forwarders, customs brokers and Colón Free Zone traders", price: 1200, unit: "/mo per firm", margin: .65, region: "🇵🇦 Panama", pan: true, conf: "Quick look", d: 3, p: 4, c: 4, pt: 3, l: 5, m: 4, b: 4, bg: 1,
      ev: [["Transportation & logistics is ~19% of Panama's GDP; real estate/business 25%, trade 24%", "log"], ["Canal posted record revenue of $4.7B in fiscal 2025 (13,404 transits)", "canal"]],
      risks: ["Needs insider introductions (your wife's network can matter here).", "Every country's customs forms differ; start with ONE document type and ONE customer.", "I haven't verified how many firms already use document AI: interview 10 brokers before building."],
      test: "Get 3 coffee meetings with forwarders/brokers in Panama City or Colón. Ask them to show you their worst paperwork day. Offer to process 50 documents free." },
    { id: "denial", e: "🩺", t: "Denial & prior-auth appeal agent for independent specialty practices", one: "AI drafts prior-authorization packets and appeal letters from the chart and the payer's policy; staff review and send.", who: "Independent oncology, GI, ortho, physical-therapy and imaging practices", price: 1500, unit: "/mo per practice", margin: .65, region: "US · remote", conf: "Researched", d: 5, p: 4, c: 3, pt: 2, l: 4, m: 4, b: 3, bg: 5,
      ev: [["Physicians handle ~39 prior authorizations a week, burning ~13 hours", "pa"], ["New CMS rule (Jan 1, 2026) cut payer decision windows to 7 days, pushing practices to move faster", "pa"]],
      risks: ["You told me you'd rather not build healthcare B2B tools; it's here because the demand is real.", "HIPAA: needs BAAs, secure hosting, and more setup cost.", "Lots of funded startups; win only with a narrow specialty."],
      test: "Ask 5 practice managers you know: 'What did denials cost you last month?' If 3 give a number over $10K, it's worth a pilot." },
    { id: "clinic", e: "🦷", t: "AI receptionist for clinics (dental, med-spa, vet)", one: "Answers, books and reschedules 24/7 in English and Spanish, syncs to the clinic's calendar.", who: "Dental, med-spa, veterinary and therapy clinics", price: 299, unit: "/mo per clinic", margin: .7, region: "Anywhere", conf: "Researched", d: 5, p: 4, c: 5, pt: 4, l: 5, m: 1, b: 2, bg: 3,
      ev: [["AI receptionist market growing ~27.8% a year", "rec"], ["Mid-market tier most small businesses land on: $100–$300/mo", "price"]],
      risks: ["Extremely crowded. Same tech as #1 but without the bilingual-owner angle."],
      test: "Same as #1, but with 20 clinics." },
    { id: "agency", e: "🛠️", t: "General AI automation agency", one: "Build custom AI agents and automations for companies on retainer.", who: "Small and mid-size companies of any kind", price: 2500, unit: "/mo retainer", margin: .5, region: "Anywhere", conf: "Quick look", d: 4, p: 4, c: 5, pt: 2, l: 5, m: 1, b: 3, bg: 2,
      ev: [["AI agents and vertical AI are the fastest-growing startup categories in 2026 (+260% / +250% YoY in startups funded)", "agents"]],
      risks: ["Custom work eats time; hard with a day job.", "No moat: thousands of new agencies."],
      test: "Offer one paid automation to someone in your network for $1,500. See how many hours it really takes." },
    { id: "tour", e: "🏝️", t: "AI booking & upsell agent for Panama tour operators and hotels", one: "Answers WhatsApp/Instagram/email in 5 languages, books tours, and upsells add-ons like Canal tours and stopovers.", who: "Tour operators, boutique hotels, fishing charters, San Blas boat trips", price: 300, unit: "/mo + small booking fee", margin: .7, region: "🇵🇦 Panama", pan: true, conf: "Researched", d: 4, p: 3, c: 5, pt: 4, l: 5, m: 2, b: 1, bg: 1,
      ev: [["Panama received 1.75M international visitors in H1 2026, +17.4%", "tour"], ["Cruise passengers +21.6% (Jan–Jul 2026)", "cruise"], ["⚠️ Meta now offers a FREE AI Business Agent on WhatsApp (paid tiers coming)", "meta"]],
      risks: ["Meta's free WhatsApp agent covers the basic version. You'd need bookings, payments and calendar sync to justify a price."],
      test: "Message 20 operators on WhatsApp at 11 PM. Count how many answer before morning. Show them the lost bookings." },
    { id: "rent", e: "🏢", t: "Bilingual AI co-host for Panama rental owners who live abroad", one: "Guest messaging, check-in, cleaner scheduling and monthly owner reports in English for foreign owners of Panama condos.", who: "US/Canadian/European owners of Panama City & beach condos; small property managers", price: 79, unit: "/mo per unit", margin: .6, region: "🇵🇦 Panama", pan: true, conf: "Quick look", d: 3, p: 3, c: 5, pt: 3, l: 5, m: 2, b: 2, bg: 1,
      ev: [["Gross rental yields in Panama City average ~7.7% (El Cangrejo up to ~10%)", "canal"]],
      risks: ["Airbnb tools (Hospitable, etc.) already automate messaging; your edge must be the local, on-the-ground part."],
      test: "Join 3 Panama expat Facebook groups and ask owners what drives them crazy about remote management." },
    { id: "pyme", e: "🇵🇦", t: "Spanish AI implementation studio for Panama SMEs", one: "Set up AI assistants, WhatsApp bots and simple automations for Panamanian businesses, plus team training.", who: "Panama's SMEs: clinics, retailers, law firms, distributors", price: 800, unit: "/mo retainer", margin: .5, region: "🇵🇦 Panama", pan: true, conf: "Researched", d: 3, p: 3, c: 5, pt: 2, l: 5, m: 2, b: 3, bg: 2,
      ev: [["SMEs are 95% of Panama's businesses and 40% of jobs", "pyme"], ["Only ~6.8% of small firms in the region use AI vs 27.6% of large firms", "ilia"], ["Panama approved a National AI Strategy on Aug 11, 2026", "enia"]],
      risks: ["Panama prices are lower than US prices; reaching $150K needs many clients.", "Service-heavy: hard to do part-time from the US."],
      test: "Run one free 'AI para tu negocio' workshop in Panama City and count sign-ups for a paid follow-up." },
    { id: "est", e: "📐", t: "Photo-to-quote AI estimator for an overlooked trade", one: "Contractor snaps photos, AI measures and prices the job, sends a branded quote in minutes. Pick a trade the big players ignore (fencing, painting, concrete, pressure washing).", who: "Small fencing, painting, concrete and exterior-cleaning companies", price: 199, unit: "/mo", margin: .75, region: "Anywhere", conf: "Researched", d: 4, p: 3, c: 3, pt: 2, l: 5, m: 3, b: 2, bg: 1,
      ev: [["xBuild raised a $19M Series A (Jan 2026) for AI roofing estimates and plans to expand to concrete, painting, landscaping and HVAC", "roof"]],
      risks: ["Accuracy is hard; a funded competitor is coming for these same trades."],
      test: "Ask 10 fencing/painting owners how long a quote takes today and what one lost bid costs." },
    { id: "books", e: "🧾", t: "Spanish-first AI bookkeeping assistant for Latino small businesses (US)", one: "Snap receipts, talk in Spanish, get clean books and a tax-ready summary. A licensed bookkeeper partner reviews.", who: "Latino-owned small businesses and 1099 contractors", price: 149, unit: "/mo", margin: .5, region: "US · run from anywhere", conf: "Quick look", d: 4, p: 3, c: 4, pt: 2, l: 5, m: 3, b: 3, bg: 1,
      ev: [["Latino-owned businesses are the fastest-growing US business segment", "lat"]],
      risks: ["Needs a licensed bookkeeper/tax partner; mistakes are costly.", "Intuit and others offer Spanish versions."],
      test: "Survey 30 Latino business owners: who does your books today, and what does it cost?" },
    { id: "med", e: "🏥", t: "Medical tourism concierge: US patients → Panama hospitals", one: "AI intake and quotes plus a human concierge in Panama for procedures, travel and recovery stays.", who: "Uninsured/underinsured Americans, self-funded employers", price: 1500, unit: "per patient (fee)", margin: .6, region: "🇵🇦 Panama", pan: true, conf: "Quick look", d: 3, p: 3, c: 4, pt: 3, l: 5, m: 3, b: 4, bg: 4,
      ev: [["Panama is growing as a regional destination; tourism revenue hit $6.58B in 2025", "tico"]],
      risks: ["Liability and trust: needs accredited hospital partners and clear legal setup.", "Competes with Costa Rica and Mexico."],
      test: "Get price lists from 2 Panama hospitals for 5 common procedures and compare with US cash prices." },
    { id: "film", e: "🎬", t: "Filing Files: investigative YouTube + paid newsletter", one: "The channel you're building: AI-assisted deep dives on SEC filings. Money from ads, sponsors and a paid research newsletter.", who: "Retail investors and traders", price: 10, unit: "/mo per paid subscriber", margin: .8, region: "Anywhere", conf: "Your project", d: 3, p: 2, c: 5, pt: 4, l: 5, m: 3, b: 3, bg: 4,
      ev: [["Already built into Revatour; media can take 12–24 months to pay well", null]],
      risks: ["Slow and unpredictable as the main income. Best as a side engine that builds your name."],
      test: "Publish 8 videos and measure subscribers per video." },
    { id: "rev", e: "📈", t: "Revatour / Stockspot trader tools subscription", one: "Your trading platform as a paid product: scanners, guru lessons, morning plans.", who: "Active retail traders", price: 29, unit: "/mo", margin: .8, region: "Anywhere", conf: "Your project", d: 3, p: 2, c: 5, pt: 3, l: 5, m: 2, b: 3, bg: 4,
      ev: [["Crowded category with free alternatives", null]],
      risks: ["Needs ~650 paying users for $150K; marketing to traders is expensive."],
      test: "Put a $9 'founding member' page live and see if 20 people pay." },
    { id: "eng", e: "🗣️", t: "AI English speaking coach sold to Panama/LatAm employers", one: "Daily voice practice for call-center, hotel and airline staff, with progress reports for HR.", who: "BPO/call centers, hotels, Copa-style service employers", price: 15, unit: "/seat/mo", margin: .7, region: "🇵🇦 Panama / LatAm", pan: true, conf: "Quick look", d: 3, p: 3, c: 4, pt: 3, l: 5, m: 2, b: 2, bg: 1,
      ev: [["Panama's services sector is ~67% of GDP", "gdp"]],
      risks: ["Consumer apps (Duolingo, Praktika) are strong; sell to employers, not people."],
      test: "Ask 3 HR managers in Panama what they spend on English training." },
    { id: "tender", e: "📄", t: "Bid & tender assistant for contractors (PanamaCompra + US public bids)", one: "Finds relevant public tenders, checks requirements, drafts compliant bid documents.", who: "Small and mid-size contractors and suppliers", price: 500, unit: "/mo", margin: .7, region: "🇵🇦 Panama / US", pan: true, conf: "Quick look", d: 3, p: 3, c: 4, pt: 3, l: 5, m: 3, b: 4, bg: 2,
      ev: [["Big public projects (train, Canal investments) are in the pipeline, but timing is slow", "train2"]],
      risks: ["Government timelines slip; public-sector sales are slow."],
      test: "Pull last month's PanamaCompra tenders for one category and ask 3 contractors if a summary would save them time." },
    { id: "train", e: "🚆", t: "Panama–David railway corridor plays (watch list)", one: "Businesses that ride the planned 475 km railway: land, logistics, station services, worker housing.", who: "Investors, builders, logistics firms", price: 0, unit: "", margin: .5, region: "🇵🇦 Panama", pan: true, conf: "Researched", d: 1, p: 1, c: 2, pt: 2, l: 5, m: 3, b: 5, bg: 1,
      ev: [["As of late 2026 the train has no financing; total cost talked about ~$10B", "train"], ["First tender (Panamá–Capira) could start in 2027", "train2"]],
      risks: ["Too early and too uncertain to quit a job over. Revisit when financing is signed."],
      test: "Set a reminder to re-check financing news every quarter." },
    { id: "agri", e: "☕", t: "Coffee & crop quality AI for Chiriquí farms", one: "Phone-photo disease detection and harvest forecasts for coffee and produce farms.", who: "Farm co-ops and exporters in Chiriquí and Central America", price: 200, unit: "/mo per farm", margin: .6, region: "🇵🇦 Panama / Central America", pan: true, conf: "Quick look", d: 2, p: 2, c: 3, pt: 2, l: 4, m: 4, b: 5, bg: 1,
      ev: [["Agro-industry is a priority sector in Panama's 2025–2029 government plan", "oecd"]],
      risks: ["Farmers have little budget; sales cycles are seasonal."],
      test: "Visit 3 Boquete coffee farms and ask what they lose to disease each year." },
    { id: "drone", e: "🛰️", t: "Defense / drone / sensing AI", one: "Hardware plus AI for surveillance, inspection or defense.", who: "Governments, ports, utilities", price: 0, unit: "", margin: .5, region: "US", conf: "Quick look", d: 4, p: 1, c: 1, pt: 1, l: 2, m: 4, b: 4, bg: 1,
      ev: [["Big market, but needs millions in capital, clearances and full-time work", null]],
      risks: ["Far beyond a $5–50K, part-time budget."],
      test: "Not a fit right now." }
  ];
  var CRIT = [["d", "📣 Proven demand", 3], ["p", "💰 Path to my income goal", 3], ["c", "💵 Fits $5–50K", 2], ["pt", "⏱️ Doable at 20 h/week", 2], ["l", "🌎 Run from Panama / anywhere", 2], ["m", "🏰 Hard to copy", 2], ["b", "🛡️ Safe from Big Tech", 2], ["bg", "🎯 Uses my background", 0]];
  var PLAN = [
    ["Week 1", "Pick ONE trade (start with HVAC or plumbing) and ONE metro with lots of Latino-owned businesses (Houston, Dallas, Miami, Phoenix, LA, Atlanta)."],
    ["Week 1", "Make a list of 50 Latino-owned contractors from Google Maps (Spanish reviews, 'se habla español' on their site)."],
    ["Week 1–2", "Call 30 of them in Spanish (or with a Spanish-speaking helper). Ask: '¿Cuántas llamadas pierde cuando está trabajando?' Write down every answer."],
    ["Week 2", "Pre-sell: offer a free 14-day pilot, then $149/mo founder price for life. Goal: 5 yeses."],
    ["Week 2–3", "Form an LLC and get a business phone provider that supports call recording consent and texting opt-ins (ask me to compare providers when you get here)."],
    ["Week 3–4", "Build the MVP on an existing voice-agent platform: bilingual greeting, job intake questions, emergency vs routine, books into Google Calendar or Jobber, texts/WhatsApps the owner a summary."],
    ["Week 4", "Test it yourself with 50 fake calls in Spanish and English. Fix every awkward moment."],
    ["Week 5–6", "Turn on the 5 pilots. Track: calls answered, jobs booked, dollars booked."],
    ["Week 6–8", "Turn the best pilot into a 60-second Spanish case-study video (you already have the video tools in Revatour)."],
    ["Week 8", "Convert pilots to paid. Goal: 4 of 5 pay."],
    ["Week 9–10", "Add the 'Get recommended by ChatGPT' check as a $99 add-on (idea #2) for the same customers."],
    ["Week 9–12", "Sell: Hispanic chambers of commerce, supply-house counters, Spanish TikTok/YouTube, $100 referral bonus. Goal: 20 paying customers."],
    ["Week 12", "Hire a part-time Spanish-speaking onboarding helper (Panama is a great place to hire). Review numbers with me and decide: push harder or pivot."]
  ];

  var R = null;
  function el(s) { return R.root.querySelector(s); }
  function score(x) { var w = R.S.ow, tot = 0, sum = 0; CRIT.forEach(function (c) { var k = c[0]; tot += w[k]; sum += x[k] * w[k]; }); return tot ? Math.round(sum / tot * 20) : 0; }
  function need(x) { var goal = +R.S.ogoal || 150000; if (!x.price) return null; var rev = goal / x.margin, per = /per patient/.test(x.unit) ? x.price : x.price * 12; return { rev: rev, n: Math.ceil(rev / per), mrr: Math.round(rev / 12) }; }
  function src(k) { var s = SRC[k]; return s ? ' <a href="' + s[1] + '" target="_blank" rel="noopener">[source]</a>' : ""; }
  function money(n) { return "$" + Math.round(n).toLocaleString(); }

  function render(root, ctx) {
    R = Object.assign({ root: root }, ctx); var S = R.S;
    S.ow = Object.assign({}, CRIT.reduce(function (o, c) { o[c[0]] = c[2]; return o; }, {}), S.ow || {});
    S.ogoal = S.ogoal || 150000; S.oplan = S.oplan || {}; S.ofilt = S.ofilt || "all"; S.oopen = S.oopen || {};
    var list = OPPS.filter(function (x) { return S.ofilt === "all" || (S.ofilt === "pan" ? x.pan : S.ofilt === "us" ? !x.pan : x.conf === "Researched"); }).sort(function (a, b) { return score(b) - score(a); });
    var top = OPPS.filter(function (x) { return x.id === "contesta"; })[0], tn = need(top), done = PLAN.filter(function (_, i) { return S.oplan[i]; }).length;
    root.innerHTML =
      '<div class="al-card op-hero"><h2>🌍 Opportunity Scanner</h2><p class="al-sub">I scanned AI business opportunities across the US, Panama and Latin America (research done Dec 2026). They\'re ranked on <b>what the business needs to win</b>, not on your résumé: real demand, a path to your income goal, startup cost, part-time doable, run-from-anywhere, how hard it is to copy, and big-tech risk. "Uses my background" starts at 0. Turn it up only if you want it to count.</p>' +
      '<div class="al-grid al-g4 op-goal"><label class="al-fact" style="display:block"><small>💵 Income I need to quit (per year)</small><input type="number" step="5000" min="30000" id="opGoal" value="' + S.ogoal + '" class="op-in"></label><div class="al-fact"><small>💰 Startup cash</small><b>$5K–$50K</b></div><div class="al-fact"><small>⏱️ Time now</small><b>20+ h / week</b></div><div class="al-fact"><small>🌎 Where</small><b>US, Panama or anywhere</b></div></div></div>' +

      '<div class="al-card op-top"><div class="op-badge">🏆 My #1 pick for you</div><h2>' + top.e + ' ' + R.esc(top.t) + '</h2><p class="al-sub" style="font-size:1rem">' + R.esc(top.one) + '</p>' +
      '<div class="al-grid al-g4"><div class="al-fact"><small>Price</small><b>$' + top.price + top.unit + '</b></div><div class="al-fact"><small>Customers to pay you ' + money(+S.ogoal) + '/yr</small><b>≈ ' + tn.n + '</b></div><div class="al-fact"><small>Monthly revenue needed</small><b>' + money(tn.mrr) + '/mo</b></div><div class="al-fact"><small>Startup cost (90 days)</small><b>≈ $5K–$15K</b></div></div>' +
      '<h3>Why this one</h3><ul class="op-ul"><li>The pain is easy to prove in dollars: a missed call is a lost job, and owners on a roof can\'t answer.' + src("miss") + '</li><li>Latino-owned trade businesses are among the fastest-growing in the US and adopting AI fast, yet most AI tools are built English-first.' + src("lat") + '</li><li>Contractors already pay anywhere from $49/mo to $1,000+/mo for this kind of tool, so the budget line exists.' + src("home") + '</li><li>It\'s software you can run from Panama half the year, and Panama is a great place to hire Spanish-speaking onboarding help.</li><li>It stacks: add idea #2 (get recommended by ChatGPT) as an upsell to the same customers.</li></ul>' +
      '<h3>The honest risks</h3><ul class="op-ul">' + top.risks.map(function (r) { return '<li>' + R.esc(r) + '</li>'; }).join("") + '</ul>' +
      '<h3>✅ 90-day launch plan <span class="op-prog">' + done + ' / ' + PLAN.length + ' done</span></h3><div class="op-bar"><i style="width:' + done / PLAN.length * 100 + '%"></i></div><div class="op-plan">' + PLAN.map(function (p, i) { return '<label class="op-step' + (S.oplan[i] ? " on" : "") + '"><input type="checkbox" data-op="' + i + '"' + (S.oplan[i] ? " checked" : "") + '><span class="op-wk">' + p[0] + '</span><span>' + R.esc(p[1]) + '</span></label>'; }).join("") + '</div>' +
      '<div class="op-quit"><b>🚪 When to quit your job:</b> when the business pays ' + money(tn.mrr) + '/mo for 3 months in a row <i>and</i> you have 6 months of living costs saved. Until then, it\'s nights and weekends.</div></div>' +

      '<div class="al-card"><h2>🎚️ What matters most to you?</h2><p class="al-sub">Move the sliders. The ranking below changes live.</p><div class="al-grid al-g4">' + CRIT.map(function (c) { return '<label class="al-fact" style="display:block"><small>' + c[1] + '</small><input type="range" min="0" max="5" step="1" data-ow="' + c[0] + '" value="' + S.ow[c[0]] + '"><b style="font-size:1rem">' + S.ow[c[0]] + ' / 5</b></label>'; }).join("") + '</div>' +
      '<div class="al-chips" style="margin-top:12px">' + [["all", "All " + OPPS.length], ["us", "🇺🇸 US / anywhere"], ["pan", "🇵🇦 Panama-only"], ["res", "🔬 Deeply researched"]].map(function (f) { return '<button data-of="' + f[0] + '" class="' + (S.ofilt === f[0] ? "on" : "") + '">' + f[1] + '</button>'; }).join("") + '</div></div>' +

      '<div class="op-list">' + list.map(function (x, k) {
        var n = need(x), sc = score(x), open = S.oopen[x.id];
        return '<div class="al-card op-card' + (open ? " open" : "") + '"><div class="op-head" data-oo="' + x.id + '"><span class="op-rank">#' + (k + 1) + '</span><span class="op-em">' + x.e + '</span><div class="op-ttl"><b>' + R.esc(x.t) + '</b><small>' + R.esc(x.region) + ' · <span class="op-conf ' + (x.conf === "Researched" ? "r" : x.conf === "Your project" ? "y" : "q") + '">' + x.conf + '</span></small></div><span class="op-score" style="--s:' + sc + '">' + sc + '</span><span class="op-chev">' + (open ? "▲" : "▼") + '</span></div>' +
          (open ? '<div class="op-body"><p>' + R.esc(x.one) + '</p><p><b>Who pays:</b> ' + R.esc(x.who) + '</p>' +
            '<div class="al-grid al-g4">' + (n ? '<div class="al-fact"><small>Price</small><b>$' + x.price.toLocaleString() + ' ' + R.esc(x.unit) + '</b></div><div class="al-fact"><small>Customers for ' + money(+S.ogoal) + '/yr to you</small><b>≈ ' + n.n.toLocaleString() + '</b></div><div class="al-fact"><small>Revenue needed</small><b>' + money(n.mrr) + '/mo</b></div>' : '<div class="al-fact"><small>Price</small><b>n/a</b></div>') + '</div>' +
            '<div class="op-meters">' + CRIT.map(function (c) { return '<span>' + c[1] + '</span><i><b style="width:' + x[c[0]] * 20 + '%"></b></i>'; }).join("") + '</div>' +
            '<h4>📊 Evidence</h4><ul class="op-ul">' + x.ev.map(function (v) { return '<li>' + R.esc(v[0]) + (v[1] ? src(v[1]) : ' <small>(my estimate)</small>') + '</li>'; }).join("") + '</ul>' +
            '<h4>⚠️ Risks</h4><ul class="op-ul">' + x.risks.map(function (v) { return '<li>' + R.esc(v) + '</li>'; }).join("") + '</ul>' +
            '<div class="op-test"><b>🧪 Cheapest test this week:</b> ' + R.esc(x.test) + '</div>' +
            '<div class="al-row" style="margin-top:10px"><button class="al-btn ghost sm" data-opress="' + x.id + '">🔬 Pressure-test with AI</button></div><div class="al-out" data-opout="' + x.id + '" style="display:none;margin-top:8px"></div></div>' : "") + '</div>';
      }).join("") + '</div>' +

      '<div class="al-card"><h2>✨ Scan for more</h2><p class="al-sub">Ask the AI to hunt for 5 brand-new opportunities anywhere in the world, scored the same way. Optional: steer it.</p><div class="al-row"><input class="op-in" id="opHint" placeholder="Optional: e.g. ideas around trucking, or something in Costa Rica" style="flex:1;min-width:240px"><button class="al-btn p" id="opScan">🌍 Scan the world</button></div><div class="al-out" id="opScanOut" style="display:none;margin-top:10px"></div></div>' +

      '<div class="al-card"><h2>🇵🇦 Living half the year in Panama: what to know</h2><ul class="op-ul"><li>Software and remote-service businesses (like #1 and #2) let you work from Panama with US customers paying in dollars, and Panama uses the dollar too.</li><li>US tax: the Foreign Earned Income Exclusion is up to $132,900 for 2026, but you generally must be abroad about 330 full days in 12 months or be a bona fide resident; half the year usually does NOT qualify.' + src("feie") + ' Talk to a US–Panama cross-border tax advisor before you move.</li><li>Your wife being Panamanian may open a residency path for you; ask an immigration lawyer in Panama.</li></ul><p class="al-sub" style="margin-top:8px">I\'m not a lawyer or tax advisor; these are things to confirm with one.</p></div>';

    root.querySelector("#opGoal").onchange = function () { var v = Math.max(30000, +this.value || 150000); S.ogoal = v; R.save(); render(root, ctx); };
    root.querySelectorAll("[data-ow]").forEach(function (r) { r.oninput = function () { r.nextElementSibling.textContent = r.value + " / 5"; }; r.onchange = function () { S.ow[r.getAttribute("data-ow")] = +r.value; R.save(); render(root, ctx); }; });
    root.querySelectorAll("[data-of]").forEach(function (b) { b.onclick = function () { S.ofilt = b.getAttribute("data-of"); R.save(); render(root, ctx); }; });
    root.querySelectorAll("[data-oo]").forEach(function (b) { b.onclick = function () { var id = b.getAttribute("data-oo"); S.oopen[id] = !S.oopen[id]; R.save(); render(root, ctx); }; });
    root.querySelectorAll("[data-op]").forEach(function (c) { c.onchange = function () { var i = c.getAttribute("data-op"); if (c.checked) { S.oplan[i] = 1; R.toast("✅ Step done. Keep going!"); } else delete S.oplan[i]; R.save(); render(root, ctx); }; });
    root.querySelectorAll("[data-opress]").forEach(function (b) { b.onclick = function () {
      var x = OPPS.filter(function (o) { return o.id === b.getAttribute("data-opress"); })[0], box = root.querySelector('[data-opout="' + x.id + '"]'); box.style.display = "block"; box.innerHTML = "Pressure-testing…";
      R.ai("You are a tough, honest startup advisor. Pressure-test this AI business idea for a founder who needs it to pay him $" + S.ogoal + "/year, has $5K–$50K to start, 20+ hours a week while keeping a day job, and can live in the US or Panama. Don't flatter. Under 350 words with headers: ## Would customers really pay? ## Who will crush this and how to dodge them ## The math to " + "$" + S.ogoal + "/yr ## What would make me say no ## A smarter twist on the idea\n\nIdea: " + x.t + ". " + x.one + " Customers: " + x.who + ". Price: $" + x.price + " " + x.unit + ".", function (t) { box.innerHTML = R.md(t); }).then(function (r) { if (r && r.text) box.innerHTML = R.md(r.text); }).catch(function (e) { box.innerHTML = "Couldn't reach the AI: " + R.esc(e.message || e); });
    }; });
    root.querySelector("#opScan").onclick = function () {
      var box = root.querySelector("#opScanOut"), hint = root.querySelector("#opHint").value.trim(); box.style.display = "block"; box.innerHTML = "Scanning…";
      R.ai("You are a world-class venture scout. Find 5 NEW AI business opportunities anywhere in the world (US, Latin America, Panama, Europe, Asia). Do NOT tailor them to the founder's background. Constraints: must be able to pay the founder $" + S.ogoal + "/year within ~18 months, start with $5K–$50K, be buildable part-time (20 h/week) at first, and be runnable from Panama or anywhere. Avoid these already-listed ideas: " + OPPS.map(function (o) { return o.t; }).join("; ") + "." + (hint ? " Steer toward: " + hint + "." : "") + " For each give: ### Name, one-line pitch, who pays and how much, how many customers to reach the income goal (show the math), the evidence a founder should check (name real data sources to verify, don't invent statistics), biggest risk, and a cheapest test this week. Then score each 1–5 on: demand, path to income, startup cost fit, part-time doable, run from anywhere, hard to copy, safe from big tech.", function (t) { box.innerHTML = R.md(t); }).then(function (r) { if (r && r.text) box.innerHTML = R.md(r.text); R.toast("🌍 Scan done"); }).catch(function (e) { box.innerHTML = "Couldn't reach the AI: " + R.esc(e.message || e); });
    };
  }
  var CSS = '.op-hero{background:linear-gradient(135deg,color-mix(in srgb,#0ea5e9 10%,var(--panel)),var(--panel))}.op-in{box-sizing:border-box;width:100%;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:700 1rem "Instrument Sans",sans-serif}.op-top{border:2px solid #f59e0b;background:linear-gradient(135deg,color-mix(in srgb,#f59e0b 9%,var(--panel)),var(--panel))}.op-badge{display:inline-block;padding:6px 12px;border-radius:99px;background:#f59e0b;color:#111;font:800 .8rem "Instrument Sans",sans-serif;margin-bottom:8px}.op-ul{margin:6px 0 10px;padding-left:20px;line-height:1.6}.op-ul a{font-size:.8rem;font-weight:700}' +
    '.op-prog{font-size:.85rem;color:var(--mute);margin-left:8px}.op-bar{height:10px;border-radius:9px;background:color-mix(in srgb,var(--ink) 8%,transparent);overflow:hidden;margin:6px 0 12px}.op-bar i{display:block;height:100%;background:linear-gradient(90deg,#16a34a,#f59e0b);transition:width .4s}.op-plan{display:flex;flex-direction:column;gap:8px}.op-step{display:grid;grid-template-columns:22px 92px 1fr;gap:10px;align-items:start;padding:10px 12px;border:1.5px solid var(--line);border-radius:12px;cursor:pointer;line-height:1.45;background:var(--panel)}.op-step input{width:18px;height:18px;margin-top:2px;accent-color:#16a34a}.op-step.on{border-color:#16a34a;background:color-mix(in srgb,#16a34a 8%,var(--panel))}.op-step.on span:last-child{text-decoration:line-through;opacity:.7}.op-wk{font-weight:800;color:#f59e0b}.op-quit{margin-top:14px;padding:12px 14px;border-radius:12px;background:color-mix(in srgb,#16a34a 10%,var(--panel));border-left:4px solid #16a34a;line-height:1.5}' +
    '.op-list{display:flex;flex-direction:column}.op-card{padding:0;overflow:hidden}.op-head{display:flex;align-items:center;gap:12px;padding:16px 18px;cursor:pointer}.op-head:hover{background:color-mix(in srgb,var(--ink) 3%,transparent)}.op-rank{font:800 1rem "Instrument Sans",sans-serif;color:var(--mute);width:34px}.op-em{font-size:1.8rem}.op-ttl{flex:1;display:flex;flex-direction:column;gap:3px}.op-ttl b{font-size:1.02rem}.op-ttl small{color:var(--mute)}.op-conf{font-weight:800}.op-conf.r{color:#16a34a}.op-conf.q{color:#f59e0b}.op-conf.y{color:#2563eb}.op-score{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font:800 1.1rem "Instrument Sans",sans-serif;background:conic-gradient(#16a34a calc(var(--s)*1%),color-mix(in srgb,var(--ink) 10%,transparent) 0);position:relative}.op-score::before{content:"";position:absolute;inset:5px;border-radius:50%;background:var(--panel)}.op-score{isolation:isolate}.op-score{z-index:0}.op-score::before{z-index:-1}.op-chev{color:var(--mute)}.op-body{padding:0 18px 18px 64px;line-height:1.55}.op-body h4{margin:12px 0 4px}' +
    '.op-meters{display:grid;grid-template-columns:200px 1fr;gap:6px 12px;align-items:center;margin:12px 0;font-size:.85rem}.op-meters i{height:8px;border-radius:8px;background:color-mix(in srgb,var(--ink) 8%,transparent);overflow:hidden}.op-meters b{display:block;height:100%;background:#16a34a;border-radius:8px}.op-test{padding:10px 12px;border-radius:12px;background:color-mix(in srgb,#2563eb 9%,var(--panel));border-left:4px solid #2563eb}@media(max-width:700px){.op-body{padding-left:18px}.op-meters{grid-template-columns:1fr}.op-step{grid-template-columns:22px 1fr}.op-wk{grid-column:2}}';
  window.AIOpps = { render: render, css: CSS, _opps: OPPS };
})();
