// lib/filings.js — Filing Files page: reads public SEC EDGAR data for logged-in users.
// Reached through /api/schwab/fil-<action> (see api/schwab/[action].js) so the site stays within Vercel's function limit.
// Actions (GET): photo · img · opts?sym= (CBOE delayed options) · earn?sym= (Alpha Vantage) · status · lookup?q= · list?cik= · doc?cik=&acc=&doc= · facts?cik= · f4?cik=&acc=&doc= · owner?cik=
// Vercel env vars: SEC_CONTACT (required) and PIXABAY_KEY (optional, free: real photos in videos; PEXELS_KEY also works).
// Old note: SEC_CONTACT — an email the SEC can reach (the SEC requires one in every request's User-Agent).
// Only sec.gov hosts are ever called, and every input is checked, so this can't be used to fetch anything else.

const UA = () => `Revatour Filing Files ${process.env.SEC_CONTACT || ''}`.trim();
const CIK = /^\d{1,10}$/, ACC = /^\d{10}-\d{2}-\d{6}$/, DOC = /^[A-Za-z0-9][A-Za-z0-9._\-\/]{0,180}$/;
const pad = (c) => String(c).padStart(10, '0');
let tickers = null, tickersAt = 0;

async function sec(url, as) {
  const r = await fetch(url, { headers: { 'User-Agent': UA(), 'Accept-Encoding': 'gzip, deflate' } });
  if (!r.ok) { const e = new Error('SEC said ' + r.status); e.status = r.status; throw e; }
  return as === 'text' ? r.text() : r.json();
}
async function whoami(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try {
    const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
    if (!r.ok) return null; const u = await r.json(); return u && u.id ? u : null;
  } catch (e) { return null; }
}
function htmlToText(h) {
  return String(h)
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<ix:header[\s\S]*?<\/ix:header>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d|table)>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#8217;|&#x2019;|&rsquo;/gi, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"').replace(/&#8212;|&mdash;/gi, '—').replace(/&#\d+;/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const tag = (x, t) => { const m = new RegExp('<' + t + '>\\s*(?:<value>)?\\s*([^<]*)', 'i').exec(x); return m ? m[1].trim() : ''; };
function parseF4(xml) {
  const owners = []; const re = /<reportingOwner>([\s\S]*?)<\/reportingOwner>/gi; let m;
  while ((m = re.exec(xml))) {
    const o = m[1];
    owners.push({ cik: tag(o, 'rptOwnerCik'), name: tag(o, 'rptOwnerName'), director: /<isDirector>\s*(1|true)/i.test(o), officer: /<isOfficer>\s*(1|true)/i.test(o), ten: /<isTenPercentOwner>\s*(1|true)/i.test(o), title: tag(o, 'officerTitle') });
  }
  const tx = []; const tr = /<(nonDerivativeTransaction|derivativeTransaction)>([\s\S]*?)<\/\1>/gi;
  while ((m = tr.exec(xml))) {
    const t = m[2];
    tx.push({ deriv: m[1][0] === 'd', title: tag(t, 'securityTitle'), date: tag(t, 'transactionDate'), code: tag(t, 'transactionCode'), shares: +tag(t, 'transactionShares') || 0, price: +tag(t, 'transactionPricePerShare') || 0, ad: tag(t, 'transactionAcquiredDisposedCode'), after: +tag(t, 'sharesOwnedFollowingTransaction') || 0, plan: /10b5-1/i.test(xml) });
  }
  const fn = []; const fr = /<footnote id="([^"]+)">([\s\S]*?)<\/footnote>/gi;
  while ((m = fr.exec(xml))) fn.push({ id: m[1], text: m[2].replace(/\s+/g, ' ').trim().slice(0, 600) });
  return { issuer: tag(xml, 'issuerName'), period: tag(xml, 'periodOfReport'), owners, tx, footnotes: fn.slice(0, 12), plan10b51: /<aff10b5One>\s*(1|true)/i.test(xml) };
}
// key annual numbers from XBRL company facts (10-K, full fiscal year)
const PICK = {
  rev: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax'],
  cogs: ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold'],
  ni: ['NetIncomeLoss', 'ProfitLoss'], cfo: ['NetCashProvidedByUsedInOperatingActivities'], ebit: ['OperatingIncomeLoss'],
  ar: ['AccountsReceivableNetCurrent'], inv: ['InventoryNet'], ta: ['Assets'], tl: ['Liabilities'], ca: ['AssetsCurrent'], cl: ['LiabilitiesCurrent'],
  re: ['RetainedEarningsAccumulatedDeficit'], eq: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
  ltd: ['LongTermDebtNoncurrent', 'LongTermDebt'], ppe: ['PropertyPlantAndEquipmentNet'], dep: ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization', 'Depreciation'],
  sga: ['SellingGeneralAndAdministrativeExpense'], rd: ['ResearchAndDevelopmentExpense', 'ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost'], tax: ['IncomeTaxExpenseBenefit'], intx: ['InterestExpense', 'InterestExpenseNonoperating'], buyb: ['PaymentsForRepurchaseOfCommonStock'], cash: ['CashAndCashEquivalentsAtCarryingValue'], sbc: ['ShareBasedCompensation'], capex: ['PaymentsToAcquirePropertyPlantAndEquipment']
};
function annual(facts) {
  const g = (facts.facts || {})['us-gaap'] || {}, out = {}, shares = ((facts.facts || {}).dei || {}).EntityCommonStockSharesOutstanding;
  Object.keys(PICK).forEach((k) => {
    for (const t of PICK[k]) {
      const u = g[t] && g[t].units && (g[t].units.USD || g[t].units['USD/shares']); if (!u) continue;
      const rows = u.filter((x) => x.form === '10-K' && x.fy && (x.fp === 'FY') && (!x.start || (new Date(x.end) - new Date(x.start)) > 300 * 864e5));
      if (!rows.length) continue;
      const by = {}; rows.forEach((x) => { const y = +String(x.end).slice(0, 4); if (!by[y] || x.filed > by[y].filed) by[y] = x; });
      Object.keys(by).forEach((y) => { (out[y] = out[y] || {})[k] = by[y].val; });
      break;
    }
  });
  if (shares && shares.units && shares.units.shares) shares.units.shares.forEach((x) => { const y = +String(x.end).slice(0, 4); if (out[y] && x.form === '10-K') out[y].sh = x.val; });
  const years = Object.keys(out).map(Number).sort().slice(-7);
  return years.map((y) => Object.assign({ y }, out[y]));
}

function optSummary(j, sym) {
  const d = j.data || j, price = +(d.current_price || d.close || d.last_trade_price || 0), rows = [];
  (d.options || []).forEach((o) => { const m = /^(.+?)(\d{6})([CP])(\d{8})$/.exec(String(o.option || '')); if (!m) return; rows.push({ exp: '20' + m[2].slice(0, 2) + '-' + m[2].slice(2, 4) + '-' + m[2].slice(4, 6), cp: m[3], k: +m[4] / 1000, oi: +o.open_interest || 0, vol: +o.volume || 0, iv: +o.iv || 0, px: +(o.last_trade_price || ((+o.bid + +o.ask) / 2) || 0) }); });
  if (!rows.length || !price) return { error: 'No options data for ' + sym };
  const now = Date.now(), exps = [...new Set(rows.map((x) => x.exp))].sort(), days = (e) => Math.round((new Date(e + 'T16:00:00Z') - now) / 864e5);
  const exp = exps.find((e) => days(e) >= 14) || exps[exps.length - 1], R = rows.filter((x) => x.exp === exp && x.k > price * .6 && x.k < price * 1.4), by = {};
  R.forEach((x) => { const b = (by[x.k] = by[x.k] || { k: x.k, c: 0, p: 0, civ: 0, piv: 0 }); if (x.cp === 'C') { b.c += x.oi; b.civ = x.iv; } else { b.p += x.oi; b.piv = x.iv; } });
  const S = Object.values(by).sort((a, b) => a.k - b.k);
  let mp = null, best = Infinity; S.forEach((K) => { let pain = 0; S.forEach((s) => { pain += s.c * Math.max(0, K.k - s.k) + s.p * Math.max(0, s.k - K.k); }); if (pain < best) { best = pain; mp = K.k; } });
  const atm = S.reduce((a, b) => (Math.abs(b.k - price) < Math.abs(a.k - price) ? b : a), S[0] || { civ: 0, piv: 0 }), iv = ((atm.civ || 0) + (atm.piv || 0)) / ((atm.civ ? 1 : 0) + (atm.piv ? 1 : 0) || 1), dd = Math.max(1, days(exp));
  const sum = (cp, f) => rows.filter((x) => x.cp === cp).reduce((a, x) => a + x[f], 0);
  const near = S.filter((x) => Math.abs(x.k - price) / price < .25).sort((a, b) => Math.abs(a.k - price) - Math.abs(b.k - price)).slice(0, 24).sort((a, b) => a.k - b.k);
  const hot = rows.filter((x) => x.vol > 0).map((x) => Object.assign(x, { prem: x.vol * 100 * x.px })).sort((a, b) => b.prem - a.prem).slice(0, 5).map((x) => ({ exp: x.exp, cp: x.cp, k: x.k, vol: x.vol, oi: x.oi, prem: Math.round(x.prem) }));
  return { sym, price, exp, days: dd, strikes: near, topCalls: S.slice().sort((a, b) => b.c - a.c).slice(0, 3).map((x) => ({ k: x.k, oi: x.c })), topPuts: S.slice().sort((a, b) => b.p - a.p).slice(0, 3).map((x) => ({ k: x.k, oi: x.p })), maxPain: mp, iv, move: price * iv * Math.sqrt(dd / 365), pcOI: sum('P', 'oi') / (sum('C', 'oi') || 1), pcVol: sum('P', 'vol') / (sum('C', 'vol') || 1), hot, asof: j.timestamp || '' };
}
function ownerIssuers(h) {
  const seen = {}, out = [];
  String(h).split(/<tr[^>]*>/i).forEach((row) => {
    const m = /action=getissuer(?:&amp;|&)CIK=(\d+)[^>]*>([^<]+)</i.exec(row); if (!m || seen[+m[1]]) return;
    seen[+m[1]] = 1;
    const cells = row.split(/<\/td>/i).map((c) => c.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const dates = cells.filter((c) => /^\d{4}-\d{2}-\d{2}$/.test(c));
    out.push({ cik: String(+m[1]), name: m[2].replace(/&amp;/g, '&').trim(), last: dates[0] || '', role: cells[cells.length - 1] && !/^\d/.test(cells[cells.length - 1]) && cells[cells.length - 1] !== m[2].trim() ? cells[cells.length - 1] : '' });
  });
  return out;
}

module.exports = async (req, res, action) => {
  try {
    if (action !== 'img') res.setHeader('Cache-Control', 'no-store');
    if (!(await whoami(req))) return res.status(401).json({ error: 'Please log in again.' });
    const q = req.query || {};
    // stock photos for videos (Pexels, free key) — works without SEC_CONTACT
    if (action === 'photo') {
      const term = String(q.q || '').replace(/[^\w\s-]/g, ' ').trim().slice(0, 60) || 'stock market';
      if (process.env.PIXABAY_KEY) {
        const r = await fetch(`https://pixabay.com/api/?key=${encodeURIComponent(process.env.PIXABAY_KEY)}&q=${encodeURIComponent(term)}&image_type=photo&safesearch=true&per_page=6&orientation=${q.v ? 'vertical' : 'horizontal'}`);
        if (!r.ok) return res.status(200).json({ error: 'Pixabay said ' + r.status });
        const j = await r.json();
        return res.status(200).json({ photos: (j.hits || []).map((p) => ({ src: p.largeImageURL || p.webformatURL, by: p.user, url: p.pageURL })) });
      }
      if (!process.env.PEXELS_KEY) return res.status(200).json({ error: 'PHOTO_KEY missing' });
      const r = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(term)}&per_page=6&orientation=${q.v ? 'portrait' : 'landscape'}`, { headers: { Authorization: process.env.PEXELS_KEY } });
      if (!r.ok) return res.status(200).json({ error: 'Pexels said ' + r.status });
      const j = await r.json();
      return res.status(200).json({ photos: (j.photos || []).map((p) => ({ src: q.v ? p.src.portrait : p.src.landscape, by: p.photographer, url: p.url })) });
    }
    if (action === 'opts') {
      const sym = String(q.sym || '').toUpperCase(); if (!/^[A-Z][A-Z.]{0,6}$/.test(sym)) return res.status(400).json({ error: 'bad symbol' });
      const r = await fetch(`https://cdn.cboe.com/api/global/delayed_quotes/options/${encodeURIComponent(sym)}.json`, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' } });
      if (!r.ok) return res.status(200).json({ error: r.status === 403 || r.status === 404 ? 'No listed options found for ' + sym : 'CBOE said ' + r.status });
      const j = await r.json(); return res.status(200).json(optSummary(j, sym));
    }
    if (action === 'earn') {
      const sym = String(q.sym || '').toUpperCase(); if (!/^[A-Z][A-Z.]{0,6}$/.test(sym)) return res.status(400).json({ error: 'bad symbol' });
      if (!process.env.ALPHAVANTAGE_KEY) return res.status(200).json({ error: 'ALPHAVANTAGE_KEY missing' });
      const r = await fetch(`https://www.alphavantage.co/query?function=EARNINGS&symbol=${encodeURIComponent(sym)}&apikey=${encodeURIComponent(process.env.ALPHAVANTAGE_KEY)}`);
      const j = await r.json().catch(() => ({}));
      if (!j.quarterlyEarnings) return res.status(200).json({ error: j.Note || j.Information ? 'Earnings data limit reached for today. Try again tomorrow.' : 'No earnings history found.' });
      return res.status(200).json({ q: j.quarterlyEarnings.slice(0, 8).map((x) => ({ d: x.reportedDate || x.fiscalDateEnding, rep: +x.reportedEPS, est: +x.estimatedEPS, sp: +x.surprisePercentage })).filter((x) => isFinite(x.rep)).reverse() });
    }
    if (action === 'img') {
      const u = String(q.u || '');
      if (!/^https:\/\/(images\.pexels\.com\/photos|pixabay\.com\/get|cdn\.pixabay\.com\/photo)\/[\w\/.\-?=&%]+$/.test(u)) return res.status(400).json({ error: 'bad image' });
      const r = await fetch(u); if (!r.ok) return res.status(502).json({ error: 'image ' + r.status });
      const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 4000000) return res.status(413).json({ error: 'too big' });
      res.setHeader('Content-Type', r.headers.get('content-type') || 'image/jpeg'); res.setHeader('Cache-Control', 'private, max-age=86400');
      return res.status(200).send(buf);
    }
    if (!process.env.SEC_CONTACT) return res.status(200).json({ ready: false, photos: !!(process.env.PIXABAY_KEY || process.env.PEXELS_KEY), error: 'The site needs a SEC_CONTACT email in Vercel first (see the Setup box on the Case Board).' });
    if (action === 'status') return res.status(200).json({ ready: true, photos: !!(process.env.PIXABAY_KEY || process.env.PEXELS_KEY) });

    if (action === 'lookup') {
      const s = String(q.q || '').trim().toUpperCase(); if (!s || s.length > 60) return res.status(400).json({ error: 'Type a ticker or company name.' });
      if (!tickers || Date.now() - tickersAt > 864e5) { tickers = Object.values(await sec('https://www.sec.gov/files/company_tickers.json')); tickersAt = Date.now(); }
      const exact = tickers.filter((t) => t.ticker === s), name = tickers.filter((t) => t.ticker !== s && String(t.title).toUpperCase().includes(s));
      return res.status(200).json({ hits: exact.concat(name).slice(0, 12).map((t) => ({ cik: t.cik_str, ticker: t.ticker, name: t.title })) });
    }
    const cik = String(q.cik || ''); if (!CIK.test(cik)) return res.status(400).json({ error: 'Bad company id.' });

    if (action === 'list') {
      const j = await sec(`https://data.sec.gov/submissions/CIK${pad(cik)}.json`), r = j.filings && j.filings.recent || {};
      const n = Math.min((r.form || []).length, 600), list = [];
      for (let i = 0; i < n; i++) list.push({ form: r.form[i], date: r.filingDate[i], acc: r.accessionNumber[i], doc: r.primaryDocument[i], desc: r.primaryDocDescription[i], items: r.items ? r.items[i] : '', report: r.reportDate ? r.reportDate[i] : '' });
      const a = j.addresses && j.addresses.business || {};
      return res.status(200).json({ company: { cik, name: j.name, tickers: j.tickers, exchanges: j.exchanges, sic: j.sic, sicDesc: j.sicDescription, state: j.stateOfIncorporation, fy: j.fiscalYearEnd, city: [a.city, a.stateOrCountry].filter(Boolean).join(', '), formerNames: (j.formerNames || []).map((f) => f.name + ' (until ' + String(f.to).slice(0, 10) + ')'), website: j.website, category: j.category }, filings: list });
    }
    if (action === 'doc' || action === 'f4') {
      const acc = String(q.acc || ''), doc = String(q.doc || '');
      if (!ACC.test(acc) || !DOC.test(doc) || doc.includes('..')) return res.status(400).json({ error: 'Bad filing link.' });
      const d = action === 'f4' ? doc.replace(/^xsl[^/]*\//i, '') : doc;
      const url = `https://www.sec.gov/Archives/edgar/data/${+cik}/${acc.replace(/-/g, '')}/${d}`;
      const raw = await sec(url, 'text');
      if (action === 'f4') return res.status(200).json(Object.assign({ url }, parseF4(raw)));
      const text = /\.(txt)$/i.test(d) ? raw : htmlToText(raw);
      return res.status(200).json({ url, chars: text.length, text: text.slice(0, 400000) });
    }
    if (action === 'facts') {
      const j = await sec(`https://data.sec.gov/api/xbrl/companyfacts/CIK${pad(cik)}.json`);
      return res.status(200).json({ name: j.entityName, years: annual(j) });
    }
    if (action === 'owner') {
      const h = await sec(`https://www.sec.gov/cgi-bin/own-disp?action=getowner&CIK=${pad(cik)}`, 'text');
      const out = ownerIssuers(h);
      return res.status(200).json({ issuers: out.slice(0, 40) });
    }
    return res.status(404).json({ error: 'Unknown action' });
  } catch (e) {
    return res.status(200).json({ error: e.status === 404 ? 'The SEC has no data for that.' : e.status === 403 ? 'The SEC blocked the request. Check SEC_CONTACT is a real email.' : 'SEC request failed: ' + e.message });
  }
};
module.exports._t = { htmlToText, parseF4, annual, ownerIssuers, optSummary };
