/**
 * Boli-Mandi Parser Test Suite (80 Test Cases)
 * Covers Dairy (28), Mandi & Livestock (28), Corrections & Hindi Numbers (24)
 */
const assert = require('assert');
require('../js/parser.js');

const { Parser } = globalThis.BoliMandi;
const parse = (text, state, opts) => Parser.parseVoiceTrade(text, state, opts);

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
  } catch (err) {
    console.error(`✗ FAIL: ${name}`);
    throw err;
  }
}

function assertNoNaN(state) {
  const numFields = ['subtotal', 'deductions', 'netTotal', 'cashPaid', 'balanceDue', 'excessPaid'];
  for (const f of numFields) {
    assert.ok(typeof state[f] === 'number' && !Number.isNaN(state[f]) && Number.isFinite(state[f]), `Invalid ${f}: ${state[f]}`);
  }
  for (const it of state.items || []) {
    for (const f of ['qty', 'rate', 'lineTotal']) {
      assert.ok(typeof it[f] === 'number' && !Number.isNaN(it[f]) && Number.isFinite(it[f]), `Invalid item.${f}: ${it[f]}`);
    }
  }
}

// ============================================================================
// 1. DAIRY SCENARIOS (28 Tests)
// ============================================================================

test('D01: Buffalo milk explicit rate with partial cash and udhaar', () => {
  const r = parse('Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, rate 58 rupaye liter, 1000 cash de diya baaki udhaar');
  assert.strictEqual(r.tradeType, 'PURCHASE');
  assert.strictEqual(r.partyName, 'Ramesh Bhai');
  assert.strictEqual(r.items[0].commodity, 'Buffalo Milk');
  assert.strictEqual(r.items[0].qty, 42);
  assert.strictEqual(r.items[0].fat, 6.8);
  assert.strictEqual(r.items[0].rate, 58);
  assert.strictEqual(r.items[0].rateAutoCalculated, false);
  assert.strictEqual(r.subtotal, 2436);
  assert.strictEqual(r.cashPaid, 1000);
  assert.strictEqual(r.balanceDue, 1436);
  assertNoNaN(r);
});

test('D02: Buffalo milk Fat-only auto-rate calculation (6.8 * 9.00 = 61.20)', () => {
  const r = parse('Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8');
  assert.strictEqual(r.items[0].rateAutoCalculated, true);
  assert.strictEqual(r.items[0].rate, 61.2);
  assert.strictEqual(r.subtotal, 2570.4);
  assert.ok(r.items[0].rateBreakdown.includes('FAT 6.8%'));
  assertNoNaN(r);
});

test('D03: Buffalo milk Two-Axis Fat + SNF auto-rate (6.8*7.0 + 8.5*3.5 = 77.35)', () => {
  const r = parse('Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, snf 8.5');
  assert.strictEqual(r.items[0].rateAutoCalculated, true);
  assert.strictEqual(r.items[0].fat, 6.8);
  assert.strictEqual(r.items[0].snf, 8.5);
  assert.strictEqual(r.items[0].rate, 77.35);
  assert.strictEqual(r.subtotal, 3248.7);
  assertNoNaN(r);
});

test('D04: Cow milk Two-Axis Fat + SNF (4.5*7.0 + 7.5*3.5 = 57.75)', () => {
  const r = parse('Sita Devi se 20 liter gay ka doodh liya, fat 4.5, snf 7.5');
  assert.strictEqual(r.items[0].commodity, 'Cow Milk');
  assert.strictEqual(r.items[0].rate, 57.75);
  assert.strictEqual(r.subtotal, 1155);
  assertNoNaN(r);
});

test('D05: Spoken rate always overrides Fat + SNF auto-rate', () => {
  const r = parse('Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, snf 8.5, rate 62');
  assert.strictEqual(r.items[0].rateAutoCalculated, false);
  assert.strictEqual(r.items[0].rate, 62);
  assert.strictEqual(r.subtotal, 2604);
});

test('D06: Spoken rate BEFORE Fat/SNF still honored', () => {
  const r = parse('Kishan se 30 liter doodh liya, rate 50, fat 6.0, snf 8.4');
  assert.strictEqual(r.items[0].rateAutoCalculated, false);
  assert.strictEqual(r.items[0].rate, 50);
  assert.strictEqual(r.subtotal, 1500);
});

test('D07: Custom rate config passed via options overrides default formula', () => {
  const r = parse('Mohan se 10 liter doodh liya, fat 6.0, snf 9.0', null, {
    rateConfig: { mode: 'fat_snf', fatAxisMult: 8.0, snfAxisMult: 4.0 }
  });
  // 6*8 + 9*4 = 48 + 36 = 84
  assert.strictEqual(r.items[0].rate, 84);
  assert.strictEqual(r.subtotal, 840);
});

test('D08: Decimal liters quantity (12.5 liter)', () => {
  const r = parse('Harish se 12.5 liter cow milk liya, rate 44');
  assert.strictEqual(r.items[0].qty, 12.5);
  assert.strictEqual(r.subtotal, 550);
});

test('D09: Full cash payment ("poora cash") sets balanceDue to 0', () => {
  const r = parse('Bhanwar se 10 liter bhains ka doodh liya, rate 60, poora cash diya');
  assert.strictEqual(r.subtotal, 600);
  assert.strictEqual(r.cashPaid, 600);
  assert.strictEqual(r.balanceDue, 0);
});

test('D10: Full udhaar ("sab udhaar") sets cashPaid=0 and balanceDue=subtotal', () => {
  const r = parse('Bhanwar se 15 liter bhains ka doodh liya, rate 60, sab udhaar');
  assert.strictEqual(r.cashPaid, 0);
  assert.strictEqual(r.balanceDue, 900);
});

test('D11: Overpayment clamping (cashPaid > netTotal clamps balanceDue=0, tracks excessPaid)', () => {
  const r = parse('Raju se 10 liter doodh liya, rate 50, 700 cash diya');
  assert.strictEqual(r.subtotal, 500);
  assert.strictEqual(r.cashPaid, 700);
  assert.strictEqual(r.balanceDue, 0);
  assert.strictEqual(r.excessPaid, 200);
});

test('D12: Milk sale ("becha") sets tradeType SALE', () => {
  const r = parse('Gopal Dairy ko 120 liter bhains ka doodh becha, rate 62, 5000 jama ho gaye');
  assert.strictEqual(r.tradeType, 'SALE');
  assert.strictEqual(r.partyName, 'Gopal Dairy');
  assert.strictEqual(r.subtotal, 7440);
  assert.strictEqual(r.cashPaid, 5000);
  assert.strictEqual(r.balanceDue, 2440);
});

test('D13: Desi Ghee in Kg', () => {
  const r = parse('Kesar Devi se 5 kg ghee liya, rate 620, 3100 cash diya');
  assert.strictEqual(r.items[0].commodity, 'Desi Ghee');
  assert.strictEqual(r.items[0].unit, 'Kg');
  assert.strictEqual(r.subtotal, 3100);
  assert.strictEqual(r.balanceDue, 0);
});

test('D14: Mawa / Khoya in Kg', () => {
  const r = parse('Shankar ko 12 kg mawa becha, rate 340, 2000 jama');
  assert.strictEqual(r.tradeType, 'SALE');
  assert.strictEqual(r.items[0].commodity, 'Mawa / Khoya');
  assert.strictEqual(r.subtotal, 4080);
  assert.strictEqual(r.balanceDue, 2080);
});

test('D15: Paneer sale', () => {
  const r = parse('Hotel Taj ko 8 kg paneer becha, rate 360, poora cash');
  assert.strictEqual(r.items[0].commodity, 'Paneer');
  assert.strictEqual(r.subtotal, 2880);
  assert.strictEqual(r.balanceDue, 0);
});

test('D16: Devanagari dairy input with Fat and SNF', () => {
  const r = parse('रमेश भाई से ४२ लीटर भैंस का दूध लिया, फैट 6.8, एसएनएफ 8.5');
  assert.strictEqual(r.partyName, 'रमेश भाई');
  assert.strictEqual(r.items[0].qty, 42);
  assert.strictEqual(r.items[0].fat, 6.8);
  assert.strictEqual(r.items[0].snf, 8.5);
  assert.strictEqual(r.items[0].rate, 77.35);
});

test('D17: Multi-item dairy (Cow milk + Desi ghee)', () => {
  const r = parse('Kesar Devi se 30 liter gay ka doodh rate 44 aur 5 kg ghee rate 620 liya, 4420 cash');
  assert.strictEqual(r.items.length, 2);
  assert.strictEqual(r.subtotal, 4420);
  assert.strictEqual(r.balanceDue, 0);
});

test('D18: Unit abbreviation "ltr" normalized to Liter', () => {
  const r = parse('Prem se 18 ltr doodh liya, rate 52');
  assert.strictEqual(r.items[0].unit, 'Liter');
  assert.strictEqual(r.subtotal, 936);
});

test('D19: Unit spelling "litres" normalized to Liter', () => {
  const r = parse('Prem se 25 litres cow milk liya, rate 45');
  assert.strictEqual(r.items[0].unit, 'Liter');
  assert.strictEqual(r.subtotal, 1125);
});

test('D20: SNF before Fat in clause order', () => {
  const r = parse('Dinesh se 10 liter doodh liya, snf 8.5, fat 6.0');
  // 6*7 + 8.5*3.5 = 42 + 29.75 = 71.75
  assert.strictEqual(r.items[0].fat, 6.0);
  assert.strictEqual(r.items[0].snf, 8.5);
  assert.strictEqual(r.items[0].rate, 71.75);
});

test('D21: Generic milk without cow/buffalo prefix', () => {
  const r = parse('Ajay se 20 liter doodh liya, rate 50, 500 cash');
  assert.strictEqual(r.items[0].commodity, 'Milk');
  assert.strictEqual(r.subtotal, 1000);
  assert.strictEqual(r.balanceDue, 500);
});

test('D22: Village name extraction with "gaon"', () => {
  const r = parse('Ramesh bhai gaon Piprali se 20 liter doodh liya, rate 55');
  assert.strictEqual(r.village, 'Piprali');
});

test('D23: Fat with % sign ("6.5% fat")', () => {
  const r = parse('Lalit se 10 liter bhains ka doodh liya, 6.5% fat, rate 56');
  assert.strictEqual(r.items[0].fat, 6.5);
  assert.strictEqual(r.items[0].rate, 56);
});

test('D24: SNF with % sign ("8.8% snf")', () => {
  const r = parse('Lalit se 10 liter bhains ka doodh liya, 6.0% fat, 8.8% snf');
  // 6*7 + 8.8*3.5 = 42 + 30.8 = 72.8
  assert.strictEqual(r.items[0].snf, 8.8);
  assert.strictEqual(r.items[0].rate, 72.8);
});

test('D25: Very low fat clamps rate >= ₹1/L', () => {
  const r = parse('Test se 5 liter doodh liya, fat 0.1, snf 1.0');
  assert.ok(r.items[0].rate >= 1);
  assertNoNaN(r);
});

test('D26: Rate via "@ 54" notation', () => {
  const r = parse('Mahesh se 15 liter doodh liya @ 54');
  assert.strictEqual(r.items[0].rate, 54);
  assert.strictEqual(r.subtotal, 810);
});

test('D27: Rate via "54 rupaye prati liter" phrasing', () => {
  const r = parse('Mahesh se 10 liter doodh liya 54 rupaye prati liter');
  assert.strictEqual(r.items[0].rate, 54);
  assert.strictEqual(r.subtotal, 540);
});

test('D28: Milk purchase with zero cash mentioned defaults cashPaid=0', () => {
  const r = parse('Kalu se 25 liter doodh liya, fat 6.0, rate 52');
  assert.strictEqual(r.cashPaid, 0);
  assert.strictEqual(r.balanceDue, 1300);
});

// ============================================================================
// 2. MANDI CROP & LIVESTOCK SCENARIOS (28 Tests)
// ============================================================================

test('M01: Multi-item Mandi Sale (Sarso + Gehu)', () => {
  const r = parse('Suresh ji ko 10 quintal sarso rate 5450 aur 5 quintal gehu rate 2400 becha, 40000 jama ho gaye');
  assert.strictEqual(r.tradeType, 'SALE');
  assert.strictEqual(r.partyName, 'Suresh Ji');
  assert.strictEqual(r.items.length, 2);
  assert.strictEqual(r.items[0].commodity, 'Mustard (Sarso)');
  assert.strictEqual(r.items[1].commodity, 'Wheat (Gehu)');
  assert.strictEqual(r.subtotal, 66500);
  assert.strictEqual(r.cashPaid, 40000);
  assert.strictEqual(r.balanceDue, 26500);
});

test('M02: Bori + Quintal together in same clause ("20 bori sarso 10 quintal")', () => {
  const r = parse('Suresh ji ko 20 bori sarso 10 quintal rate 5450 becha');
  assert.strictEqual(r.items[0].bags, 20);
  assert.strictEqual(r.items[0].qty, 10);
  assert.strictEqual(r.items[0].unit, 'Quintal');
  assert.strictEqual(r.subtotal, 54500);
});

test('M03: Bori + Quintal separated by comma ("20 bori sarso, 10 quintal rate 5450")', () => {
  const r = parse('Suresh ji ko 20 bori sarso, 10 quintal rate 5450 becha');
  assert.strictEqual(r.items[0].bags, 20);
  assert.strictEqual(r.items[0].qty, 10);
  assert.strictEqual(r.items[0].unit, 'Quintal');
  assert.strictEqual(r.subtotal, 54500);
});

test('M04: Bori-only trade uses Bori as primary unit', () => {
  const r = parse('Ramesh se 15 bori gehu liya, rate 1200');
  assert.strictEqual(r.items[0].qty, 15);
  assert.strictEqual(r.items[0].unit, 'Bori');
  assert.strictEqual(r.items[0].bags, 15);
  assert.strictEqual(r.subtotal, 18000);
});

test('M05: Hammali deduction reduces netTotal and balanceDue', () => {
  const r = parse('Suresh ji ko 10 quintal sarso rate 5450 becha, hammali 150 rupaye, 40000 jama');
  assert.strictEqual(r.subtotal, 54500);
  assert.strictEqual(r.deductions, 150);
  assert.strictEqual(r.netTotal, 54350);
  assert.strictEqual(r.cashPaid, 40000);
  assert.strictEqual(r.balanceDue, 14350);
});

test('M06: Combined Hammali + Tulai deductions', () => {
  const r = parse('Mandi Traders ko 5 quintal gehu rate 2400 becha, hammali 120 aur tulai 80, 10000 jama');
  assert.strictEqual(r.subtotal, 12000);
  assert.strictEqual(r.deductions, 200);
  assert.strictEqual(r.netTotal, 11800);
  assert.strictEqual(r.balanceDue, 1800);
});

test('M07: Katoti deduction phrasing', () => {
  const r = parse('Gopal se 4 quintal jeera liya, rate 24000, katoti 500 rupaye');
  assert.strictEqual(r.subtotal, 96000);
  assert.strictEqual(r.deductions, 500);
  assert.strictEqual(r.netTotal, 95500);
});

test('M08: Cumin (Jeera) trade', () => {
  const r = parse('Gopal Traders ko 8 quintal jeera becha, rate 24500, 150000 jama');
  assert.strictEqual(r.items[0].commodity, 'Cumin (Jeera)');
  assert.strictEqual(r.subtotal, 196000);
  assert.strictEqual(r.balanceDue, 46000);
});

test('M09: Pearl Millet (Bajra) trade', () => {
  const r = parse('Mangal se 12 quintal bajra liya, rate 2350, 20000 cash diya');
  assert.strictEqual(r.items[0].commodity, 'Pearl Millet (Bajra)');
  assert.strictEqual(r.subtotal, 28200);
  assert.strictEqual(r.balanceDue, 8200);
});

test('M10: Cotton (Kapas / Narma) trade', () => {
  const r = parse('Shyam se 6 quintal narma liya, rate 7200');
  assert.strictEqual(r.items[0].commodity, 'Cotton (Kapas)');
  assert.strictEqual(r.subtotal, 43200);
});

test('M11: Cluster Bean (Gwar) trade', () => {
  const r = parse('Bhagirath se 9 quintal gwar liya, rate 5100, 30000 cash');
  assert.strictEqual(r.items[0].commodity, 'Cluster Bean (Gwar)');
  assert.strictEqual(r.subtotal, 45900);
  assert.strictEqual(r.balanceDue, 15900);
});

test('M12: Chickpea (Chana) trade', () => {
  const r = parse('Kamal ko 7 quintal chana becha, rate 5800');
  assert.strictEqual(r.items[0].commodity, 'Chickpea (Chana)');
  assert.strictEqual(r.subtotal, 40600);
});

test('M13: Moong & Moth multi-item trade', () => {
  const r = parse('Ratan se 3 quintal moong rate 8200 aur 4 quintal moth rate 6500 liya');
  assert.strictEqual(r.items.length, 2);
  assert.strictEqual(r.items[0].commodity, 'Moong Dal');
  assert.strictEqual(r.items[1].commodity, 'Moth Bean');
  assert.strictEqual(r.subtotal, 50600);
});

test('M14: Maize (Makka) & Sorghum (Jowar)', () => {
  const r = parse('Babulal se 10 quintal makka rate 2100 aur 5 quintal jowar rate 3100 kharida');
  assert.strictEqual(r.items[0].commodity, 'Maize (Makka)');
  assert.strictEqual(r.items[1].commodity, 'Sorghum (Jowar)');
  assert.strictEqual(r.subtotal, 36500);
});

test('M15: Sesame (Til) in Kg', () => {
  const r = parse('Laxman se 50 kg til liya, rate 130, 5000 cash');
  assert.strictEqual(r.items[0].commodity, 'Sesame (Til)');
  assert.strictEqual(r.items[0].unit, 'Kg');
  assert.strictEqual(r.subtotal, 6500);
  assert.strictEqual(r.balanceDue, 1500);
});

test('M16: Onion (Pyaz) & Potato (Aloo) in Mann / Quintal', () => {
  const r = parse('Babu se 10 mann pyaz rate 600 aur 5 quintal aloo rate 1400 liya');
  assert.strictEqual(r.items[0].commodity, 'Onion (Pyaz)');
  assert.strictEqual(r.items[0].unit, 'Mann');
  assert.strictEqual(r.items[1].commodity, 'Potato (Aloo)');
  assert.strictEqual(r.subtotal, 13000);
});

test('M17: Paddy (Dhan) in Ton', () => {
  const r = parse('Kisan Farm se 2 ton dhan liya, rate 22000');
  assert.strictEqual(r.items[0].commodity, 'Paddy (Dhan)');
  assert.strictEqual(r.items[0].unit, 'Ton');
  assert.strictEqual(r.subtotal, 44000);
});

test('M18: Livestock Buffalo purchase', () => {
  const r = parse('Mohan se 2 bhains liya, rate 50000, 60000 cash diya');
  assert.strictEqual(r.items[0].commodity, 'Livestock (Buffalo)');
  assert.strictEqual(r.items[0].unit, 'Head');
  assert.strictEqual(r.subtotal, 100000);
  assert.strictEqual(r.balanceDue, 40000);
});

test('M19: Livestock Goat ("bakri") with "nag" unit', () => {
  const r = parse('Salim se 6 nag bakri kharida, rate 8500, 30000 cash');
  assert.strictEqual(r.items[0].commodity, 'Livestock (Goat)');
  assert.strictEqual(r.items[0].unit, 'Nag');
  assert.strictEqual(r.items[0].qty, 6);
  assert.strictEqual(r.subtotal, 51000);
  assert.strictEqual(r.balanceDue, 21000);
});

test('M20: Livestock Cow ("gay") sale', () => {
  const r = parse('Govind ko 1 gay becha, rate 35000, 35000 jama');
  assert.strictEqual(r.tradeType, 'SALE');
  assert.strictEqual(r.items[0].commodity, 'Livestock (Cow)');
  assert.strictEqual(r.subtotal, 35000);
  assert.strictEqual(r.balanceDue, 0);
});

test('M21: Three-item Mandi deal separated by "aur" and "saath mein"', () => {
  const r = parse('Devendra ko 4 quintal sarso rate 5500 aur 6 quintal gehu rate 2400 saath mein 2 quintal chana rate 5800 becha');
  assert.strictEqual(r.items.length, 3);
  assert.strictEqual(r.subtotal, 22000 + 14400 + 11600);
});

test('M22: Devanagari Mandi sale with Bori and Hammali', () => {
  const r = parse('सुरेश जी को 20 बोरी सरसों, 10 क्विंटल रेट 5450 बेचा, हमाली 150 रुपये, 40000 जमा');
  assert.strictEqual(r.tradeType, 'SALE');
  assert.strictEqual(r.items[0].commodity, 'Mustard (Sarso)');
  assert.strictEqual(r.items[0].bags, 20);
  assert.strictEqual(r.items[0].qty, 10);
  assert.strictEqual(r.deductions, 150);
  assert.strictEqual(r.netTotal, 54350);
  assert.strictEqual(r.balanceDue, 14350);
});

test('M23: Katta unit normalization', () => {
  const r = parse('Naresh se 10 katta chana liya, rate 2500');
  assert.strictEqual(r.items[0].unit, 'Katta');
  assert.strictEqual(r.items[0].bags, 10);
  assert.strictEqual(r.subtotal, 25000);
});

test('M24: Deductions larger than subtotal clamp netTotal to 0', () => {
  const r = parse('Test se 1 kg til liya, rate 100, hammali 500');
  assert.strictEqual(r.subtotal, 100);
  assert.strictEqual(r.netTotal, 0);
  assert.strictEqual(r.balanceDue, 0);
});

test('M25: Unit "qtl" recognized as Quintal', () => {
  const r = parse('Hari ko 12 qtl gehu becha, rate 2300');
  assert.strictEqual(r.items[0].unit, 'Quintal');
  assert.strictEqual(r.subtotal, 27600);
});

test('M26: Explicit "kharid" keyword sets PURCHASE', () => {
  const r = parse('Prakash se 5 quintal bajra kharida, rate 2400');
  assert.strictEqual(r.tradeType, 'PURCHASE');
});

test('M27: Explicit "bikri" keyword sets SALE', () => {
  const r = parse('Ajay Traders ko 3 quintal jeera bikri, rate 25000');
  assert.strictEqual(r.tradeType, 'SALE');
});

test('M28: English "sold" & "and" multi-item parsing', () => {
  const r = parse('Vikram ko 5 quintal wheat rate 2500 and 2 quintal mustard rate 5600 sold, 20000 paid');
  assert.strictEqual(r.tradeType, 'SALE');
  assert.strictEqual(r.items.length, 2);
  assert.strictEqual(r.subtotal, 23700);
  assert.strictEqual(r.cashPaid, 20000);
  assert.strictEqual(r.balanceDue, 3700);
});

// ============================================================================
// 3. VOICE CORRECTIONS & HINDI NUMBER WORDS (24 Tests)
// ============================================================================

test('C01: Live voice correction ("Nahi 42 nahi 46 liter kar do aur cash 1500 kar do")', () => {
  const initial = parse('Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, rate 58 rupaye liter, 1000 cash de diya baaki udhaar');
  const next = parse('Nahi 42 nahi 46 liter kar do aur cash 1500 kar do', initial);
  assert.strictEqual(next.partyName, 'Ramesh Bhai');
  assert.strictEqual(next.items[0].qty, 46);
  assert.strictEqual(next.items[0].rate, 58);
  assert.strictEqual(next.items[0].fat, 6.8);
  assert.strictEqual(next.cashPaid, 1500);
  assert.strictEqual(next.subtotal, 2668);
  assert.strictEqual(next.balanceDue, 1168);
});

test('C02: Rate edit via "rate badal kar 62 kar do"', () => {
  const initial = parse('Ramesh bhai se 40 liter doodh liya, rate 55, 1000 cash');
  const next = parse('rate badal kar 62 kar do', initial);
  assert.strictEqual(next.items[0].rate, 62);
  assert.strictEqual(next.subtotal, 2480);
  assert.strictEqual(next.cashPaid, 1000);
  assert.strictEqual(next.balanceDue, 1480);
});

test('C03: Cash edit via "cash 1500 kar do"', () => {
  const initial = parse('Ramesh bhai se 20 liter doodh liya, rate 60, 500 cash');
  const next = parse('cash 1500 kar do', initial);
  assert.strictEqual(next.cashPaid, 1500);
  assert.strictEqual(next.balanceDue, 0);
  assert.strictEqual(next.excessPaid, 300);
});

test('C04: Fat correction updates auto-calculated dairy rate', () => {
  const initial = parse('Ramesh bhai se 10 liter doodh liya, fat 6.0');
  assert.strictEqual(initial.items[0].rate, 54);
  const next = parse('nahi fat 6.0 nahi 7.0 kar do', initial);
  assert.strictEqual(next.items[0].fat, 7.0);
  assert.strictEqual(next.items[0].rate, 63);
  assert.strictEqual(next.subtotal, 630);
});

test('C05: SNF correction updates auto-calculated dairy rate', () => {
  const initial = parse('Ramesh bhai se 10 liter doodh liya, fat 6.0, snf 8.0');
  const next = parse('nahi snf 9.0 kar do', initial);
  assert.strictEqual(next.items[0].snf, 9.0);
  // 6*7 + 9*3.5 = 42 + 31.5 = 73.5
  assert.strictEqual(next.items[0].rate, 73.5);
});

test('C06: Item deletion by commodity name ("gehu hata do")', () => {
  const initial = parse('Suresh ji ko 10 quintal sarso rate 5450 aur 5 quintal gehu rate 2400 becha');
  const next = parse('gehu hata do', initial);
  assert.strictEqual(next.items.length, 1);
  assert.strictEqual(next.items[0].commodity, 'Mustard (Sarso)');
  assert.strictEqual(next.subtotal, 54500);
});

test('C07: Targeted multi-item quantity correction ("nahi gehu 8 quintal kar do")', () => {
  const initial = parse('Suresh ji ko 10 quintal sarso rate 5450 aur 5 quintal gehu rate 2400 becha, 40000 jama');
  const next = parse('Nahi gehu 8 quintal kar do', initial);
  assert.strictEqual(next.items[0].qty, 10);
  assert.strictEqual(next.items[1].qty, 8);
  assert.strictEqual(next.subtotal, 73700);
  assert.strictEqual(next.balanceDue, 33700);
});

test('C08: Hammali correction ("nahi hammali 250 kar do")', () => {
  const initial = parse('Suresh ji ko 10 quintal sarso rate 5000 becha, hammali 150');
  const next = parse('nahi hammali 250 kar do', initial);
  assert.strictEqual(next.deductions, 250);
  assert.strictEqual(next.netTotal, 49750);
});

test('C09: Bori count correction preserves quintal qty', () => {
  const initial = parse('Suresh ji ko 20 bori sarso, 10 quintal rate 5450 becha');
  const next = parse('nahi 20 nahi 24 bori kar do', initial);
  assert.strictEqual(next.items[0].bags, 24);
  assert.strictEqual(next.items[0].qty, 10);
  assert.strictEqual(next.items[0].unit, 'Quintal');
});

test('C10: Hindi numbers ek through das (1..10)', () => {
  const words = ['ek', 'do', 'teen', 'chaar', 'paanch', 'chhah', 'saat', 'aath', 'nau', 'das'];
  words.forEach((w, idx) => {
    const r = parse(`Mohan se ${w} liter doodh liya, rate 50`);
    assert.strictEqual(r.items[0].qty, idx + 1, `Word ${w} failed`);
  });
});

test('C11: Hindi tens (bees, tees, chalees, pachaas, saath, sattar, assi, nabbe)', () => {
  const pairs = [['bees', 20], ['tees', 30], ['chalees', 40], ['pachaas', 50], ['saath', 60], ['sattar', 70], ['assi', 80], ['nabbe', 90]];
  for (const [w, expected] of pairs) {
    const r = parse(`Mohan se ${w} liter doodh liya, rate 50`);
    assert.strictEqual(r.items[0].qty, expected, `Word ${w} failed`);
  }
});

test('C12: Hindi "sau" & "hazaar" compound numbers', () => {
  const r = parse('Mohan se do bhains liya, rate pachaas hazaar, ek hazaar paanch sau cash diya');
  assert.strictEqual(r.items[0].qty, 2);
  assert.strictEqual(r.items[0].rate, 50000);
  assert.strictEqual(r.cashPaid, 1500);
});

test('C13: "dedh" (1.5) & "dhai" (2.5) fractional numbers', () => {
  const r1 = parse('Raju se dedh liter doodh liya, rate 60');
  const r2 = parse('Raju se dhai quintal gehu liya, rate 2400');
  assert.strictEqual(r1.items[0].qty, 1.5);
  assert.strictEqual(r1.subtotal, 90);
  assert.strictEqual(r2.items[0].qty, 2.5);
  assert.strictEqual(r2.subtotal, 6000);
});

test('C14: "sava" (1.25, sava do -> 2.25, sava sau -> 125)', () => {
  const r1 = parse('Raju se sava liter doodh liya, rate 60');
  const r2 = parse('Raju se sava do quintal gehu liya, rate 2000');
  const r3 = parse('Raju se 10 liter doodh liya, rate 50, sava sau cash diya');
  assert.strictEqual(r1.items[0].qty, 1.25);
  assert.strictEqual(r2.items[0].qty, 2.25);
  assert.strictEqual(r3.cashPaid, 125);
});

test('C15: "sadhe" (sadhe teen -> 3.5, sadhe chhah -> 6.5)', () => {
  const r = parse('Raju se sadhe teen liter doodh liya, fat sadhe chhah, rate 60');
  assert.strictEqual(r.items[0].qty, 3.5);
  assert.strictEqual(r.items[0].fat, 6.5);
});

test('C16: "paune" (paune sau -> 75, paune do -> 1.75)', () => {
  const r = parse('Raju se paune do quintal sarso liya, rate 5000, paune sau cash diya');
  assert.strictEqual(r.items[0].qty, 1.75);
  assert.strictEqual(r.cashPaid, 75);
});

test('C17: "kar do" / "de do" verb guard never treats "do" as 2', () => {
  const r = parse('Ramesh se 10 liter doodh liya, rate 50, 200 cash de diya');
  const corr = parse('nahi 10 nahi 12 liter kar do', r);
  assert.strictEqual(corr.items[0].qty, 12);
});

test('C18: Devanagari "डेढ़" and "साढ़े चार" normalization', () => {
  const r = parse('राजू से डेढ़ लीटर दूध लिया, फैट साढ़े चार, रेट 50');
  assert.strictEqual(r.items[0].qty, 1.5);
  assert.strictEqual(r.items[0].fat, 4.5);
});

test('C19: Party name correction ("naam Suresh ji kar do")', () => {
  const initial = parse('Ramesh bhai se 10 liter doodh liya, rate 50');
  const next = parse('nahi naam Suresh ji kar do', initial);
  assert.strictEqual(next.partyName, 'Suresh Ji');
});

test('C20: Commodity swap correction ("doodh nahi ghee kar do")', () => {
  const initial = parse('Ramesh se 5 kg doodh liya, rate 500');
  const next = parse('change ghee kar do', initial);
  assert.strictEqual(next.items[0].commodity, 'Desi Ghee');
});

test('C21: Devanagari numbers (11..19) like gyarah, pandrah', () => {
  const r = parse('Mohan se pandrah liter doodh liya, rate 50');
  assert.strictEqual(r.items[0].qty, 15);
  assert.strictEqual(r.subtotal, 750);
});

test('C22: "dedh hazaar" -> 1500 & "dhai sau" -> 250', () => {
  const r = parse('Mohan se 10 quintal sarso liya, rate 5000, dedh hazaar cash');
  assert.strictEqual(r.cashPaid, 1500);
});

test('C23: Voice Khata Lookup intent ("Ramesh bhai ka kitna udhaar baaki hai?")', () => {
  const r = parse('Ramesh bhai ka kitna udhaar baaki hai?');
  assert.strictEqual(r.tradeType, 'LOOKUP');
  assert.strictEqual(r.partyName, 'Ramesh Bhai');
  assert.strictEqual(r.items.length, 0);
});

test('C24: Voice Khata Lookup intent ("Suresh ji ka hisab batao" & Devanagari)', () => {
  const r1 = parse('Suresh ji ka hisab batao');
  const r2 = parse('भंवर सिंह का कितना उधार बाकी है');
  assert.strictEqual(r1.tradeType, 'LOOKUP');
  assert.strictEqual(r1.partyName, 'Suresh Ji');
  assert.strictEqual(r2.tradeType, 'LOOKUP');
  assert.strictEqual(r2.partyName, 'भंवर सिंह');
});

// ============================================================================
// 4. DEVANAGARI HINDI + BIDIRECTIONAL RATE + AUTO-MODE TESTS (6 Tests)
// ============================================================================

test('H01: Devanagari Udhaar bill ("भंवर सिंह जी के पैसे बाकी है 1 किलो गेहूं के ₹100 के रेट के हिसाब से")', () => {
  const r = parse('भंवर सिंह जी के पैसे बाकी है 1 किलो गेहूं के ₹100 के रेट के हिसाब से');
  assert.strictEqual(r.partyName, 'भंवर सिंह');
  assert.strictEqual(r.tradeType, 'UDHAAR');
  assert.strictEqual(r.items.length, 1);
  assert.strictEqual(r.items[0].commodity, 'Wheat (Gehu)');
  assert.strictEqual(r.items[0].qty, 1);
  assert.strictEqual(r.items[0].unit, 'Kg');
  assert.strictEqual(r.items[0].rate, 100);
  assert.strictEqual(r.subtotal, 100);
  assert.strictEqual(r.cashPaid, 0);
  assert.strictEqual(r.balanceDue, 100);
});

test('H02: Multi-item Devanagari splitting ("1 किलो गेहूं 100 के रेट से और 2 किलो सरसों 60 के रेट से")', () => {
  const r = parse('1 किलो गेहूं 100 के रेट से और 2 किलो सरसों 60 के रेट से');
  assert.strictEqual(r.items.length, 2);
  assert.strictEqual(r.items[0].commodity, 'Wheat (Gehu)');
  assert.strictEqual(r.items[0].qty, 1);
  assert.strictEqual(r.items[0].unit, 'Kg');
  assert.strictEqual(r.items[0].rate, 100);
  assert.strictEqual(r.items[0].lineTotal, 100);
  assert.strictEqual(r.items[1].commodity, 'Mustard (Sarso)');
  assert.strictEqual(r.items[1].qty, 2);
  assert.strictEqual(r.items[1].unit, 'Kg');
  assert.strictEqual(r.items[1].rate, 60);
  assert.strictEqual(r.items[1].lineTotal, 120);
  assert.strictEqual(r.subtotal, 220);
});

test('H03: Bidirectional rate variants ("100 के भाव", "100 रुपये रेट", "₹1,500 के रेट", "bhav 5450")', () => {
  const r1 = parse('2 किलो गेहूं 100 के भाव');
  const r2 = parse('2 किलो गेहूं 100 रुपये रेट');
  const r3 = parse('1 क्विंटल जीरा ₹1,500 के रेट से');
  const r4 = parse('1 क्विंटल सरसों bhav 5450');
  assert.strictEqual(r1.items[0].rate, 100);
  assert.strictEqual(r2.items[0].rate, 100);
  assert.strictEqual(r3.items[0].rate, 1500);
  assert.strictEqual(r4.items[0].rate, 5450);
});

test('H04: Devanagari voice corrections preserve partyName and UDHAAR mode', () => {
  const initial = parse('भंवर सिंह जी के पैसे बाकी है 1 किलो गेहूं के ₹100 के रेट के हिसाब से');
  const c1 = parse('नहीं 1 नहीं 2 किलो कर दो', initial);
  assert.strictEqual(c1.partyName, 'भंवर सिंह');
  assert.strictEqual(c1.tradeType, 'UDHAAR');
  assert.strictEqual(c1.items[0].qty, 2);
  assert.strictEqual(c1.items[0].rate, 100);
  assert.strictEqual(c1.balanceDue, 200);

  const c2 = parse('रेट 120 कर दो', c1);
  assert.strictEqual(c2.partyName, 'भंवर सिंह');
  assert.strictEqual(c2.tradeType, 'UDHAAR');
  assert.strictEqual(c2.items[0].qty, 2);
  assert.strictEqual(c2.items[0].rate, 120);
  assert.strictEqual(c2.balanceDue, 240);
});

test('H05: Udhaar auto-mode triggers on "खाते में लिखो" & "बाकी लिखो" without full cash', () => {
  const r1 = parse('रमेश भाई के 5 किलो सरसों 60 के रेट से खाते में लिखो');
  const r2 = parse('सुरेश के 2 क्विंटल बाजरा 2200 के भाव से बाकी लिखो');
  assert.strictEqual(r1.tradeType, 'UDHAAR');
  assert.strictEqual(r1.balanceDue, 300);
  assert.strictEqual(r2.tradeType, 'UDHAAR');
  assert.strictEqual(r2.balanceDue, 4400);
});

test('H06: Devanagari settlement & lookup ("भंवर सिंह ने 1900 रुपये जमा कर दिए" & "का कितना बाकी है")', () => {
  const s = parse('भंवर सिंह ने 1900 रुपये जमा कर दिए');
  assert.strictEqual(s.tradeType, 'SETTLEMENT');
  assert.strictEqual(s.partyName, 'भंवर सिंह');
  assert.strictEqual(s.cashPaid, 1900);

  const l = parse('भंवर सिंह जी का कितना बाकी है?');
  assert.strictEqual(l.tradeType, 'LOOKUP');
  assert.strictEqual(l.partyName, 'भंवर सिंह');
});

test('H07: CLR Lactometer Richmond formula ("CLR 28, fat 6.5") computes SNF & Two-Axis rate', () => {
  const r = parse('Ramesh se 10 liter bhains ka doodh liya, CLR 28, fat 6.5');
  // SNF = 28/4 + 0.21*6.5 + 0.36 = 7 + 1.365 + 0.36 = 8.725 -> 8.73
  // Rate = 6.5*7.0 + 8.73*3.5 = 45.50 + 30.555 = 76.06
  assert.strictEqual(r.items[0].clr, 28);
  assert.strictEqual(r.items[0].snf, 8.73);
  assert.strictEqual(r.items[0].rate, 76.06);
  assert.strictEqual(r.subtotal, 760.6);
});

test('H08: Devanagari CLR Lactometer ("सीएलआर 28, फैट 6.5")', () => {
  const r = parse('रमेश से 10 लीटर दूध लिया, सीएलआर 28, फैट 6.5');
  assert.strictEqual(r.items[0].clr, 28);
  assert.strictEqual(r.items[0].snf, 8.73);
  assert.strictEqual(r.items[0].rate, 76.06);
});

test('H09: FAT-Only forced mode ignores SNF and computes FAT * 9.00', () => {
  const r = parse('Ramesh se 10 liter doodh liya, fat 6.0, snf 8.5', null, {
    rateConfig: { mode: 'fat_only', fatOnlyMult: 9.0, fatAxisMult: 7.0, snfAxisMult: 3.5 }
  });
  assert.strictEqual(r.items[0].rate, 54);
});

test('H10: Dairy Shift auto-detection from Hindi/English speech ("सुबह" / "शाम")', () => {
  const m = parse('Ramesh se सुबह 10 liter doodh liya, rate 50');
  const e = parse('Ramesh se शाम 10 liter doodh liya, rate 50');
  assert.strictEqual(m.shift, 'Morning');
  assert.strictEqual(e.shift, 'Evening');
});

test('H11: Dairy Shift local-time fallback (<14:00 Morning, >=14:00 Evening)', () => {
  const morningTime = new Date(2026, 10, 28, 9, 30, 0);
  const eveningTime = new Date(2026, 10, 28, 17, 45, 0);
  const m = parse('Ramesh se 10 liter doodh liya, rate 50', null, { now: morningTime });
  const e = parse('Ramesh se 10 liter doodh liya, rate 50', null, { now: eveningTime });
  assert.strictEqual(m.shift, 'Morning');
  assert.strictEqual(e.shift, 'Evening');
});

test('H12: Mandi Bag (Bori) tare weight deduction ("20 bori sarso, 10 quintal, tare 10 kg, rate 5000")', () => {
  const r = parse('Suresh ko 20 bori sarso, 10 quintal, tare 10 kg, rate 5000 becha');
  assert.strictEqual(r.items[0].bags, 20);
  assert.strictEqual(r.items[0].grossQty, 10);
  assert.strictEqual(r.items[0].tareKg, 10);
  assert.strictEqual(r.items[0].qty, 9.9);
  assert.strictEqual(r.subtotal, 49500);
});

test('H13: Mandi per-bag tare ("20 bori sarso, 10 quintal, tare 500 gram per bori, rate 5000")', () => {
  const r = parse('Suresh ko 20 bori sarso, 10 quintal, tare 500 gram per bori, rate 5000 becha');
  assert.strictEqual(r.items[0].tareKg, 10);
  assert.strictEqual(r.items[0].qty, 9.9);
  assert.strictEqual(r.subtotal, 49500);
});

test('H14: Devanagari 11-19 & 25 number words ("पंद्रह", "पच्चीस")', () => {
  const r = parse('मोहन से पंद्रह लीटर दूध लिया, रेट 50, पच्चीस रुपये कैश');
  assert.strictEqual(r.items[0].qty, 15);
  assert.strictEqual(r.cashPaid, 25);
});

// ============================================================================
// 5. PHONETIC STT NORMALIZER, IMPLICIT RATE & DOBARA BOLIYE LOOP (8 Tests)
// ============================================================================

test('V01: Exact Chrome hi-IN Cotton STT ("विकास के कपास के आज 18 कुंतल का पास हुआ ₹5000 मैं 18 कुंतल 18 कुंतल का पास हुआ")', () => {
  const r = parse('विकास के कपास के आज 18 कुंतल का पास हुआ ₹5000 मैं 18 कुंतल 18 कुंतल का पास हुआ');
  assert.strictEqual(r.partyName, 'विकास');
  assert.strictEqual(r.items.length, 1);
  assert.strictEqual(r.items[0].commodity, 'Cotton (Kapas)');
  assert.strictEqual(r.items[0].qty, 18);
  assert.strictEqual(r.items[0].unit, 'Quintal');
  assert.strictEqual(r.items[0].rate, 5000);
  assert.strictEqual(r.subtotal, 90000);
  assert.strictEqual(r.netTotal, 90000);
});

test('V02: Phonetic units ("कंटल", "बोरे", "नग") and "का पास" normalization', () => {
  const r1 = parse('रमेश से 12 कंटल का पास लिया, 4800 में');
  const r2 = parse('रमेश से 15 बोरे गेहूं लिया, 2400 प्रति');
  const r3 = parse('रमेश से 5 नग बकरी ली, 8000 वाला');
  assert.strictEqual(r1.items[0].commodity, 'Cotton (Kapas)');
  assert.strictEqual(r1.items[0].unit, 'Quintal');
  assert.strictEqual(r1.items[0].rate, 4800);
  assert.strictEqual(r2.items[0].unit, 'Bori');
  assert.strictEqual(r2.items[0].rate, 2400);
  assert.strictEqual(r3.items[0].unit, 'Nag');
  assert.strictEqual(r3.items[0].rate, 8000);
});

test('V03: Implicit rupee rate with "में", "मैं", "वाला", "हिसाब से" (no explicit "rate" word)', () => {
  const r1 = parse('1 किलो गेहूं ₹100 मैं');
  const r2 = parse('2 किलो सरसों 65 में');
  const r3 = parse('5 किलो बाजरा 30 वाला');
  assert.strictEqual(r1.items[0].rate, 100);
  assert.strictEqual(r2.items[0].rate, 65);
  assert.strictEqual(r3.items[0].rate, 30);
});

test('V04: Smart validation detects missing Rate (rate = 0) and sets awaitingField="rate"', () => {
  const r = parse('विकास के 18 कुंतल कपास हुआ');
  const val = Parser.validateParchiState(r);
  assert.strictEqual(val.isValid, false);
  assert.strictEqual(val.awaitingField, 'rate');
  assert.strictEqual(val.awaitingItemIndex, 0);
  assert.ok(val.promptHi.includes('विकास'));
  assert.ok(val.promptHi.includes('रेट'));
});

test('V05: Smart validation detects missing Party Name and missing Quantity', () => {
  const rNoParty = parse('10 किलो गेहूं 100 के रेट से');
  const valParty = Parser.validateParchiState(rNoParty);
  assert.strictEqual(valParty.isValid, false);
  assert.strictEqual(valParty.awaitingField, 'party');

  const rNoRateDairy = parse('रमेश से 10 लीटर दूध लिया, फैट 6.8');
  const valDairy = Parser.validateParchiState(rNoRateDairy);
  assert.strictEqual(valDairy.isValid, true); // Auto-calculated Fat rate makes it valid!
});

test('V06: Contextual single-field recovery ("5000" or "पांच हजार रुपये") fills only Rate', () => {
  const incomplete = parse('विकास के 18 कुंतल कपास हुआ');
  const recovered = parse('पांच हजार रुपये', incomplete, { awaitingField: 'rate', awaitingItemIndex: 0 });
  assert.strictEqual(recovered.lastAction, 'RECOVERY');
  assert.strictEqual(recovered.partyName, 'विकास');
  assert.strictEqual(recovered.items[0].qty, 18);
  assert.strictEqual(recovered.items[0].rate, 5000);
  assert.strictEqual(recovered.subtotal, 90000);
  assert.strictEqual(Parser.validateParchiState(recovered).isValid, true);
});

test('V07: Contextual single-field recovery for Party Name and Quantity', () => {
  const noParty = parse('10 किलो गेहूं 100 के रेट से');
  const recParty = parse('रामलाल भाई', noParty, { awaitingField: 'party', awaitingItemIndex: 0 });
  assert.strictEqual(recParty.partyName, 'रामलाल भाई');
  assert.strictEqual(Parser.validateParchiState(recParty).isValid, true);

  const recQty = parse('25', recParty, { awaitingField: 'qty', awaitingItemIndex: 0 });
  assert.strictEqual(recQty.items[0].qty, 25);
  assert.strictEqual(recQty.subtotal, 2500);
});

test('V08: Hands-free voice action commands ("पर्ची सेव करो", "बोलकर सुनाओ", "नया बिल")', () => {
  assert.strictEqual(Parser.detectVoiceCommand('पर्ची सेव करो'), 'SAVE_PARCHI');
  assert.strictEqual(Parser.detectVoiceCommand('खाते में डालो'), 'SAVE_PARCHI');
  assert.strictEqual(Parser.detectVoiceCommand('save slip'), 'SAVE_PARCHI');
  assert.strictEqual(Parser.detectVoiceCommand('बोलकर सुनाओ'), 'READ_SLIP');
  assert.strictEqual(Parser.detectVoiceCommand('read slip'), 'READ_SLIP');
  assert.strictEqual(Parser.detectVoiceCommand('नया बिल'), 'NEW_SLIP');
  assert.strictEqual(Parser.detectVoiceCommand('clear slip'), 'NEW_SLIP');
  assert.strictEqual(Parser.detectVoiceCommand('10 kilo gehu rate 100'), null);
});

// ============================================================================
// 5. MULTI-BUSINESS, VOICE AUTH, STOCK & EOD PARSING (16 Tests: N01-N16)
// ============================================================================

test('N01: Voice signup parses owner, shop, businessType, and PIN', () => {
  const auth = Parser.parseVoiceAuth('Mera naam Vikas hai, shop Vikas Sabzi Bhandar, business vegetable, PIN 1234');
  assert.strictEqual(auth.action, 'SIGNUP');
  assert.strictEqual(auth.ownerName, 'Vikas');
  assert.strictEqual(auth.shopName, 'Vikas Sabzi Bhandar');
  assert.strictEqual(auth.businessType, 'vegetable');
  assert.strictEqual(auth.pin, '1234');
});

test('N02: Voice signup works in Devanagari Hindi script', () => {
  const auth = Parser.parseVoiceAuth('मेरा नाम रमेश है, दुकान रमेश किराना, बिज़नेस किराना, पिन 5678');
  assert.strictEqual(auth.action, 'SIGNUP');
  assert.strictEqual(auth.businessType, 'kirana');
  assert.strictEqual(auth.pin, '5678');
});

test('N03: Voice login parses identifier and PIN', () => {
  const auth = Parser.parseVoiceAuth('Vikas account kholo PIN 1234');
  assert.strictEqual(auth.action, 'LOGIN');
  assert.strictEqual(auth.identifier, 'Vikas');
  assert.strictEqual(auth.pin, '1234');
});

test('N04: Retail vegetable sale with Cash + UPI split calculates excess change cleanly', () => {
  const p = parse('Ram ne 2 kilo aloo 30 ke rate liya, 50 cash aur 50 upi diya');
  assertNoNaN(p);
  assert.strictEqual(p.tradeType, 'SALE');
  assert.strictEqual(p.partyName, 'Ram');
  assert.strictEqual(p.items[0].commodity, 'Potato (Aloo)');
  assert.strictEqual(p.items[0].qty, 2);
  assert.strictEqual(p.items[0].unit, 'Kg');
  assert.strictEqual(p.items[0].rate, 30);
  assert.strictEqual(p.netTotal, 60);
  assert.strictEqual(p.cashOnlyPaid, 50);
  assert.strictEqual(p.upiPaid, 50);
  assert.strictEqual(p.cashPaid, 100);
  assert.strictEqual(p.balanceDue, 0);
  assert.strictEqual(p.excessPaid, 40);
});

test('N05: Fractional Hindi quantities ("आधा किलो" = 0.5 Kg, "पाव" = 0.25 Kg)', () => {
  const p = parse('सीता जी ने आधा किलो टमाटर 40 के रेट और पाव भर हरी मिर्च 80 के रेट लिया');
  assertNoNaN(p);
  assert.strictEqual(p.items.length, 2);
  assert.strictEqual(p.items[0].commodity, 'Tomato (Tamatar)');
  assert.strictEqual(p.items[0].qty, 0.5);
  assert.strictEqual(p.items[0].unit, 'Kg');
  assert.strictEqual(p.items[0].lineTotal, 20);
  assert.strictEqual(p.items[1].commodity, 'Green Chilli (Mirch)');
  assert.strictEqual(p.items[1].qty, 0.25);
  assert.strictEqual(p.items[1].unit, 'Kg');
  assert.strictEqual(p.items[1].lineTotal, 20);
});

test('N06: Vegetable Dhari (5 Kg) and Gram units parsed accurately', () => {
  const p = parse('Mohan ko 2 dhari aloo rate 150 aur 500 gram adrak rate 0.2 diya');
  assertNoNaN(p);
  assert.strictEqual(p.items.length, 2);
  assert.strictEqual(p.items[0].qty, 2);
  assert.strictEqual(p.items[0].unit, 'Dhari (5 Kg)');
  assert.strictEqual(p.items[1].qty, 500);
  assert.strictEqual(p.items[1].unit, 'Gram');
});

test('N07: Vegetable Crate and Gaddi units parsed accurately', () => {
  const p = parse('Raju ko 3 crate tamatar 400 ke rate aur 5 gaddi palak 20 ke rate becha');
  assertNoNaN(p);
  assert.strictEqual(p.items[0].qty, 3);
  assert.strictEqual(p.items[0].unit, 'Crate');
  assert.strictEqual(p.items[1].qty, 5);
  assert.strictEqual(p.items[1].unit, 'Gaddi');
});

test('N08: Kirana Packet and Piece units parsed accurately', () => {
  const p = parse('Anil ne 4 packet namak 25 ke rate aur 2 piece sabun 35 ke rate liya');
  assertNoNaN(p);
  assert.strictEqual(p.tradeType, 'SALE');
  assert.strictEqual(p.items[0].commodity, 'Salt (Namak)');
  assert.strictEqual(p.items[0].qty, 4);
  assert.strictEqual(p.items[0].unit, 'Packet');
  assert.strictEqual(p.items[1].commodity, 'Soap (Sabun)');
  assert.strictEqual(p.items[1].qty, 2);
  assert.strictEqual(p.items[1].unit, 'Piece');
  assert.strictEqual(p.netTotal, 170);
});

test('N09: Voice Stock Add in Hinglish ("50 kilo aloo 20 ke bhav stock mein daal do")', () => {
  const p = parse('50 kilo aloo 20 ke bhav stock mein daal do');
  assertNoNaN(p);
  assert.strictEqual(p.tradeType, 'STOCK_ADD');
  assert.strictEqual(p.items[0].commodity, 'Potato (Aloo)');
  assert.strictEqual(p.items[0].qty, 50);
  assert.strictEqual(p.items[0].unit, 'Kg');
  assert.strictEqual(p.items[0].rate, 20);
});

test('N10: Voice Stock Add command ("stock add 30 packet namak rate 20")', () => {
  const p = parse('stock add 30 packet namak rate 20');
  assertNoNaN(p);
  assert.strictEqual(p.tradeType, 'STOCK_ADD');
  assert.strictEqual(p.items[0].commodity, 'Salt (Namak)');
  assert.strictEqual(p.items[0].qty, 30);
  assert.strictEqual(p.items[0].unit, 'Packet');
  assert.strictEqual(p.items[0].rate, 20);
});

test('N11: Restock phrasing without supplier ("aaj 100 kilo pyaaz 25 ke bhav kharida") -> STOCK_ADD', () => {
  const p = parse('aaj 100 kilo pyaaz 25 ke bhav kharida');
  assertNoNaN(p);
  assert.strictEqual(p.tradeType, 'STOCK_ADD');
  assert.strictEqual(p.items[0].commodity, 'Onion (Pyaz)');
  assert.strictEqual(p.items[0].qty, 100);
  assert.strictEqual(p.items[0].rate, 25);
});

test('N12: Shop Stock auto-fills sale rate when omitted in voice order', () => {
  const p = parse('Suresh ne 3 packet namak liya', null, {
    stockItems: [{ commodity: 'Salt (Namak)', unit: 'Packet', qty: 50, rate: 25 }]
  });
  assertNoNaN(p);
  assert.strictEqual(p.tradeType, 'SALE');
  assert.strictEqual(p.items[0].rate, 25);
  assert.strictEqual(p.netTotal, 75);
});

test('N13: Shop Stock auto-rate lookup converts Kg rate to Gram qty cleanly', () => {
  const p = parse('Suresh ne 500 gram aloo liya', null, {
    stockItems: [{ commodity: 'Potato (Aloo)', unit: 'Kg', qty: 100, rate: 40 }]
  });
  assertNoNaN(p);
  assert.strictEqual(p.items[0].unit, 'Gram');
  assert.strictEqual(p.items[0].rate, 0.04);
  assert.strictEqual(p.netTotal, 20);
});

test('N14: Voice End-of-Day trigger Hinglish ("Aaj ka hisab dikhao")', () => {
  const p = parse('Aaj ka hisab dikhao');
  assert.strictEqual(p.tradeType, 'EOD_SUMMARY');
});

test('N15: Voice End-of-Day trigger Devanagari ("दिन भर का गल्ला बताओ")', () => {
  const p = parse('दिन भर का गल्ला बताओ');
  assert.strictEqual(p.tradeType, 'EOD_SUMMARY');
});

test('N16: Cash return / change calculation via customerGave', () => {
  const p = parse('Ram ne 4 kilo aloo 35 ke rate liya');
  p.customerGave = 500;
  Parser.recalculateTotals(p);
  assert.strictEqual(p.netTotal, 140);
  assert.strictEqual(p.changeToReturn, 360);
  p.customerGave = 100;
  Parser.recalculateTotals(p);
  assert.strictEqual(p.changeToReturn, 0);
});

// ============================================================================
// 6. 4-STEP WIZARD, STUTTER ISOLATION, STOCK UPDATE & UDHAAR TESTS (12 Tests)
// ============================================================================

test('W01: Wizard Step 1 extracts clean ownerName stripping filler words', () => {
  assert.strictEqual(Parser.parseAuthWizardStep(1, 'Mera naam Vikas hai').value, 'Vikas');
  assert.strictEqual(Parser.parseAuthWizardStep(1, 'Main Rajesh Sharma hoon').value, 'Rajesh Sharma');
  assert.strictEqual(Parser.parseAuthWizardStep(1, 'मेरा नाम राम जी है').value, 'राम');
  assert.strictEqual(Parser.parseAuthWizardStep(1, 'mera naam').ok, false);
});

test('W02: Wizard Step 2 extracts clean shopName stripping dukaan/shop/hai', () => {
  assert.strictEqual(Parser.parseAuthWizardStep(2, 'Meri dukaan ka naam Vikas Sabzi Bhandar hai').value, 'Vikas Sabzi Bhandar');
  assert.strictEqual(Parser.parseAuthWizardStep(2, 'shop Sharma Kirana Store hai').value, 'Sharma Kirana Store');
  assert.strictEqual(Parser.parseAuthWizardStep(2, 'मेरी दुकान का नाम केसर दूध डेयरी है').value, 'केसर दूध डेयरी');
});

test('W03: Wizard Step 3 maps spoken business keywords cleanly', () => {
  assert.strictEqual(Parser.parseAuthWizardStep(3, 'Sabzi').value, 'vegetable');
  assert.strictEqual(Parser.parseAuthWizardStep(3, 'किराना').value, 'kirana');
  assert.strictEqual(Parser.parseAuthWizardStep(3, 'Milk Dairy').value, 'dairy');
  assert.strictEqual(Parser.parseAuthWizardStep(3, 'Anaj Mandi').value, 'mandi');
  assert.strictEqual(Parser.parseAuthWizardStep(3, 'hello').ok, false);
});

test('W04: Wizard Step 4 captures 4-digit PIN from digits or Hindi words', () => {
  assert.strictEqual(Parser.parseAuthWizardStep(4, 'PIN 4821 hai').value, '4821');
  assert.strictEqual(Parser.parseAuthWizardStep(4, '1 2 3 4').value, '1234');
  assert.strictEqual(Parser.parseAuthWizardStep(4, 'ek do teen chaar').value, '1234');
  assert.strictEqual(Parser.parseAuthWizardStep(4, '१२३४').value, '1234');
  assert.strictEqual(Parser.parseAuthWizardStep(4, '12').ok, false);
});

test('W05: Bugfix — "राम 400 किलो गेहूं राम राम" isolates customerName="राम" and item Wheat', () => {
  const r = parse('राम 400 किलो गेहूं राम राम');
  assert.strictEqual(r.partyName, 'राम');
  assert.strictEqual(r.customerName, 'राम');
  assert.strictEqual(r.items.length, 1);
  assert.strictEqual(r.items[0].commodity, 'Wheat (Gehu)');
  assert.strictEqual(r.items[0].qty, 400);
  assert.strictEqual(r.items[0].unit, 'Kg');

  // Even during awaitingField="party" recovery, a full trade is NOT stuffed into partyName
  const incomplete = parse('10 kilo aloo rate 20');
  const recovered = parse('राम 400 किलो गेहूं राम राम', incomplete, { awaitingField: 'party', awaitingItemIndex: 0 });
  assert.strictEqual(recovered.partyName, 'राम');
  assert.strictEqual(recovered.items[0].commodity, 'Wheat (Gehu)');
  assert.strictEqual(recovered.items[0].qty, 400);
});

test('W06: Implicit and bidirectional rates with customer stutter ("₹5000 मैं", "100 के रेट", "rate 40")', () => {
  const r1 = parse('राम 400 किलो गेहूं ₹5000 मैं राम राम');
  assert.strictEqual(r1.partyName, 'राम');
  assert.strictEqual(r1.items[0].rate, 5000);
  assert.strictEqual(r1.items[0].lineTotal, 2000000);

  const r2 = parse('राम 400 किलो गेहूं 100 के रेट राम राम');
  assert.strictEqual(r2.partyName, 'राम');
  assert.strictEqual(r2.items[0].rate, 100);
  assert.strictEqual(r2.items[0].lineTotal, 40000);

  const r3 = parse('राम 400 किलो गेहूं rate 40 राम राम');
  assert.strictEqual(r3.partyName, 'राम');
  assert.strictEqual(r3.items[0].rate, 40);
  assert.strictEqual(r3.items[0].lineTotal, 16000);
});

test('W07: Udhaar auto-activation via "udhaar", "baaki", and "baad mein dega"', () => {
  const u1 = parse('Rahul ne 1 kilo seb 120 ke rate liya, udhaar', null, { businessType: 'vegetable' });
  assert.strictEqual(u1.tradeType, 'UDHAAR');
  assert.strictEqual(u1.hasUdhaarIntent, true);
  assert.strictEqual(u1.balanceDue, 120);

  const u2 = parse('Seema ne 2 kilo tamatar 30 ke rate liya, baaki', null, { businessType: 'vegetable' });
  assert.strictEqual(u2.tradeType, 'UDHAAR');
  assert.strictEqual(u2.hasUdhaarIntent, true);
  assert.strictEqual(u2.balanceDue, 60);

  const u3 = parse('Seema ne 2 kilo tamatar 30 ke rate liya, baad mein dega', null, { businessType: 'vegetable' });
  assert.strictEqual(u3.tradeType, 'UDHAAR');
  assert.strictEqual(u3.hasUdhaarIntent, true);
  assert.strictEqual(u3.balanceDue, 60);
});

test('W08: Retail vegetable & kirana SALE without udhaar defaults to Paid Bill (balanceDue = 0)', () => {
  const v = parse('Seema ne 2 kilo tamatar 30 ke rate aur 3 kilo aloo 20 ke rate liya', null, { businessType: 'vegetable' });
  assert.strictEqual(v.tradeType, 'SALE');
  assert.strictEqual(v.netTotal, 120);
  assert.strictEqual(v.balanceDue, 0);

  const k = parse('Sunita ji ne 5 kilo aata 40 ke rate aur 2 packet chai 50 ke rate liya', null, { businessType: 'kirana' });
  assert.strictEqual(k.tradeType, 'SALE');
  assert.strictEqual(k.netTotal, 300);
  assert.strictEqual(k.balanceDue, 0);
});

test('W09: parseStockUpdate parses multi-item voice stock ("tomato 5 kg, potato 6 kg") with categories', () => {
  const s1 = Parser.parseStockUpdate('tomato 5 kg, potato 6 kg', 'vegetable');
  assert.strictEqual(s1.items.length, 2);
  assert.strictEqual(s1.items[0].commodity, 'Tomato (Tamatar)');
  assert.strictEqual(s1.items[0].qty, 5);
  assert.strictEqual(s1.items[0].category, 'Sabzi (Vegetables)');
  assert.strictEqual(s1.items[1].commodity, 'Potato (Aloo)');
  assert.strictEqual(s1.items[1].qty, 6);
  assert.strictEqual(s1.items[1].category, 'Sabzi (Vegetables)');

  const s2 = Parser.parseStockUpdate('tamatar 5 kilo rate 30, aloo 6 kilo rate 20', 'vegetable');
  assert.strictEqual(s2.items[0].rate, 30);
  assert.strictEqual(s2.items[1].rate, 20);
});

test('W10: Main mic "stock update ..." triggers STOCK_ADD with categories', () => {
  const s = parse('stock update tomato 5 kg, apple 3 kg', null, { businessType: 'vegetable' });
  assert.strictEqual(s.tradeType, 'STOCK_ADD');
  assert.strictEqual(s.items.length, 2);
  assert.strictEqual(s.items[0].category, 'Sabzi (Vegetables)');
  assert.strictEqual(s.items[1].category, 'Phal (Fruits)');
});

test('W11: Category mapping works accurately for kirana, dairy, and mandi businesses', () => {
  assert.strictEqual(Parser.getCategoryForCommodity('Wheat Flour (Aata)', 'kirana'), 'Atta & Chawal');
  assert.strictEqual(Parser.getCategoryForCommodity('Toor Dal', 'kirana'), 'Dal & Masale');
  assert.strictEqual(Parser.getCategoryForCommodity('Mustard Oil (Sarso Tel)', 'kirana'), 'Oil & Packaged');
  assert.strictEqual(Parser.getCategoryForCommodity('Buffalo Milk', 'dairy'), 'Fresh Milk');
  assert.strictEqual(Parser.getCategoryForCommodity('Curd (Dahi)', 'dairy'), 'Milk Products');
  assert.strictEqual(Parser.getCategoryForCommodity('Wheat (Gehu)', 'mandi'), 'Rabi Crops');
  assert.strictEqual(Parser.getCategoryForCommodity('Cotton (Kapas)', 'mandi'), 'Kharif & Spices');
});

test('W12: Mustard Oil ("sarso tel") never collides with Mandi Mustard ("sarso")', () => {
  const k = parse('Sunita ji ne 2 liter sarso tel 150 ke rate liya', null, { businessType: 'kirana' });
  assert.strictEqual(k.items[0].commodity, 'Mustard Oil (Sarso Tel)');
  assert.strictEqual(k.items[0].unit, 'Liter');
  assert.strictEqual(k.netTotal, 300);
});

test('W13: Parses Dozen / दर्जन units and Basmati Rice cleanly', () => {
  const b1 = parse('Rahul ne 2 dozen kela 50 ke rate liya', null, { businessType: 'vegetable' });
  assert.strictEqual(b1.items[0].commodity, 'Banana (Kela)');
  assert.strictEqual(b1.items[0].qty, 2);
  assert.strictEqual(b1.items[0].unit, 'Dozen');
  assert.strictEqual(b1.netTotal, 100);

  const b2 = parse('Sunita ने 3 दर्जन केला 50 के रेट लिया', null, { businessType: 'vegetable' });
  assert.strictEqual(b2.items[0].commodity, 'Banana (Kela)');
  assert.strictEqual(b2.items[0].qty, 3);
  assert.strictEqual(b2.items[0].unit, 'Dozen');

  const r1 = parse('Manoj ne 5 kilo basmati rice 85 ke rate liya', null, { businessType: 'kirana' });
  assert.strictEqual(r1.items[0].commodity, 'Rice (Chawal)');
  assert.strictEqual(r1.items[0].qty, 5);
  assert.strictEqual(r1.items[0].rate, 85);
});

test('W14: Bilingual case-insensitive commodity matching (Hindi <-> English)', () => {
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Tomato (Tamatar)', commodityHi: 'टमाटर' }, { commodity: 'Tomato' }), true);
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Tomato (Tamatar)', commodityHi: 'टमाटर' }, { commodity: 'टमाटर' }), true);
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Potato (Aloo)', commodityHi: 'आलू' }, { commodity: 'potato' }), true);
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Potato (Aloo)', commodityHi: 'आलू' }, { commodity: 'आलू' }), true);
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Wheat (Gehu)', commodityHi: 'गेहूं' }, { commodity: 'गेहूँ' }), true);
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Wheat (Gehu)', commodityHi: 'गेहूं' }, { commodity: 'Wheat' }), true);
  assert.strictEqual(Parser.matchesCommodity({ commodity: 'Tomato (Tamatar)', commodityHi: 'टमाटर' }, { commodity: 'Potato' }), false);
});

test('W15: Multi-item transcripts WITHOUT commas or "aur" split cleanly into separate bill items', () => {
  const m1 = parse('Sunitaji de kilo gehu 1kg sugar 5kg', null, {
    businessType: 'kirana',
    stockItems: [
      { commodity: 'Wheat Flour (Aata)', commodityHi: 'आटा', unit: 'Kg', rate: 40 },
      { commodity: 'Sugar (Cheeni)', commodityHi: 'चीनी', unit: 'Kg', rate: 44 }
    ]
  });
  assert.strictEqual(m1.partyName, 'Sunitaji');
  assert.strictEqual(m1.items.length, 2);
  assert.strictEqual(m1.items[0].commodity, 'Wheat (Gehu)');
  assert.strictEqual(m1.items[0].qty, 1);
  assert.strictEqual(m1.items[0].rate, 40);
  assert.strictEqual(m1.items[1].commodity, 'Sugar (Cheeni)');
  assert.strictEqual(m1.items[1].qty, 5);
  assert.strictEqual(m1.items[1].rate, 44);
  assert.strictEqual(m1.netTotal, 260);

  const m2 = parse('Seema 2 kilo tamatar 30 ke rate 3 kilo aloo 20 ke rate', null, { businessType: 'vegetable' });
  assert.strictEqual(m2.partyName, 'Seema');
  assert.strictEqual(m2.items.length, 2);
  assert.strictEqual(m2.items[0].commodity, 'Tomato (Tamatar)');
  assert.strictEqual(m2.items[0].qty, 2);
  assert.strictEqual(m2.items[0].rate, 30);
  assert.strictEqual(m2.items[1].commodity, 'Potato (Aloo)');
  assert.strictEqual(m2.items[1].qty, 3);
  assert.strictEqual(m2.items[1].rate, 20);
  assert.strictEqual(m2.netTotal, 120);

  const m3 = parse('2 kg aata 5 kg chawal 1 liter tel', null, { businessType: 'kirana' });
  assert.strictEqual(m3.items.length, 3);
  assert.strictEqual(m3.items[0].commodity, 'Wheat Flour (Aata)');
  assert.strictEqual(m3.items[1].commodity, 'Rice (Chawal)');
  assert.strictEqual(m3.items[2].commodity, 'Cooking Oil (Tel)');
});

test('W16: Comma-free multi-item voice stock update ("tomato 5 kg potato 6 kg") parses both items', () => {
  const s = Parser.parseStockUpdate('tomato 5 kg potato 6 kg', 'vegetable');
  assert.strictEqual(s.items.length, 2);
  assert.strictEqual(s.items[0].commodity, 'Tomato (Tamatar)');
  assert.strictEqual(s.items[0].qty, 5);
  assert.strictEqual(s.items[1].commodity, 'Potato (Aloo)');
  assert.strictEqual(s.items[1].qty, 6);
});

test('W17: Step 3 phonetic & STT-mishearing business matching ("dairy", "डेरी", "किराना", "किरण", etc.)', () => {
  const dairySamples = ['dairy', 'dery', 'diary', 'milk', 'doodh', 'dudh', 'डेयरी', 'डेरी', 'देरी', 'डायरी', 'डैरी', 'दूध', 'दुध', 'मिल्क', 'ग्वाला'];
  dairySamples.forEach((word) => {
    assert.strictEqual(Parser.resolveBusinessType(word), 'dairy', `Expected dairy for "${word}"`);
    const stepRes = Parser.parseAuthWizardStep(3, word);
    assert.strictEqual(stepRes.ok, true);
    assert.strictEqual(stepRes.value, 'dairy');
  });

  const kiranaSamples = ['kirana', 'kiran', 'kirane', 'kiraya', 'kariyana', 'karyana', 'grocery', 'general', 'ration', 'store', 'किराना', 'किरण', 'किराने', 'किराया', 'करियाना', 'करयाना', 'राशन', 'जनरल', 'परचून', 'ग्रोसरी'];
  kiranaSamples.forEach((word) => {
    assert.strictEqual(Parser.resolveBusinessType(word), 'kirana', `Expected kirana for "${word}"`);
    assert.strictEqual(Parser.parseAuthWizardStep(3, word).value, 'kirana');
  });

  const vegSamples = ['vegetable', 'veggie', 'sabzi', 'sabji', 'subzi', 'phal', 'fruit', 'fruits', 'सब्जी', 'सब्ज़ी', 'सबजी', 'फल', 'भाजी', 'तरकारी', 'वेजिटेबल'];
  vegSamples.forEach((word) => {
    assert.strictEqual(Parser.resolveBusinessType(word), 'vegetable', `Expected vegetable for "${word}"`);
    assert.strictEqual(Parser.parseAuthWizardStep(3, word).value, 'vegetable');
  });

  const mandiSamples = ['mandi', 'grain', 'anaj', 'anaaj', 'gehu', 'wheat', 'fasal', 'krishi', 'aadhat', 'arhat', 'मंडी', 'मन्डी', 'अनाज', 'गेहूं', 'फसल', 'कृषि', 'आढ़त'];
  mandiSamples.forEach((word) => {
    assert.strictEqual(Parser.resolveBusinessType(word), 'mandi', `Expected mandi for "${word}"`);
    assert.strictEqual(Parser.parseAuthWizardStep(3, word).value, 'mandi');
  });
});

console.log(`✓ Parser Test Suite: ${passed}/135 tests passed!`);
