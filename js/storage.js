/**
 * Boli-Mandi — Multi-Account Storage, Shop Stock Inventory, Khata Ledger & EOD Reporting
 * Works 100% offline via browser localStorage with safe in-memory fallback for Node tests.
 */
(function (root) {
  'use strict';

  const BoliMandi = (root.BoliMandi = root.BoliMandi || {});

  const LEGACY_LEDGER_KEY = 'boli_mandi_ledger_v1';
  const LEGACY_SEQ_KEY = 'boli_mandi_seq_v1';
  const LEGACY_RATE_CFG_KEY = 'boli_mandi_rate_cfg_v1';
  const LEGACY_STOCK_KEY = 'boli_mandi_stock_v1';

  const ACCOUNTS_DIR_KEY = 'boli_mandi_v2_accounts';
  const ACCOUNTS_ALIAS_KEY = 'accounts';
  const ACTIVE_ACCOUNT_KEY = 'boli_mandi_v2_active_account';

  const memoryStore = {};

  function getStore() {
    try {
      if (typeof root.localStorage !== 'undefined' && root.localStorage) {
        return root.localStorage;
      }
    } catch (_err) {
      // Fallback when localStorage is blocked
    }
    return {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(memoryStore, k) ? memoryStore[k] : null),
      setItem: (k, v) => {
        memoryStore[k] = String(v);
      },
      removeItem: (k) => {
        delete memoryStore[k];
      }
    };
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function round3(n) {
    return Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
  }

  function safeParseDate(input) {
    if (input instanceof Date) {
      return Number.isNaN(input.getTime()) ? new Date() : input;
    }
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
      const parts = input.trim().split('-').map(Number);
      return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
    }
    const parsed = input ? new Date(input) : new Date();
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  function toLocalDateKey(input) {
    const d = safeParseDate(input);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getWeekStartMondayKey(input) {
    const d = safeParseDate(input);
    const local = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
    const day = local.getDay(); // 0=Sun..6=Sat
    const diff = day === 0 ? -6 : 1 - day;
    local.setDate(local.getDate() + diff);
    return toLocalDateKey(local);
  }

  function getWeekEndSundayKey(input) {
    const startKey = getWeekStartMondayKey(input);
    const start = safeParseDate(startKey);
    start.setDate(start.getDate() + 6);
    return toLocalDateKey(start);
  }

  function isDateInSameWeek(entryInput, refDate) {
    const entryKey = toLocalDateKey(entryInput);
    const startKey = getWeekStartMondayKey(refDate);
    const endKey = getWeekEndSundayKey(refDate);
    return entryKey >= startKey && entryKey <= endKey;
  }

  // ---------------------------------------------------------------------------
  // Pre-Seeded Demo Accounts + Per-Account Namespacing
  // ---------------------------------------------------------------------------

  const DEMO_ACCOUNTS = [
    {
      id: 'demo-veg',
      accountId: 'demo-veg',
      ownerName: 'Vikas',
      shopName: 'Vikas Sabzi Bhandar',
      businessType: 'vegetable',
      pin: '1234',
      isDemo: true,
      createdAt: '2026-01-01T08:00:00.000Z'
    },
    {
      id: 'demo-kirana',
      accountId: 'demo-kirana',
      ownerName: 'Sharma Ji',
      shopName: 'Sharma Kirana Store',
      businessType: 'kirana',
      pin: '1234',
      isDemo: true,
      createdAt: '2026-01-01T08:00:00.000Z'
    },
    {
      id: 'demo-dairy',
      accountId: 'demo-dairy',
      ownerName: 'Kesar Devi',
      shopName: 'Kesar Dudh Dairy',
      businessType: 'dairy',
      pin: '1234',
      isDemo: true,
      createdAt: '2026-01-01T08:00:00.000Z'
    },
    {
      id: 'demo-mandi',
      accountId: 'demo-mandi',
      ownerName: 'Gopal Seth',
      shopName: 'Gopal Krishi Mandi',
      businessType: 'mandi',
      pin: '1234',
      isDemo: true,
      createdAt: '2026-01-01T08:00:00.000Z'
    }
  ];

  function normalizeAccountEntry(a) {
    const acctId = String(a?.accountId || a?.id || '').trim();
    return {
      id: acctId,
      accountId: acctId,
      ownerName: String(a?.ownerName || '').trim(),
      shopName: String(a?.shopName || '').trim(),
      businessType: ['vegetable', 'kirana', 'dairy', 'mandi'].includes(a?.businessType) ? a.businessType : 'vegetable',
      pin: String(a?.pin || '1234').trim() || '1234',
      isDemo: Boolean(a?.isDemo),
      createdAt: a?.createdAt || new Date().toISOString()
    };
  }

  function ensureAccountsDir() {
    const store = getStore();
    const rawPrimary = store.getItem(ACCOUNTS_DIR_KEY);
    const rawAlias = rawPrimary === null ? store.getItem(ACCOUNTS_ALIAS_KEY) : null;
    const raw = rawPrimary !== null ? rawPrimary : rawAlias;
    if (raw === null) {
      const initial = DEMO_ACCOUNTS.map((a) => ({ ...a }));
      saveAccountsDir(initial);
      return initial;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        const initial = DEMO_ACCOUNTS.map((a) => ({ ...a }));
        saveAccountsDir(initial);
        return initial;
      }
      const normalized = parsed.map(normalizeAccountEntry).filter((a) => a.accountId);
      if (rawPrimary === null || normalized.some((a, i) => !parsed[i]?.id)) {
        saveAccountsDir(normalized);
      }
      return normalized;
    } catch (_err) {
      const initial = DEMO_ACCOUNTS.map((a) => ({ ...a }));
      saveAccountsDir(initial);
      return initial;
    }
  }

  function saveAccountsDir(accounts) {
    const store = getStore();
    const serialized = JSON.stringify(Array.isArray(accounts) ? accounts.map(normalizeAccountEntry) : []);
    store.setItem(ACCOUNTS_DIR_KEY, serialized);
    store.setItem(ACCOUNTS_ALIAS_KEY, serialized);
  }

  function listAccounts() {
    return ensureAccountsDir().map((a) => normalizeAccountEntry(a));
  }

  function getActiveAccountId() {
    const val = getStore().getItem(ACTIVE_ACCOUNT_KEY);
    return val ? String(val).trim() : null;
  }

  function getActiveAccount() {
    const id = getActiveAccountId();
    if (!id) return null;
    const found = ensureAccountsDir().find((a) => a.accountId === id || a.id === id);
    if (!found) return null;
    return normalizeAccountEntry(found);
  }

  function getNamespaceKeys(accountIdOverride) {
    const accountId = accountIdOverride !== undefined ? accountIdOverride : getActiveAccountId();
    if (!accountId) {
      return {
        accountId: null,
        ledgerKey: LEGACY_LEDGER_KEY,
        seqKey: LEGACY_SEQ_KEY,
        rateCfgKey: LEGACY_RATE_CFG_KEY,
        stockKey: LEGACY_STOCK_KEY
      };
    }
    return {
      accountId,
      ledgerKey: `boli_mandi_v2_${accountId}_ledger`,
      seqKey: `boli_mandi_v2_${accountId}_seq`,
      rateCfgKey: `boli_mandi_v2_${accountId}_rate_cfg`,
      stockKey: `boli_mandi_v2_${accountId}_stock`
    };
  }

  function signupAccount(details) {
    const ownerName = String(details?.ownerName || '').trim();
    const shopName = String(details?.shopName || '').trim() || (ownerName ? `${ownerName} Traders` : '');
    const businessType = ['vegetable', 'kirana', 'dairy', 'mandi'].includes(details?.businessType)
      ? details.businessType
      : 'vegetable';
    const pin = String(details?.pin || '1234').trim() || '1234';

    if (!ownerName && !shopName) {
      return { ok: false, error: 'Owner name or Shop name is required.' };
    }

    const accounts = ensureAccountsDir();
    const baseSlug = (shopName || ownerName)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'shop';
    let accountId = `acct-${baseSlug}`;
    let counter = 2;
    while (accounts.some((a) => a.accountId === accountId || a.id === accountId)) {
      accountId = `acct-${baseSlug}-${counter++}`;
    }

    const account = {
      id: accountId,
      accountId,
      ownerName: ownerName || shopName,
      shopName: shopName || `${ownerName} Shop`,
      businessType,
      pin,
      isDemo: false,
      createdAt: new Date().toISOString()
    };

    accounts.push(account);
    saveAccountsDir(accounts);

    const store = getStore();
    const keys = getNamespaceKeys(accountId);
    // Clean isolated namespace for newly registered merchant
    store.setItem(keys.ledgerKey, JSON.stringify([]));
    store.setItem(keys.stockKey, JSON.stringify([]));
    store.setItem(keys.seqKey, '1');
    store.setItem(ACTIVE_ACCOUNT_KEY, accountId);

    return {
      ok: true,
      account: normalizeAccountEntry(account)
    };
  }

  function updateAccount(accountId, updates) {
    const targetId = String(accountId || '').trim();
    if (!targetId) {
      return { ok: false, error: 'Account ID is required.' };
    }

    const accounts = ensureAccountsDir();
    const idx = accounts.findIndex((a) => a.accountId === targetId || a.id === targetId);
    if (idx === -1) {
      return { ok: false, error: 'Shop account not found.' };
    }

    const existing = accounts[idx];
    const nextShopName = updates && updates.shopName !== undefined ? String(updates.shopName).trim() : existing.shopName;
    const nextOwnerName = updates && updates.ownerName !== undefined ? String(updates.ownerName).trim() : existing.ownerName;
    const nextBusinessType = updates && updates.businessType !== undefined
      ? (['vegetable', 'kirana', 'dairy', 'mandi'].includes(updates.businessType) ? updates.businessType : existing.businessType)
      : existing.businessType;
    const nextPin = updates && updates.pin !== undefined ? String(updates.pin).trim() : existing.pin;

    if (!nextShopName) {
      return { ok: false, error: 'Shop name is required.' };
    }
    if (!nextOwnerName) {
      return { ok: false, error: 'Owner name is required.' };
    }
    if (!/^\d{4}$/.test(nextPin)) {
      return { ok: false, error: 'PIN must be exactly 4 digits.' };
    }

    const updated = {
      ...existing,
      id: existing.accountId,
      accountId: existing.accountId,
      shopName: nextShopName,
      ownerName: nextOwnerName,
      businessType: nextBusinessType,
      pin: nextPin
    };
    accounts[idx] = updated;
    saveAccountsDir(accounts);

    return {
      ok: true,
      account: normalizeAccountEntry(updated)
    };
  }

  function deleteAccount(accountId, opts) {
    if (!opts || opts.confirmed !== true) {
      return {
        ok: false,
        error: 'Explicit confirmation required: deleting a shop permanently removes all its saved bills, stock, and khata records.'
      };
    }

    const targetId = String(accountId || '').trim();
    if (!targetId) {
      return { ok: false, error: 'Account ID is required.' };
    }

    const accounts = ensureAccountsDir();
    const target = accounts.find((a) => a.accountId === targetId || a.id === targetId);
    if (!target) {
      return { ok: false, error: 'Shop account not found.' };
    }

    const remaining = accounts.filter((a) => a.accountId !== target.accountId && a.id !== target.accountId);
    saveAccountsDir(remaining);

    const store = getStore();
    const keys = getNamespaceKeys(target.accountId);
    store.removeItem(keys.ledgerKey);
    store.removeItem(keys.stockKey);
    store.removeItem(keys.seqKey);
    store.removeItem(keys.rateCfgKey);

    if (getActiveAccountId() === target.accountId) {
      store.removeItem(ACTIVE_ACCOUNT_KEY);
    }

    return {
      ok: true,
      deletedAccountId: target.accountId,
      shopName: target.shopName
    };
  }

  function loginAccount(identifier, pin) {
    const query = String(identifier || '').trim().toLowerCase();
    const cleanPin = String(pin || '').trim();
    const accounts = ensureAccountsDir();

    if (!query) {
      return { ok: false, error: 'Please provide owner or shop name.' };
    }

    const match = accounts.find((a) => {
      const idMatch = a.accountId.toLowerCase() === query;
      const ownerMatch = a.ownerName.toLowerCase() === query || a.ownerName.toLowerCase().includes(query);
      const shopMatch = a.shopName.toLowerCase() === query || a.shopName.toLowerCase().includes(query);
      return idMatch || ownerMatch || shopMatch;
    });

    if (!match) {
      return { ok: false, error: `No shop account found matching "${identifier}".` };
    }

    if (match.pin && cleanPin && match.pin !== cleanPin) {
      return { ok: false, error: 'Incorrect PIN. Please try again.' };
    }
    if (match.pin && !cleanPin && !match.isDemo) {
      return { ok: false, error: 'Please enter your 4-digit PIN.' };
    }

    const store = getStore();
    store.setItem(ACTIVE_ACCOUNT_KEY, match.accountId);
    if (match.isDemo) {
      ensureDemoNamespaceSeeded(match.accountId, match.businessType);
    } else {
      seedDefaultStockIfEmpty(match.accountId, match.businessType);
    }

    return {
      ok: true,
      account: normalizeAccountEntry(match)
    };
  }

  function verifyAndLoginAccountById(accountId, pin) {
    const targetId = String(accountId || '').trim();
    const cleanPin = String(pin || '').trim();
    if (!targetId) {
      return { ok: false, error: 'Shop account not found.' };
    }
    const accounts = ensureAccountsDir();
    const match = accounts.find((a) => a.accountId === targetId || a.id === targetId);
    if (!match) {
      return { ok: false, error: 'Shop account not found.' };
    }
    if (!/^\d{4}$/.test(cleanPin) || match.pin !== cleanPin) {
      return { ok: false, error: 'Incorrect PIN. Please try again.' };
    }
    const store = getStore();
    store.setItem(ACTIVE_ACCOUNT_KEY, match.accountId);
    if (match.isDemo) {
      ensureDemoNamespaceSeeded(match.accountId, match.businessType);
    }
    seedDefaultStockIfEmpty(match.accountId, match.businessType);
    return {
      ok: true,
      account: normalizeAccountEntry(match)
    };
  }

  function loginDemoAccount(businessTypeOrId) {
    const accounts = ensureAccountsDir();
    const target = accounts.find(
      (a) => a.accountId === businessTypeOrId || (a.isDemo && a.businessType === businessTypeOrId)
    );
    if (!target) {
      return { ok: false, error: 'Demo account not found.' };
    }
    getStore().setItem(ACTIVE_ACCOUNT_KEY, target.accountId);
    ensureDemoNamespaceSeeded(target.accountId, target.businessType);
    seedDefaultStockIfEmpty(target.accountId, target.businessType);
    return {
      ok: true,
      account: normalizeAccountEntry(target)
    };
  }

  function logoutAccount() {
    getStore().removeItem(ACTIVE_ACCOUNT_KEY);
  }

  // ---------------------------------------------------------------------------
  // Default / Demo Seed Data
  // ---------------------------------------------------------------------------

  function resolveItemCategory(commodityName, businessType, explicitCategory) {
    if (explicitCategory && String(explicitCategory).trim()) {
      return String(explicitCategory).trim();
    }
    if (BoliMandi.Parser && typeof BoliMandi.Parser.getCategoryForCommodity === 'function') {
      return BoliMandi.Parser.getCategoryForCommodity(commodityName, businessType);
    }
    return 'General';
  }

  function resolveAccountBusinessType(accountIdOverride) {
    const id = accountIdOverride !== undefined ? accountIdOverride : getActiveAccountId();
    if (!id) return 'mandi';
    const acct = ensureAccountsDir().find((a) => a.accountId === id);
    return acct ? acct.businessType : 'mandi';
  }

  function buildDefaultSeedEntries(nowDate) {
    const base = nowDate instanceof Date ? nowDate : new Date();
    const t1 = new Date(base.getTime() - 1000 * 60 * 145).toISOString();
    const t2 = new Date(base.getTime() - 1000 * 60 * 80).toISOString();
    const t3 = new Date(base.getTime() - 1000 * 60 * 25).toISOString();

    return [
      {
        slipId: 'Bill #3',
        timestamp: t3,
        shift: 'Morning',
        tradeType: 'PURCHASE',
        partyName: 'Hukmaram',
        village: '',
        items: [
          {
            id: 'seed-3',
            commodity: 'Cotton (Kapas)',
            commodityHi: 'कपास',
            qty: 10,
            grossQty: 10,
            tareKg: 0,
            unit: 'Quintal',
            bags: null,
            fat: null,
            snf: null,
            clr: null,
            rate: 7100,
            rateAutoCalculated: false,
            rateBreakdown: '',
            lineTotal: 71000
          }
        ],
        subtotal: 71000,
        tareKg: 0,
        deductions: 0,
        deductionNote: '',
        netTotal: 71000,
        cashPaid: 71000,
        cashOnlyPaid: 71000,
        upiPaid: 0,
        balanceDue: 0,
        excessPaid: 0,
        settled: true,
        stockAdjusted: true,
        notes: ''
      },
      {
        slipId: 'Bill #2',
        timestamp: t2,
        shift: 'Morning',
        tradeType: 'SALE',
        partyName: 'Gopal Traders',
        village: '',
        items: [
          {
            id: 'seed-2',
            commodity: 'Mustard (Sarso)',
            commodityHi: 'सरसों',
            qty: 35,
            grossQty: 35,
            tareKg: 0,
            unit: 'Quintal',
            bags: 70,
            fat: null,
            snf: null,
            clr: null,
            rate: 5600,
            rateAutoCalculated: false,
            rateBreakdown: '',
            lineTotal: 196000
          }
        ],
        subtotal: 196000,
        tareKg: 0,
        deductions: 0,
        deductionNote: '',
        netTotal: 196000,
        cashPaid: 150000,
        cashOnlyPaid: 150000,
        upiPaid: 0,
        balanceDue: 46000,
        excessPaid: 0,
        settled: false,
        stockAdjusted: true,
        notes: ''
      },
      {
        slipId: 'Bill #1',
        timestamp: t1,
        shift: 'Morning',
        tradeType: 'UDHAAR',
        partyName: 'Bhanwar Singh',
        village: '',
        items: [
          {
            id: 'seed-1',
            commodity: 'Wheat (Gehu)',
            commodityHi: 'गेहूँ',
            qty: 39,
            grossQty: 39,
            tareKg: 0,
            unit: 'Kg',
            bags: null,
            fat: null,
            snf: null,
            clr: null,
            rate: 100,
            rateAutoCalculated: false,
            rateBreakdown: '',
            lineTotal: 3900
          }
        ],
        subtotal: 3900,
        tareKg: 0,
        deductions: 0,
        deductionNote: '',
        netTotal: 3900,
        cashPaid: 2000,
        cashOnlyPaid: 2000,
        upiPaid: 0,
        balanceDue: 1900,
        excessPaid: 0,
        settled: false,
        stockAdjusted: true,
        notes: ''
      }
    ];
  }

  function buildDemoStockForBusiness(businessType, nowIso) {
    const ts = nowIso || new Date().toISOString();
    if (businessType === 'vegetable') {
      return [
        { id: 'stk-veg-1', commodity: 'Tomato (Tamatar)', commodityHi: 'टमाटर', category: 'Sabzi (Vegetables)', unit: 'Kg', qty: 50, qtyAvailable: 50, rate: 30, costRate: 22, lowStockThreshold: 10, updatedAt: ts },
        { id: 'stk-veg-2', commodity: 'Potato (Aloo)', commodityHi: 'आलू', category: 'Sabzi (Vegetables)', unit: 'Kg', qty: 80, qtyAvailable: 80, rate: 20, costRate: 15, lowStockThreshold: 15, updatedAt: ts },
        { id: 'stk-veg-3', commodity: 'Onion (Pyaz)', commodityHi: 'प्याज', category: 'Sabzi (Vegetables)', unit: 'Kg', qty: 60, qtyAvailable: 60, rate: 25, costRate: 19, lowStockThreshold: 12, updatedAt: ts },
        { id: 'stk-veg-4', commodity: 'Cauliflower (Gobhi)', commodityHi: 'गोभी', category: 'Sabzi (Vegetables)', unit: 'Kg', qty: 30, qtyAvailable: 30, rate: 40, costRate: 28, lowStockThreshold: 8, updatedAt: ts },
        { id: 'stk-veg-5', commodity: 'Apple (Seb)', commodityHi: 'सेब', category: 'Phal (Fruits)', unit: 'Kg', qty: 25, qtyAvailable: 25, rate: 120, costRate: 95, lowStockThreshold: 8, updatedAt: ts },
        { id: 'stk-veg-6', commodity: 'Banana (Kela)', commodityHi: 'केला', category: 'Phal (Fruits)', unit: 'Dozen', qty: 40, qtyAvailable: 40, rate: 50, costRate: 36, lowStockThreshold: 10, updatedAt: ts }
      ];
    }
    if (businessType === 'kirana') {
      return [
        { id: 'stk-kir-1', commodity: 'Wheat Flour (Aata)', commodityHi: 'आटा', category: 'Atta & Chawal', unit: 'Kg', qty: 100, qtyAvailable: 100, rate: 40, costRate: 34, lowStockThreshold: 15, updatedAt: ts },
        { id: 'stk-kir-2', commodity: 'Basmati Rice (Chawal)', commodityHi: 'बासमती चावल', category: 'Atta & Chawal', unit: 'Kg', qty: 60, qtyAvailable: 60, rate: 85, costRate: 72, lowStockThreshold: 12, updatedAt: ts },
        { id: 'stk-kir-3', commodity: 'Toor Dal', commodityHi: 'तूर दाल', category: 'Dal & Masale', unit: 'Kg', qty: 40, qtyAvailable: 40, rate: 140, costRate: 125, lowStockThreshold: 10, updatedAt: ts },
        { id: 'stk-kir-4', commodity: 'Sugar (Cheeni)', commodityHi: 'चीनी', category: 'Dal & Masale', unit: 'Kg', qty: 50, qtyAvailable: 50, rate: 44, costRate: 39, lowStockThreshold: 10, updatedAt: ts },
        { id: 'stk-kir-5', commodity: 'Mustard Oil (Sarso Tel)', commodityHi: 'सरसों तेल', category: 'Oil & Packaged', unit: 'Liter', qty: 35, qtyAvailable: 35, rate: 150, costRate: 135, lowStockThreshold: 8, updatedAt: ts },
        { id: 'stk-kir-6', commodity: 'Tea Packet (Chai Patti)', commodityHi: 'चाय पत्ती', category: 'Oil & Packaged', unit: 'Packet', qty: 30, qtyAvailable: 30, rate: 50, costRate: 42, lowStockThreshold: 6, updatedAt: ts }
      ];
    }
    if (businessType === 'dairy') {
      return [
        { id: 'stk-dry-1', commodity: 'Buffalo Milk', commodityHi: 'भैंस का दूध', category: 'Fresh Milk', unit: 'Liter', qty: 120, qtyAvailable: 120, rate: 60, costRate: 52, lowStockThreshold: 25, updatedAt: ts },
        { id: 'stk-dry-2', commodity: 'Cow Milk', commodityHi: 'गाय का दूध', category: 'Fresh Milk', unit: 'Liter', qty: 100, qtyAvailable: 100, rate: 48, costRate: 42, lowStockThreshold: 20, updatedAt: ts },
        { id: 'stk-dry-3', commodity: 'Paneer', commodityHi: 'पनीर', category: 'Milk Products', unit: 'Kg', qty: 25, qtyAvailable: 25, rate: 340, costRate: 280, lowStockThreshold: 5, updatedAt: ts },
        { id: 'stk-dry-4', commodity: 'Desi Ghee', commodityHi: 'देसी घी', category: 'Milk Products', unit: 'Kg', qty: 20, qtyAvailable: 20, rate: 620, costRate: 550, lowStockThreshold: 4, updatedAt: ts },
        { id: 'stk-dry-5', commodity: 'Curd (Dahi)', commodityHi: 'दही', category: 'Milk Products', unit: 'Kg', qty: 40, qtyAvailable: 40, rate: 70, costRate: 55, lowStockThreshold: 8, updatedAt: ts }
      ];
    }
    return [
      { id: 'stk-mnd-1', commodity: 'Wheat (Gehu)', commodityHi: 'गेहूँ', category: 'Rabi Crops', unit: 'Quintal', qty: 100, qtyAvailable: 100, rate: 2450, costRate: 2300, lowStockThreshold: 15, updatedAt: ts },
      { id: 'stk-mnd-2', commodity: 'Mustard (Sarso)', commodityHi: 'सरसों', category: 'Rabi Crops', unit: 'Quintal', qty: 80, qtyAvailable: 80, rate: 5450, costRate: 5200, lowStockThreshold: 10, updatedAt: ts },
      { id: 'stk-mnd-3', commodity: 'Cotton (Kapas)', commodityHi: 'कपास', category: 'Kharif & Spices', unit: 'Quintal', qty: 50, qtyAvailable: 50, rate: 6800, costRate: 6500, lowStockThreshold: 8, updatedAt: ts },
      { id: 'stk-mnd-4', commodity: 'Pearl Millet (Bajra)', commodityHi: 'बाजरा', category: 'Kharif & Spices', unit: 'Quintal', qty: 70, qtyAvailable: 70, rate: 2350, costRate: 2200, lowStockThreshold: 10, updatedAt: ts },
      { id: 'stk-mnd-5', commodity: 'Cumin (Jeera)', commodityHi: 'जीरा', category: 'Kharif & Spices', unit: 'Quintal', qty: 30, qtyAvailable: 30, rate: 24000, costRate: 22800, lowStockThreshold: 5, updatedAt: ts }
    ];
  }

  function seedDefaultStockIfEmpty(accountIdOverride, businessTypeOverride) {
    const existing = getStock(accountIdOverride);
    if (Array.isArray(existing) && existing.length > 0) {
      return existing;
    }
    const biz = businessTypeOverride || resolveAccountBusinessType(accountIdOverride);
    const seeded = buildDemoStockForBusiness(biz);
    saveStock(seeded, accountIdOverride);
    return seeded;
  }

  function matchesStockItem(stockItem, billedItem) {
    if (!stockItem || !billedItem) return false;
    if (BoliMandi.Parser && typeof BoliMandi.Parser.matchesCommodity === 'function') {
      return BoliMandi.Parser.matchesCommodity(stockItem, billedItem);
    }
    const a = String(stockItem.commodity || '').trim().toLowerCase();
    const b = String(billedItem.commodity || '').trim().toLowerCase();
    return Boolean(a && b && a === b);
  }

  function buildDemoLedgerForBusiness(businessType, nowDate) {
    if (businessType === 'mandi') {
      return buildDefaultSeedEntries(nowDate);
    }
    const base = nowDate instanceof Date ? nowDate : new Date();
    const t1 = new Date(base.getTime() - 1000 * 60 * 95).toISOString();
    const t2 = new Date(base.getTime() - 1000 * 60 * 35).toISOString();

    if (businessType === 'vegetable') {
      return [
        {
          slipId: 'Bill #2',
          timestamp: t2,
          shift: 'Morning',
          tradeType: 'UDHAAR',
          partyName: 'Seema Devi',
          village: '',
          items: [
            { id: 'veg-2', commodity: 'Tomato (Tamatar)', commodityHi: 'टमाटर', qty: 3, grossQty: 3, tareKg: 0, unit: 'Kg', bags: null, fat: null, snf: null, clr: null, rate: 30, lineTotal: 90 },
            { id: 'veg-3', commodity: 'Potato (Aloo)', commodityHi: 'आलू', qty: 5, grossQty: 5, tareKg: 0, unit: 'Kg', bags: null, fat: null, snf: null, clr: null, rate: 20, lineTotal: 100 }
          ],
          subtotal: 190, deductions: 0, deductionNote: '', netTotal: 190,
          cashPaid: 100, cashOnlyPaid: 100, upiPaid: 0, balanceDue: 90, excessPaid: 0, settled: false, stockAdjusted: true,
          notes: ''
        },
        {
          slipId: 'Bill #1',
          timestamp: t1,
          shift: 'Morning',
          tradeType: 'SALE',
          partyName: 'Rahul',
          village: '',
          items: [
            { id: 'veg-1', commodity: 'Onion (Pyaz)', commodityHi: 'प्याज', qty: 4, grossQty: 4, tareKg: 0, unit: 'Kg', bags: null, fat: null, snf: null, clr: null, rate: 35, lineTotal: 140 }
          ],
          subtotal: 140, deductions: 0, deductionNote: '', netTotal: 140,
          cashPaid: 140, cashOnlyPaid: 140, upiPaid: 0, balanceDue: 0, excessPaid: 0, settled: true, stockAdjusted: true,
          notes: ''
        }
      ];
    }

    if (businessType === 'kirana') {
      return [
        {
          slipId: 'Bill #2',
          timestamp: t2,
          shift: 'Morning',
          tradeType: 'UDHAAR',
          partyName: 'Manoj',
          village: '',
          items: [
            { id: 'kir-2', commodity: 'Mustard Oil (Sarso Tel)', commodityHi: 'सरसों तेल', qty: 2, grossQty: 2, tareKg: 0, unit: 'Liter', bags: null, fat: null, snf: null, clr: null, rate: 150, lineTotal: 300 },
            { id: 'kir-3', commodity: 'Sugar (Cheeni)', commodityHi: 'चीनी', qty: 5, grossQty: 5, tareKg: 0, unit: 'Kg', bags: null, fat: null, snf: null, clr: null, rate: 44, lineTotal: 220 }
          ],
          subtotal: 520, deductions: 0, deductionNote: '', netTotal: 520,
          cashPaid: 200, cashOnlyPaid: 200, upiPaid: 0, balanceDue: 320, excessPaid: 0, settled: false, stockAdjusted: true,
          notes: ''
        },
        {
          slipId: 'Bill #1',
          timestamp: t1,
          shift: 'Morning',
          tradeType: 'SALE',
          partyName: 'Sunita Ji',
          village: '',
          items: [
            { id: 'kir-1', commodity: 'Wheat Flour (Aata)', commodityHi: 'आटा', qty: 5, grossQty: 5, tareKg: 0, unit: 'Kg', bags: null, fat: null, snf: null, clr: null, rate: 40, lineTotal: 200 }
          ],
          subtotal: 200, deductions: 0, deductionNote: '', netTotal: 200,
          cashPaid: 200, cashOnlyPaid: 200, upiPaid: 0, balanceDue: 0, excessPaid: 0, settled: true, stockAdjusted: true,
          notes: ''
        }
      ];
    }

    return [
      {
        slipId: 'Bill #2',
        timestamp: t2,
        shift: 'Morning',
        tradeType: 'SALE',
        partyName: 'Kamla Devi',
        village: '',
        items: [
          { id: 'dry-2', commodity: 'Paneer', commodityHi: 'पनीर', qty: 5, grossQty: 5, tareKg: 0, unit: 'Kg', bags: null, fat: null, snf: null, clr: null, rate: 360, lineTotal: 1800 }
        ],
        subtotal: 1800, deductions: 0, deductionNote: '', netTotal: 1800,
        cashPaid: 1800, cashOnlyPaid: 1800, upiPaid: 0, balanceDue: 0, excessPaid: 0, settled: true, stockAdjusted: true,
        notes: ''
      },
      {
        slipId: 'Bill #1',
        timestamp: t1,
        shift: 'Morning',
        tradeType: 'PURCHASE',
        partyName: 'Mahesh Bhai',
        village: '',
        items: [
          { id: 'dry-1', commodity: 'Buffalo Milk', commodityHi: 'भैंस का दूध', qty: 40, grossQty: 40, tareKg: 0, unit: 'Liter', bags: null, fat: 6.5, snf: 8.8, clr: null, rate: 58, lineTotal: 2320 }
        ],
        subtotal: 2320, deductions: 0, deductionNote: '', netTotal: 2320,
        cashPaid: 1000, cashOnlyPaid: 1000, upiPaid: 0, balanceDue: 1320, excessPaid: 0, settled: false, stockAdjusted: true,
        notes: ''
      }
    ];
  }

  function ensureDemoNamespaceSeeded(accountId, businessType) {
    const store = getStore();
    const keys = getNamespaceKeys(accountId);
    if (!store.getItem(keys.ledgerKey)) {
      const seed = buildDemoLedgerForBusiness(businessType, new Date());
      store.setItem(keys.ledgerKey, JSON.stringify(seed));
      if (!store.getItem(keys.seqKey)) {
        store.setItem(keys.seqKey, String(seed.length + 1));
      }
    }
    if (!store.getItem(keys.stockKey)) {
      const stk = buildDemoStockForBusiness(businessType);
      store.setItem(keys.stockKey, JSON.stringify(stk));
    }
  }

  // ---------------------------------------------------------------------------
  // Ledger Operations (Scoped to Active Account or Legacy Namespace)
  // ---------------------------------------------------------------------------

  function initSeed() {
    const store = getStore();
    const keys = getNamespaceKeys();
    const existing = store.getItem(keys.ledgerKey);
    if (!existing) {
      if (keys.accountId && keys.accountId.startsWith('demo-')) {
        const acct = getActiveAccount();
        ensureDemoNamespaceSeeded(keys.accountId, acct ? acct.businessType : 'mandi');
      } else if (!keys.accountId) {
        const seed = buildDefaultSeedEntries(new Date());
        store.setItem(keys.ledgerKey, JSON.stringify(seed));
        if (!store.getItem(keys.seqKey)) {
          store.setItem(keys.seqKey, String(seed.length + 1));
        }
      } else {
        store.setItem(keys.ledgerKey, JSON.stringify([]));
        if (!store.getItem(keys.seqKey)) {
          store.setItem(keys.seqKey, '1');
        }
      }
    }
  }

  function getLedger(accountIdOverride) {
    const store = getStore();
    const keys = getNamespaceKeys(accountIdOverride);
    if (!store.getItem(keys.ledgerKey)) {
      if (accountIdOverride !== undefined) {
        if (String(accountIdOverride).startsWith('demo-')) {
          const acct = ensureAccountsDir().find((a) => a.accountId === accountIdOverride);
          ensureDemoNamespaceSeeded(accountIdOverride, acct ? acct.businessType : 'mandi');
        } else {
          store.setItem(keys.ledgerKey, JSON.stringify([]));
        }
      } else {
        initSeed();
      }
    }
    try {
      const parsed = JSON.parse(store.getItem(keys.ledgerKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function getLedgerByDate(dateKey, accountIdOverride) {
    const targetKey = toLocalDateKey(dateKey || new Date());
    return getLedger(accountIdOverride).filter((e) => toLocalDateKey(e.timestamp) === targetKey);
  }

  function extractBillNumber(slipId) {
    const m = String(slipId || '').match(/(?:Bill\s*#|^#BM-\d{4}-|^#?)(\d+)$/i);
    return m ? Number(m[1]) : 0;
  }

  function peekNextSlipId(accountIdOverride, dateKeyOverride) {
    const targetDateKey = toLocalDateKey(dateKeyOverride || new Date());
    const entries = getLedger(accountIdOverride).filter(
      (e) => e.tradeType !== 'STOCK_ADD' && toLocalDateKey(e.timestamp) === targetDateKey
    );
    let maxNum = 0;
    for (const e of entries) {
      const n = extractBillNumber(e.slipId);
      if (n > maxNum) maxNum = n;
    }
    const nextSeq = Math.max(entries.length, maxNum) + 1;
    return `Bill #${nextSeq}`;
  }

  function advanceSlipSequence(_savedSlipId, accountIdOverride, dateKeyOverride) {
    const store = getStore();
    const keys = getNamespaceKeys(accountIdOverride);
    const nextSlipId = peekNextSlipId(accountIdOverride, dateKeyOverride);
    const nextNum = extractBillNumber(nextSlipId) || 1;
    store.setItem(keys.seqKey, String(nextNum));
    return nextSlipId;
  }

  function saveLedger(entries, accountIdOverride) {
    const keys = getNamespaceKeys(accountIdOverride);
    getStore().setItem(keys.ledgerKey, JSON.stringify(entries));
  }

  // ---------------------------------------------------------------------------
  // Party Matching
  // ---------------------------------------------------------------------------

  function normalizePartyKey(name) {
    if (BoliMandi.Parser && typeof BoliMandi.Parser.toPhoneticKey === 'function') {
      return BoliMandi.Parser.toPhoneticKey(name);
    }
    return String(name || '')
      .toLowerCase()
      .replace(/\b(?:ji|jee|bhai)\b/g, (m) => (m === 'jee' ? 'ji' : m))
      .replace(/[^a-z0-9\u0900-\u097f]/g, '');
  }

  function matchesParty(nameA, nameB) {
    const keyA = normalizePartyKey(nameA);
    const keyB = normalizePartyKey(nameB);
    if (!keyA || !keyB) return false;
    if (keyA === keyB) return true;
    const stripHonorific = (k) => k.replace(/(?:ji|bhai|kaka|seth|devi|singh|sinh|patel|sharma|verma|kumar)$/g, '');
    const coreA = stripHonorific(keyA);
    const coreB = stripHonorific(keyB);
    if (!coreA || !coreB) return false;
    return coreA === coreB || (coreA.length >= 4 && coreB.includes(coreA)) || (coreB.length >= 4 && coreA.includes(coreB));
  }

  // ---------------------------------------------------------------------------
  // Shop Stock / Inventory CRUD & Auto-Adjustment
  // ---------------------------------------------------------------------------

  function getWeightKgFactor(unit) {
    const u = String(unit || '').trim().toLowerCase();
    if (u === 'gram' || u === 'gm' || u === 'gms') return 0.001;
    if (u === 'kg' || u === 'kilo') return 1;
    if (u.startsWith('dhari')) return 5;
    if (u === 'mann') return 40;
    if (u === 'quintal' || u === 'qtl') return 100;
    if (u === 'ton' || u === 'tonne') return 1000;
    return null;
  }

  function convertQtyToStockUnit(qty, fromUnit, toUnit) {
    const q = Math.max(0, Number(qty) || 0);
    if (!fromUnit || !toUnit || String(fromUnit).toLowerCase() === String(toUnit).toLowerCase()) {
      return q;
    }
    const f1 = getWeightKgFactor(fromUnit);
    const f2 = getWeightKgFactor(toUnit);
    if (f1 !== null && f2 !== null) {
      return round3((q * f1) / f2);
    }
    return q;
  }

  function getStock(accountIdOverride) {
    const store = getStore();
    const keys = getNamespaceKeys(accountIdOverride);
    const raw = store.getItem(keys.stockKey);
    if (!raw) {
      if (keys.accountId && keys.accountId.startsWith('demo-')) {
        const acct = ensureAccountsDir().find((a) => a.accountId === keys.accountId);
        const seeded = buildDemoStockForBusiness(acct ? acct.businessType : 'mandi');
        store.setItem(keys.stockKey, JSON.stringify(seeded));
        return seeded;
      }
      store.setItem(keys.stockKey, JSON.stringify([]));
      return [];
    }
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function saveStock(items, accountIdOverride) {
    const keys = getNamespaceKeys(accountIdOverride);
    getStore().setItem(keys.stockKey, JSON.stringify(Array.isArray(items) ? items : []));
  }

  function upsertStockItem(itemInput, accountIdOverride) {
    const stock = getStock(accountIdOverride);
    const commodity = String(itemInput?.commodity || '').trim();
    if (!commodity) return stock;

    const biz = itemInput?.businessType || resolveAccountBusinessType(accountIdOverride);
    const category = resolveItemCategory(commodity, biz, itemInput?.category);
    const unit = String(itemInput?.unit || 'Kg').trim() || 'Kg';
    const qtyVal = Math.max(0, Number(itemInput?.qty) || 0);
    const rateVal = Number(itemInput?.rate);
    const costRateVal = Number(itemInput?.costRate);
    const threshold = itemInput?.lowStockThreshold !== undefined && itemInput?.lowStockThreshold !== ''
      ? Math.max(0, Number(itemInput.lowStockThreshold) || 0)
      : null;
    const mode = itemInput?.mode === 'SET' ? 'SET' : 'ADD';
    const nowIso = new Date().toISOString();

    const idx = stock.findIndex((s) => {
      if (itemInput.id && s.id === itemInput.id) return true;
      return matchesStockItem(s, { commodity, commodityHi: itemInput?.commodityHi });
    });

    if (idx !== -1) {
      const existing = stock[idx];
      const convertedQty = convertQtyToStockUnit(qtyVal, unit, existing.unit || unit);
      if (mode === 'SET') {
        existing.qty = round3(Math.max(0, convertedQty));
      } else {
        existing.qty = round3(Math.max(0, (Number(existing.qty) || 0) + convertedQty));
      }
      if (Number.isFinite(rateVal) && rateVal > 0) {
        existing.rate = round2(rateVal);
      }
      if (Number.isFinite(costRateVal) && costRateVal > 0) {
        existing.costRate = round2(costRateVal);
      }
      if (threshold !== null) {
        existing.lowStockThreshold = threshold;
      }
      if (!existing.category || itemInput?.category) {
        existing.category = category;
      }
      if (itemInput.commodityHi) existing.commodityHi = itemInput.commodityHi;
      if (itemInput.mode === 'SET' && itemInput.unit) {
        existing.unit = itemInput.unit;
        existing.qty = round3(Math.max(0, qtyVal));
      }
      existing.qtyAvailable = existing.qty;
      existing.updatedAt = nowIso;
    } else {
      const initialQty = round3(Math.max(0, qtyVal));
      stock.push({
        id: itemInput.id || 'stk-' + Math.random().toString(36).slice(2, 8),
        commodity,
        commodityHi: String(itemInput?.commodityHi || commodity),
        category,
        unit,
        qty: initialQty,
        qtyAvailable: initialQty,
        rate: Number.isFinite(rateVal) && rateVal > 0 ? round2(rateVal) : 0,
        costRate: Number.isFinite(costRateVal) && costRateVal > 0 ? round2(costRateVal) : 0,
        lowStockThreshold: threshold !== null ? threshold : (unit === 'Quintal' ? 5 : 10),
        updatedAt: nowIso
      });
    }

    saveStock(stock, accountIdOverride);
    return stock;
  }

  function applyStockUpdateBatch(items, businessType, accountIdOverride) {
    const biz = businessType || resolveAccountBusinessType(accountIdOverride);
    const list = Array.isArray(items) ? items : [];
    const applied = [];
    for (const it of list) {
      const name = String(it?.commodity || '').trim();
      const qty = Math.max(0, Number(it?.qty) || 0);
      if (!name || !(qty > 0)) continue;
      const category = resolveItemCategory(name, biz, it?.category);
      upsertStockItem(
        {
          commodity: name,
          commodityHi: it?.commodityHi || name,
          category,
          businessType: biz,
          unit: it?.unit || 'Kg',
          qty,
          rate: Number(it?.rate) > 0 ? Number(it.rate) : undefined,
          mode: 'ADD'
        },
        accountIdOverride
      );
      applied.push({ commodity: name, commodityHi: it?.commodityHi || name, category, qty, unit: it?.unit || 'Kg', rate: Number(it?.rate) || 0 });
    }
    return {
      updatedCount: applied.length,
      applied,
      stock: getStock(accountIdOverride)
    };
  }

  function deleteStockItem(itemId, accountIdOverride) {
    const stock = getStock(accountIdOverride).filter((s) => s.id !== itemId);
    saveStock(stock, accountIdOverride);
    return stock;
  }

  function adjustStockForEntry(entry, accountIdOverride) {
    if (!entry || entry.stockAdjusted || !Array.isArray(entry.items) || entry.items.length === 0) {
      return { adjusted: false, changes: [] };
    }
    const tradeType = entry.tradeType;
    if (!['SALE', 'UDHAAR', 'PURCHASE', 'STOCK_ADD'].includes(tradeType)) {
      return { adjusted: false, changes: [] };
    }

    const biz = entry.businessType || resolveAccountBusinessType(accountIdOverride);
    const stock = getStock(accountIdOverride);
    const isRestock = tradeType === 'PURCHASE' || tradeType === 'STOCK_ADD';
    const changes = [];
    const nowIso = new Date().toISOString();

    for (const item of entry.items) {
      const name = String(item?.commodity || '').trim();
      const qty = Math.max(0, Number(item?.qty) || 0);
      if (!name || !(qty > 0)) continue;

      const idx = stock.findIndex((s) => matchesStockItem(s, item));
      if (idx !== -1) {
        const existing = stock[idx];
        const delta = convertQtyToStockUnit(qty, item.unit || existing.unit, existing.unit || item.unit);
        const beforeQty = Number(existing.qty ?? existing.qtyAvailable ?? 0);
        if (isRestock) {
          existing.qty = round3(beforeQty + delta);
          if (tradeType === 'STOCK_ADD' && Number(item.rate) > 0) {
            existing.costRate = round2(Number(item.rate));
            existing.rate = round2(Number(item.rate));
          }
        } else {
          existing.qty = round3(Math.max(0, beforeQty - delta));
        }
        existing.qtyAvailable = existing.qty;
        if (!existing.category) {
          existing.category = resolveItemCategory(existing.commodity, biz, item.category);
        }
        existing.updatedAt = nowIso;
        changes.push({ commodity: existing.commodity, before: beforeQty, after: existing.qty, unit: existing.unit });
      } else if (isRestock) {
        const category = resolveItemCategory(name, biz, item.category);
        const initialQty = round3(qty);
        stock.push({
          id: 'stk-' + Math.random().toString(36).slice(2, 8),
          commodity: name,
          commodityHi: item.commodityHi || name,
          category,
          unit: item.unit || 'Kg',
          qty: initialQty,
          qtyAvailable: initialQty,
          rate: Number(item.rate) > 0 ? round2(Number(item.rate)) : 0,
          costRate: Number(item.rate) > 0 ? round2(Number(item.rate)) : 0,
          lowStockThreshold: item.unit === 'Quintal' ? 5 : 10,
          updatedAt: nowIso
        });
        changes.push({ commodity: name, before: 0, after: qty, unit: item.unit || 'Kg' });
      }
    }

    saveStock(stock, accountIdOverride);
    entry.stockAdjusted = true;
    return { adjusted: true, changes };
  }

  function getStockAlerts(accountIdOverride) {
    const stock = getStock(accountIdOverride);
    const outOfStockItems = stock.filter((s) => Number(s.qty) <= 0);
    const lowStockItems = stock.filter((s) => {
      const q = Number(s.qty) || 0;
      const th = Number(s.lowStockThreshold !== undefined ? s.lowStockThreshold : 10);
      return q > 0 && q <= th;
    });
    return { outOfStockItems, lowStockItems };
  }

  // ---------------------------------------------------------------------------
  // Ledger Save + Auto Stock Adjustment + Auto Settlement
  // ---------------------------------------------------------------------------

  function saveEntry(parchiState, accountIdOverride) {
    const ledger = getLedger(accountIdOverride);
    const record = JSON.parse(JSON.stringify(parchiState));
    if (!record.timestamp) record.timestamp = new Date().toISOString();
    const dateKey = toLocalDateKey(record.timestamp);
    if (!record.slipId || /^#BM-/i.test(String(record.slipId))) {
      record.slipId = peekNextSlipId(accountIdOverride, dateKey);
    }

    record.netTotal = Number(record.netTotal) || 0;
    record.cashPaid = Number(record.cashPaid) || 0;
    record.upiPaid = Number(record.upiPaid) || 0;
    record.cashOnlyPaid = Number(record.cashOnlyPaid !== undefined ? record.cashOnlyPaid : Math.max(0, record.cashPaid - record.upiPaid)) || 0;
    record.balanceDue = Number(record.balanceDue) || 0;
    record.settled = record.balanceDue <= 0;

    // Match by BOTH slipId and calendar date so "Bill #1" on Day 1 never collides with "Bill #1" on Day 2
    const existingIndex = ledger.findIndex(
      (item) => item.slipId === record.slipId && toLocalDateKey(item.timestamp) === dateKey
    );
    const isNew = existingIndex === -1;
    const prevEntry = !isNew ? ledger[existingIndex] : null;
    const alreadyAdjusted = Boolean((prevEntry && prevEntry.stockAdjusted) || record.stockAdjusted);

    let stockSummary = { adjusted: false, changes: [] };
    if (!alreadyAdjusted) {
      stockSummary = adjustStockForEntry(record, accountIdOverride);
    } else {
      record.stockAdjusted = true;
    }
    if (parchiState && typeof parchiState === 'object') {
      parchiState.stockAdjusted = record.stockAdjusted;
    }

    // Apply settlement payments FIFO against oldest open udhaar bills for the party
    let settledCount = 0;
    if (record.tradeType === 'SETTLEMENT' && record.cashPaid > 0 && record.partyName) {
      let remainingPay = record.cashPaid;
      for (let i = ledger.length - 1; i >= 0 && remainingPay > 0; i--) {
        const row = ledger[i];
        if (!row.settled && Number(row.balanceDue) > 0 && matchesParty(row.partyName, record.partyName)) {
          const pay = Math.min(remainingPay, Number(row.balanceDue));
          row.cashPaid = round2(Number(row.cashPaid) + pay);
          row.balanceDue = round2(Number(row.balanceDue) - pay);
          if (row.balanceDue <= 0) {
            row.balanceDue = 0;
            row.settled = true;
          }
          if (pay > 0) settledCount += 1;
          remainingPay = round2(remainingPay - pay);
        }
      }
      record.balanceDue = 0;
      record.settled = true;
    }

    if (isNew) {
      ledger.unshift(record);
    } else {
      ledger[existingIndex] = record;
    }

    saveLedger(ledger, accountIdOverride);
    const nextSlipId = isNew
      ? advanceSlipSequence(record.slipId, accountIdOverride, dateKey)
      : peekNextSlipId(accountIdOverride, dateKey);
    return { record, isNew, settledCount, nextSlipId, stockSummary };
  }

  function markEntrySettled(slipId, accountIdOverride, dateKeyOverride) {
    const ledger = getLedger(accountIdOverride);
    const targetDate = dateKeyOverride ? toLocalDateKey(dateKeyOverride) : null;
    const matchFn = (e) => e.slipId === slipId && (!targetDate || toLocalDateKey(e.timestamp) === targetDate);
    const entry = ledger.find((e) => matchFn(e) && !e.settled) || ledger.find(matchFn);
    if (!entry) return false;
    entry.cashPaid = round2(Number(entry.netTotal) || 0);
    entry.cashOnlyPaid = round2(Math.max(0, entry.cashPaid - (Number(entry.upiPaid) || 0)));
    entry.balanceDue = 0;
    entry.settled = true;
    saveLedger(ledger, accountIdOverride);
    return true;
  }

  function getPartyPendingUdhaar(partyName, accountIdOverride) {
    if (!partyName) return 0;
    return getLedger(accountIdOverride).reduce((sum, entry) => {
      if (!entry.settled && Number(entry.balanceDue) > 0 && matchesParty(entry.partyName, partyName)) {
        return round2(sum + Number(entry.balanceDue));
      }
      return sum;
    }, 0);
  }

  function getPartyBalanceDetails(partyName, accountIdOverride) {
    const entries = getLedger(accountIdOverride).filter((e) => matchesParty(e.partyName, partyName));
    let totalBusiness = 0;
    let totalPaid = 0;
    let pendingUdhaar = 0;
    let totalTrades = 0;
    const pendingEntries = [];

    for (const e of entries) {
      if (e.tradeType === 'SETTLEMENT' || e.tradeType === 'STOCK_ADD') continue;
      totalTrades += 1;
      totalBusiness += Number(e.netTotal) || 0;
      totalPaid += Number(e.cashPaid) || 0;
      if (!e.settled && Number(e.balanceDue) > 0) {
        pendingUdhaar += Number(e.balanceDue);
        pendingEntries.push(e);
      }
    }

    return {
      found: entries.length > 0,
      partyName: entries[0]?.partyName || partyName,
      totalBusiness: round2(totalBusiness),
      totalPaid: round2(totalPaid),
      pendingUdhaar: round2(pendingUdhaar),
      totalTrades,
      pendingCount: pendingEntries.length,
      pendingEntries,
      allEntries: entries
    };
  }

  function getPartySummaries(accountIdOverride) {
    const map = new Map();
    for (const entry of getLedger(accountIdOverride)) {
      if (entry.tradeType === 'STOCK_ADD') continue;
      const key = normalizePartyKey(entry.partyName) || 'unknown';
      if (!map.has(key)) {
        map.set(key, {
          partyName: entry.partyName || 'Walk-in Trader',
          village: entry.village || '',
          totalBusiness: 0,
          totalPaid: 0,
          pendingUdhaar: 0,
          txCount: 0,
          lastTx: entry.timestamp
        });
      }
      const p = map.get(key);
      p.txCount += 1;
      if (entry.tradeType !== 'SETTLEMENT') {
        p.totalBusiness = round2(p.totalBusiness + (Number(entry.netTotal) || 0));
        p.totalPaid = round2(p.totalPaid + (Number(entry.cashPaid) || 0));
      }
      if (!entry.settled && Number(entry.balanceDue) > 0) {
        p.pendingUdhaar = round2(p.pendingUdhaar + Number(entry.balanceDue));
      }
      if (entry.village && !p.village) p.village = entry.village;
    }
    return Array.from(map.values()).sort((a, b) => b.pendingUdhaar - a.pendingUdhaar);
  }

  function getKPIs(refDate, accountIdOverride) {
    const ledger = getLedger(accountIdOverride);
    const targetRef = refDate instanceof Date ? refDate : new Date();
    const todayKey = toLocalDateKey(targetRef);

    let todayVolume = 0;
    let weekVolume = 0;
    let totalUdhaar = 0;

    for (const e of ledger) {
      if (e.tradeType === 'STOCK_ADD') continue;
      const vol = e.tradeType === 'SETTLEMENT' ? 0 : (Number(e.netTotal) || 0);
      if (toLocalDateKey(e.timestamp) === todayKey) {
        todayVolume += vol;
      }
      if (isDateInSameWeek(e.timestamp, targetRef)) {
        weekVolume += vol;
      }
      if (!e.settled && Number(e.balanceDue) > 0) {
        totalUdhaar += Number(e.balanceDue);
      }
    }

    return {
      todayVolume: round2(todayVolume),
      weekVolume: round2(weekVolume),
      totalUdhaar: round2(totalUdhaar),
      totalEntries: ledger.length
    };
  }

  // ---------------------------------------------------------------------------
  // End-of-Day Closing Report (Din Bhar Ka Hisab / Galla)
  // ---------------------------------------------------------------------------

  function getEndOfDaySummary(dateKey, accountIdOverride) {
    const targetDateKey = toLocalDateKey(dateKey || new Date());
    const entries = getLedgerByDate(targetDateKey, accountIdOverride);

    let totalSales = 0;
    let totalPurchases = 0;
    let cashCollected = 0;
    let upiCollected = 0;
    let cashPaidOut = 0;
    let upiPaidOut = 0;
    let newUdhaarToday = 0;
    let udhaarRecoveredToday = 0;
    let salesBillCount = 0;
    let purchaseBillCount = 0;
    const itemMap = new Map();

    for (const e of entries) {
      const net = Number(e.netTotal) || 0;
      const upi = Math.max(0, Number(e.upiPaid) || 0);
      const totalPaid = Math.max(0, Number(e.cashPaid) || 0);
      const cashOnly = e.cashOnlyPaid !== undefined
        ? Math.max(0, Number(e.cashOnlyPaid) || 0)
        : Math.max(0, round2(totalPaid - upi));

      if (e.tradeType === 'SALE' || e.tradeType === 'UDHAAR') {
        totalSales += net;
        cashCollected += cashOnly;
        upiCollected += upi;
        salesBillCount += 1;
        if (!e.settled && Number(e.balanceDue) > 0) {
          newUdhaarToday += Number(e.balanceDue);
        }
        if (Array.isArray(e.items)) {
          for (const it of e.items) {
            const key = `${String(it.commodity || '').toLowerCase()}__${String(it.unit || 'Kg').toLowerCase()}`;
            if (!itemMap.has(key)) {
              itemMap.set(key, {
                commodity: it.commodity,
                commodityHi: it.commodityHi || it.commodity,
                unit: it.unit || 'Kg',
                qty: 0,
                totalAmount: 0
              });
            }
            const agg = itemMap.get(key);
            agg.qty = round3(agg.qty + (Number(it.qty) || 0));
            agg.totalAmount = round2(agg.totalAmount + (Number(it.lineTotal) || 0));
          }
        }
      } else if (e.tradeType === 'PURCHASE' || e.tradeType === 'STOCK_ADD') {
        totalPurchases += net;
        cashPaidOut += cashOnly;
        upiPaidOut += upi;
        purchaseBillCount += 1;
        if (e.tradeType === 'PURCHASE' && !e.settled && Number(e.balanceDue) > 0) {
          newUdhaarToday += Number(e.balanceDue);
        }
      } else if (e.tradeType === 'SETTLEMENT') {
        udhaarRecoveredToday += totalPaid;
        cashCollected += cashOnly;
        upiCollected += upi;
      }
    }

    const alerts = getStockAlerts(accountIdOverride);

    const billsOnDate = entries
      .filter((e) => e && e.tradeType !== 'STOCK_ADD' && e.tradeType !== 'SETTLEMENT')
      .slice()
      .sort((a, b) => {
        const numDiff = extractBillNumber(a.slipId) - extractBillNumber(b.slipId);
        if (numDiff !== 0) return numDiff;
        return String(a.timestamp || '').localeCompare(String(b.timestamp || ''));
      })
      .map((e) => {
        const totalAmount = round2(Number(e.netTotal) || 0);
        const udhaarAmount = !e.settled && Number(e.balanceDue) > 0 ? round2(Number(e.balanceDue)) : 0;
        const isUdhaar = udhaarAmount > 0;
        return {
          id: e.id,
          slipId: e.slipId || '',
          timestamp: e.timestamp,
          partyName: e.partyName || 'Customer',
          tradeType: e.tradeType || 'SALE',
          items: Array.isArray(e.items) ? e.items : [],
          totalAmount,
          udhaarAmount,
          paidAmount: round2(Number(e.cashPaid) || 0),
          category: isUdhaar ? 'UDHAAR' : 'PAID'
        };
      });

    let allBillsTotal = 0;
    let udhaarBillsCount = 0;
    let udhaarBillsTotal = 0;
    let paidBillsCount = 0;
    let paidBillsTotal = 0;

    for (const bill of billsOnDate) {
      allBillsTotal += bill.totalAmount;
      if (bill.category === 'UDHAAR') {
        udhaarBillsCount += 1;
        udhaarBillsTotal += bill.udhaarAmount > 0 ? bill.udhaarAmount : bill.totalAmount;
      } else {
        paidBillsCount += 1;
        paidBillsTotal += bill.totalAmount;
      }
    }

    return {
      dateKey: targetDateKey,
      totalBills: entries.length,
      salesBillCount,
      purchaseBillCount,
      allBillsCount: billsOnDate.length,
      allBillsTotal: round2(allBillsTotal),
      udhaarBillsCount,
      udhaarBillsTotal: round2(udhaarBillsTotal),
      paidBillsCount,
      paidBillsTotal: round2(paidBillsTotal),
      billsOnDate,
      totalSales: round2(totalSales),
      totalPurchases: round2(totalPurchases),
      cashCollected: round2(cashCollected),
      upiCollected: round2(upiCollected),
      cashPaidOut: round2(cashPaidOut),
      upiPaidOut: round2(upiPaidOut),
      netCashInDrawer: round2(cashCollected - cashPaidOut),
      totalDigitalReceived: round2(upiCollected),
      newUdhaarToday: round2(newUdhaarToday),
      udhaarRecoveredToday: round2(udhaarRecoveredToday),
      itemsSoldSummary: Array.from(itemMap.values()).sort((a, b) => b.totalAmount - a.totalAmount),
      outOfStockItems: alerts.outOfStockItems,
      lowStockItems: alerts.lowStockItems
    };
  }

  // ---------------------------------------------------------------------------
  // Rate Config + Exports + Backup/Restore JSON + Demo Reset
  // ---------------------------------------------------------------------------

  function loadRateConfig(accountIdOverride) {
    const keys = getNamespaceKeys(accountIdOverride);
    try {
      const raw = getStore().getItem(keys.rateCfgKey);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function saveRateConfig(cfg, accountIdOverride) {
    const keys = getNamespaceKeys(accountIdOverride);
    getStore().setItem(keys.rateCfgKey, JSON.stringify(cfg));
  }

  function csvCell(val) {
    let s = String(val === undefined || val === null ? '' : val);
    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    if (/[",\n\r']/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return `"${s.replace(/"/g, '""')}"`;
  }

  function exportCSV(accountIdOverride) {
    const rows = [
      ['Slip ID', 'Timestamp', 'Shift', 'Type', 'Party Name', 'Village', 'Items', 'Subtotal (INR)', 'Deductions (INR)', 'Net Total (INR)', 'Cash Paid (INR)', 'UPI Paid (INR)', 'Balance Due (INR)', 'Status'].map(csvCell)
    ];
    for (const e of getLedger(accountIdOverride)) {
      const itemStr = (e.items || [])
        .map((it) => `${it.bags ? it.bags + ' Bori ' : ''}${it.qty} ${it.unit} ${it.commodity} @ ₹${it.rate}`)
        .join(' | ') || e.notes || 'Settlement';
      rows.push([
        e.slipId,
        e.timestamp,
        e.shift || 'Morning',
        e.tradeType,
        e.partyName,
        e.village || '',
        itemStr,
        e.subtotal !== undefined ? e.subtotal : e.netTotal,
        e.deductions || 0,
        e.netTotal,
        e.cashPaid,
        e.upiPaid || 0,
        e.balanceDue,
        e.settled ? 'Settled' : 'Udhaar Pending'
      ].map(csvCell));
    }
    return rows.map((r) => r.join(',')).join('\n');
  }

  function exportAccountBackupJson(accountIdOverride) {
    const account = accountIdOverride
      ? ensureAccountsDir().find((a) => a.accountId === accountIdOverride) || null
      : getActiveAccount();
    const keys = getNamespaceKeys(accountIdOverride);
    const store = getStore();
    return JSON.stringify(
      {
        app: 'Boli-Mandi',
        version: '2.0',
        exportedAt: new Date().toISOString(),
        account,
        ledger: getLedger(accountIdOverride),
        stock: getStock(accountIdOverride),
        rateConfig: loadRateConfig(accountIdOverride),
        seq: Number(store.getItem(keys.seqKey) || 1)
      },
      null,
      2
    );
  }

  function importAccountBackupJson(jsonStr, accountIdOverride) {
    let payload;
    try {
      payload = JSON.parse(jsonStr);
    } catch (_err) {
      return { ok: false, error: 'Invalid backup JSON file.' };
    }
    if (!payload || !Array.isArray(payload.ledger) || !Array.isArray(payload.stock)) {
      return { ok: false, error: 'Backup JSON missing ledger or stock arrays.' };
    }
    const store = getStore();
    const keys = getNamespaceKeys(accountIdOverride);
    store.setItem(keys.ledgerKey, JSON.stringify(payload.ledger));
    store.setItem(keys.stockKey, JSON.stringify(payload.stock));
    if (payload.rateConfig) {
      store.setItem(keys.rateCfgKey, JSON.stringify(payload.rateConfig));
    }
    if (payload.seq) {
      store.setItem(keys.seqKey, String(payload.seq));
    }
    return { ok: true, billsCount: payload.ledger.length, stockCount: payload.stock.length };
  }

  function loginOrSignupWizardAccount(details) {
    const ownerName = String(details?.ownerName || '').trim();
    const shopName = String(details?.shopName || '').trim();
    const businessType = ['vegetable', 'kirana', 'dairy', 'mandi'].includes(details?.businessType)
      ? details.businessType
      : 'vegetable';
    const pin = String(details?.pin || '').trim();

    if (!pin || !/^\d{4}$/.test(pin)) {
      return { ok: false, error: 'Please provide a valid 4-digit PIN.' };
    }

    const accounts = ensureAccountsDir();
    const existing = accounts.find((a) => {
      if (a.isDemo) return false;
      const shopMatch = shopName && a.shopName.toLowerCase() === shopName.toLowerCase();
      const ownerMatch = ownerName && a.ownerName.toLowerCase() === ownerName.toLowerCase();
      return shopMatch || (!shopName && ownerMatch);
    });

    if (existing) {
      if (existing.pin && existing.pin !== pin) {
        return { ok: false, error: 'PIN galat hai, kripya sahi 4 digit PIN boliye.' };
      }
      getStore().setItem(ACTIVE_ACCOUNT_KEY, existing.accountId);
      seedDefaultStockIfEmpty(existing.accountId, existing.businessType);
      return {
        ok: true,
        mode: 'LOGIN',
        account: normalizeAccountEntry(existing)
      };
    }

    const res = signupAccount({ ownerName, shopName, businessType, pin });
    if (!res.ok) return res;
    seedDefaultStockIfEmpty(res.account.accountId, res.account.businessType);
    return { ok: true, mode: 'SIGNUP', account: res.account };
  }

  function resetDemoData(accountIdOverride) {
    const keys = getNamespaceKeys(accountIdOverride);
    const store = getStore();
    store.removeItem(keys.ledgerKey);
    store.removeItem(keys.seqKey);
    store.removeItem(keys.stockKey);

    if (keys.accountId && keys.accountId.startsWith('demo-')) {
      const acct = ensureAccountsDir().find((a) => a.accountId === keys.accountId);
      ensureDemoNamespaceSeeded(keys.accountId, acct ? acct.businessType : 'mandi');
    } else if (!keys.accountId) {
      initSeed();
    } else {
      store.setItem(keys.ledgerKey, JSON.stringify([]));
      store.setItem(keys.stockKey, JSON.stringify([]));
      store.setItem(keys.seqKey, '1');
    }
    return getLedger(accountIdOverride);
  }

  BoliMandi.Storage = {
    listAccounts,
    getActiveAccount,
    signupAccount,
    updateAccount,
    deleteAccount,
    loginAccount,
    verifyAndLoginAccountById,
    loginDemoAccount,
    loginOrSignupWizardAccount,
    logoutAccount,
    getLedger,
    getLedgerByDate,
    saveEntry,
    markEntrySettled,
    matchesParty,
    getPartyPendingUdhaar,
    getPartyBalanceDetails,
    getPartySummaries,
    getKPIs,
    peekNextSlipId,
    getStock,
    saveStock,
    upsertStockItem,
    applyStockUpdateBatch,
    buildDemoStockForBusiness,
    seedDefaultStockIfEmpty,
    matchesStockItem,
    deleteStockItem,
    adjustStockForEntry,
    getStockAlerts,
    getEndOfDaySummary,
    loadRateConfig,
    saveRateConfig,
    exportCSV,
    exportAccountBackupJson,
    importAccountBackupJson,
    resetDemoData,
    toLocalDateKey,
    getWeekStartMondayKey,
    getWeekEndSundayKey,
    isDateInSameWeek
  };
})(typeof window !== 'undefined' ? window : globalThis);
