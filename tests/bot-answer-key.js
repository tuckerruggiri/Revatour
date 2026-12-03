// Run with:  node tests/bot-answer-key.js   (every case must pass before a Trading Bot rule change ships)
// Tucker's answer key: every rule change must pass ALL of these.
const f = process.argv[2] || require('path').join(__dirname, '..', 'botengine.js');
delete globalThis.BotEngine; require(f); const E = globalThis.BotEngine;
function day(t0, build, cfg) { let K = []; const b = (o, h, l, c, v) => K.push({ t: Date.parse(t0) + K.length * 12e4, o, h, l, c, v: v || 2e5 }); const mark = build(b, () => K.length); return { r: E.runDay(E.prep(K), E.cfgOf(cfg || {})), mark }; }
const cases = [];
const add = (name, want, fn) => cases.push({ name, want, fn });

// ---------- MRVL Dec 2, 3:04 and 3:16 shorts (read from his chart) ----------
const pr6 = ys => Math.round((154.55 - ((ys / 3 + 150) - 214) * 0.011918) * 100) / 100;
function mrvlPM(b, n) { let p = 150; for (let i = 0; i < 150; i++) { b(p, p + .2, p - .15, p + .027); p += .027; }
  b(154.0, 154.6, 154.3, 154.5); b(154.5, 154.55, 154.05, 154.12);
  const C = [[283,190,283,218],[222,215,267,255],[250,205,320,210],[222,168,288,195],[195,172,268,250],[252,250,350,320],[320,268,368,290],[292,230,325,312],[308,290,375,322]];
  const st = n(); C.forEach(c => b(pr6(c[0]), pr6(c[1]), pr6(c[2]), pr6(c[3]))); for (let i = 0; i < 10; i++) { const q = pr6(322) - i * .05; b(q, q + .06, q - .1, q - .06); } return { t304: st + 1, t316: st + 7 }; }
add('MRVL 3:04 PM short (inside bar)', 'trade', () => { const { r, mark } = day('2026-12-02T14:30:00Z', mrvlPM); return r.trades.some(t => t.side === 'S' && t.trig === mark.t304); });
add('MRVL 3:16 PM short (inverted hammer), if first-setup-only were off', 'trade', () => { const { r, mark } = day('2026-12-02T14:30:00Z', mrvlPM, { onePerStock: false }); return r.trades.some(t => t.side === 'S' && t.trig === mark.t316); });
add('MRVL 3:16 PM short with first-setup-only on (already traded)', 'no trade', () => { const { r, mark } = day('2026-12-02T14:30:00Z', mrvlPM); return r.trades.some(t => t.trig === mark.t316); });

// ---------- MRVL candle-6 inverted hammer short ----------
const px5 = ys => Math.round((154.66 - ((ys / 2 + 60) - 78) * 0.01243) * 100) / 100;
add('MRVL candle 6 inverted hammer short', 'trade', () => { const { r, mark } = day('2026-12-02T14:30:00Z', (b, n) => { let p = 150; for (let i = 0; i < 150; i++) { b(p, p + .2, p - .15, p + .027); p += .027; }
  const C = [[90,62,150,65],[72,45,112,55],[57,42,102,92],[92,90,155,135],[135,100,165,116],[116,78,132,130],[125,118,170,137],[138,102,152,128],[130,120,172,143],[148,100,150,133],[128,90,155,148],[143,120,235,220]];
  const st = n(); C.forEach(c => b(px5(c[0]), px5(c[1]), px5(c[2]), px5(c[3]))); for (let i = 0; i < 10; i++) { const q = px5(220) - i * .04; b(q, q + .1, q - .12, q - .05); } return { trig: st + 5 }; });
  return r.trades.some(t => t.side === 'S' && t.trig === mark.trig); });

// ---------- GTLB 9:34 short: trigger at/below VWAP → no ----------
add('GTLB 9:34 short (trigger at VWAP)', 'no trade', () => { const { r } = day('2026-12-02T14:30:00Z', b => { b(30,30.2,26.0,26.3,9e5); b(26.2,26.6,25.8,26.5,3e5); b(26.5,26.95,26.3,26.35,2.5e5); b(26.2,26.3,25.6,25.7,2e5); for (let i = 0; i < 30; i++) b(25.7-i*.05,25.75-i*.05,25.6-i*.05,25.65-i*.05,1e5); });
  return r.trades.some(t => t.side === 'S' && t.trig === 2); });

// ---------- CEG 9:34 short at VWAP → no ----------
add('CEG 9:34 short (at VWAP)', 'no trade', () => { const { r } = day('2026-10-21T13:30:00Z', b => { b(266.3,268.4,265.0,265.2,9e5); b(265.2,266.5,264.6,266.3,6e5); b(266.3,267.05,265.6,266.2,4e5); b(266.0,266.1,265.2,265.4); for (let i = 0; i < 20; i++) b(265.4-i*.08,265.45-i*.08,265.2-i*.08,265.3-i*.08); });
  return r.trades.some(t => t.side === 'S' && t.trig <= 3); });

// ---------- ANET short with VWAP above price → no ----------
add('ANET short with VWAP above price', 'no trade', () => { const { r } = day('2026-10-21T15:00:00Z', b => { for (let i = 0; i < 10; i++) b(188,188.1,187.9,188,6e5);
  b(182,182.3,181.98,182.25,1e4); b(182.25,182.6,182.2,182.55,1e4); b(182.55,182.9,182.5,182.85,1e4); b(182.85,183.2,182.8,183.1,1e4); b(183.1,183.15,182.7,182.75,1e4); b(182.75,182.95,182.72,182.9,1e4); b(182.9,182.92,182.5,182.55,1e4); for (let i = 0; i < 10; i++) b(182.5-i*.1,182.55-i*.1,182.35-i*.1,182.4-i*.1,1e4); });
  return r.trades.some(t => t.side === 'S'); });

// ---------- MRVL 1:20 long: price far ABOVE VWAP → no ----------
add('MRVL 1:20 PM long (price above VWAP)', 'no trade', () => { const { r } = day('2026-12-02T14:30:00Z', b => { let p = 140; for (let i = 0; i < 96; i++) { b(p,p+.3,p-.1,p+.14); p += .14; }
  [[153.4,154.2,153.3,154.1],[154.1,154.85,154.0,154.6],[154.6,154.7,154.0,154.1],[154.1,154.75,154.05,154.6],[154.6,154.8,154.2,154.3],[154.3,154.4,153.6,153.7],[153.7,154.5,153.6,154.4],[154.4,154.7,154.3,154.6],[154.6,154.65,154.0,154.1],[154.1,154.3,153.7,153.8],[153.8,154.35,153.75,154.3],[154.3,154.6,154.2,154.5],[154.5,154.62,154.3,154.35],[154.35,154.4,153.9,154.0],[154.0,154.1,153.7,153.75],[153.75,154.0,153.7,153.95],[153.95,154.0,153.85,153.9],[153.9,154.25,153.88,154.2],[154.2,154.24,154.0,154.05],[154.05,154.22,153.93,154.01]].forEach(x => b(...x));
  for (let i = 0; i < 15; i++) b(154-i*.15,154.05-i*.15,153.8-i*.15,153.85-i*.15); }, { doS: false });
  return r.trades.some(t => t.side === 'L'); });

// ---------- DELL 1:56 long: red turn candle, no red AFTER the turn → no ----------
add('DELL 1:56 PM long (no red candle after the turn)', 'no trade', () => { const { r } = day('2026-12-02T16:00:00Z', b => { for (let i = 0; i < 20; i++) b(52,52.1,51.9,52,1e6);
  b(50,50.05,49.7,49.75,1e5); b(49.55,49.58,49.4,49.45,1e5); b(49.62,49.65,49.42,49.5,1e5); b(49.46,49.52,49.35,49.5,1e5); b(49.5,49.62,49.48,49.6,1e5); for (let i = 0; i < 10; i++) b(49.62+i*.04,49.66+i*.04,49.6+i*.04,49.64+i*.04,1e5); }, { doS: false, vwapGapAtr: 0 });
  return r.trades.length > 0; });

// ---------- HPE 11:06 long: hammer on new lows off a turn from much earlier → no ----------
add('HPE 11:06 AM long (stale turn, new lows)', 'no trade', () => { const { r } = day('2026-10-21T14:00:00Z', b => { for (let i = 0; i < 10; i++) b(60,60.1,59.9,60,1e6);
  b(57.5,57.55,57.2,57.25,1e5); b(57.25,57.3,56.5,56.6,1e5); b(56.6,57.4,56.55,57.35,1e5); b(57.35,57.5,57.3,57.45,1e5); for (let i = 0; i < 20; i++) b(57.45-i*.04,57.47-i*.04,57.38-i*.04,57.4-i*.04,1e5);
  b(56.65,56.66,56.52,56.53,1e5); b(56.53,56.6,56.52,56.58,1e5); b(56.62,56.63,56.55,56.56,1e5); b(56.62,56.66,56.51,56.64,1e5); for (let i = 0; i < 8; i++) b(56.66+i*.05,56.75+i*.05,56.64+i*.05,56.72+i*.05,1e5); }, { doS: false, vwapGapAtr: 0 });
  return r.trades.length > 0; });

// ---------- UPST 10:58 short: turn at 10:00, trigger an hour later → no ----------
add('UPST 10:58 AM short (turn was an hour earlier)', 'no trade', () => { const { r, mark } = day('2025-12-01T14:30:00Z', (b, n) => { let p = 43.8; for (let i = 0; i < 14; i++) { b(p,p+.12,p-.03,p+.08); p += .08; } // 9:30–9:56 rally to ~44.9
  b(44.9,44.98,44.85,44.95); b(44.95,44.97,44.7,44.72);  // 9:58 high, 10:00 TURN (new low, high under prior high)
  for (let i = 0; i < 18; i++) { b(p-i*.05,p-i*.05+.04,p-i*.05-.08,p-i*.05-.06); }  // slide 10:02–10:36 (no green within 2 candles)
  for (let i = 0; i < 10; i++) { const q = 44.0 + i * .08; b(q,q+.1,q-.02,q+.08); } // rally back 10:38–10:56
  const st = n(); b(44.82,44.95,44.8,44.84); b(44.84,44.86,44.7,44.72); for (let i = 0; i < 6; i++) b(44.7,44.75,44.6,44.65); return { trig: st }; }, { vwapGapAtr: 0 });
  return r.trades.some(t => t.side === 'S' && t.trig >= mark.trig - 1); });

// ---------- clean textbook setups that SHOULD trade ----------
add('Textbook long: below VWAP, turn → red → inside bar ($0.11)', 'trade', () => { const { r } = day('2026-12-02T16:00:00Z', b => { for (let i = 0; i < 20; i++) b(22,22.1,21.9,22,1e6);
  b(20,20.05,19.65,19.7,1e5); b(19.7,19.72,19.4,19.45,1e5); b(19.45,19.85,19.43,19.8,1e5); b(19.8,19.82,19.6,19.62,1e5); b(19.7,19.71,19.6,19.66,1e5); for (let i = 0; i < 10; i++) b(19.75+i*.05,19.85+i*.05,19.72+i*.05,19.82+i*.05,1e5); }, { doS: false });
  return r.trades.some(t => t.side === 'L'); });
add('Textbook short: above VWAP, turn → green → inside bar', 'trade', () => { const { r } = day('2026-11-20T15:30:00Z', b => { for (let i = 0; i < 10; i++) b(19,19.05,18.95,19,1e4);
  b(20,20.3,19.98,20.25,1e4); b(20.25,20.6,20.2,20.55,1e4); b(20.55,20.9,20.5,20.85,1e4); b(20.85,21.2,20.8,21.1,1e4); b(21.1,21.15,20.7,20.75,1e4); b(20.75,20.95,20.72,20.9,1e4); b(20.9,20.92,20.5,20.55,1e4); for (let i = 0; i < 10; i++) b(20.5-i*.1,20.55-i*.1,20.35-i*.1,20.4-i*.1,1e4); });
  return r.trades.some(t => t.side === 'S'); });
add('Trigger 6 candles after the turn', 'no trade', () => { const { r } = day('2026-12-02T16:00:00Z', b => { for (let i = 0; i < 20; i++) b(22,22.1,21.9,22,1e6);
  b(20,20.05,19.65,19.7,1e5); b(19.7,19.72,19.4,19.45,1e5); b(19.45,19.85,19.43,19.8,1e5); b(19.8,19.82,19.6,19.62,1e5); for (let i = 0; i < 4; i++) b(19.63,19.79,19.61,19.75,1e5); b(19.75,19.76,19.63,19.66,1e5); for (let i = 0; i < 10; i++) b(19.8+i*.05,19.9+i*.05,19.78+i*.05,19.88+i*.05,1e5); }, { doS: false });
  return r.trades.some(t => t.trig - t.turn > 5); });

let pass = 0; cases.forEach(c => { let got; try { got = c.fn() ? 'trade' : 'no trade'; } catch (e) { got = 'ERROR ' + e.message; } const ok = got === c.want; if (ok) pass++; console.log((ok ? '✅' : '❌') + ' ' + c.name.padEnd(64) + ' want: ' + c.want.padEnd(9) + ' got: ' + got); });
console.log('\n' + pass + ' / ' + cases.length + ' pass'); process.exit(pass === cases.length ? 0 : 1);
