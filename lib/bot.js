// lib/bot.js — Trading Bot page: talks to Alpaca for the logged-in user.
// Reached through /api/schwab/bot-<action> (see api/schwab/[action].js) so the site stays within Vercel's function limit.
// Actions: status (GET) · connect · disconnect · scan · bars · tick · order · replace · cancel · flat (POST)
// Vercel env vars: SUPABASE_URL, SUPABASE_ANON_KEY, and one secret used to lock the keys:
//   BOT_SECRET (recommended, any long random text). Falls back to SCHWAB_APP_SECRET or PLAID_SECRET if those exist.
// The user's Alpaca key + secret are encrypted (AES-256-GCM) and kept in their own ss_bot row (RLS). They never go back to the browser.
// No account number is ever returned.

const crypto = require('crypto');
const SECRET = () => process.env.BOT_SECRET || process.env.SCHWAB_APP_SECRET || process.env.PLAID_SECRET || '';
const key = () => crypto.createHash('sha256').update('bot-enc:' + SECRET()).digest();
const DATA = 'https://data.alpaca.markets';
const PAPER = 'https://paper-api.alpaca.markets', LIVE = 'https://api.alpaca.markets';
const SYM = /^[A-Z]{1,5}(\.[A-Z])?$/;
const MAX_NOTIONAL = 25000, MAX_QTY = 5000;

function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}
function unseal(s) {
  try {
    const b = Buffer.from(String(s), 'base64url'), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch (e) { return null; }
}
async function whoami(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try {
    const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` } });
    if (!r.ok) return null; const u = await r.json(); return u && u.id ? { id: u.id, token } : null;
  } catch (e) { return null; }
}
const rest = (u, path, opt) => fetch(`${process.env.SUPABASE_URL}/rest/v1/ss_bot${path}`, Object.assign({}, opt, {
  headers: Object.assign({ apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, (opt && opt.headers) || {}) }));
async function loadConn(u) { const r = await rest(u, `?user_id=eq.${u.id}&select=enc`); if (!r.ok) return null; const rows = await r.json(); return rows[0] ? unseal(rows[0].enc) : null; }
async function saveConn(u, c) {
  const r = await rest(u, '', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ user_id: u.id, enc: seal(c), updated_at: new Date().toISOString() }) });
  if (!r.ok) { const t = await r.text(); const e = new Error(/ss_bot/.test(t) ? 'Run supabase/bot.sql in Supabase first (see the Launch checklist tab).' : 'Could not save your Alpaca keys.'); e.status = 500; throw e; }
}
function err(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }

async function ap(c, base, path, opt) {
  const r = await fetch(base + path, Object.assign({}, opt, { headers: Object.assign({ 'APCA-API-KEY-ID': c.k, 'APCA-API-SECRET-KEY': c.s, 'Content-Type': 'application/json' }, (opt && opt.headers) || {}) }));
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
  if (!r.ok) {
    const m = (j && (j.message || j.msg)) || txt.slice(0, 160) || ('Alpaca error ' + r.status);
    throw err('Alpaca said: ' + m + (r.status === 401 ? ' (check your keys)' : ''), r.status === 401 ? 401 : r.status === 403 ? 403 : r.status === 422 ? 422 : 502);
  }
  return j;
}
const trade = (c, path, opt) => ap(c, c.live ? LIVE : PAPER, path, opt);
const data = (c, path) => ap(c, DATA, path);
const qs = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
const syms = (a, n) => [...new Set((Array.isArray(a) ? a : []).map((s) => String(s || '').toUpperCase().trim()).filter((s) => SYM.test(s)))].slice(0, n || 50);
const slim = (b) => ({ t: Date.parse(b.t), o: b.o, h: b.h, l: b.l, c: b.c, v: b.v, vw: b.vw });
function acct(a) {
  return { equity: +a.equity, last_equity: +a.last_equity, cash: +a.cash, buying_power: +a.buying_power, daytrading_buying_power: +a.daytrading_buying_power,
    multiplier: +a.multiplier, status: a.status, shorting_enabled: !!a.shorting_enabled, trading_blocked: !!a.trading_blocked, account_blocked: !!a.account_blocked, currency: a.currency };
}
function ord(o) {
  return { id: o.id, cid: o.client_order_id, sym: o.symbol, side: o.side, type: o.type, cls: o.order_class, role: o.group_role || null, qty: +o.qty, filled: +o.filled_qty,
    avg: o.filled_avg_price == null ? null : +o.filled_avg_price, lim: o.limit_price == null ? null : +o.limit_price, stop: o.stop_price == null ? null : +o.stop_price,
    status: o.status, at: o.submitted_at, filled_at: o.filled_at, legs: Array.isArray(o.legs) ? o.legs.map(ord) : [] };
}
// all pages of a multi-symbol bars request (kept under ~8 s)
async function barsAll(c, q, maxPages) {
  const out = {}; let tok = null, pages = 0; const t0 = Date.now();
  do {
    const j = await data(c, '/v2/stocks/bars?' + qs(Object.assign({}, q, { limit: 10000, page_token: tok })));
    Object.entries((j && j.bars) || {}).forEach(([s, a]) => { (out[s] = out[s] || []).push(...a.map(slim)); });
    tok = j && j.next_page_token; pages++;
  } while (tok && pages < (maxPages || 8) && Date.now() - t0 < 8000);
  return { bars: out, more: !!tok };
}
async function feedOf(c, ask) {
  if (ask === 'iex' || ask === 'sip') return ask;
  return c.feed || 'iex';
}

module.exports = async (req, res, action) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const u = await whoami(req);
    if (!u) return res.status(401).json({ error: 'Please log in again.' });
    if (!SECRET()) return res.status(200).json({ ready: false, error: 'The site owner needs to add a BOT_SECRET in Vercel first (see the Launch checklist tab).' });
    const body = (req.body && typeof req.body === 'object') ? req.body : {};

    if (action === 'status') {
      const c = await loadConn(u);
      if (!c) return res.status(200).json({ ready: true, connected: false });
      try { const a = await trade(c, '/v2/account'); return res.status(200).json({ ready: true, connected: true, live: !!c.live, feed: c.feed || 'iex', account: acct(a) }); }
      catch (e) { return res.status(200).json({ ready: true, connected: true, live: !!c.live, feed: c.feed || 'iex', error: e.message }); }
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

    if (action === 'connect') {
      const k = String(body.key || '').trim(), s = String(body.secret || '').trim(), live = body.live === true;
      if (!/^[A-Z0-9]{16,40}$/i.test(k) || s.length < 20 || s.length > 100) return res.status(400).json({ error: 'That key or secret does not look right. Copy both again from Alpaca.' });
      if (live && body.confirm !== 'LIVE') return res.status(400).json({ error: 'Type LIVE to connect a real-money account.' });
      const c = { k, s, live, feed: 'iex' };
      const a = await trade(c, '/v2/account');
      try { await data(c, '/v2/stocks/snapshots?' + qs({ symbols: 'SPY', feed: 'sip' })); c.feed = 'sip'; } catch (e) { c.feed = 'iex'; }
      await saveConn(u, c);
      return res.status(200).json({ ok: true, live, feed: c.feed, account: acct(a) });
    }
    if (action === 'disconnect') { await rest(u, `?user_id=eq.${u.id}`, { method: 'DELETE' }); return res.status(200).json({ ok: true }); }

    const c = await loadConn(u);
    if (!c) return res.status(200).json({ connected: false, error: 'Connect your Alpaca account first.' });

    // Historical bars for the backtester. Older data uses the full market feed (free plans get all exchanges except the last 15 minutes).
    if (action === 'bars') {
      const list = syms(body.symbols, 100); if (!list.length) return res.status(400).json({ error: 'No symbols' });
      const tf = ['1Min', '2Min', '5Min', '15Min', '1Day'].includes(body.timeframe) ? body.timeframe : '2Min';
      const start = new Date(body.start), end = new Date(body.end);
      if (isNaN(start) || isNaN(end) || end <= start) return res.status(400).json({ error: 'Bad dates' });
      const capEnd = new Date(Math.min(end.getTime(), Date.now() - 16 * 60000));
      let feed = body.feed === 'iex' ? 'iex' : 'sip';
      try { const r = await barsAll(c, { symbols: list.join(','), timeframe: tf, start: start.toISOString(), end: capEnd.toISOString(), feed, adjustment: 'split' }, body.pages); return res.status(200).json(Object.assign({ feed }, r)); }
      catch (e) { if (feed === 'sip') { feed = 'iex'; const r = await barsAll(c, { symbols: list.join(','), timeframe: tf, start: start.toISOString(), end: end.toISOString(), feed, adjustment: 'split' }, body.pages); return res.status(200).json(Object.assign({ feed }, r)); } throw e; }
    }

    // Find today's gappers: movers + most actives + the page's own list → snapshots → 20-day average volume → shortable check
    if (action === 'scan') {
      const gapMin = Math.max(0.5, Math.min(50, +body.gap || 2.5)) / 100, avgMin = Math.max(0, +body.avgVol || 300000), pMin = Math.max(0, +body.minPrice || 0), pMax = +body.maxPrice || 0;
      const feed = await feedOf(c, body.feed);
      const pool = new Set(syms(body.extra, 400));
      try { const m = await data(c, '/v1beta1/screener/stocks/movers?top=50'); [...(m.gainers || []), ...(m.losers || [])].forEach((x) => SYM.test(x.symbol) && pool.add(x.symbol)); } catch (e) {}
      try { const m = await data(c, '/v1beta1/screener/stocks/most-actives?top=100&by=volume'); (m.most_actives || []).forEach((x) => SYM.test(x.symbol) && pool.add(x.symbol)); } catch (e) {}
      const all = [...pool].slice(0, 500), snaps = {};
      for (let i = 0; i < all.length; i += 100) {
        const j = await data(c, '/v2/stocks/snapshots?' + qs({ symbols: all.slice(i, i + 100).join(','), feed }));
        Object.assign(snaps, j || {});
      }
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
      const cand = [];
      Object.entries(snaps).forEach(([s, x]) => {
        if (!x || !x.dailyBar) return;
        const dDay = String(x.dailyBar.t || '').slice(0, 10), isToday = dDay === today;
        const prevC = isToday ? (x.prevDailyBar && x.prevDailyBar.c) : x.dailyBar.c;
        const open = isToday ? x.dailyBar.o : (x.latestTrade && x.latestTrade.p);
        const last = (x.latestTrade && x.latestTrade.p) || x.dailyBar.c;
        if (!prevC || !open) return;
        const gap = (open - prevC) / prevC;
        if (Math.abs(gap) < gapMin || last < pMin || (pMax && last > pMax)) return;
        cand.push({ sym: s, gap: +(gap * 100).toFixed(2), open, prevClose: prevC, last, chg: +((last - prevC) / prevC * 100).toFixed(2), volToday: isToday ? x.dailyBar.v : 0, live: isToday });
      });
      cand.sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
      const top = cand.slice(0, 60);
      if (top.length) {
        const st = new Date(Date.now() - 40 * 864e5).toISOString(), en = new Date(Date.now() - 16 * 60000).toISOString();
        let db = {}; try { db = (await barsAll(c, { symbols: top.map((x) => x.sym).join(','), timeframe: '1Day', start: st, end: en, feed: 'sip', adjustment: 'split' }, 3)).bars; } catch (e) { try { db = (await barsAll(c, { symbols: top.map((x) => x.sym).join(','), timeframe: '1Day', start: st, end: en, feed: 'iex' }, 3)).bars; } catch (e2) {} }
        top.forEach((x) => {
          const a = (db[x.sym] || []).filter((b) => new Date(b.t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) < today).slice(-20);
          x.avgVol = a.length ? Math.round(a.reduce((s, b) => s + b.v, 0) / a.length) : 0;
        });
      }
      const pass = top.filter((x) => x.avgVol >= avgMin).slice(0, 40);
      await Promise.all(pass.map(async (x) => { try { const a = await trade(c, '/v2/assets/' + x.sym); x.tradable = !!a.tradable; x.shortable = !!(a.shortable && a.easy_to_borrow); } catch (e) { x.tradable = true; x.shortable = false; } }));
      return res.status(200).json({ feed, scanned: all.length, found: pass.filter((x) => x.tradable !== false), near: top.filter((x) => x.avgVol < avgMin).slice(0, 10).map((x) => ({ sym: x.sym, gap: x.gap, avgVol: x.avgVol })) });
    }

    // One call per loop: today's 2-minute bars, last prices, account, positions and today's orders
    if (action === 'tick') {
      const list = syms(body.symbols, 30), feed = await feedOf(c, body.feed);
      const out = { feed, now: Date.now(), bars: {}, last: {} };
      const jobs = [trade(c, '/v2/account').then((a) => { out.account = acct(a); }),
        trade(c, '/v2/positions').then((p) => { out.positions = (p || []).map((x) => ({ sym: x.symbol, qty: +x.qty, side: x.side, avg: +x.avg_entry_price, last: +x.current_price, upl: +x.unrealized_pl })); }),
        trade(c, '/v2/orders?' + qs({ status: 'all', after: new Date(Date.now() - 20 * 3600e3).toISOString(), limit: 500, nested: 'true', direction: 'asc' })).then((o) => { out.orders = (o || []).map(ord); }),
        trade(c, '/v2/clock').then((k) => { out.clock = { open: !!k.is_open, next_open: k.next_open, next_close: k.next_close, ts: k.timestamp }; })];
      if (list.length) {
        const since = body.since ? new Date(+body.since).toISOString() : new Date(Date.now() - 8 * 3600e3).toISOString();
        jobs.push(barsAll(c, { symbols: list.join(','), timeframe: '2Min', start: since, feed }, 3).then((r) => { out.bars = r.bars; }));
        jobs.push(data(c, '/v2/stocks/trades/latest?' + qs({ symbols: list.join(','), feed })).then((j) => { Object.entries((j && j.trades) || {}).forEach(([s, t]) => { out.last[s] = { p: t.p, t: Date.parse(t.t) }; }); }));
      }
      await Promise.all(jobs);
      return res.status(200).json(out);
    }

    // Place orders (each must be a limit order, day or gtc; bracket legs allowed). Hard caps protect against a runaway bug.
    if (action === 'order') {
      const list = Array.isArray(body.orders) ? body.orders.slice(0, 6) : [];
      if (!list.length) return res.status(400).json({ error: 'No orders' });
      const results = [];
      for (const o of list) {
        const sym = String(o.symbol || '').toUpperCase(), qty = Math.floor(+o.qty), side = o.side === 'sell' ? 'sell' : o.side === 'buy' ? 'buy' : '';
        const lim = +o.limit_price;
        if (!SYM.test(sym) || !side || !(qty > 0) || qty > MAX_QTY || !(lim > 0) || qty * lim > MAX_NOTIONAL) { results.push({ ok: false, error: 'Blocked by safety caps (max ' + MAX_QTY + ' shares and $' + MAX_NOTIONAL + ' per order).' }); continue; }
        const p = { symbol: sym, qty: String(qty), side, type: 'limit', time_in_force: o.tif === 'gtc' ? 'gtc' : 'day', limit_price: String(lim), client_order_id: String(o.cid || '').replace(/[^\w\-]/g, '').slice(0, 48) || undefined };
        if (o.tp && o.sl) { p.order_class = 'bracket'; p.take_profit = { limit_price: String(+o.tp) }; p.stop_loss = { stop_price: String(+o.sl) }; }
        else if (o.sl) { p.order_class = 'oto'; p.stop_loss = { stop_price: String(+o.sl) }; }
        try { const r = await trade(c, '/v2/orders', { method: 'POST', body: JSON.stringify(p) }); results.push({ ok: true, order: ord(r) }); }
        catch (e) { results.push({ ok: false, error: e.message }); }
      }
      return res.status(200).json({ results });
    }
    if (action === 'replace') {
      const id = String(body.id || ''); if (!/^[\w-]{10,64}$/.test(id)) return res.status(400).json({ error: 'Bad order id' });
      const p = {}; if (+body.stop_price > 0) p.stop_price = String(+body.stop_price); if (+body.limit_price > 0) p.limit_price = String(+body.limit_price);
      const r = await trade(c, '/v2/orders/' + id, { method: 'PATCH', body: JSON.stringify(p) });
      return res.status(200).json({ ok: true, order: ord(r) });
    }
    if (action === 'cancel') {
      if (body.id) { const id = String(body.id); if (!/^[\w-]{10,64}$/.test(id)) return res.status(400).json({ error: 'Bad order id' }); await trade(c, '/v2/orders/' + id, { method: 'DELETE' }); }
      else await trade(c, '/v2/orders', { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }
    if (action === 'flat') {
      if (body.symbol) { const s = String(body.symbol).toUpperCase(); if (!SYM.test(s)) return res.status(400).json({ error: 'Bad symbol' }); await trade(c, '/v2/positions/' + s + '?cancel_orders=true', { method: 'DELETE' }); }
      else await trade(c, '/v2/positions?cancel_orders=true', { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }
    return res.status(404).json({ error: 'Unknown action' });
  } catch (e) {
    return res.status(e.status && e.status < 600 ? e.status : 500).json({ error: e.message || 'Something went wrong' });
  }
};
module.exports._t = { seal, unseal, slim, ord };
