/**
 * Boli-Mandi Integration & Resilience Test Suite (40 Test Cases)
 * Covers Khata Lookup & Settlements (16) and Date/Monday Rollover, Storage,
 * CSV, WhatsApp, Branding/Secret Safety, & Resilience (24)
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Mock localStorage
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};

require('../js/parser.js');
require('../js/gemini.js');
require('../js/speech.js');
require('../js/storage.js');

const { Parser, Gemini, Speech, Storage } = globalThis.BoliMandi;

const queue = [];
let passed = 0;
function test(name, fn) {
  queue.push({ name, fn });
}

async function runAll() {
  for (const t of queue) {
    try {
      await t.fn();
      passed++;
    } catch (err) {
      console.error(`✗ FAIL: ${t.name}`);
      throw err;
    }
  }
  console.log(`✓ Integration & Resilience Suite: ${passed}/${queue.length} tests passed!`);
}

function resetFresh() {
  store.clear();
  Storage.resetDemoData();
}

// ============================================================================
// 4. VOICE KHATA LOOKUP & SETTLEMENT SCENARIOS (16 Tests)
// ============================================================================

test('K01: Initial demo seed loads 3 pure Mandi entries with exact KPIs and sequential Bill #4', () => {
  resetFresh();
  const ledger = Storage.getLedger();
  assert.strictEqual(ledger.length, 3);
  const kpis = Storage.getKPIs();
  assert.strictEqual(kpis.totalUdhaar, 47900); // 1900 + 46000
  assert.strictEqual(kpis.todayVolume, 270900); // 71000 + 196000 + 3900
  assert.strictEqual(Storage.peekNextSlipId(), 'Bill #4');
});

test('K02: Exact party balance lookup ("Bhanwar Singh ka kitna udhaar baaki hai?")', () => {
  resetFresh();
  const parsed = Parser.parseVoiceTrade('Bhanwar Singh ka kitna udhaar baaki hai?');
  assert.strictEqual(parsed.tradeType, 'LOOKUP');
  const details = Storage.getPartyBalanceDetails(parsed.partyName);
  assert.strictEqual(details.found, true);
  assert.strictEqual(details.pendingUdhaar, 1900);
  assert.strictEqual(details.totalTrades, 1);
});

test('K03: Case-insensitive lookup ("gopal traders ka hisab batao")', () => {
  resetFresh();
  const parsed = Parser.parseVoiceTrade('gopal traders ka hisab batao');
  const details = Storage.getPartyBalanceDetails(parsed.partyName);
  assert.strictEqual(details.found, true);
  assert.strictEqual(details.pendingUdhaar, 46000);
});

test('K04: Partial first-name match ("Bhanwar" matches "Bhanwar Singh")', () => {
  resetFresh();
  const details = Storage.getPartyBalanceDetails('Bhanwar');
  assert.strictEqual(details.found, true);
  assert.strictEqual(details.partyName, 'Bhanwar Singh');
  assert.strictEqual(details.pendingUdhaar, 1900);
});

test('K05: Settled party lookup ("Hukmaram ka khata dikhao") returns 0 pending', () => {
  resetFresh();
  const parsed = Parser.parseVoiceTrade('Hukmaram ka khata dikhao');
  const details = Storage.getPartyBalanceDetails(parsed.partyName);
  assert.strictEqual(details.found, true);
  assert.strictEqual(details.pendingUdhaar, 0);
});

test('K06: Unknown party lookup returns found=false cleanly', () => {
  resetFresh();
  const details = Storage.getPartyBalanceDetails('Unknown Kisan');
  assert.strictEqual(details.found, false);
  assert.strictEqual(details.pendingUdhaar, 0);
});

test('K07: Speech balance lookup message for pending udhaar', () => {
  resetFresh();
  const details = Storage.getPartyBalanceDetails('Bhanwar Singh');
  const speech = Speech.buildBalanceLookupSpeech(details);
  assert.ok(speech.includes('Bhanwar Singh'));
  assert.ok(speech.includes('1900'));
});

test('K08: Speech balance lookup message for settled party', () => {
  resetFresh();
  const details = Storage.getPartyBalanceDetails('Hukmaram');
  const speech = Speech.buildBalanceLookupSpeech(details);
  assert.ok(speech.includes('koi udhaar baaki nahi'));
});

test('K09: Speech balance lookup message for unknown party', () => {
  const details = Storage.getPartyBalanceDetails('Hariram');
  const speech = Speech.buildBalanceLookupSpeech(details);
  assert.ok(speech.includes('Hariram'));
  assert.ok(speech.includes('nahi mila'));
});

test('K10: Settlement parser ("Ramesh bhai ne 1436 rupaye baaki jama kar diye")', () => {
  const s = Parser.parseVoiceTrade('Ramesh bhai ne 1436 rupaye baaki jama kar diye');
  assert.strictEqual(s.tradeType, 'SETTLEMENT');
  assert.strictEqual(s.partyName, 'Ramesh Bhai');
  assert.strictEqual(s.cashPaid, 1436);
  assert.strictEqual(s.balanceDue, 0);
});

test('K11: Save Preset 1 -> Save Settlement clears Ramesh Bhai Udhaar to 0', () => {
  resetFresh();
  const p1 = Parser.parseVoiceTrade(
    'Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, rate 58 rupaye liter, 1000 cash de diya baaki udhaar',
    { slipId: Storage.peekNextSlipId() }
  );
  Storage.saveEntry(p1);
  assert.strictEqual(Storage.getPartyPendingUdhaar('Ramesh Bhai'), 1436);

  const p4 = Parser.parseVoiceTrade(
    'Ramesh bhai ne 1436 rupaye baaki jama kar diye',
    { slipId: Storage.peekNextSlipId() }
  );
  const res = Storage.saveEntry(p4);
  assert.strictEqual(res.settledCount, 1);
  assert.strictEqual(Storage.getPartyPendingUdhaar('Ramesh Bhai'), 0);
});

test('K12: Multi-entry party aggregation & FIFO partial settlement across 2 bills', () => {
  resetFresh();
  const b1 = Parser.parseVoiceTrade('Mahesh se 10 liter doodh liya, rate 50', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(b1); // 500 udhaar (#BM-2026-104)
  const b2 = Parser.parseVoiceTrade('Mahesh se 20 liter doodh liya, rate 50', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(b2); // 1000 udhaar (#BM-2026-105)
  assert.strictEqual(Storage.getPartyPendingUdhaar('Mahesh'), 1500);

  const s = Parser.parseVoiceTrade('Mahesh ne 800 rupaye baaki jama kar diye', { slipId: Storage.peekNextSlipId() });
  const res = Storage.saveEntry(s);
  assert.strictEqual(res.settledCount, 2); // 500 from b1 + 300 from b2
  assert.strictEqual(Storage.getPartyPendingUdhaar('Mahesh'), 700);
});

test('K13: 1-click markEntrySettled clears balanceDue and updates cashPaid', () => {
  resetFresh();
  const ok = Storage.markEntrySettled('Bill #1');
  assert.strictEqual(ok, true);
  assert.strictEqual(Storage.getPartyPendingUdhaar('Bhanwar Singh'), 0);
});

test('K14: Re-saving same slipId updates in place without duplicating', () => {
  resetFresh();
  const p1 = Parser.parseVoiceTrade('Ramesh se 10 liter doodh liya, rate 50', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(p1);
  const countBefore = Storage.getLedger().length;
  p1.cashPaid = 200;
  Parser.recalculateTotals(p1);
  const res2 = Storage.saveEntry(p1);
  assert.strictEqual(res2.isNew, false);
  assert.strictEqual(Storage.getLedger().length, countBefore);
  assert.strictEqual(Storage.getPartyPendingUdhaar('Ramesh'), 300);
});

test('K15: Party summaries sorted by highest pendingUdhaar first', () => {
  resetFresh();
  const summaries = Storage.getPartySummaries();
  assert.strictEqual(summaries[0].partyName, 'Gopal Traders');
  assert.strictEqual(summaries[1].partyName, 'Bhanwar Singh');
  assert.strictEqual(summaries[2].partyName, 'Hukmaram');
});

test('K16: Settlement Hindi speech summary contains party and amount', () => {
  const s = Parser.parseVoiceTrade('Bhanwar Singh ne 1900 rupaye baaki jama kar diye');
  const txt = Speech.buildHindiSpeechSummary(s);
  assert.ok(txt.includes('Bhanwar Singh'));
  assert.ok(txt.includes('1900'));
});

test('K17: Cross-script Devanagari lookup ("भंवर सिंह जी का कितना बाकी है?") matches Bhanwar Singh in Khata', () => {
  resetFresh();
  const parsed = Parser.parseVoiceTrade('भंवर सिंह जी का कितना बाकी है?');
  assert.strictEqual(parsed.tradeType, 'LOOKUP');
  assert.strictEqual(parsed.partyName, 'भंवर सिंह');
  const details = Storage.getPartyBalanceDetails(parsed.partyName);
  assert.strictEqual(details.found, true);
  assert.strictEqual(details.partyName, 'Bhanwar Singh');
  assert.strictEqual(details.pendingUdhaar, 1900);
});

test('K18: Cross-script Devanagari settlement ("भंवर सिंह ने 1900 रुपये जमा कर दिए") clears Bhanwar Singh Udhaar', () => {
  resetFresh();
  const s = Parser.parseVoiceTrade('भंवर सिंह ने 1900 रुपये जमा कर दिए', { slipId: Storage.peekNextSlipId() });
  const res = Storage.saveEntry(s);
  assert.strictEqual(res.settledCount, 1);
  assert.strictEqual(Storage.getPartyPendingUdhaar('Bhanwar Singh'), 0);
});

// ============================================================================
// 5. DATE/MONDAY ROLLOVER, PERSISTENCE, CSV, WHATSAPP & RESILIENCE (24 Tests)
// ============================================================================

test('R01: toLocalDateKey formats local YYYY-MM-DD safely', () => {
  const d = new Date(2026, 10, 28, 0, 15, 0); // 2026-11-28 00:15 local
  assert.strictEqual(Storage.toLocalDateKey(d), '2026-11-28');
});

test('R02: getWeekStartMondayKey on Monday returns itself', () => {
  // 2026-11-23 is Monday
  const mon = new Date(2026, 10, 23, 8, 0, 0);
  assert.strictEqual(Storage.getWeekStartMondayKey(mon), '2026-11-23');
});

test('R03: getWeekStartMondayKey on Sunday rolls back 6 days to Monday', () => {
  // 2026-11-29 is Sunday -> Monday is 2026-11-23
  const sun = new Date(2026, 10, 29, 23, 55, 0);
  assert.strictEqual(Storage.getWeekStartMondayKey(sun), '2026-11-23');
  assert.strictEqual(Storage.getWeekEndSundayKey(sun), '2026-11-29');
});

test('R04: Monday rollover isolates previous week Sunday from new week Monday', () => {
  const prevSun = new Date(2026, 10, 22, 22, 0, 0); // Sunday 22 Nov 2026
  const newMon = new Date(2026, 10, 23, 6, 0, 0);   // Monday 23 Nov 2026
  assert.strictEqual(Storage.isDateInSameWeek(prevSun, newMon), false);
});

test('R05: Same week Wednesday and Sunday belong to same Mon-Sun week', () => {
  const wed = new Date(2026, 10, 25, 12, 0, 0);
  const sun = new Date(2026, 10, 29, 21, 0, 0);
  assert.strictEqual(Storage.isDateInSameWeek(wed, sun), true);
});

test('R06: getKPIs weekVolume vs todayVolume across Monday rollover', () => {
  store.clear();
  const monEntry = {
    slipId: '#BM-2026-201',
    timestamp: new Date(2026, 10, 23, 10, 0, 0).toISOString(),
    localDateKey: '2026-11-23',
    tradeType: 'PURCHASE',
    partyName: 'A',
    items: [],
    subtotal: 1000,
    netTotal: 1000,
    cashPaid: 1000,
    balanceDue: 0
  };
  const satEntry = {
    slipId: '#BM-2026-202',
    timestamp: new Date(2026, 10, 28, 10, 0, 0).toISOString(),
    localDateKey: '2026-11-28',
    tradeType: 'SALE',
    partyName: 'B',
    items: [],
    subtotal: 2500,
    netTotal: 2500,
    cashPaid: 500,
    balanceDue: 2000
  };
  const prevWeekEntry = {
    slipId: '#BM-2026-200',
    timestamp: new Date(2026, 10, 22, 20, 0, 0).toISOString(),
    localDateKey: '2026-11-22',
    tradeType: 'PURCHASE',
    partyName: 'C',
    items: [],
    subtotal: 9000,
    netTotal: 9000,
    cashPaid: 9000,
    balanceDue: 0
  };
  globalThis.localStorage.setItem('boli_mandi_ledger_v1', JSON.stringify([satEntry, monEntry, prevWeekEntry]));
  const kpis = Storage.getKPIs(new Date(2026, 10, 28, 14, 0, 0));
  assert.strictEqual(kpis.todayVolume, 2500);
  assert.strictEqual(kpis.weekVolume, 3500); // Monday + Saturday, excludes prev Sunday
  assert.strictEqual(kpis.totalUdhaar, 2000);
});

test('R07: Sequential bill numbering (Bill #1, #2, #3...) advances per account and resets cleanly', () => {
  resetFresh();
  assert.strictEqual(Storage.peekNextSlipId(), 'Bill #4');
  const p = Parser.parseVoiceTrade('Raju se 5 liter doodh liya, rate 50', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(p);
  assert.strictEqual(Storage.peekNextSlipId(), 'Bill #5');
  Storage.resetDemoData();
  assert.strictEqual(Storage.peekNextSlipId(), 'Bill #4');

  // Fresh account starts at Bill #1 and increments 1, 2, 3 for selected date
  Storage.signupAccount({ ownerName: 'Seema', shopName: 'Seema Sabzi', businessType: 'vegetable', pin: '1234' });
  assert.strictEqual(Storage.peekNextSlipId(), 'Bill #1');
  const b1 = Parser.parseVoiceTrade('Rahul ne 2 kilo aloo 20 ke rate liya', null, { businessType: 'vegetable', slipId: Storage.peekNextSlipId() });
  const r1 = Storage.saveEntry(b1);
  assert.strictEqual(r1.record.slipId, 'Bill #1');
  assert.strictEqual(r1.nextSlipId, 'Bill #2');
  const b2 = Parser.parseVoiceTrade('Seema ne 1 kilo tamatar 30 ke rate liya', null, { businessType: 'vegetable', slipId: r1.nextSlipId });
  const r2 = Storage.saveEntry(b2);
  assert.strictEqual(r2.record.slipId, 'Bill #2');
  assert.strictEqual(r2.nextSlipId, 'Bill #3');
});

test('R08: CSV export contains headers, Bori, Deductions, and escapes quotes/formulas', () => {
  resetFresh();
  const p = Parser.parseVoiceTrade('=CMD() se 20 bori sarso, 10 quintal rate 5000 liya, hammali 100', { slipId: Storage.peekNextSlipId() });
  p.partyName = '=EVIL"Party';
  Storage.saveEntry(p);
  const csv = Storage.exportCSV();
  assert.ok(csv.includes('Subtotal (INR)'));
  assert.ok(csv.includes('Deductions (INR)'));
  assert.ok(csv.includes('20 Bori'));
  assert.ok(csv.includes('"\'=EVIL""Party"')); // Escaped formula + doubled quote
});

test('R09: WhatsApp URL encoding handles special chars, Bori, and Hammali cleanly', () => {
  const p = Parser.parseVoiceTrade('Suresh & Sons ko 20 bori sarso, 10 quintal rate 5450 becha, hammali 150, 40000 jama');
  const lines = [
    p.slipId,
    p.partyName,
    p.items[0].bags + ' Bori',
    'Hammali ' + p.deductions,
    'Net ' + p.netTotal,
    'Due ' + p.balanceDue
  ].join('\n');
  const url = 'https://wa.me/?text=' + encodeURIComponent(lines);
  assert.ok(url.startsWith('https://wa.me/?text='));
  assert.ok(!url.includes(' '));
  assert.ok(decodeURIComponent(url.split('text=')[1]).includes('20 Bori'));
});

test('R10: Empty, null, undefined, and whitespace input resilience (zero NaN)', () => {
  ['', '   ', null, undefined, ',,,', '???'].forEach((inp) => {
    const r = Parser.parseVoiceTrade(inp);
    assert.ok(r && Array.isArray(r.items));
    assert.strictEqual(Number.isNaN(r.subtotal), false);
    assert.strictEqual(Number.isNaN(r.balanceDue), false);
  });
});

test('R11: Noisy filler transcript without valid commodity/number returns 0 items safely', () => {
  const r = Parser.parseVoiceTrade('hello namaste kaise ho aaj mausam accha hai');
  assert.strictEqual(r.items.length, 0);
  assert.strictEqual(r.subtotal, 0);
  assert.strictEqual(r.balanceDue, 0);
});

test('R12: Rate config persists in localStorage and loads back', () => {
  resetFresh();
  Storage.saveRateConfig({ mode: 'fat_snf', fatOnlyMult: 9.25, fatAxisMult: 7.5, snfAxisMult: 3.75 });
  const loaded = Storage.loadRateConfig();
  assert.strictEqual(loaded.mode, 'fat_snf');
  assert.strictEqual(loaded.fatOnlyMult, 9.25);
  assert.strictEqual(loaded.fatAxisMult, 7.5);
  assert.strictEqual(loaded.snfAxisMult, 3.75);
});

test('R13: All getElementById references in js/app.js exist in index.html', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  const ids = [...appJs.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
  const missing = ids.filter((id) => !html.includes(`id="${id}"`));
  assert.strictEqual(missing.length, 0, 'Missing DOM IDs: ' + missing.join(', '));
  assert.ok(ids.length >= 40);
});

test('R14: Zero Bootstrap/Tailwind CDN or external JS frameworks in index.html', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.strictEqual(/bootstrap|tailwind|react|vue|angular|jquery/i.test(html), false);
});

test('R15: Zero API key UI and zero Hackathon/Scaler/Wispr/Build-for-Bharat branding in app files', () => {
  const files = ['index.html', 'css/styles.css', 'js/app.js', 'README.md'];
  const forbidden = /(hackathon|scaler|wispr|build for bharat|gemini api key|paste.*key|sessionstorage)/i;
  for (const rel of files) {
    const content = fs.readFileSync(path.join(__dirname, '../', rel), 'utf8');
    const m = content.match(forbidden);
    assert.strictEqual(m, null, `Forbidden text "${m?.[0]}" found in ${rel}`);
  }
});

test('R16: DEFAULT_GEMINI_KEY in js/gemini.js is strictly empty string', () => {
  assert.strictEqual(Gemini.DEFAULT_GEMINI_KEY, '');
});

test('R17: Gemini.parseTradeSmart routes seamlessly through deterministic parser with zero key', async () => {
  const res = await Gemini.parseTradeSmart('Ramesh se 10 liter doodh liya, fat 6.5');
  assert.strictEqual(res.source, 'local');
  assert.strictEqual(res.state.items[0].rate, 58.5);
});

test('R18: Correction on empty state does not throw and preserves zero-NaN', () => {
  const empty = Parser.createEmptyState();
  const r = Parser.parseVoiceTrade('nahi 42 nahi 46 liter kar do', empty);
  assert.strictEqual(Number.isNaN(r.subtotal), false);
  assert.strictEqual(Number.isNaN(r.balanceDue), false);
});

test('R19: recalculateTotals sanitizes NaN / negative inputs in manual edits', () => {
  const s = Parser.createEmptyState();
  s.items.push({ commodity: 'Milk', qty: 'abc', rate: -10, fat: 'bad', snf: '', bags: 'x' });
  s.deductions = 'bad';
  s.cashPaid = -50;
  Parser.recalculateTotals(s);
  assert.strictEqual(s.items[0].qty, 0);
  assert.strictEqual(s.items[0].rate, 0);
  assert.strictEqual(s.items[0].fat, null);
  assert.strictEqual(s.items[0].snf, null);
  assert.strictEqual(s.items[0].bags, null);
  assert.strictEqual(s.deductions, 0);
  assert.strictEqual(s.cashPaid, 0);
  assert.strictEqual(s.balanceDue, 0);
});

test('R20: Corrupted JSON in localStorage falls back cleanly without throwing', () => {
  globalThis.localStorage.setItem('boli_mandi_ledger_v1', '{broken-json');
  const ledger = Storage.getLedger();
  assert.deepStrictEqual(ledger, []);
});

test('R21: Dairy speech summary includes Fat, SNF, and Net Payable', () => {
  const p = Parser.parseVoiceTrade('Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, snf 8.5, hammali 50, 1000 cash');
  const txt = Speech.buildHindiSpeechSummary(p);
  assert.ok(txt.includes('fat 6.8 pratishat'));
  assert.ok(txt.includes('SNF 8.5 pratishat'));
  assert.ok(txt.includes('Katoti 50 rupaye'));
});

test('R22: Mandi speech summary includes Bori count when present', () => {
  const p = Parser.parseVoiceTrade('Suresh ji ko 20 bori sarso, 10 quintal rate 5450 becha');
  const txt = Speech.buildHindiSpeechSummary(p);
  assert.ok(txt.includes('20 bori'));
  assert.ok(txt.includes('10 Quintal'));
});

test('R23: Print stylesheet hides UI controls and preserves Parchi', () => {
  const css = fs.readFileSync(path.join(__dirname, '../css/styles.css'), 'utf8');
  assert.ok(css.includes('@media print'));
  assert.ok(css.includes('#voicePanelCol'));
  assert.ok(css.includes('#khataLedgerSection'));
  assert.ok(css.includes('.parchi-paper'));
});

test('R24: Multiple sequential settlements only reduce down to zero (never negative balanceDue)', () => {
  resetFresh();
  const s1 = Parser.parseVoiceTrade('Bhanwar Singh ne 5000 rupaye baaki jama kar diye', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(s1);
  assert.strictEqual(Storage.getPartyPendingUdhaar('Bhanwar Singh'), 0);
});

test('R25: Zero-dependency HTTP server serves app on "/" and "/health" without secret keys', async () => {
  const { createServer } = require('../server.js');
  const http = require('http');
  const srv = createServer();
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  const port = srv.address().port;

  const get = (p) =>
    new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: p }, (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode, body }));
      }).on('error', reject);
    });

  try {
    const rootRes = await get('/');
    assert.strictEqual(rootRes.status, 200);
    assert.ok(rootRes.body.includes('Boli-Mandi'));

    const jsRes = await get('/js/parser.js');
    assert.strictEqual(jsRes.status, 200);

    const healthRes = await get('/health');
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(JSON.parse(healthRes.body).ok, true);

    const travRes = await get('/../package.json');
    assert.ok(travRes.status === 403 || travRes.status === 404);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
  }
});

test('R26: Docker Compose exposes port 3000:80 (nginx:alpine) and starts without mandatory .env', () => {
  const compose = fs.readFileSync(path.join(__dirname, '../docker-compose.yml'), 'utf8');
  const dockerfile = fs.readFileSync(path.join(__dirname, '../Dockerfile'), 'utf8');
  const envExample = fs.readFileSync(path.join(__dirname, '../.env.example'), 'utf8');
  assert.ok(compose.includes('3000:80'));
  assert.strictEqual(/env_file\s*:/i.test(compose), false);
  assert.ok(dockerfile.includes('FROM nginx:alpine'));
  assert.ok(dockerfile.includes('EXPOSE 80'));
  assert.ok(envExample.includes('GEMINI_API_KEY=your_optional_api_key_here'));
});

test('R27: Zero-click auto-update & continuous mic restart hooks exist in speech.js and app.js', () => {
  const speechJs = fs.readFileSync(path.join(__dirname, '../js/speech.js'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  assert.ok(speechJs.includes('shouldKeepListening'));
  assert.ok(speechJs.includes('pausedForTts'));
  assert.ok(appJs.includes('650')); // 650ms interim & input debounce
  assert.ok(appJs.includes('detectVoiceCommand'));
  assert.ok(appJs.includes('dobaraBoliyeBanner'));
});

test('R28: Full Dobara Boliye recovery -> Save to Khata end-to-end flow', () => {
  resetFresh();
  const incomplete = Parser.parseVoiceTrade('विकास के 18 कुंतल का पास हुआ', { slipId: Storage.peekNextSlipId() });
  assert.strictEqual(Parser.validateParchiState(incomplete).awaitingField, 'rate');

  const recovered = Parser.parseVoiceTrade('5000', incomplete, { awaitingField: 'rate', awaitingItemIndex: 0 });
  assert.strictEqual(Parser.validateParchiState(recovered).isValid, true);
  assert.strictEqual(recovered.subtotal, 90000);

  const saved = Storage.saveEntry(recovered);
  assert.strictEqual(saved.isNew, true);
  assert.strictEqual(Storage.getPartyPendingUdhaar('विकास'), 90000);
});

// ============================================================================
// 6. MULTI-ACCOUNT ISOLATION, STOCK ENGINE & EOD GALLA REPORT (20 Tests: M01-M20)
// ============================================================================

test('M01: Four pre-seeded demo business accounts exist cleanly', () => {
  resetFresh();
  const accounts = Storage.listAccounts();
  const ids = accounts.map((a) => a.accountId);
  assert.ok(ids.includes('demo-veg'));
  assert.ok(ids.includes('demo-kirana'));
  assert.ok(ids.includes('demo-dairy'));
  assert.ok(ids.includes('demo-mandi'));
});

test('M02: 1-Click demo login loads isolated demo stock and ledger for selected business', () => {
  resetFresh();
  const vegRes = Storage.loginDemoAccount('vegetable');
  assert.strictEqual(vegRes.ok, true);
  assert.strictEqual(vegRes.account.accountId, 'demo-veg');
  assert.ok(Storage.getStock().some((s) => s.commodity === 'Potato (Aloo)'));

  const kirRes = Storage.loginDemoAccount('kirana');
  assert.strictEqual(kirRes.ok, true);
  assert.strictEqual(kirRes.account.accountId, 'demo-kirana');
  assert.ok(Storage.getStock().some((s) => s.commodity === 'Wheat Flour (Aata)'));
  assert.ok(!Storage.getStock().some((s) => s.commodity === 'Potato (Aloo)'));
});

test('M03: Voice signup creates isolated account with zero leaked bills or stock', () => {
  resetFresh();
  Storage.loginDemoAccount('vegetable');
  assert.ok(Storage.getLedger().length > 0);

  const auth = Parser.parseVoiceAuth('Mera naam Vikas hai, shop Vikas Naya Store, business kirana, PIN 9999');
  const signupRes = Storage.signupAccount(auth);
  assert.strictEqual(signupRes.ok, true);
  assert.strictEqual(Storage.getActiveAccount().shopName, 'Vikas Naya Store');
  assert.strictEqual(Storage.getLedger().length, 0);
  assert.strictEqual(Storage.getStock().length, 0);
});

test('M04: Strict multi-account storage isolation between two merchant accounts', () => {
  resetFresh();
  const aRes = Storage.signupAccount({ ownerName: 'Raju', shopName: 'Raju Sabzi', businessType: 'vegetable', pin: '1111' });
  assert.strictEqual(aRes.ok, true);
  Storage.upsertStockItem({ commodity: 'Tomato (Tamatar)', unit: 'Kg', qty: 40, rate: 30, mode: 'ADD' });
  const saleA = Parser.parseVoiceTrade('Sita ne 5 kilo tamatar 30 ke rate liya, poora cash paid', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(saleA);

  const bRes = Storage.signupAccount({ ownerName: 'Mohan', shopName: 'Mohan Kirana', businessType: 'kirana', pin: '2222' });
  assert.strictEqual(bRes.ok, true);
  assert.strictEqual(Storage.getLedger().length, 0);
  assert.strictEqual(Storage.getStock().length, 0);

  const loginA = Storage.loginAccount('Raju Sabzi', '1111');
  assert.strictEqual(loginA.ok, true);
  assert.strictEqual(Storage.getLedger().length, 1);
  assert.strictEqual(Storage.getStock()[0].qty, 35);
});

test('M05: Incorrect PIN is rejected on account login', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Amit', shopName: 'Amit Traders', businessType: 'mandi', pin: '4321' });
  Storage.logoutAccount();
  const bad = Storage.loginAccount('Amit Traders', '0000');
  assert.strictEqual(bad.ok, false);
  const good = Storage.loginAccount('Amit Traders', '4321');
  assert.strictEqual(good.ok, true);
  assert.strictEqual(good.account.shopName, 'Amit Traders');
});

test('M06: Logout clears active account cleanly', () => {
  resetFresh();
  Storage.loginDemoAccount('dairy');
  assert.ok(Storage.getActiveAccount() !== null);
  Storage.logoutAccount();
  assert.strictEqual(Storage.getActiveAccount(), null);
});

test('M07: Voice STOCK_ADD increases inventory qty and records rate', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  const stockCmd = Parser.parseVoiceTrade('50 kilo aloo 20 ke bhav stock mein daal do', { slipId: Storage.peekNextSlipId() });
  const res = Storage.saveEntry(stockCmd);
  assert.strictEqual(res.stockSummary.adjusted, true);
  const stk = Storage.getStock();
  assert.strictEqual(stk.length, 1);
  assert.strictEqual(stk[0].commodity, 'Potato (Aloo)');
  assert.strictEqual(stk[0].qty, 50);
  assert.strictEqual(stk[0].rate, 20);
});

test('M08: SALE entry auto-deducts stock and re-save never double-deducts', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  Storage.upsertStockItem({ commodity: 'Onion (Pyaz)', unit: 'Kg', qty: 100, rate: 35, mode: 'ADD' });

  const sale = Parser.parseVoiceTrade('Gopal ne 15 kilo pyaaz 35 ke rate liya, poora cash', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(sale);
  assert.strictEqual(Storage.getStock()[0].qty, 85);

  sale.notes = 'Updated note';
  Storage.saveEntry(sale);
  assert.strictEqual(Storage.getStock()[0].qty, 85);
});

test('M09: Cross-unit stock deduction converts Gram and Dhari to Kg accurately', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  Storage.upsertStockItem({ commodity: 'Potato (Aloo)', unit: 'Kg', qty: 30, rate: 25, mode: 'ADD' });
  Storage.upsertStockItem({ commodity: 'Ginger (Adrak)', unit: 'Kg', qty: 5, rate: 100, mode: 'ADD' });

  const s1 = Parser.parseVoiceTrade('Ram ne 2 dhari aloo 125 ke rate aur 500 gram adrak 0.1 ke rate liya, poora cash', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(s1);
  const aloo = Storage.getStock().find((x) => x.commodity === 'Potato (Aloo)');
  const adrak = Storage.getStock().find((x) => x.commodity === 'Ginger (Adrak)');
  assert.strictEqual(aloo.qty, 20);
  assert.strictEqual(adrak.qty, 4.5);
});

test('M10: Overselling clamps stock at 0 and triggers OUT OF STOCK alert', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  Storage.upsertStockItem({ commodity: 'Tomato (Tamatar)', unit: 'Kg', qty: 8, rate: 40, lowStockThreshold: 5, mode: 'ADD' });

  const s = Parser.parseVoiceTrade('Meena ne 12 kilo tamatar 40 ke rate liya, poora cash', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(s);
  const tomato = Storage.getStock()[0];
  assert.strictEqual(tomato.qty, 0);
  const alerts = Storage.getStockAlerts();
  assert.strictEqual(alerts.outOfStockItems.length, 1);
  assert.strictEqual(alerts.outOfStockItems[0].commodity, 'Tomato (Tamatar)');
});

test('M11: Low-stock warning triggers when remaining qty <= threshold and > 0', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  Storage.upsertStockItem({ commodity: 'Onion (Pyaz)', unit: 'Kg', qty: 14, rate: 30, lowStockThreshold: 10, mode: 'ADD' });

  const s = Parser.parseVoiceTrade('Raju ne 6 kilo pyaaz 30 ke rate liya', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(s);
  const alerts = Storage.getStockAlerts();
  assert.strictEqual(alerts.lowStockItems.length, 1);
  assert.strictEqual(alerts.lowStockItems[0].qty, 8);
});

test('M12: Date-wise ledger filtering separates bills across calendar dates', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  const day1 = new Date(2026, 10, 28, 11, 0, 0);
  const day2 = new Date(2026, 10, 29, 11, 0, 0);

  const b1 = Parser.parseVoiceTrade('Ram ne 2 kilo aloo 30 ke rate liya, poora cash', null, { slipId: '#BM-2026-101', now: day1 });
  Storage.saveEntry(b1);
  const b2 = Parser.parseVoiceTrade('Mohan ne 4 kilo aloo 30 ke rate liya, poora cash', null, { slipId: '#BM-2026-102', now: day2 });
  Storage.saveEntry(b2);

  assert.strictEqual(Storage.getLedgerByDate('2026-11-28').length, 1);
  assert.strictEqual(Storage.getLedgerByDate('2026-11-29').length, 1);
  assert.strictEqual(Storage.getEndOfDaySummary('2026-11-28').totalSales, 60);
  assert.strictEqual(Storage.getEndOfDaySummary('2026-11-29').totalSales, 120);
});

test('M13: Cash + UPI split tracks drawer cash separately from UPI in EOD report', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Sharma Ji', shopName: 'Sharma Kirana', businessType: 'kirana', pin: '1234' });
  const now = new Date(2026, 10, 29, 12, 0, 0);
  const sale = Parser.parseVoiceTrade('Anil ne 10 packet namak 25 ke rate liya, 150 cash aur 100 upi diya', null, { slipId: '#BM-2026-101', now });
  Storage.saveEntry(sale);

  const eod = Storage.getEndOfDaySummary('2026-11-29');
  assert.strictEqual(eod.totalSales, 250);
  assert.strictEqual(eod.cashCollected, 150);
  assert.strictEqual(eod.upiCollected, 100);
  assert.strictEqual(eod.netCashInDrawer, 150);
});

test('M14: Full End-of-Day Galla report aggregates Sales, Purchases, Recovery & Item breakdown', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Veg', businessType: 'vegetable', pin: '1234' });
  const now = new Date(2026, 10, 29, 15, 0, 0);

  const sale = Parser.parseVoiceTrade('Sita ne 10 kilo aloo 50 ke rate liya, 300 cash aur 100 upi diya', null, { slipId: '#BM-2026-101', now });
  Storage.saveEntry(sale);

  const pur = Parser.parseVoiceTrade('Kisan se 5 kilo tamatar 40 ke rate liya, 120 cash diya', null, { slipId: '#BM-2026-102', now });
  pur.tradeType = 'PURCHASE';
  Parser.recalculateTotals(pur);
  Storage.saveEntry(pur);

  const rec = Parser.parseVoiceTrade('Raju ne 150 rupaye baaki jama kar diye', null, { slipId: '#BM-2026-103', now });
  Storage.saveEntry(rec);

  const eod = Storage.getEndOfDaySummary('2026-11-29');
  assert.strictEqual(eod.totalSales, 500);
  assert.strictEqual(eod.totalPurchases, 200);
  assert.strictEqual(eod.cashCollected, 450);
  assert.strictEqual(eod.cashPaidOut, 120);
  assert.strictEqual(eod.netCashInDrawer, 330);
  assert.strictEqual(eod.upiCollected, 100);
  assert.strictEqual(eod.udhaarRecoveredToday, 150);
  assert.strictEqual(eod.itemsSoldSummary[0].commodity, 'Potato (Aloo)');
  assert.strictEqual(eod.itemsSoldSummary[0].qty, 10);
});

test('M15: Hindi EOD spoken summary speaks Galla cash and low/out-of-stock alerts', () => {
  const txt = Speech.buildEodSpeechSummary({
    dateKey: '2026-11-29',
    totalBills: 5,
    totalSales: 2450,
    totalPurchases: 800,
    netCashInDrawer: 1200,
    upiCollected: 450,
    newUdhaarToday: 300,
    udhaarRecoveredToday: 200,
    outOfStockItems: [{ commodity: 'Coriander (Dhaniya)', commodityHi: 'धनिया', qty: 0 }],
    lowStockItems: [{ commodity: 'Tomato (Tamatar)', commodityHi: 'टमाटर', qty: 4 }]
  }, 'Vikas Sabzi Bhandar');

  assert.ok(txt.includes('Vikas Sabzi Bhandar'));
  assert.ok(txt.includes('2450'));
  assert.ok(txt.includes('1200'));
  assert.ok(txt.includes('धनिया'));
  assert.ok(txt.includes('टमाटर'));
});

test('M16: Account JSON Backup & Restore preserves bills, stock, and sequence', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Gita', shopName: 'Gita Store', businessType: 'kirana', pin: '1234' });
  Storage.upsertStockItem({ commodity: 'Sugar (Cheeni)', unit: 'Kg', qty: 60, rate: 44, mode: 'ADD' });
  const sale = Parser.parseVoiceTrade('Ramesh ne 5 kilo cheeni 44 ke rate liya, poora cash', { slipId: Storage.peekNextSlipId() });
  Storage.saveEntry(sale);

  const backupJson = Storage.exportAccountBackupJson();
  Storage.resetDemoData();
  assert.strictEqual(Storage.getLedger().length, 0);
  assert.strictEqual(Storage.getStock().length, 0);

  const res = Storage.importAccountBackupJson(backupJson);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.billsCount, 1);
  assert.strictEqual(res.stockCount, 1);
  assert.strictEqual(Storage.getStock()[0].qty, 55);
});

test('M17: Invalid JSON restore fails safely without corrupting account state', () => {
  resetFresh();
  Storage.loginDemoAccount('vegetable');
  const beforeCount = Storage.getLedger().length;
  const badRes = Storage.importAccountBackupJson('{not valid json');
  assert.strictEqual(badRes.ok, false);
  assert.strictEqual(Storage.getLedger().length, beforeCount);
});

test('M18: STOCK_ADD state passes validation cleanly without requiring partyName', () => {
  const s = Parser.parseVoiceTrade('50 kilo aloo 20 ke bhav stock mein daal do');
  const v = Parser.validateParchiState(s);
  assert.strictEqual(v.isValid, true);
  assert.strictEqual(v.awaitingField, null);
});

test('M19: EOD_SUMMARY state passes validation cleanly without requiring items', () => {
  const s = Parser.parseVoiceTrade('Aaj ka hisab dikhao');
  const v = Parser.validateParchiState(s);
  assert.strictEqual(v.isValid, true);
});

test('M20: CSV export includes UPI Paid header cleanly', () => {
  resetFresh();
  Storage.loginDemoAccount('vegetable');
  const csv = Storage.exportCSV();
  assert.ok(csv.includes('UPI Paid (INR)'));
});

test('M21: Speech.VoiceManager is exported and manages Web Speech lifecycle when supported', () => {
  assert.strictEqual(typeof Speech.VoiceManager, 'function');
  const prevCtor = globalThis.webkitSpeechRecognition;
  let startedLang = null;
  let stateUpdates = [];
  let parsedTranscripts = [];

  globalThis.webkitSpeechRecognition = class MockRecognition {
    start() {
      startedLang = this.lang;
      if (this.onstart) this.onstart();
      if (this.onresult) {
        this.onresult({
          resultIndex: 0,
          results: [{ isFinal: true, 0: { transcript: 'Ram ne 2 kilo aloo liya' } }]
        });
      }
    }
    stop() {
      if (this.onend) this.onend();
    }
    abort() {}
  };

  try {
    const mgr = new Speech.VoiceManager({
      lang: 'hi-IN',
      onStateChange: (l) => stateUpdates.push(l),
      onResult: (r) => parsedTranscripts.push(r)
    });
    assert.strictEqual(mgr.supported, true);
    const ok = mgr.toggle();
    assert.strictEqual(ok, true);
    assert.strictEqual(startedLang, 'hi-IN');
    assert.strictEqual(mgr.listening, true);
    assert.strictEqual(parsedTranscripts[parsedTranscripts.length - 1].transcript, 'Ram ne 2 kilo aloo liya');
    mgr.pauseForTTS();
    mgr.resumeAfterTTS();
    mgr.stop();
    assert.strictEqual(mgr.listening, false);
    assert.ok(stateUpdates.includes(true) && stateUpdates.includes(false));
  } finally {
    if (prevCtor === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevCtor;
  }
});

test('M22: VoiceManager gracefully reports unsupported diagnostic when SpeechRecognition is absent', () => {
  const prevStd = globalThis.SpeechRecognition;
  const prevWebkit = globalThis.webkitSpeechRecognition;
  delete globalThis.SpeechRecognition;
  delete globalThis.webkitSpeechRecognition;

  try {
    let errMsg = '';
    const mgr = new Speech.VoiceManager({ onError: (m) => { errMsg = m; } });
    assert.strictEqual(mgr.supported, false);
    const ok = mgr.start();
    assert.strictEqual(ok, false);
    assert.ok(errMsg.includes('localhost:3000') || errMsg.includes('Chrome'));
  } finally {
    if (prevStd !== undefined) globalThis.SpeechRecognition = prevStd;
    if (prevWebkit !== undefined) globalThis.webkitSpeechRecognition = prevWebkit;
  }
});

// ============================================================================
// 7. GUIDED VOICE WIZARD, CLEAN PARCHI, CATEGORY STOCK BOARD & ZERO LEAKAGE
// ============================================================================

test('W01: Clean header & clean bill HTML (no Backup/Restore, no Cash/UPI/Change/Village/Notes)', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
  assert.strictEqual(html.includes('backupJsonBtn'), false);
  assert.strictEqual(html.includes('restoreJsonBtn'), false);
  assert.strictEqual(html.includes('Cash Paid'), false);
  assert.strictEqual(html.includes('UPI / Online'), false);
  assert.strictEqual(html.includes('Customer Gave'), false);
  assert.strictEqual(html.includes('Return Change'), false);
  assert.strictEqual(html.includes('Gaon / City / Phone'), false);
  assert.strictEqual(html.includes('parchiNotesInput'), false);
  assert.ok(html.includes('parchiSlipId'));
  assert.ok(html.includes('parchiDate'));
  assert.ok(html.includes('parchiTime'));
  assert.ok(html.includes('parchiPartyInput'));
  assert.ok(html.includes('parchiNetTotal'));
  assert.ok(html.includes('parchiUdhaarInput'));
  assert.ok(appJs.includes('Switch / Logout') || html.includes('Switch / Logout'));
});

test('W02: 4-Step Sequential Voice Login / Sign-Up Wizard questions and end-to-end login', () => {
  resetFresh();
  assert.strictEqual(Speech.getAuthWizardPrompt(1).prompt, 'Apna naam boliye');
  assert.strictEqual(Speech.getAuthWizardPrompt(2).prompt, 'Apni dukaan ka naam boliye');
  assert.strictEqual(Speech.getAuthWizardPrompt(3).prompt, 'Apna kaam chuniye: Sabzi, Kirana, Dairy, ya Mandi');
  assert.strictEqual(Speech.getAuthWizardPrompt(4).prompt, '4 digit PIN boliye');

  const s1 = Parser.parseAuthWizardStep(1, 'Mera naam Rahul ji hai');
  const s2 = Parser.parseAuthWizardStep(2, 'Meri dukaan ka naam Rahul Sabzi Bhandar hai');
  const s3 = Parser.parseAuthWizardStep(3, 'Sabzi');
  const s4 = Parser.parseAuthWizardStep(4, 'PIN 4567 hai');

  assert.strictEqual(s1.value, 'Rahul');
  assert.strictEqual(s2.value, 'Rahul Sabzi Bhandar');
  assert.strictEqual(s3.value, 'vegetable');
  assert.strictEqual(s4.value, '4567');

  const res = Storage.loginOrSignupWizardAccount({
    ownerName: s1.value,
    shopName: s2.value,
    businessType: s3.value,
    pin: s4.value
  });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.account.shopName, 'Rahul Sabzi Bhandar');
  assert.strictEqual(res.account.ownerName, 'Rahul');
  assert.strictEqual(res.account.businessType, 'vegetable');
  assert.strictEqual(Storage.getLedger().length, 0);

  // Voice wizard login/signup auto-seeds 6 pre-filled default stock items for vegetable business
  const seededStock = Storage.getStock();
  assert.strictEqual(seededStock.length, 6);
  assert.strictEqual(seededStock.find((s) => s.commodity === 'Tomato (Tamatar)').qtyAvailable, 50);
  assert.strictEqual(seededStock.find((s) => s.commodity === 'Potato (Aloo)').qtyAvailable, 80);

  // Re-entering same shop + PIN logs into existing account instead of duplicating
  Storage.logoutAccount();
  const relogin = Storage.loginOrSignupWizardAccount({
    ownerName: s1.value,
    shopName: s2.value,
    businessType: s3.value,
    pin: '4567'
  });
  assert.strictEqual(relogin.ok, true);
  assert.strictEqual(relogin.mode, 'LOGIN');
  assert.strictEqual(relogin.account.accountId, res.account.accountId);
});

test('W03: Sequential bill numbers (Bill #1, #2, #3) auto-increment per account and isolate across dates', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Sunita', shopName: 'Sunita Kirana', businessType: 'kirana', pin: '1234' });
  const d1 = new Date(2026, 10, 29, 10, 0, 0);
  const d2 = new Date(2026, 10, 30, 10, 0, 0);

  const b1 = Parser.parseVoiceTrade('Manoj ne 2 kilo aata 40 ke rate liya', null, { businessType: 'kirana', slipId: Storage.peekNextSlipId(undefined, d1), now: d1 });
  const r1 = Storage.saveEntry(b1);
  assert.strictEqual(r1.record.slipId, 'Bill #1');
  assert.strictEqual(Storage.peekNextSlipId(undefined, d1), 'Bill #2');

  const b2 = Parser.parseVoiceTrade('Sunita ji ne 1 packet chai 50 ke rate liya', null, { businessType: 'kirana', slipId: Storage.peekNextSlipId(undefined, d1), now: d1 });
  const r2 = Storage.saveEntry(b2);
  assert.strictEqual(r2.record.slipId, 'Bill #2');
  assert.strictEqual(Storage.peekNextSlipId(undefined, d1), 'Bill #3');

  // New calendar date starts fresh at Bill #1 without overwriting d1's Bill #1
  assert.strictEqual(Storage.peekNextSlipId(undefined, d2), 'Bill #1');
  const b3 = Parser.parseVoiceTrade('Mohan ne 1 kilo chawal 60 ke rate liya', null, { businessType: 'kirana', slipId: Storage.peekNextSlipId(undefined, d2), now: d2 });
  const r3 = Storage.saveEntry(b3);
  assert.strictEqual(r3.record.slipId, 'Bill #1');
  assert.strictEqual(Storage.getLedger().length, 3);
  assert.strictEqual(Storage.getLedgerByDate('2026-11-29').length, 2);
  assert.strictEqual(Storage.getLedgerByDate('2026-11-30').length, 1);
});

test('W04: "राम 400 किलो गेहूं राम राम" + Udhaar-only credit tracking without Cash/UPI clutter', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Gopal', shopName: 'Gopal Mandi', businessType: 'mandi', pin: '1234' });
  const p = Parser.parseVoiceTrade('राम 400 किलो गेहूं 25 के रेट राम राम, उधार', null, {
    businessType: 'mandi',
    slipId: Storage.peekNextSlipId()
  });
  assert.strictEqual(p.partyName, 'राम');
  assert.strictEqual(p.customerName, 'राम');
  assert.strictEqual(p.items[0].commodity, 'Wheat (Gehu)');
  assert.strictEqual(p.items[0].qty, 400);
  assert.strictEqual(p.items[0].unit, 'Kg');
  assert.strictEqual(p.netTotal, 10000);
  assert.strictEqual(p.balanceDue, 10000);

  Storage.saveEntry(p);
  assert.strictEqual(Storage.getPartyPendingUdhaar('राम'), 10000);
});

test('W05: Voice stock update ("tomato 5 kg, potato 6 kg") assigns categories, auto-deducts on sale, and shows Finished on EOD', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Sabzi', businessType: 'vegetable', pin: '1234' });
  const today = new Date();
  const parsedStk = Parser.parseStockUpdate('tamatar 5 kilo rate 30, aloo 6 kilo rate 20', 'vegetable');
  const batchRes = Storage.applyStockUpdateBatch(parsedStk.items, 'vegetable');
  assert.strictEqual(batchRes.updatedCount, 2);

  let stock = Storage.getStock();
  const tom = stock.find((s) => s.commodity === 'Tomato (Tamatar)');
  const pot = stock.find((s) => s.commodity === 'Potato (Aloo)');
  assert.strictEqual(tom.qty, 5);
  assert.strictEqual(tom.rate, 30);
  assert.strictEqual(tom.category, 'Sabzi (Vegetables)');
  assert.strictEqual(pot.qty, 6);
  assert.strictEqual(pot.rate, 20);
  assert.strictEqual(pot.category, 'Sabzi (Vegetables)');

  // Adding "tomato 5 kg, potato 6 kg" accumulates onto existing stock cleanly
  const parsedStk2 = Parser.parseStockUpdate('tomato 5 kg, potato 6 kg', 'vegetable');
  Storage.applyStockUpdateBatch(parsedStk2.items, 'vegetable');
  stock = Storage.getStock();
  assert.strictEqual(stock.find((s) => s.commodity === 'Tomato (Tamatar)').qty, 10);
  assert.strictEqual(stock.find((s) => s.commodity === 'Potato (Aloo)').qty, 12);

  // Selling 10 kg tomato finishes tomato stock -> appears in EOD outOfStockItems!
  const sale = Parser.parseVoiceTrade('Seema ne 10 kilo tamatar 30 ke rate aur 4 kilo aloo 20 ke rate liya', null, {
    businessType: 'vegetable',
    slipId: Storage.peekNextSlipId(),
    now: today
  });
  Storage.saveEntry(sale);
  const eod = Storage.getEndOfDaySummary(today);
  assert.strictEqual(eod.totalSales, 380);
  assert.ok(eod.outOfStockItems.some((it) => it.commodity === 'Tomato (Tamatar)'));
  assert.ok(eod.lowStockItems.some((it) => it.commodity === 'Potato (Aloo)' && it.qty === 8));
});

test('W06: Read-Only Category Stock Board & strict BUSINESS_CONFIG zero cross-contamination in app.js', () => {
  resetFresh();
  const mockElements = new Map();
  const makeMockEl = (id) => {
    const obj = {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      placeholder: '',
      open: false,
      style: {},
      classList: {
        _set: new Set(),
        add: (...c) => c.forEach((x) => obj.classList._set.add(x)),
        remove: (...c) => c.forEach((x) => obj.classList._set.delete(x)),
        toggle: (x, force) => (force === undefined ? (obj.classList._set.has(x) ? obj.classList._set.delete(x) : obj.classList._set.add(x)) : (force ? obj.classList._set.add(x) : obj.classList._set.delete(x))),
        contains: (x) => obj.classList._set.has(x)
      },
      addEventListener: () => {},
      appendChild: () => {},
      focus: () => {},
      getAttribute: () => ''
    };
    return obj;
  };

  const prevDoc = globalThis.document;
  globalThis.document = {
    readyState: 'complete',
    activeElement: null,
    body: makeMockEl('body'),
    getElementById: (id) => {
      if (!mockElements.has(id)) mockElements.set(id, makeMockEl(id));
      return mockElements.get(id);
    },
    querySelectorAll: () => [],
    createElement: (tag) => makeMockEl(tag)
  };

  try {
    Storage.loginDemoAccount('vegetable');
    delete require.cache[require.resolve('../js/app.js')];
    require('../js/app.js');

    // Startup must always land on Auth/Login screen even if previous active account existed
    assert.strictEqual(mockElements.get('authScreen').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('workspaceScreen').classList.contains('d-none'), true);

    const { BUSINESS_CONFIG, App } = globalThis.BoliMandi;
    assert.ok(BUSINESS_CONFIG && BUSINESS_CONFIG.vegetable && BUSINESS_CONFIG.kirana && BUSINESS_CONFIG.dairy && BUSINESS_CONFIG.mandi);

    // Open Vikas Sabzi Bhandar via Saved Shop card -> enter PIN 1234
    App.openSavedShopPinModal('demo-veg');
    mockElements.get('savedPinInput').value = '1234';
    App.submitSavedShopPin();

    // Zero cross-contamination checks across all 4 BUSINESS_CONFIG entries
    const vegText = JSON.stringify(BUSINESS_CONFIG.vegetable).toLowerCase();
    assert.strictEqual(/milk|doodh|wheat|gehu|sarso|paneer/i.test(vegText), false);
    const dairyText = JSON.stringify(BUSINESS_CONFIG.dairy).toLowerCase();
    assert.strictEqual(/tamatar|tomato|aloo|potato|gehu|wheat|aata/i.test(dairyText), false);
    const kiranaText = JSON.stringify(BUSINESS_CONFIG.kirana).toLowerCase();
    assert.strictEqual(/tamatar|tomato|aloo|potato|doodh|milk|gehu|kapas/i.test(kiranaText), false);
    const mandiText = JSON.stringify(BUSINESS_CONFIG.mandi).toLowerCase();
    assert.strictEqual(/tamatar|tomato|aloo|potato|doodh|milk|paneer|aata/i.test(mandiText), false);

    // Exact placeholders verified for vegetable demo
    assert.strictEqual(mockElements.get('parchiPartyInput').placeholder, 'e.g. Seema Devi / Rahul');
    assert.strictEqual(mockElements.get('transcriptInput').placeholder, 'e.g. Seema ne 2 kilo tamatar 30 ke rate aur 3 kilo aloo 20 ke rate liya');
    assert.strictEqual(mockElements.get('activeShopBadge').textContent, '🥬 Vikas Sabzi Bhandar • Vikas');

    // Read-Only Category Stock Board has ZERO <input tags and displays Available + Categories
    let stockHtml = mockElements.get('stockTableBody').innerHTML;
    assert.strictEqual(/<input\b/i.test(stockHtml), false, 'Stock Board rows must be strictly read-only with zero <input> boxes');
    assert.ok(stockHtml.includes('Sabzi (Vegetables)'));
    assert.ok(stockHtml.includes('Phal (Fruits)'));
    assert.ok(stockHtml.includes('Available'));

    // Saving bills selling 50 Kg Tomato and 75 Kg Potato marks them Finished & Low and updates badge immediately
    Storage.saveEntry(Parser.parseVoiceTrade('Seema ne 50 kilo tamatar 30 ke rate liya', null, { businessType: 'vegetable', slipId: Storage.peekNextSlipId() }));
    Storage.saveEntry(Parser.parseVoiceTrade('Rahul ne 75 kilo aloo 20 ke rate liya', null, { businessType: 'vegetable', slipId: Storage.peekNextSlipId() }));
    App.renderStockTable();
    stockHtml = mockElements.get('stockTableBody').innerHTML;
    assert.ok(stockHtml.includes('Finished'));
    assert.ok(stockHtml.includes('Low'));
    assert.ok(stockHtml.includes('Available'));
    assert.strictEqual(mockElements.get('stockAlertCountBadge').textContent, '2');
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

test('W07: Demo seed stock for all 4 businesses matches required items/units with zero cross-business items', () => {
  const vegList = Storage.buildDemoStockForBusiness('vegetable');
  const kirList = Storage.buildDemoStockForBusiness('kirana');
  const dryList = Storage.buildDemoStockForBusiness('dairy');
  const mndList = Storage.buildDemoStockForBusiness('mandi');

  assert.strictEqual(vegList.length, 6);
  assert.strictEqual(vegList.find((s) => s.commodity === 'Tomato (Tamatar)').qtyAvailable, 50);
  assert.strictEqual(vegList.find((s) => s.commodity === 'Banana (Kela)').unit, 'Dozen');
  assert.strictEqual(vegList.find((s) => s.commodity === 'Banana (Kela)').qtyAvailable, 40);

  assert.strictEqual(kirList.length, 6);
  assert.strictEqual(kirList.find((s) => s.commodity === 'Basmati Rice (Chawal)').qtyAvailable, 60);
  assert.strictEqual(kirList.find((s) => s.commodity === 'Mustard Oil (Sarso Tel)').unit, 'Liter');

  assert.strictEqual(dryList.length, 5);
  assert.strictEqual(dryList.find((s) => s.commodity === 'Buffalo Milk').qtyAvailable, 120);

  assert.strictEqual(mndList.length, 5);
  assert.strictEqual(mndList.find((s) => s.commodity === 'Cumin (Jeera)').rate, 24000);

  const veg = vegList.map((s) => s.commodity).join(' ');
  const kir = kirList.map((s) => s.commodity).join(' ');
  const dry = dryList.map((s) => s.commodity).join(' ');
  const mnd = mndList.map((s) => s.commodity).join(' ');

  assert.strictEqual(/milk|wheat|gehu|rice/i.test(veg), false);
  assert.strictEqual(/tomato|potato|milk|cotton/i.test(kir), false);
  assert.strictEqual(/wheat flour|paneer|sugar/i.test(veg), false);
  assert.strictEqual(/tomato|potato|wheat|rice/i.test(dry), false);
  assert.strictEqual(/milk|tomato|potato|sugar/i.test(mnd), false);
});

test('W08: Full Hindi <-> English UI translation coverage & localStorage persistence', () => {
  resetFresh();
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const mockElements = new Map();
  const makeMockEl = (id) => {
    const cls = new Set();
    return {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      placeholder: '',
      style: {},
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : (f ? cls.add(x) : cls.delete(x))),
        contains: (x) => cls.has(x)
      },
      addEventListener: () => {},
      appendChild: () => {},
      focus: () => {},
      getAttribute: () => ''
    };
  };

  // Track mock [data-i18n] and [data-i18n-placeholder] nodes extracted directly from index.html
  const i18nNodes = [];
  for (const m of html.matchAll(/data-i18n="([^"]+)"/g)) {
    i18nNodes.push({
      _key: m[1],
      textContent: '',
      getAttribute: (attr) => (attr === 'data-i18n' ? m[1] : '')
    });
  }
  const phNodes = [];
  for (const m of html.matchAll(/data-i18n-placeholder="([^"]+)"/g)) {
    phNodes.push({
      _key: m[1],
      placeholder: '',
      getAttribute: (attr) => (attr === 'data-i18n-placeholder' ? m[1] : '')
    });
  }

  const prevDoc = globalThis.document;
  globalThis.document = {
    readyState: 'complete',
    activeElement: null,
    body: makeMockEl('body'),
    getElementById: (id) => {
      if (!mockElements.has(id)) mockElements.set(id, makeMockEl(id));
      return mockElements.get(id);
    },
    querySelectorAll: (sel) => {
      if (sel === '[data-i18n]') return i18nNodes;
      if (sel === '[data-i18n-placeholder]') return phNodes;
      return [];
    },
    createElement: (tag) => makeMockEl(tag)
  };

  try {
    Storage.loginDemoAccount('kirana');
    delete require.cache[require.resolve('../js/app.js')];
    require('../js/app.js');
    const { App } = globalThis.BoliMandi;

    // Verify EVERY data-i18n and data-i18n-placeholder key in index.html exists in BOTH hi & en dictionaries
    assert.ok(i18nNodes.length >= 60, 'Expected full data-i18n coverage across UI');
    for (const node of i18nNodes) {
      assert.ok(App.TRANSLATIONS.hi[node._key], `Missing Hindi translation for ${node._key}`);
      assert.ok(App.TRANSLATIONS.en[node._key], `Missing English translation for ${node._key}`);
    }
    for (const node of phNodes) {
      assert.ok(App.TRANSLATIONS.hi[node._key], `Missing Hindi placeholder translation for ${node._key}`);
      assert.ok(App.TRANSLATIONS.en[node._key], `Missing English placeholder translation for ${node._key}`);
    }

    // Switch to English -> translates Wizard labels, 4 tabs, EOD & Stock buttons, and persists in localStorage
    App.setUiLanguage('en');
    assert.strictEqual(globalThis.localStorage.getItem('boli_mandi_ui_lang'), 'en');
    assert.strictEqual(mockElements.get('authLangEnBtn').classList.contains('active'), true);
    assert.strictEqual(mockElements.get('langEnBtn').classList.contains('active'), true);

    const findNodeText = (key) => i18nNodes.find((n) => n._key === key)?.textContent;
    assert.strictEqual(findNodeText('step_pill_1'), '1. Name');
    assert.strictEqual(findNodeText('step_pill_2'), '2. Shop Name');
    assert.strictEqual(findNodeText('step_pill_3'), '3. Business Type');
    assert.strictEqual(findNodeText('step_pill_4'), '4. PIN');
    assert.strictEqual(findNodeText('tab_billing'), '1. Voice Billing');
    assert.strictEqual(findNodeText('tab_stock'), '2. Shop Stock');
    assert.strictEqual(findNodeText('tab_khata'), '3. Party Khata');
    assert.strictEqual(findNodeText('tab_eod'), '4. End-of-Day Summary');

    // Re-requiring app.js simulates page reload and restores persisted 'en' language automatically
    delete require.cache[require.resolve('../js/app.js')];
    require('../js/app.js');
    assert.strictEqual(globalThis.BoliMandi.App.getUiLanguage(), 'en');
    assert.strictEqual(findNodeText('tab_eod'), '4. End-of-Day Summary');

    // Switch back to Hindi -> translates upper labels & tabs cleanly to Hindi
    globalThis.BoliMandi.App.setUiLanguage('hi');
    assert.strictEqual(globalThis.localStorage.getItem('boli_mandi_ui_lang'), 'hi');
    assert.strictEqual(findNodeText('step_pill_1'), '1. नाम');
    assert.strictEqual(findNodeText('auth_shop_label'), '2. दुकान का नाम');
    assert.strictEqual(findNodeText('step_pill_3'), '3. काम');
    assert.strictEqual(findNodeText('step_pill_4'), '4. पिन');
    assert.strictEqual(findNodeText('tab_billing'), '1. Voice Billing (पर्ची)');
    assert.strictEqual(findNodeText('tab_eod'), '4. End-of-Day Hisab (आज का हिसाब)');
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

test('W09: Pre-filled default stock deduction handles bilingual English/Hindi names & clamps at 0', () => {
  resetFresh();
  const s = Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Vikas Sabzi', businessType: 'vegetable', pin: '1234' });
  Storage.seedDefaultStockIfEmpty(s.account.accountId, 'vegetable');

  // Stock begins at 50 Kg Tomato, 80 Kg Potato
  let stock = Storage.getStock();
  assert.strictEqual(stock.find((x) => x.commodity === 'Tomato (Tamatar)').qtyAvailable, 50);
  assert.strictEqual(stock.find((x) => x.commodity === 'Potato (Aloo)').qtyAvailable, 80);

  // Save bill using Hindi/short names ("टमाटर", "Tomato", "आलू") directly in items
  Storage.saveEntry({
    slipId: Storage.peekNextSlipId(),
    timestamp: new Date().toISOString(),
    tradeType: 'SALE',
    partyName: 'Seema',
    items: [
      { commodity: 'टमाटर', qty: 12, unit: 'Kg', rate: 30, lineTotal: 360 },
      { commodity: 'आलू', qty: 10, unit: 'Kg', rate: 20, lineTotal: 200 }
    ],
    netTotal: 560,
    cashPaid: 560,
    balanceDue: 0,
    settled: true
  });

  stock = Storage.getStock();
  assert.strictEqual(stock.find((x) => x.commodity === 'Tomato (Tamatar)').qtyAvailable, 38);
  assert.strictEqual(stock.find((x) => x.commodity === 'Potato (Aloo)').qtyAvailable, 70);

  // Overselling "Tomato" clamps cleanly at 0 (never goes negative)
  Storage.saveEntry({
    slipId: Storage.peekNextSlipId(),
    timestamp: new Date().toISOString(),
    tradeType: 'SALE',
    partyName: 'Rahul',
    items: [
      { commodity: 'tomato', qty: 99, unit: 'Kg', rate: 30, lineTotal: 2970 }
    ],
    netTotal: 2970,
    cashPaid: 2970,
    balanceDue: 0,
    settled: true
  });

  stock = Storage.getStock();
  assert.strictEqual(stock.find((x) => x.commodity === 'Tomato (Tamatar)').qtyAvailable, 0);
  assert.strictEqual(stock.find((x) => x.commodity === 'Tomato (Tamatar)').qty, 0);
});

test('W10: End-of-Day summary computes All/Udhaar/Paid categories & filters sequential Bill #1, #2, #3 table', () => {
  resetFresh();
  Storage.signupAccount({ ownerName: 'Meera', shopName: 'Meera Veg', businessType: 'vegetable', pin: '1234' });
  Storage.seedDefaultStockIfEmpty(undefined, 'vegetable');
  const today = new Date();
  const baseMs = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 10, 0, 0).getTime();

  // Save 3 sequential bills on today's date: Bill #1 (PAID ₹150), Bill #2 (UDHAAR ₹200), Bill #3 (PAID ₹120)
  Storage.saveEntry({
    slipId: 'Bill #1',
    timestamp: new Date(baseMs + 5 * 60000).toISOString(),
    tradeType: 'SALE',
    partyName: 'Seema',
    items: [{ commodity: 'Tomato (Tamatar)', qty: 5, unit: 'Kg', rate: 30, lineTotal: 150 }],
    netTotal: 150,
    cashPaid: 150,
    balanceDue: 0,
    settled: true
  });
  Storage.saveEntry({
    slipId: 'Bill #2',
    timestamp: new Date(baseMs + 15 * 60000).toISOString(),
    tradeType: 'UDHAAR',
    partyName: 'Rahul',
    items: [{ commodity: 'Potato (Aloo)', qty: 10, unit: 'Kg', rate: 20, lineTotal: 200 }],
    netTotal: 200,
    cashPaid: 0,
    balanceDue: 200,
    settled: false
  });
  Storage.saveEntry({
    slipId: 'Bill #3',
    timestamp: new Date(baseMs + 30 * 60000).toISOString(),
    tradeType: 'SALE',
    partyName: 'Kiran',
    items: [{ commodity: 'Apple (Seb)', qty: 25, unit: 'Kg', rate: 120, lineTotal: 3000 }],
    netTotal: 3000,
    cashPaid: 3000,
    balanceDue: 0,
    settled: true
  });

  const eod = Storage.getEndOfDaySummary(today);
  assert.strictEqual(eod.allBillsCount, 3);
  assert.strictEqual(eod.allBillsTotal, 3350);
  assert.strictEqual(eod.udhaarBillsCount, 1);
  assert.strictEqual(eod.udhaarBillsTotal, 200);
  assert.strictEqual(eod.paidBillsCount, 2);
  assert.strictEqual(eod.paidBillsTotal, 3150);
  assert.deepStrictEqual(eod.billsOnDate.map((b) => b.slipId), ['Bill #1', 'Bill #2', 'Bill #3']);
  assert.strictEqual(eod.billsOnDate[0].category, 'PAID');
  assert.strictEqual(eod.billsOnDate[1].category, 'UDHAAR');
  assert.strictEqual(eod.billsOnDate[2].category, 'PAID');

  // Verify app.js renders & interactively filters #eodBillsTableBody for ALL / UDHAAR / PAID + keeps Stock Alerts
  const mockElements = new Map();
  const makeMockEl = (id) => {
    const cls = new Set();
    const listeners = {};
    return {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      placeholder: '',
      style: {},
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : (f ? cls.add(x) : cls.delete(x))),
        contains: (x) => cls.has(x)
      },
      addEventListener: (evt, fn) => {
        if (!listeners[evt]) listeners[evt] = [];
        listeners[evt].push(fn);
      },
      click: () => {
        (listeners.click || []).forEach((fn) => fn({ target: null }));
      },
      appendChild: () => {},
      focus: () => {},
      getAttribute: () => ''
    };
  };
  const prevDoc = globalThis.document;
  globalThis.document = {
    readyState: 'complete',
    activeElement: null,
    body: makeMockEl('body'),
    getElementById: (id) => {
      if (!mockElements.has(id)) mockElements.set(id, makeMockEl(id));
      return mockElements.get(id);
    },
    querySelectorAll: () => [],
    createElement: (tag) => makeMockEl(tag)
  };
  try {
    delete require.cache[require.resolve('../js/app.js')];
    require('../js/app.js');

    const meeraAcct = Storage.listAccounts().find((a) => a.shopName === 'Meera Veg');
    globalThis.BoliMandi.App.openSavedShopPinModal(meeraAcct.accountId);
    mockElements.get('savedPinInput').value = '1234';
    globalThis.BoliMandi.App.submitSavedShopPin();

    // Initial ALL filter shows all 3 sequential bills + Stock Alerts still visible (Apple Finished)
    assert.strictEqual(mockElements.get('eodAllBillsTotal').textContent, '₹3,350');
    assert.strictEqual(mockElements.get('eodUdhaarBillsTotal').textContent, '₹200');
    assert.strictEqual(mockElements.get('eodPaidBillsTotal').textContent, '₹3,150');
    let rowsHtml = mockElements.get('eodBillsTableBody').innerHTML;
    assert.ok(rowsHtml.includes('Bill #1') && rowsHtml.includes('Bill #2') && rowsHtml.includes('Bill #3'));
    assert.ok(rowsHtml.includes('UDHAAR') && rowsHtml.includes('PAID'));
    assert.ok(mockElements.get('eodStockAlertsList').innerHTML.includes('Apple (Seb)'));

    // Click Udhaar card -> filters table to Bill #2 only
    mockElements.get('eodFilterUdhaarCard').click();
    assert.strictEqual(mockElements.get('eodFilterUdhaarCard').classList.contains('active'), true);
    rowsHtml = mockElements.get('eodBillsTableBody').innerHTML;
    assert.ok(rowsHtml.includes('Bill #2') && rowsHtml.includes('Rahul'));
    assert.strictEqual(rowsHtml.includes('Bill #1'), false);
    assert.strictEqual(rowsHtml.includes('Bill #3'), false);

    // Click Paid card -> filters table to Bill #1 & Bill #3 only
    mockElements.get('eodFilterPaidCard').click();
    assert.strictEqual(mockElements.get('eodFilterPaidCard').classList.contains('active'), true);
    rowsHtml = mockElements.get('eodBillsTableBody').innerHTML;
    assert.ok(rowsHtml.includes('Bill #1') && rowsHtml.includes('Bill #3'));
    assert.strictEqual(rowsHtml.includes('Bill #2'), false);
    assert.ok(mockElements.get('eodStockAlertsList').innerHTML.includes('Apple (Seb)'));

    // Click All card -> restores all 3 sequential bills
    mockElements.get('eodFilterAllCard').click();
    assert.strictEqual(mockElements.get('eodFilterAllCard').classList.contains('active'), true);
    rowsHtml = mockElements.get('eodBillsTableBody').innerHTML;
    assert.ok(rowsHtml.includes('Bill #1') && rowsHtml.includes('Bill #2') && rowsHtml.includes('Bill #3'));
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

function mountMockAppUi() {
  const mockElements = new Map();
  const makeMockEl = (id) => {
    const cls = new Set();
    const listeners = {};
    const obj = {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      placeholder: '',
      focused: false,
      style: {},
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (x, f) => (f === undefined ? (cls.has(x) ? cls.delete(x) : cls.add(x)) : (f ? cls.add(x) : cls.delete(x))),
        contains: (x) => cls.has(x)
      },
      addEventListener: (evt, fn) => {
        if (!listeners[evt]) listeners[evt] = [];
        listeners[evt].push(fn);
      },
      click: (fakeEvent) => {
        (listeners.click || []).forEach((fn) => fn(fakeEvent || { target: obj }));
      },
      triggerInput: () => {
        (listeners.input || []).forEach((fn) => fn({ target: obj }));
      },
      appendChild: () => {},
      focus: () => { obj.focused = true; },
      getAttribute: () => ''
    };
    return obj;
  };
  const prevDoc = globalThis.document;
  globalThis.document = {
    readyState: 'complete',
    activeElement: null,
    body: makeMockEl('body'),
    getElementById: (id) => {
      if (!mockElements.has(id)) mockElements.set(id, makeMockEl(id));
      return mockElements.get(id);
    },
    addEventListener: () => {},
    createElement: (tag) => makeMockEl(tag)
  };

  delete require.cache[require.resolve('../js/app.js')];
  require('../js/app.js');

  return {
    mockElements,
    App: globalThis.BoliMandi.App,
    cleanup: () => {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  };
}

test('W11: Creating new shops persists in localStorage accounts array across reload and renders Open/Edit/Delete cards', () => {
  resetFresh();
  const harness = mountMockAppUi();
  try {
    const { mockElements } = harness;

    // 1. Create shop via manual form (#authCreateBtn)
    mockElements.get('authOwnerInput').value = 'Anita';
    mockElements.get('authShopInput').value = 'Anita Fresh Mart';
    mockElements.get('authBusinessSelect').value = 'vegetable';
    mockElements.get('authPinInput').value = '4545';
    mockElements.get('authCreateBtn').click();

    // Verify immediately appended alongside 4 initial demo shops in localStorage
    const rawAccounts = JSON.parse(globalThis.localStorage.getItem('accounts'));
    const v2Accounts = JSON.parse(globalThis.localStorage.getItem('boli_mandi_v2_accounts'));
    assert.strictEqual(rawAccounts.length, 5);
    assert.strictEqual(v2Accounts.length, 5);
    const anitaAcct = rawAccounts.find((a) => a.shopName === 'Anita Fresh Mart');
    assert.ok(anitaAcct);
    assert.ok(anitaAcct.id && anitaAcct.ownerName === 'Anita' && anitaAcct.pin === '4545' && anitaAcct.createdAt);

    // 2. Verify rendered shop card includes Open, Edit, and Delete controls
    const cardsHtml = mockElements.get('savedAccountsList').innerHTML;
    assert.ok(cardsHtml.includes('Anita Fresh Mart'));
    assert.ok(cardsHtml.includes('quick-acct-btn'));
    assert.ok(cardsHtml.includes('edit-acct-btn'));
    assert.ok(cardsHtml.includes('delete-acct-btn'));

    // 3. Also create second shop via 4-Step Wizard helper
    const wizRes = Storage.loginOrSignupWizardAccount({
      ownerName: 'Ramesh',
      shopName: 'Ramesh Kirana Kendra',
      businessType: 'kirana',
      pin: '6789'
    });
    assert.strictEqual(wizRes.ok, true);

    // 4. Simulate reload of storage & app without wiping user-created shops
    delete require.cache[require.resolve('../js/storage.js')];
    require('../js/storage.js');
    const ReloadedStorage = globalThis.BoliMandi.Storage;
    const allAfterReload = ReloadedStorage.listAccounts();
    assert.strictEqual(allAfterReload.length, 6);
    assert.ok(allAfterReload.some((a) => a.shopName === 'Anita Fresh Mart' && a.pin === '4545'));
    assert.ok(allAfterReload.some((a) => a.shopName === 'Ramesh Kirana Kendra' && a.pin === '6789'));
    assert.ok(allAfterReload.some((a) => a.accountId === 'demo-veg'));
  } finally {
    harness.cleanup();
  }
});

test('W12: Editing a saved shop updates localStorage & card details without wiping existing bills or stock', () => {
  resetFresh();
  const s = Storage.signupAccount({ ownerName: 'Deepak', shopName: 'Deepak Veg', businessType: 'vegetable', pin: '1122' });
  const acctId = s.account.accountId;
  Storage.seedDefaultStockIfEmpty(acctId, 'vegetable');
  Storage.saveEntry(Parser.parseVoiceTrade('Seema ne 5 kilo tamatar 30 ke rate liya', null, { businessType: 'vegetable', slipId: Storage.peekNextSlipId() }));
  Storage.logoutAccount();

  const harness = mountMockAppUi();
  try {
    const { mockElements, App } = harness;

    // Trigger clicking Edit button on saved shop card via delegated listener
    mockElements.get('savedAccountsList').click({
      target: {
        closest: (sel) => (sel === '.edit-acct-btn' ? { getAttribute: () => acctId } : null)
      }
    });

    // Modal opens pre-filled with Shop Name, Owner Name, Business Type, and PIN
    assert.strictEqual(mockElements.get('editShopModal').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('editShopNameInput').value, 'Deepak Veg');
    assert.strictEqual(mockElements.get('editOwnerNameInput').value, 'Deepak');
    assert.strictEqual(mockElements.get('editBusinessSelect').value, 'vegetable');
    assert.strictEqual(mockElements.get('editPinInput').value, '1122');

    // Update shop name, owner name, and PIN -> Save Changes
    mockElements.get('editShopNameInput').value = 'Deepak Super Sabzi';
    mockElements.get('editOwnerNameInput').value = 'Deepak Sharma';
    mockElements.get('editPinInput').value = '9898';
    mockElements.get('editSaveBtn').click();

    assert.strictEqual(mockElements.get('editShopModal').classList.contains('d-none'), true);
    assert.ok(mockElements.get('savedAccountsList').innerHTML.includes('Deepak Super Sabzi'));
    assert.ok(mockElements.get('savedAccountsList').innerHTML.includes('Deepak Sharma'));

    // Log into edited shop with new PIN and confirm existing bill & deducted stock are 100% intact
    const loginRes = Storage.loginAccount('Deepak Super Sabzi', '9898');
    assert.strictEqual(loginRes.ok, true);
    assert.strictEqual(Storage.getLedger().length, 1);
    assert.strictEqual(Storage.getLedger()[0].netTotal, 150);
    assert.strictEqual(Storage.getStock().find((x) => x.commodity === 'Tomato (Tamatar)').qtyAvailable, 45);
    assert.strictEqual(typeof App.renderSavedAccounts, 'function');
  } finally {
    harness.cleanup();
  }
});

test('W13: Delete Shop requires explicit two-step confirmation & Switch/Logout shows confirmation modal', () => {
  resetFresh();
  const s = Storage.signupAccount({ ownerName: 'Suresh', shopName: 'Suresh Mandi', businessType: 'mandi', pin: '2233' });
  const acctId = s.account.accountId;
  Storage.seedDefaultStockIfEmpty(acctId, 'mandi');
  Storage.saveEntry({
    slipId: 'Bill #1',
    timestamp: new Date().toISOString(),
    tradeType: 'UDHAAR',
    partyName: 'Bhanwar',
    items: [{ commodity: 'Wheat (Gehu)', qty: 5, unit: 'Quintal', rate: 2450, lineTotal: 12250 }],
    netTotal: 12250,
    cashPaid: 0,
    balanceDue: 12250,
    settled: false
  });

  // Unconfirmed direct call to Storage.deleteAccount MUST fail without deleting anything
  const blockedDelete = Storage.deleteAccount(acctId);
  assert.strictEqual(blockedDelete.ok, false);
  assert.ok(Storage.listAccounts().some((a) => a.accountId === acctId));
  assert.ok(globalThis.localStorage.getItem(`boli_mandi_v2_${acctId}_ledger`));

  const harness = mountMockAppUi();
  try {
    const { mockElements, App } = harness;
    App.openSavedShopPinModal(acctId);
    mockElements.get('savedPinInput').value = '2233';
    App.submitSavedShopPin();

    // 1. Test Logout Confirmation Modal: clicking Switch/Logout MUST NOT log out immediately
    mockElements.get('logoutBtn').click();
    assert.strictEqual(mockElements.get('logoutModal').classList.contains('d-none'), false);
    assert.ok(mockElements.get('logoutModalMessage').textContent.includes('Suresh Mandi'));
    assert.strictEqual(mockElements.get('logoutStayBtn').focused, true);
    assert.ok(Storage.getActiveAccount() !== null, 'Still logged in until confirmed');

    // Click Stay Logged In -> closes modal and stays logged in
    mockElements.get('logoutStayBtn').click();
    assert.strictEqual(mockElements.get('logoutModal').classList.contains('d-none'), true);
    assert.strictEqual(Storage.getActiveAccount().accountId, acctId);

    // Click Switch/Logout again -> confirm Log Out
    mockElements.get('logoutBtn').click();
    mockElements.get('logoutConfirmBtn').click();
    assert.strictEqual(mockElements.get('logoutModal').classList.contains('d-none'), true);
    assert.strictEqual(Storage.getActiveAccount(), null);

    // Verify modal bilingual toggle support (English <-> Hindi)
    App.setUiLanguage('en');
    assert.ok(mockElements.get('deleteCancelBtn').textContent.includes('Cancel'));
    assert.ok(mockElements.get('logoutModalTitle').textContent.includes('Confirm Logout'));
    App.setUiLanguage('hi');
    assert.ok(mockElements.get('deleteCancelBtn').textContent.includes('रद्द करें'));

    // 2. Test Two-Step Safe Delete: clicking card Delete button opens Warning Modal, does NOT delete
    mockElements.get('savedAccountsList').click({
      target: {
        closest: (sel) => (sel === '.delete-acct-btn' ? { getAttribute: () => acctId } : null)
      }
    });
    assert.strictEqual(mockElements.get('deleteShopModal').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('deleteCancelBtn').focused, true);
    assert.ok(mockElements.get('deleteModalMessage').textContent.includes('Suresh Mandi'));
    assert.ok(Storage.listAccounts().some((a) => a.accountId === acctId), 'Shop must NOT be deleted on 1 click');

    // Cancel keeps shop & its ledger/stock completely intact
    mockElements.get('deleteCancelBtn').click();
    assert.strictEqual(mockElements.get('deleteShopModal').classList.contains('d-none'), true);
    assert.ok(Storage.listAccounts().some((a) => a.accountId === acctId));
    assert.ok(globalThis.localStorage.getItem(`boli_mandi_v2_${acctId}_ledger`));

    // Open Delete Warning again -> click Yes, Permanently Delete -> cleans shop & namespace keys
    mockElements.get('savedAccountsList').click({
      target: {
        closest: (sel) => (sel === '.delete-acct-btn' ? { getAttribute: () => acctId } : null)
      }
    });
    mockElements.get('deleteConfirmBtn').click();
    assert.strictEqual(mockElements.get('deleteShopModal').classList.contains('d-none'), true);
    assert.strictEqual(Storage.listAccounts().some((a) => a.accountId === acctId), false);
    assert.strictEqual(mockElements.get('savedAccountsList').innerHTML.includes('Suresh Mandi'), false);
    assert.strictEqual(globalThis.localStorage.getItem(`boli_mandi_v2_${acctId}_ledger`), null);
    assert.strictEqual(globalThis.localStorage.getItem(`boli_mandi_v2_${acctId}_stock`), null);
  } finally {
    harness.cleanup();
  }
});

function setGlobalNavigatorMock(mockNav) {
  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: mockNav,
    configurable: true,
    writable: true
  });
  return () => {
    if (prevDesc) Object.defineProperty(globalThis, 'navigator', prevDesc);
    else delete globalThis.navigator;
  };
}

test('W14: Speech reuses a single recognition instance and requests mic permission at most once per session', async () => {
  let ctorCalls = 0;
  let startCalls = 0;
  let getUserMediaCalls = 0;
  let permState = 'prompt';

  const track = { readyState: 'live', enabled: true, stopped: false, stop() { this.stopped = true; this.readyState = 'ended'; } };
  const prevStd = globalThis.SpeechRecognition;
  const prevWebkit = globalThis.webkitSpeechRecognition;

  class SingleCtorMockRecognition {
    constructor() {
      ctorCalls += 1;
    }
    start() {
      startCalls += 1;
      if (this.onstart) this.onstart();
    }
    stop() {
      if (this.onend) this.onend();
    }
    abort() {}
  }

  globalThis.webkitSpeechRecognition = SingleCtorMockRecognition;
  delete globalThis.SpeechRecognition;
  const restoreNav = setGlobalNavigatorMock({
    permissions: {
      query: async () => ({ state: permState, onchange: null })
    },
    mediaDevices: {
      getUserMedia: async () => {
        getUserMediaCalls += 1;
        return { getTracks: () => [track] };
      }
    }
  });

  try {
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
    const FreshSpeech = globalThis.BoliMandi.Speech;

    // 1. First permission request calls getUserMedia ONCE and immediately releases stream tracks + caches micPermissionGranted
    const p1 = await FreshSpeech.ensureMicPermission();
    assert.strictEqual(p1.ok, true);
    assert.strictEqual(getUserMediaCalls, 1);
    assert.strictEqual(track.stopped, true, 'Temporary getUserMedia stream tracks must stop immediately to release hardware');
    assert.strictEqual(FreshSpeech.isMicPermissionGranted(), true);
    assert.strictEqual(FreshSpeech.canFastStartSync(), true);

    // 2. Subsequent ensureMicPermission checks MUST NOT call getUserMedia again!
    const p2 = await FreshSpeech.ensureMicPermission();
    const p3 = await FreshSpeech.ensureMicPermission();
    assert.strictEqual(p2.ok, true);
    assert.strictEqual(p3.ok, true);
    assert.strictEqual(getUserMediaCalls, 1, 'getUserMedia must only be requested once per session');

    // 3. Single VoiceManager -> pauseForTTS -> resumeAfterTTS -> next VoiceManager reuses ONE SpeechRecognition instance
    const mgr1 = new FreshSpeech.VoiceManager({ lang: 'hi-IN' });
    const mgr2 = new FreshSpeech.VoiceManager({ lang: 'hi-IN' });
    assert.strictEqual(mgr1.start(), true);
    mgr1.pauseForTTS();
    mgr1.resumeAfterTTS();
    await new Promise((r) => setTimeout(r, 260));
    mgr1.stop();
    assert.strictEqual(mgr2.start(), true);
    mgr2.stop();

    assert.strictEqual(ctorCalls, 1, 'SpeechRecognition constructor must be reused instead of spawning new instances on every turn');
    assert.ok(startCalls >= 3);

    // 4. Releasing session resets cached flag cleanly
    FreshSpeech.releaseMicWarmup();
    assert.strictEqual(FreshSpeech.isMicPermissionGranted(), false);
  } finally {
    if (prevStd === undefined) delete globalThis.SpeechRecognition;
    else globalThis.SpeechRecognition = prevStd;
    if (prevWebkit === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevWebkit;
    restoreNav();
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
  }
});

test('W15: Persistent granted permission skips getUserMedia completely and not-allowed halts retries cleanly', async () => {
  let getUserMediaCalls = 0;
  const prevStd = globalThis.SpeechRecognition;
  const prevWebkit = globalThis.webkitSpeechRecognition;

  globalThis.webkitSpeechRecognition = class {
    start() {
      if (this.onerror) this.onerror({ error: 'not-allowed' });
    }
    stop() {}
    abort() {}
  };
  delete globalThis.SpeechRecognition;
  const restoreNav = setGlobalNavigatorMock({
    permissions: {
      query: async () => ({ state: 'granted', onchange: null })
    },
    mediaDevices: {
      getUserMedia: async () => {
        getUserMediaCalls += 1;
        return { getTracks: () => [] };
      }
    }
  });

  try {
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
    const FreshSpeech = globalThis.BoliMandi.Speech;

    const res = await FreshSpeech.ensureMicPermission();
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.state, 'granted');
    assert.strictEqual(getUserMediaCalls, 0, 'Already-granted permission must never prompt via getUserMedia');

    let errCode = '';
    const mgr = new FreshSpeech.VoiceManager({ onError: (_msg, code) => { errCode = code; } });
    mgr.start();
    assert.strictEqual(errCode, 'not-allowed');
    assert.strictEqual(FreshSpeech.getCachedPermissionState(), 'denied');
    assert.strictEqual(mgr.listening, false, 'Denied mic permission halts listening cleanly without background retries');
    assert.strictEqual(FreshSpeech.isMicPermissionGranted(), false);
  } finally {
    if (prevStd === undefined) delete globalThis.SpeechRecognition;
    else globalThis.SpeechRecognition = prevStd;
    if (prevWebkit === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevWebkit;
    restoreNav();
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
  }
});

test('W16: Supported SpeechRecognition on file:// is not pre-blocked by ensureMicPermission', async () => {
  const prevLoc = globalThis.location;
  const prevSec = globalThis.isSecureContext;
  const prevWebkit = globalThis.webkitSpeechRecognition;

  globalThis.location = { protocol: 'file:', hostname: '' };
  globalThis.isSecureContext = false;
  globalThis.webkitSpeechRecognition = class {
    start() { if (this.onstart) this.onstart(); }
    stop() { if (this.onend) this.onend(); }
    abort() {}
  };
  const restoreNav = setGlobalNavigatorMock({});

  try {
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
    const FreshSpeech = globalThis.BoliMandi.Speech;

    const perm = await FreshSpeech.ensureMicPermission();
    assert.strictEqual(perm.ok, true);
    const mgr = new FreshSpeech.VoiceManager({ lang: 'hi-IN' });
    assert.strictEqual(mgr.start(), true);
    assert.strictEqual(mgr.listening, true);
    mgr.stop();

    // Verify top banner shows on file:// inside app.js
    const harness = mountMockAppUi();
    try {
      assert.strictEqual(harness.mockElements.get('fileProtocolBanner').classList.contains('d-none'), false);
    } finally {
      harness.cleanup();
    }
  } finally {
    globalThis.location = prevLoc;
    globalThis.isSecureContext = prevSec;
    if (prevWebkit === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevWebkit;
    restoreNav();
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
  }
});

test('W17: Kirana comma-free voice bill ("Sunitaji de kilo gehu 1kg sugar 5kg") applies stock rates & deducts Sugar stock', () => {
  resetFresh();
  const s = Storage.signupAccount({ ownerName: 'Vikas', shopName: 'Market Point', businessType: 'kirana', pin: '1234' });
  Storage.seedDefaultStockIfEmpty(s.account.accountId, 'kirana');
  const stock = Storage.getStock();

  const parsed = Parser.parseVoiceTrade('Sunitaji de kilo gehu 1kg sugar 5kg', null, {
    businessType: 'kirana',
    slipId: Storage.peekNextSlipId(),
    stockItems: stock
  });
  assert.strictEqual(parsed.partyName, 'Sunitaji');
  assert.strictEqual(parsed.items.length, 2);
  assert.strictEqual(parsed.items[1].commodity, 'Sugar (Cheeni)');
  assert.strictEqual(parsed.items[1].qty, 5);
  assert.strictEqual(parsed.items[1].rate, 44);
  assert.strictEqual(parsed.netTotal, 260);

  Storage.saveEntry(parsed);
  const updatedSugar = Storage.getStock().find((it) => it.commodity === 'Sugar (Cheeni)');
  assert.strictEqual(updatedSugar.qtyAvailable, 45);
});

test('W18: Persistent SpeechRecognition + 1.3s silence auto-commit + full 4-step voice login auto-progression', async () => {
  resetFresh();
  const prevWebkit = globalThis.webkitSpeechRecognition;
  let ctorCount = 0;
  let lastCtorInstance = null;
  globalThis.webkitSpeechRecognition = class {
    constructor() {
      ctorCount += 1;
      lastCtorInstance = this;
    }
    start() {
      if (this.onstart) this.onstart();
    }
    stop() {
      if (this.onend) this.onend();
    }
    abort() {
      if (this.onend) this.onend();
    }
  };

  try {
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
    const Speech = globalThis.BoliMandi.Speech;
    const harness = mountMockAppUi();
    try {
      const { mockElements } = harness;
      mockElements.get('authMicBtn').click();
      assert.ok(lastCtorInstance);
      assert.strictEqual(ctorCount, 1, 'Should construct a single persistent SpeechRecognition instance');
      assert.strictEqual(lastCtorInstance.interimResults, true);
      assert.strictEqual(lastCtorInstance.maxAlternatives, 3);

      // Step 1: Simulate Chrome returning interim "Mera naam Vikas hai" without isFinal
      lastCtorInstance.onresult({
        resultIndex: 0,
        results: [{ isFinal: false, 0: { transcript: 'Mera naam Vikas hai' } }]
      });
      assert.strictEqual(mockElements.get('authVoiceInput').value, 'Mera naam Vikas hai');

      // Wait ~1.4s -> 1.3s silence auto-commit promotes interim speech and auto-advances Step 1 -> Step 2
      await new Promise((r) => setTimeout(r, 1400));
      assert.strictEqual(mockElements.get('authOwnerInput').value, 'Vikas');
      assert.ok(mockElements.get('authStepPill2').classList.contains('is-active'));

      // Step 2 -> Step 3 (shop name)
      lastCtorInstance.onresult({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'Sharma General Store' } }]
      });
      assert.strictEqual(mockElements.get('authShopInput').value, 'Sharma General Store');
      assert.ok(mockElements.get('authStepPill3').classList.contains('is-active'));

      // Step 3 -> Step 4 (business type)
      lastCtorInstance.onresult({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'kirana dukaan' } }]
      });
      assert.strictEqual(mockElements.get('authBusinessSelect').value, 'kirana');
      assert.ok(mockElements.get('authStepPill4').classList.contains('is-active'));

      // Step 4 -> Auto-Login into workspace & saved to accounts
      lastCtorInstance.onresult({
        resultIndex: 0,
        results: [{ isFinal: true, 0: { transcript: 'ek do teen char' } }]
      });
      assert.strictEqual(ctorCount, 1, 'Same single SpeechRecognition instance reused across all steps');
      assert.strictEqual(Storage.listAccounts().some((a) => a.ownerName === 'Vikas' && a.pin === '1234'), true);
      assert.strictEqual(Storage.getActiveAccount()?.ownerName, 'Vikas');
      assert.strictEqual(Storage.getActiveAccount()?.businessType, 'kirana');
      assert.strictEqual(document.body.classList.contains('is-auth-mode'), false);
    } finally {
      harness.cleanup();
    }
  } finally {
    if (prevWebkit === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevWebkit;
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
  }
});

test('W19: Speech.ensureMicPermission requests getUserMedia once, releases tracks, and speakAndListen avoids TTS stall', async () => {
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevSynth = globalThis.speechSynthesis;
  const prevUtter = globalThis.SpeechSynthesisUtterance;
  const prevWebkit = globalThis.webkitSpeechRecognition;
  let gumCalls = 0;
  let tracksStopped = 0;
  let speakCalls = 0;

  globalThis.webkitSpeechRecognition = class {
    start() { if (this.onstart) this.onstart(); }
    stop() { if (this.onend) this.onend(); }
    abort() { if (this.onend) this.onend(); }
  };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: {
      permissions: {
        query: async () => ({ state: 'prompt' })
      },
      mediaDevices: {
        getUserMedia: async () => {
          gumCalls += 1;
          return {
            getTracks: () => [{ stop: () => { tracksStopped += 1; } }]
          };
        }
      }
    }
  });

  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  globalThis.speechSynthesis = {
    getVoices: () => [{ lang: 'hi-IN', name: 'Test Hindi' }],
    cancel: () => {},
    speak: (u) => {
      speakCalls += 1;
      if (u.onend) setTimeout(() => u.onend(), 20);
    }
  };

  try {
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
    const Speech = globalThis.BoliMandi.Speech;

    const p1 = await Speech.ensureMicPermission();
    const p2 = await Speech.ensureMicPermission();
    assert.strictEqual(p1.ok, true);
    assert.strictEqual(p2.ok, true);
    assert.strictEqual(gumCalls, 1, 'getUserMedia must only be called once');
    assert.strictEqual(tracksStopped, 1, 'MediaStream tracks must be stopped immediately');
    assert.strictEqual(Speech.isMicGranted(), true);

    let resumed = false;
    await new Promise((resolve) => {
      Speech.speakAndListen('Apna naam boliye', 'hi-IN', true, {
        onEnd: () => {
          resumed = true;
          resolve();
        }
      });
    });
    assert.strictEqual(speakCalls, 1);
    assert.strictEqual(resumed, true);
  } finally {
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    else delete globalThis.navigator;
    if (prevWebkit === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevWebkit;
    if (prevSynth === undefined) delete globalThis.speechSynthesis;
    else globalThis.speechSynthesis = prevSynth;
    if (prevUtter === undefined) delete globalThis.SpeechSynthesisUtterance;
    else globalThis.SpeechSynthesisUtterance = prevUtter;
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
  }
});

test('W20: App startup always lands on Login Screen and Saved Shop card click opens PIN modal to unlock Workspace', () => {
  resetFresh();
  // Create custom shop with custom PIN AND leave an active session in localStorage before startup
  const custom = Storage.signupAccount({ ownerName: 'Ravi', shopName: 'Ravi Milk Bar', businessType: 'dairy', pin: '4321' });
  Storage.loginDemoAccount('kirana');
  assert.ok(globalThis.localStorage.getItem('boli_mandi_v2_active_account'));

  const harness = mountMockAppUi();
  try {
    const { mockElements } = harness;

    // 1. Startup NEVER auto-logins; always shows Login Screen (#authScreen) with #workspaceScreen hidden
    assert.strictEqual(mockElements.get('authScreen').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('workspaceScreen').classList.contains('d-none'), true);
    assert.strictEqual(document.body.classList.contains('is-auth-mode'), true);
    assert.strictEqual(Storage.getActiveAccount(), null);
    assert.ok(mockElements.get('savedAccountsList').innerHTML.includes('Ravi Milk Bar'));
    assert.ok(mockElements.get('savedAccountsList').innerHTML.includes('Sharma Kirana Store'));

    // 2. Clicking a pre-seeded demo shop card opens PIN modal WITH "Demo PIN: 1234" hint
    mockElements.get('savedAccountsList').click({
      target: {
        closest: (sel) => (sel === '.quick-acct-btn' ? { getAttribute: () => 'demo-kirana' } : null)
      }
    });
    assert.strictEqual(mockElements.get('savedShopPinModal').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('savedPinShopName').textContent, 'Sharma Kirana Store');
    assert.strictEqual(mockElements.get('savedPinDemoHint').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('savedPinInput').focused, true);
    mockElements.get('savedPinCancelBtn').click();
    assert.strictEqual(mockElements.get('savedShopPinModal').classList.contains('d-none'), true);

    // 3. Clicking custom shop card anywhere opens PIN modal WITHOUT leaking custom PIN
    mockElements.get('savedAccountsList').click({
      target: {
        closest: (sel) => (sel === '[data-shop-card]' ? { getAttribute: () => custom.account.accountId } : null)
      }
    });
    assert.strictEqual(mockElements.get('savedShopPinModal').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('savedPinShopName').textContent, 'Ravi Milk Bar');
    assert.strictEqual(mockElements.get('savedPinDemoHint').classList.contains('d-none'), true, 'Custom PIN must never be exposed');

    // 4. Entering wrong 4-digit PIN keeps modal open and displays clear red error without logging in
    mockElements.get('savedPinInput').value = '9999';
    mockElements.get('savedPinInput').triggerInput();
    assert.strictEqual(mockElements.get('savedShopPinModal').classList.contains('d-none'), false);
    assert.strictEqual(mockElements.get('savedPinErrorBox').classList.contains('d-none'), false);
    assert.ok(mockElements.get('savedPinErrorBox').textContent.includes('गलत PIN') || mockElements.get('savedPinErrorBox').textContent.includes('Incorrect PIN'));
    assert.strictEqual(Storage.getActiveAccount(), null);

    // 5. Entering matching 4-digit PIN auto-submits, closes modal, and opens Main Workspace
    mockElements.get('savedPinInput').value = '4321';
    mockElements.get('savedPinInput').triggerInput();
    assert.strictEqual(mockElements.get('savedShopPinModal').classList.contains('d-none'), true);
    assert.strictEqual(mockElements.get('workspaceScreen').classList.contains('d-none'), false);
    assert.strictEqual(Storage.getActiveAccount()?.shopName, 'Ravi Milk Bar');
  } finally {
    harness.cleanup();
  }
});

test('W21: Step 3 checks all alternatives ("किरण" + "किराना", "डेरी") and stops repeating audio loop after 2 misses', () => {
  resetFresh();
  const prevWebkit = globalThis.webkitSpeechRecognition;
  const prevSynth = globalThis.speechSynthesis;
  const prevUtter = globalThis.SpeechSynthesisUtterance;
  let lastCtorInstance = null;
  let spokenPrompts = [];

  globalThis.webkitSpeechRecognition = class {
    constructor() { lastCtorInstance = this; }
    start() { if (this.onstart) this.onstart(); }
    stop() { if (this.onend) this.onend(); }
    abort() { if (this.onend) this.onend(); }
  };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  globalThis.speechSynthesis = {
    getVoices: () => [{ lang: 'hi-IN', name: 'Test Hindi' }],
    cancel: () => {},
    speak: (u) => {
      spokenPrompts.push(u.text);
      if (u.onend) u.onend();
    }
  };

  try {
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
    const harness = mountMockAppUi();
    try {
      const { mockElements } = harness;
      mockElements.get('authMicBtn').click();

      // Advance Steps 1 & 2 to reach Step 3
      lastCtorInstance.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'Vikas' } }] });
      lastCtorInstance.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'Vikas Store' } }] });
      assert.ok(mockElements.get('authStepPill3').classList.contains('is-active'));

      // Check alternatives array where alt 0 is noise and alt 1 is "डेरी" -> resolves dairy & advances to Step 4
      lastCtorInstance.onresult({
        resultIndex: 0,
        results: [{
          isFinal: true,
          length: 2,
          0: { transcript: 'kuch aur' },
          1: { transcript: 'डेरी' }
        }]
      });
      assert.strictEqual(mockElements.get('authBusinessSelect').value, 'dairy');
      assert.ok(mockElements.get('authStepPill4').classList.contains('is-active'));

      // Also verify "किरण" + "किराना" alternative matching directly
      mockElements.get('authWizardSteps').click({
        target: {
          closest: (sel) => (sel === '[data-wizard-step]' ? { getAttribute: () => '3' } : null)
        }
      });
      lastCtorInstance.onresult({
        resultIndex: 0,
        results: [{
          isFinal: true,
          length: 2,
          0: { transcript: 'किरण' },
          1: { transcript: 'किराना' }
        }]
      });
      assert.strictEqual(mockElements.get('authBusinessSelect').value, 'kirana');
      assert.ok(mockElements.get('authStepPill4').classList.contains('is-active'));

      // Reset to Step 3 to verify infinite loop prevention after 2 unmatched voice attempts
      mockElements.get('authWizardSteps').click({
        target: {
          closest: (sel) => (sel === '[data-wizard-step]' ? { getAttribute: () => '3' } : null)
        }
      });
      const promptsBeforeLoop = spokenPrompts.length;

      lastCtorInstance.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'hello' } }] });
      assert.strictEqual(spokenPrompts.length, promptsBeforeLoop + 1); // 1st miss still prompts once

      lastCtorInstance.onresult({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'testing' } }] });
      assert.strictEqual(spokenPrompts.length, promptsBeforeLoop + 1, 'Must NOT repeat audio prompt after 2 failed Step 3 attempts');
      assert.strictEqual(mockElements.get('authBizChoices').classList.contains('is-highlighted'), true);
      assert.strictEqual(mockElements.get('authAlertBox').classList.contains('d-none'), false);

      // Clicking a business choice chip clears highlight & immediately advances to Step 4
      mockElements.get('authBizChoices').click({
        target: {
          closest: (sel) => (sel === '[data-biz-choice]' ? { getAttribute: () => 'Kirana' } : null)
        }
      });
      assert.strictEqual(mockElements.get('authBusinessSelect').value, 'kirana');
      assert.ok(mockElements.get('authStepPill4').classList.contains('is-active'));
    } finally {
      harness.cleanup();
    }
  } finally {
    if (prevWebkit === undefined) delete globalThis.webkitSpeechRecognition;
    else globalThis.webkitSpeechRecognition = prevWebkit;
    if (prevSynth === undefined) delete globalThis.speechSynthesis;
    else globalThis.speechSynthesis = prevSynth;
    if (prevUtter === undefined) delete globalThis.SpeechSynthesisUtterance;
    else globalThis.SpeechSynthesisUtterance = prevUtter;
    delete require.cache[require.resolve('../js/speech.js')];
    require('../js/speech.js');
  }
});

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
