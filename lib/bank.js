// lib/bank.js — Budget Review: link a bank account through Plaid and pull transactions.
// Reached through /api/schwab/bank-<action> (see api/schwab/[action].js) so the site stays within Vercel's function limit.
// Actions: status (GET), link (POST: make a Link token), exchange (POST: save the connection), sync (POST: new transactions), disconnect (POST)
// Vercel env vars: PLAID_CLIENT_ID, PLAID_SECRET, PLAID_ENV (sandbox | production; default production), SUPABASE_URL, SUPABASE_ANON_KEY
// Optional: PLAID_REDIRECT_URI (only if you register one in the Plaid dashboard for OAuth banks).
// The Plaid access token is encrypted (AES-256-GCM, key derived from PLAID_SECRET) and kept in the user's own ss_bank row (RLS).
// Nothing here returns or stores account numbers.

const crypto = require('crypto');
const base = () => (String(process.env.PLAID_ENV || 'production').toLowerCase() === 'sandbox' ? 'https://sandbox.plaid.com' : 'https://production.plaid.com');
const configured = () => !!(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET);
const key = () => crypto.createHash('sha256').update('bank-enc:' + (process.env.PLAID_SECRET || '')).digest();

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
const rest = (u, path, opt) => fetch(`${process.env.SUPABASE_URL}/rest/v1/ss_bank${path}`, Object.assign({}, opt, {
  headers: Object.assign({ apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' }, (opt && opt.headers) || {}) }));
async function loadConn(u) { const r = await rest(u, `?user_id=eq.${u.id}&select=enc`); if (!r.ok) return null; const rows = await r.json(); return rows[0] ? unseal(rows[0].enc) : null; }
async function saveConn(u, c) {
  const r = await rest(u, '', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ user_id: u.id, enc: seal(c), updated_at: new Date().toISOString() }) });
  if (!r.ok) { const t = await r.text(); const e = new Error(/ss_bank/.test(t) ? 'Run supabase/budget.sql in Supabase first.' : 'Could not save the bank link.'); e.status = 500; throw e; }
}
async function plaid(path, body) {
  const r = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ client_id: process.env.PLAID_CLIENT_ID, secret: process.env.PLAID_SECRET }, body)) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.display_message || j.error_message || ('Plaid error ' + r.status)); e.status = r.status === 400 ? 400 : 502; e.code = j.error_code; throw e; }
  return j;
}
const clean = (s) => String(s || '').replace(/\d{4,}/g, '•••').replace(/\s+/g, ' ').trim().slice(0, 200);

module.exports = async (req, res, action) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const u = await whoami(req);
    if (!u) return res.status(401).json({ error: 'Please log in again.' });
    if (!configured()) return res.status(200).json({ configured: false, connected: false });
    const body = (req.body && typeof req.body === 'object') ? req.body : {};

    if (action === 'status') {
      const c = await loadConn(u);
      return res.status(200).json({ configured: true, env: base().includes('sandbox') ? 'sandbox' : 'production', connected: !!c, bank: c ? c.bank : null, synced: c ? c.synced || null : null });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

    if (action === 'link') {
      const opts = { client_name: 'Revatour', user: { client_user_id: u.id }, products: ['transactions'], transactions: { days_requested: 730 }, country_codes: ['US'], language: 'en' };
      if (process.env.PLAID_REDIRECT_URI) opts.redirect_uri = process.env.PLAID_REDIRECT_URI;
      const j = await plaid('/link/token/create', opts);
      return res.status(200).json({ link_token: j.link_token });
    }
    if (action === 'exchange') {
      const pt = String(body.public_token || ''); if (!pt) return res.status(400).json({ error: 'Missing token' });
      const j = await plaid('/item/public_token/exchange', { public_token: pt });
      await saveConn(u, { at: j.access_token, item: j.item_id, bank: String(body.bank || 'Your bank').slice(0, 60), cursor: '', synced: null });
      return res.status(200).json({ ok: true });
    }
    if (action === 'sync') {
      const c = await loadConn(u); if (!c) return res.status(200).json({ connected: false });
      let cursor = c.cursor || '', added = [], modified = [], removed = [], more = true, pages = 0, accounts = {};
      while (more && pages < 12) {
        const j = await plaid('/transactions/sync', Object.assign({ access_token: c.at, count: 500 }, cursor ? { cursor } : {}));
        (j.accounts || []).forEach((a) => { accounts[a.account_id] = { name: clean(a.name), type: a.subtype || a.type, bal: a.balances ? a.balances.current : null }; });
        added = added.concat(j.added || []); modified = modified.concat(j.modified || []); removed = removed.concat(j.removed || []);
        cursor = j.next_cursor; more = !!j.has_more; pages++;
      }
      if (!Object.keys(accounts).length) {
        try { const a = await plaid('/accounts/get', { access_token: c.at }); (a.accounts || []).forEach((x) => { accounts[x.account_id] = { name: clean(x.name), type: x.subtype || x.type, bal: x.balances ? x.balances.current : null }; }); } catch (e) {}
      }
      const map = (t) => ({ id: 'p_' + String(t.transaction_id).slice(0, 70), d: t.date, descr: clean(t.merchant_name || t.name), amt: Math.round(-Number(t.amount) * 100) / 100,
        pcat: t.personal_finance_category ? t.personal_finance_category.primary : '', acct: (accounts[t.account_id] || {}).name || 'Bank', pending: !!t.pending });
      c.cursor = cursor; c.synced = new Date().toISOString(); await saveConn(u, c);
      return res.status(200).json({ connected: true, bank: c.bank, added: added.filter((t) => !t.pending).map(map), modified: modified.filter((t) => !t.pending).map(map),
        removed: removed.map((t) => 'p_' + String(t.transaction_id).slice(0, 70)), accounts: Object.values(accounts), more });
    }
    if (action === 'disconnect') {
      const c = await loadConn(u);
      if (c) { try { await plaid('/item/remove', { access_token: c.at }); } catch (e) {} }
      await rest(u, `?user_id=eq.${u.id}`, { method: 'DELETE' });
      return res.status(200).json({ configured: true, connected: false });
    }
    return res.status(404).json({ error: 'Unknown action' });
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message || 'Bank request failed', code: e.code || undefined });
  }
};
