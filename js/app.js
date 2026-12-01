/**
 * Boli-Mandi — Multi-Business Voice Billing, Category Stock Board & Digital Khata
 * 100% Vanilla ES6+ UI Controller with zero external dependencies.
 */
(function (root) {
  'use strict';

  const BoliMandi = (root.BoliMandi = root.BoliMandi || {});
  const Parser = BoliMandi.Parser;
  const Speech = BoliMandi.Speech;
  const Storage = BoliMandi.Storage;

  // Strict business-specific UI configuration (zero cross-business contamination)
  const BUSINESS_CONFIG = {
    vegetable: {
      id: 'vegetable',
      label: 'Vegetable & Fruit Vendor',
      icon: '🥬',
      customerPlaceholder: 'e.g. Seema Devi / Rahul',
      transcriptPlaceholder: 'e.g. Seema ne 2 kilo tamatar 30 ke rate aur 3 kilo aloo 20 ke rate liya',
      stockVoicePlaceholder: 'e.g. tomato 5 kg, potato 6 kg',
      stockNamePlaceholder: 'e.g. Tamatar / Aloo / Seb',
      stockSubtitle: 'Voice se sabzi/phal stock jodein (e.g. "tamatar 5 kilo rate 30, aloo 6 kilo rate 20") • Bill save hote hi stock apne aap ghatega',
      defaultUnit: 'Kg',
      defaultTradeType: 'SALE',
      showUdhaarByDefault: false,
      categories: ['Sabzi (Vegetables)', 'Phal (Fruits)', 'Hari Sabzi (Leafy)'],
      units: ['Kg', 'Gram', 'Dozen', 'Dhari (5 Kg)', 'Crate', 'Gaddi'],
      presets: [
        { tag: '1. Multi-Item Sabzi Bill', cls: 'tag-green', text: 'Seema ne 2 kilo tamatar 30 ke rate aur 3 kilo aloo 20 ke rate liya' },
        { tag: '2. Fruits & Udhaar', cls: 'tag-amber', text: 'Rahul ne 1 kilo seb 120 ke rate aur 1 kilo kela 50 ke rate liya, baad mein dega' },
        { tag: '3. Voice Stock Update', cls: 'tag-blue', text: 'stock update tamatar 5 kilo rate 30, aloo 6 kilo rate 20' },
        { tag: '4. End-of-Day Hisab', cls: 'tag-slate', text: 'Aaj ka hisab dikhao' }
      ],
      seedItems: ['Potato (Aloo)', 'Onion (Pyaz)', 'Tomato (Tamatar)', 'Okra (Bhindi)', 'Cauliflower (Gobhi)', 'Apple (Seb)', 'Banana (Kela)']
    },
    kirana: {
      id: 'kirana',
      label: 'Kirana & General Store',
      icon: '🏪',
      customerPlaceholder: 'e.g. Sunita Ji / Manoj',
      transcriptPlaceholder: 'e.g. Sunita ji ne 5 kilo aata 40 ke rate aur 2 packet chai 50 ke rate liya',
      stockVoicePlaceholder: 'e.g. aata 25 kilo rate 40, chawal 10 kilo rate 60',
      stockNamePlaceholder: 'e.g. Aata / Chawal / Toor Dal',
      stockSubtitle: 'Voice se kirana stock jodein (e.g. "aata 25 kilo rate 40, chai patti 10 packet rate 50") • Bill save hote hi stock apne aap ghatega',
      defaultUnit: 'Kg',
      defaultTradeType: 'SALE',
      showUdhaarByDefault: true,
      categories: ['Atta & Chawal', 'Dal & Masale', 'Oil & Packaged'],
      units: ['Kg', 'Gram', 'Packet', 'Piece', 'Box', 'Liter'],
      presets: [
        { tag: '1. Grocery Sale Bill', cls: 'tag-green', text: 'Sunita ji ne 5 kilo aata 40 ke rate aur 2 packet chai 50 ke rate liya' },
        { tag: '2. Kirana Udhaar Bill', cls: 'tag-amber', text: 'Manoj ne 2 kilo chawal 60 ke rate aur 1 kilo toor dal 140 ke rate liya, udhaar likho' },
        { tag: '3. Voice Stock Update', cls: 'tag-blue', text: 'stock update chini 20 kilo rate 45, sarso tel 10 liter rate 150' },
        { tag: '4. Voice Khata Lookup', cls: 'tag-slate', text: 'Manoj ka kitna udhaar baaki hai?' }
      ],
      seedItems: ['Wheat Flour (Aata)', 'Rice (Chawal)', 'Toor Dal', 'Sugar (Cheeni)', 'Mustard Oil (Sarso Tel)', 'Tea (Chai Patti)']
    },
    dairy: {
      id: 'dairy',
      label: 'Milk Dairy & Collection',
      icon: '🥛',
      customerPlaceholder: 'e.g. Mahesh Bhai / Kamla Devi',
      transcriptPlaceholder: 'e.g. Mahesh bhai se 25 liter bhains ka doodh fat 6.5 rate 58 liya',
      stockVoicePlaceholder: 'e.g. bhains ka doodh 40 liter rate 58, paneer 5 kilo rate 360',
      stockNamePlaceholder: 'e.g. Bhains ka Doodh / Paneer / Ghee',
      stockSubtitle: 'Voice se dairy stock jodein (e.g. "paneer 5 kilo rate 360, dahi 10 kilo rate 80") • Bill save hote hi stock update hoga',
      defaultUnit: 'Liter',
      defaultTradeType: 'PURCHASE',
      showUdhaarByDefault: true,
      categories: ['Fresh Milk', 'Milk Products'],
      units: ['Liter', 'Kg'],
      presets: [
        { tag: '1. Dairy Milk Collection', cls: 'tag-green', text: 'Mahesh bhai se 25 liter bhains ka doodh fat 6.5 rate 58 liya' },
        { tag: '2. FAT + SNF Auto-Rate', cls: 'tag-blue', text: 'Kamla Devi se 20 liter gay ka doodh fat 4.5 snf 8.5 liya, baaki udhaar' },
        { tag: '3. Voice Stock Update', cls: 'tag-amber', text: 'stock update paneer 5 kilo rate 360, dahi 10 kilo rate 80' },
        { tag: '4. Khata Lookup', cls: 'tag-slate', text: 'Mahesh bhai ka kitna udhaar baaki hai?' }
      ],
      seedItems: ['Buffalo Milk', 'Cow Milk', 'Paneer', 'Desi Ghee', 'Curd (Dahi)']
    },
    mandi: {
      id: 'mandi',
      label: 'Agricultural Mandi Agent',
      icon: '🌾',
      customerPlaceholder: 'e.g. Bhanwar Singh / Hukmaram',
      transcriptPlaceholder: 'e.g. Bhanwar Singh se 15 quintal sarso 5450 ke rate kharida',
      stockVoicePlaceholder: 'e.g. gehu 20 quintal rate 2450, sarso 10 quintal rate 5450',
      stockNamePlaceholder: 'e.g. Gehu / Sarso / Kapas',
      stockSubtitle: 'Voice se mandi stock jodein (e.g. "gehu 20 quintal rate 2450, jeera 5 quintal rate 24500") • Bill save hote hi stock update hoga',
      defaultUnit: 'Quintal',
      defaultTradeType: 'PURCHASE',
      showUdhaarByDefault: true,
      categories: ['Rabi Crops', 'Kharif & Spices'],
      units: ['Quintal', 'Bori', 'Kg', 'Nag'],
      presets: [
        { tag: '1. Mandi Crop Purchase', cls: 'tag-green', text: 'Bhanwar Singh se 15 quintal sarso 5450 ke rate kharida' },
        { tag: '2. Mandi Crop Udhaar', cls: 'tag-amber', text: 'Hukmaram ko 10 quintal gehu 2450 ke rate becha, baaki udhaar' },
        { tag: '3. Voice Stock Update', cls: 'tag-blue', text: 'stock update bajra 25 quintal rate 2350, gwar 10 quintal rate 5200' },
        { tag: '4. Voice Khata Lookup', cls: 'tag-slate', text: 'Bhanwar Singh ka kitna udhaar baaki hai?' }
      ],
      seedItems: ['Wheat (Gehu)', 'Mustard (Sarso)', 'Cotton (Kapas)', 'Pearl Millet (Bajra)', 'Cumin (Jeera)', 'Cluster Bean (Gwar)']
    }
  };

  BoliMandi.BUSINESS_CONFIG = BUSINESS_CONFIG;

  const el = {
    // Navbar & Account
    headerStatsPill: document.getElementById('headerStatsPill'),
    kpiTodayVol: document.getElementById('kpiTodayVol'),
    kpiWeekVol: document.getElementById('kpiWeekVol'),
    kpiTotalUdhaar: document.getElementById('kpiTotalUdhaar'),
    headerAccountBar: document.getElementById('headerAccountBar'),
    activeShopBadge: document.getElementById('activeShopBadge'),
    logoutBtn: document.getElementById('logoutBtn'),
    fileProtocolBanner: document.getElementById('fileProtocolBanner'),
    fileProtocolBannerText: document.getElementById('fileProtocolBannerText'),
    fileProtocolDismissBtn: document.getElementById('fileProtocolDismissBtn'),

    // Auth Screen & 4-Step Guided Voice Wizard
    authScreen: document.getElementById('authScreen'),
    authLangHiBtn: document.getElementById('authLangHiBtn'),
    authLangEnBtn: document.getElementById('authLangEnBtn'),
    authWizardSteps: document.getElementById('authWizardSteps'),
    authStepPill1: document.getElementById('authStepPill1'),
    authStepPill2: document.getElementById('authStepPill2'),
    authStepPill3: document.getElementById('authStepPill3'),
    authStepPill4: document.getElementById('authStepPill4'),
    authWizardProgressPill: document.getElementById('authWizardProgressPill'),
    authWizardQuestion: document.getElementById('authWizardQuestion'),
    authMicWrapper: document.getElementById('authMicWrapper'),
    authMicBtn: document.getElementById('authMicBtn'),
    authMicStatus: document.getElementById('authMicStatus'),
    authBizChoices: document.getElementById('authBizChoices'),
    authVoiceInput: document.getElementById('authVoiceInput'),
    authVoiceNextBtn: document.getElementById('authVoiceNextBtn'),
    authWizardResetBtn: document.getElementById('authWizardResetBtn'),
    authAlertBox: document.getElementById('authAlertBox'),
    authOwnerInput: document.getElementById('authOwnerInput'),
    authShopInput: document.getElementById('authShopInput'),
    authBusinessSelect: document.getElementById('authBusinessSelect'),
    authPinInput: document.getElementById('authPinInput'),
    authCreateBtn: document.getElementById('authCreateBtn'),
    authLoginBtn: document.getElementById('authLoginBtn'),
    demoVegBtn: document.getElementById('demoVegBtn'),
    demoKiranaBtn: document.getElementById('demoKiranaBtn'),
    demoDairyBtn: document.getElementById('demoDairyBtn'),
    demoMandiBtn: document.getElementById('demoMandiBtn'),
    savedAccountsList: document.getElementById('savedAccountsList'),

    // Workspace Shell & Tabs
    workspaceScreen: document.getElementById('workspaceScreen'),
    tabBtnBilling: document.getElementById('tabBtnBilling'),
    tabBtnStock: document.getElementById('tabBtnStock'),
    stockAlertCountBadge: document.getElementById('stockAlertCountBadge'),
    tabBtnKhata: document.getElementById('tabBtnKhata'),
    tabBtnEod: document.getElementById('tabBtnEod'),
    billingDateInput: document.getElementById('billingDateInput'),
    billingTodayBtn: document.getElementById('billingTodayBtn'),

    // Voice Command Center
    billingTabSection: document.getElementById('billingTabSection'),
    voicePanelCol: document.getElementById('voicePanelCol'),
    langHiBtn: document.getElementById('langHiBtn'),
    langEnBtn: document.getElementById('langEnBtn'),
    micWrapper: document.getElementById('micWrapper'),
    micBtn: document.getElementById('micBtn'),
    micStatusText: document.getElementById('micStatusText'),
    speechSupportAlert: document.getElementById('speechSupportAlert'),
    speechFeedbackAlert: document.getElementById('speechFeedbackAlert'),
    transcriptInput: document.getElementById('transcriptInput'),
    parseTranscriptBtn: document.getElementById('parseTranscriptBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    dairySettingsBox: document.getElementById('dairySettingsBox'),
    rateModeSelect: document.getElementById('rateModeSelect'),
    fatMultiplierInput: document.getElementById('fatMultiplierInput'),
    snfMultiplierInput: document.getElementById('snfMultiplierInput'),
    clrReadingInput: document.getElementById('clrReadingInput'),
    applyClrBtn: document.getElementById('applyClrBtn'),
    presetsTitle: document.getElementById('presetsTitle'),
    presetsContainer: document.getElementById('presetsContainer'),

    // Ultra-Clean Parchi Panel
    parchiPanelCol: document.getElementById('parchiPanelCol'),
    dobaraBoliyeBanner: document.getElementById('dobaraBoliyeBanner'),
    dobaraFieldBadge: document.getElementById('dobaraFieldBadge'),
    dobaraPromptText: document.getElementById('dobaraPromptText'),
    dobaraMicBtn: document.getElementById('dobaraMicBtn'),
    dobaraDismissBtn: document.getElementById('dobaraDismissBtn'),
    parchiPaper: document.getElementById('parchiPaper'),
    parchiStamp: document.getElementById('parchiStamp'),
    parchiTitle: document.getElementById('parchiTitle'),
    parchiSlipId: document.getElementById('parchiSlipId'),
    parchiDate: document.getElementById('parchiDate'),
    parchiTime: document.getElementById('parchiTime'),
    parchiTypeSelect: document.getElementById('parchiTypeSelect'),
    parchiModePill: document.getElementById('parchiModePill'),
    parchiPartyInput: document.getElementById('parchiPartyInput'),
    parchiLiveUdhaarTag: document.getElementById('parchiLiveUdhaarTag'),
    settlementConfirmBanner: document.getElementById('settlementConfirmBanner'),
    settlementSummaryText: document.getElementById('settlementSummaryText'),
    parchiItemsTableWrap: document.getElementById('parchiItemsTableWrap'),
    parchiItemsBody: document.getElementById('parchiItemsBody'),
    addRowBtn: document.getElementById('addRowBtn'),
    parchiDeductionBadge: document.getElementById('parchiDeductionBadge'),
    parchiColQty: document.getElementById('parchiColQty'),
    parchiColRate: document.getElementById('parchiColRate'),
    parchiNetTotal: document.getElementById('parchiNetTotal'),
    parchiUdhaarWrap: document.getElementById('parchiUdhaarWrap'),
    parchiUdhaarInput: document.getElementById('parchiUdhaarInput'),
    speakHindiBtn: document.getElementById('speakHindiBtn'),
    saveKhataBtn: document.getElementById('saveKhataBtn'),
    whatsappBtn: document.getElementById('whatsappBtn'),
    printParchiBtn: document.getElementById('printParchiBtn'),

    // Stock Section (Read-Only Category Board + Voice/Form Stock Updater)
    stockPanelSection: document.getElementById('stockPanelSection'),
    stockSectionSub: document.getElementById('stockSectionSub'),
    stockTotalItemsBadge: document.getElementById('stockTotalItemsBadge'),
    stockLowAlertBadge: document.getElementById('stockLowAlertBadge'),
    stockMicWrapper: document.getElementById('stockMicWrapper'),
    stockMicBtn: document.getElementById('stockMicBtn'),
    stockMicStatus: document.getElementById('stockMicStatus'),
    stockVoiceInput: document.getElementById('stockVoiceInput'),
    stockVoiceBtn: document.getElementById('stockVoiceBtn'),
    stkNameInput: document.getElementById('stkNameInput'),
    stkCategorySelect: document.getElementById('stkCategorySelect'),
    stkUnitSelect: document.getElementById('stkUnitSelect'),
    stkQtyInput: document.getElementById('stkQtyInput'),
    stkRateInput: document.getElementById('stkRateInput'),
    stkThresholdInput: document.getElementById('stkThresholdInput'),
    stkAddBtn: document.getElementById('stkAddBtn'),
    stockSearchInput: document.getElementById('stockSearchInput'),
    stockCategoryFilters: document.getElementById('stockCategoryFilters'),
    stockTableBody: document.getElementById('stockTableBody'),

    // Khata Ledger Section
    khataLedgerSection: document.getElementById('khataLedgerSection'),
    lookupBanner: document.getElementById('lookupBanner'),
    lookupTitle: document.getElementById('lookupTitle'),
    lookupMeta: document.getElementById('lookupMeta'),
    lookupAmount: document.getElementById('lookupAmount'),
    lookupClearBtn: document.getElementById('lookupClearBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),
    partyChipsWrap: document.getElementById('partyChipsWrap'),
    ledgerSearchInput: document.getElementById('ledgerSearchInput'),
    ledgerDateFilterBtn: document.getElementById('ledgerDateFilterBtn'),
    filterAllBtn: document.getElementById('filterAllBtn'),
    filterUdhaarBtn: document.getElementById('filterUdhaarBtn'),
    filterSettledBtn: document.getElementById('filterSettledBtn'),
    ledgerTableBody: document.getElementById('ledgerTableBody'),
    ledgerEmptyState: document.getElementById('ledgerEmptyState'),

    // EOD Section
    eodPanelSection: document.getElementById('eodPanelSection'),
    eodDateBadge: document.getElementById('eodDateBadge'),
    eodSpeakBtn: document.getElementById('eodSpeakBtn'),
    eodFilterAllCard: document.getElementById('eodFilterAllCard'),
    eodAllBillsTotal: document.getElementById('eodAllBillsTotal'),
    eodAllBillsCount: document.getElementById('eodAllBillsCount'),
    eodFilterUdhaarCard: document.getElementById('eodFilterUdhaarCard'),
    eodUdhaarBillsTotal: document.getElementById('eodUdhaarBillsTotal'),
    eodUdhaarBillsCount: document.getElementById('eodUdhaarBillsCount'),
    eodFilterPaidCard: document.getElementById('eodFilterPaidCard'),
    eodPaidBillsTotal: document.getElementById('eodPaidBillsTotal'),
    eodPaidBillsCount: document.getElementById('eodPaidBillsCount'),
    eodActiveFilterPill: document.getElementById('eodActiveFilterPill'),
    eodBillsTableBody: document.getElementById('eodBillsTableBody'),
    eodBillsEmptyState: document.getElementById('eodBillsEmptyState'),
    eodNetGallaVal: document.getElementById('eodNetGallaVal'),
    eodCashSplitSub: document.getElementById('eodCashSplitSub'),
    eodTotalSalesVal: document.getElementById('eodTotalSalesVal'),
    eodSalesCountSub: document.getElementById('eodSalesCountSub'),
    eodTotalPurchasesVal: document.getElementById('eodTotalPurchasesVal'),
    eodUdhaarSummaryVal: document.getElementById('eodUdhaarSummaryVal'),
    eodUdhaarSub: document.getElementById('eodUdhaarSub'),
    eodItemsSoldBody: document.getElementById('eodItemsSoldBody'),
    eodStockAlertsList: document.getElementById('eodStockAlertsList'),

    // Confirmation, Saved Shop PIN & Edit Modals
    savedShopPinModal: document.getElementById('savedShopPinModal'),
    savedPinModalCard: document.getElementById('savedPinModalCard'),
    savedPinModalTitle: document.getElementById('savedPinModalTitle'),
    savedPinModalCloseBtn: document.getElementById('savedPinModalCloseBtn'),
    savedPinShopIcon: document.getElementById('savedPinShopIcon'),
    savedPinShopName: document.getElementById('savedPinShopName'),
    savedPinOwnerName: document.getElementById('savedPinOwnerName'),
    savedPinDemoHint: document.getElementById('savedPinDemoHint'),
    savedPinInput: document.getElementById('savedPinInput'),
    savedPinMicBtn: document.getElementById('savedPinMicBtn'),
    savedPinMicStatus: document.getElementById('savedPinMicStatus'),
    savedPinErrorBox: document.getElementById('savedPinErrorBox'),
    savedPinCancelBtn: document.getElementById('savedPinCancelBtn'),
    savedPinSubmitBtn: document.getElementById('savedPinSubmitBtn'),
    editShopModal: document.getElementById('editShopModal'),
    editModalTitle: document.getElementById('editModalTitle'),
    editModalCloseBtn: document.getElementById('editModalCloseBtn'),
    editModalAlert: document.getElementById('editModalAlert'),
    editShopNameInput: document.getElementById('editShopNameInput'),
    editOwnerNameInput: document.getElementById('editOwnerNameInput'),
    editBusinessSelect: document.getElementById('editBusinessSelect'),
    editPinInput: document.getElementById('editPinInput'),
    editCancelBtn: document.getElementById('editCancelBtn'),
    editSaveBtn: document.getElementById('editSaveBtn'),
    deleteShopModal: document.getElementById('deleteShopModal'),
    deleteModalTitle: document.getElementById('deleteModalTitle'),
    deleteModalCloseBtn: document.getElementById('deleteModalCloseBtn'),
    deleteModalMessage: document.getElementById('deleteModalMessage'),
    deleteCancelBtn: document.getElementById('deleteCancelBtn'),
    deleteConfirmBtn: document.getElementById('deleteConfirmBtn'),
    logoutModal: document.getElementById('logoutModal'),
    logoutModalTitle: document.getElementById('logoutModalTitle'),
    logoutModalCloseBtn: document.getElementById('logoutModalCloseBtn'),
    logoutModalMessage: document.getElementById('logoutModalMessage'),
    logoutStayBtn: document.getElementById('logoutStayBtn'),
    logoutConfirmBtn: document.getElementById('logoutConfirmBtn'),

    toastContainer: document.getElementById('toastContainer')
  };

  const UI_LANG_STORAGE_KEY = 'boli_mandi_ui_lang';

  function normalizeUiLang(lang) {
    return /^en/i.test(String(lang || '')) ? 'en' : 'hi';
  }

  function getSavedUiLang() {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(UI_LANG_STORAGE_KEY);
        if (saved) return normalizeUiLang(saved);
      }
    } catch (_err) {
      // ignore storage errors
    }
    return 'hi';
  }

  function saveUiLang(lang) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(UI_LANG_STORAGE_KEY, normalizeUiLang(lang));
      }
    } catch (_err) {
      // ignore storage errors
    }
  }

  const initialUiLang = getSavedUiLang();

  const state = {
    activeAccount: null,
    activeTab: 'billing',
    selectedDateKey: Storage.toLocalDateKey(new Date()),
    uiLang: initialUiLang,
    billingVoiceLang: initialUiLang === 'en' ? 'en-IN' : 'hi-IN',
    authVoiceLang: initialUiLang === 'en' ? 'en-IN' : 'hi-IN',
    loginStep: 1,
    wizardActive: false,
    step3Attempts: 0,
    wizardData: {
      ownerName: '',
      shopName: '',
      businessType: 'vegetable',
      pin: ''
    },
    currentParchi: null,
    isViewingSavedBill: false,
    ledgerFilterStatus: 'ALL',
    ledgerDateOnly: false,
    ledgerPartyFilter: '',
    ledgerSearchQuery: '',
    stockSearchQuery: '',
    stockCategoryFilter: 'ALL',
    eodBillFilter: 'ALL',
    editingAccountId: null,
    pendingDeleteAccountId: null,
    pendingPinAccountId: null,
    logoutModalOpen: false,
    rateConfig: { ...Parser.DEFAULT_RATE_CONFIG },
    awaitingField: null,
    awaitingItemIndex: 0,
    dobaraPromptHi: '',
    lastClarificationKey: ''
  };

  let voiceMgr = null;
  let authVoiceMgr = null;
  let stockVoiceMgr = null;
  let pinVoiceMgr = null;
  let liveDebounceTimer = null;
  let liveClockTimer = null;

  // ---------------------------------------------------------------------------
  // Full Hindi <-> English UI Translation Dictionary & Engine
  // ---------------------------------------------------------------------------

  const TRANSLATIONS = {
    hi: {
      brand_title: '🌾 बोली-मंडी',
      brand_sub: 'स्मार्ट वॉयस पर्ची, स्टॉक और डिजिटल खाता',
      header_day_vol: 'आज की बिक्री',
      header_week_vol: 'इस हफ्ते',
      header_total_udhaar: 'कुल उधार',
      logout_btn: '🔄 दुकान बदलें / लॉगआउट',
      auth_kicker: '🎙️ वॉयस-फर्स्ट • 100% ऑफलाइन • बिना API Key',
      auth_hero_title: 'अपनी दुकान बोली-मंडी पर खोलें',
      auth_hero_lead: 'बोलकर बिल बनाएं, कैटेगरी स्टॉक बोर्ड और हर ग्राहक का डिजिटल खाता व दिन भर का हिसाब एक साथ संभालें।',
      hl_voice_title: '🗣️ 4-स्टेप वॉयस लॉगिन',
      hl_voice_sub: 'हिंदी में बोलकर आसान सेटअप',
      hl_stock_title: '📦 कैटेगरी स्टॉक बोर्ड',
      hl_stock_sub: 'बोलकर अपडेट और ऑटो-कटौती',
      hl_bill_title: '🧾 क्रमबद्ध बिल (Bill #1, #2)',
      hl_bill_sub: 'आसान पर्ची और उधार हिसाब',
      demo_title: '⚡ 1-क्लिक डेमो दुकानें खोलें',
      demo_sub: 'हर दुकान का अलग खाता, अलग कैटेगरी स्टॉक और अलग वॉयस इकाइयां चालू होंगी:',
      demo_veg_title: '🥬 सब्जी भंडार',
      demo_veg_sub: 'विकास सब्जी भंडार • टमाटर, आलू, प्याज, सेब',
      demo_kirana_title: '🏪 किराना स्टोर',
      demo_kirana_sub: 'शर्मा किराना स्टोर • आटा, चावल, दाल, चाय',
      demo_dairy_title: '🥛 मिल्क डेयरी',
      demo_dairy_sub: 'केसर दूध डेयरी • दूध FAT/SNF, पनीर, घी',
      demo_mandi_title: '🌾 अनाज मंडी',
      demo_mandi_sub: 'गोपाल कृषि मंडी • गेहूं, सरसों, कपास, जीरा',
      wizard_portal_title: '🔐 4-स्टेप वॉयस लॉगिन / साइन-अप',
      lang_hi_btn: 'Hindi (hi-IN)',
      lang_en_btn: 'English (en-IN)',
      step_pill_1: '1. नाम',
      step_pill_2: '2. दुकान',
      step_pill_3: '3. काम',
      step_pill_4: '4. पिन',
      mic_boliye: 'बोलिए',
      auth_mic_idle: 'बोलकर लॉगिन शुरू करने के लिए माइक दबाएं',
      biz_chip_veg: '🥬 सब्जी',
      biz_chip_kirana: '🏪 किराना',
      biz_chip_dairy: '🥛 डेयरी',
      biz_chip_mandi: '🌾 मंडी',
      wizard_answer_label: 'वर्तमान सवाल का जवाब (बोलें या लिखें)',
      wizard_answer_ph: 'यहां जवाब बोलें या लिखें...',
      wizard_next_btn: 'आगे →',
      auth_owner_label: '1. नाम',
      auth_owner_ph: 'आपका नाम',
      auth_shop_label: '2. दुकान का नाम',
      auth_shop_ph: 'दुकान का नाम',
      auth_biz_label: '3. काम',
      auth_pin_label: '4. पिन (PIN)',
      auth_pin_ph: '4 अंकों का पिन',
      biz_opt_veg: '🥬 सब्जी / फल विक्रेता',
      biz_opt_kirana: '🏪 किराना / जनरल स्टोर',
      biz_opt_dairy: '🥛 दूध डेयरी / कलेक्शन',
      biz_opt_mandi: '🌾 अनाज मंडी / आढ़ती',
      auth_create_btn: '✅ नई दुकान बनाएं और शुरू करें',
      auth_login_btn: '🔓 पुरानी दुकान खोलें',
      saved_shops_title: 'इस डिवाइस पर सेव दुकानें',
      open_btn: 'खोलें',
      tab_billing: '1. Voice Billing (पर्ची)',
      tab_stock: '2. Shop Stock (स्टॉक)',
      tab_khata: '3. Party Khata (खाता)',
      tab_eod: '4. End-of-Day Hisab (आज का हिसाब)',
      billing_date_label: '📅 बिल की तारीख:',
      today_btn: 'आज',
      voice_cmd_heading: '🎙️ वॉयस कमांड केंद्र',
      voice_cmd_sub: 'हिंदी या हिंग्लिश में सीधा बोलिए — बिल अपने आप बनेगा',
      mic_idle_status: 'बिल बोलने के लिए माइक दबाएं',
      mic_hint_text: 'ग्राहक व सामान बोलें • या कहें "stock update ..." या "आज का हिसाब दिखाओ"',
      transcript_label: 'बोला गया / संपादन योग्य टेक्स्ट',
      update_bill_btn: '🔄 बिल अपडेट करें',
      new_bill_btn: '✨ नया बिल',
      dairy_engine_title: '🥛 डेयरी रेट और CLR फॉर्मूला इंजन',
      dairy_rate_mode: 'रेट मोड',
      dairy_fat_label: '₹ प्रति Fat %',
      dairy_snf_label: '₹ प्रति SNF %',
      dairy_clr_label: 'तुरंत CLR रीडिंग',
      dairy_apply_clr: 'CLR लगाएं',
      presets_title: '⚡ त्वरित वॉयस उदाहरण',
      presets_sub: 'चलाने के लिए दबाएं',
      dobara_title: '🗣️ दोबारा बोलिए (अधूरी जानकारी):',
      dobara_mic_btn: '🎙️ जवाब बोलें',
      ignore_btn: 'छोड़ें',
      type_opt_sale: 'SALE (बिक्री)',
      type_opt_purchase: 'PURCHASE (खरीद)',
      type_opt_udhaar: 'UDHAAR (उधार)',
      type_opt_settlement: 'SETTLEMENT (उधार जमा)',
      parchi_customer_label: 'ग्राहक का नाम',
      settlement_banner_title: '✅ उधार जमा / वसूली पर्ची',
      parchi_col_item: 'सामान (Item)',
      parchi_col_qty: 'मात्रा + इकाई',
      parchi_col_rate: 'भाव (₹)',
      parchi_col_total: 'कुल (₹)',
      add_item_row_btn: '+ नया सामान जोड़ें',
      parchi_total_label: 'कुल राशि ₹',
      parchi_udhaar_label: 'उधार / बाकी राशि (₹)',
      parchi_footer_note: '🙏 धन्यवाद • बोली-मंडी द्वारा निर्मित डिजिटल पर्ची',
      read_bill_btn: '🔊 हिंदी में सुनें',
      save_bill_btn: '💾 बिल और स्टॉक सेव करें',
      whatsapp_btn: '📲 WhatsApp भेजें',
      print_bill_btn: '🖨️ प्रिंट पर्ची',
      stock_heading: '📦 कैटेगरी स्टॉक बोर्ड (स्टॉक बोर्ड)',
      stock_sub: 'बोलकर या फॉर्म से स्टॉक जोड़ें • बिल सेव होते ही स्टॉक अपने आप घटेगा',
      stock_voice_title: 'बोलकर स्टॉक जोड़ें / अपडेट करें',
      stock_voice_sub: 'माइक दबाएं और मात्रा व भाव के साथ सामान बोलें',
      stock_voice_btn: '⚡ स्टॉक अपडेट करें',
      stk_col_item: 'सामान का नाम',
      stk_col_category: 'कैटेगरी',
      stk_unit_label: 'इकाई',
      stk_add_qty_label: 'मात्रा जोड़ें',
      stk_rate_label: 'भाव ₹',
      stk_low_alert_label: 'कम अलर्ट <=',
      stk_add_btn: '+ स्टॉक जोड़ें',
      stock_search_ph: '🔍 स्टॉक सामान या कैटेगरी खोजें...',
      stk_col_qty: 'मौजूदा स्टॉक',
      stk_col_rate: 'भाव (₹)',
      stk_col_status: 'स्थिति',
      stock_items_suffix: 'सामान',
      stock_status_available: 'उपलब्ध (Available)',
      stock_status_low: 'कम (Low)',
      stock_status_finished: 'खत्म (Finished)',
      all_label: 'सभी',
      clear_filter_btn: 'फिल्टर हटाएं',
      khata_heading: '📒 पार्टी खाता और बही (Party Khata)',
      khata_sub: 'ग्राहक के अनुसार अलग खाता • नाम दबाकर फिल्टर करें या उधार जमा करें',
      export_csv_btn: '⬇️ CSV डाउनलोड',
      reset_account_btn: '↺ खाता डेटा रीसेट करें',
      ledger_search_ph: '🔍 ग्राहक, बिल नं., सामान खोजें...',
      ledger_date_filter_btn: '📅 केवल चुनी तारीख',
      filter_all_btn: 'सभी',
      filter_udhaar_btn: 'बाकी उधार',
      filter_settled_btn: 'जमा (Settled)',
      khata_col_bill: 'बिल नं. और समय',
      khata_col_customer: 'ग्राहक',
      khata_col_items: 'प्रकार और सामान',
      khata_col_total: 'कुल ₹',
      khata_col_paid: 'जमा',
      khata_col_udhaar: 'उधार / बाकी',
      khata_col_action: 'कार्रवाई',
      ledger_empty_state: 'इस फिल्टर में कोई बिल नहीं मिला। बोलकर नया बिल बनाएं!',
      all_customers_label: 'सभी ग्राहक',
      clear_label: 'साफ़',
      settled_label: 'चुकता',
      settle_btn: 'जमा करें',
      view_btn: 'देखें',
      eod_heading: '📊 दिन भर का हिसाब / गल्ला (End-of-Day Hisab)',
      eod_sub: 'आज के कुल बिल, उधार व पैड बिल श्रेणियां, गल्ला नकद, बिका सामान और स्टॉक अलर्ट',
      eod_speak_btn: '🔊 आज का हिसाब सुनाएं',
      eod_cat_all_label: 'कुल बिल (Total Bills)',
      eod_cat_udhaar_label: 'उधार बिल (Udhaar Bills)',
      eod_cat_paid_label: 'पैड बिल (Paid Bills)',
      eod_bills_table_title: '🧾 आज के सभी बिल (All Bills Done Today)',
      eod_bill_col_no: 'बिल नं.',
      eod_bill_col_time: 'समय',
      eod_bill_col_customer: 'ग्राहक का नाम',
      eod_bill_col_items: 'खरीदा गया सामान',
      eod_bill_col_cat: 'श्रेणी',
      eod_bill_col_total: 'कुल राशि (₹)',
      eod_bills_empty: 'चुनी हुई तारीख और श्रेणी में कोई बिल नहीं है।',
      eod_bills_word: 'बिल',
      eod_cat_all_pill: 'दिख रहे हैं: सभी बिल',
      eod_cat_udhaar_pill: 'दिख रहे हैं: केवल उधार बिल',
      eod_cat_paid_pill: 'दिख रहे हैं: केवल पैड बिल',
      eod_badge_udhaar: 'UDHAAR',
      eod_badge_paid: 'PAID',
      eod_kpi_galla: 'गल्ले में कुल नकद (Cash in Drawer)',
      eod_kpi_sales: 'कुल बिक्री (Total Sales)',
      eod_kpi_purchases: 'कुल खरीद (Total Purchases)',
      eod_kpi_purchases_sub: 'सप्लायर / माल खरीद',
      eod_kpi_udhaar: 'उधार गतिविधि (नया / वसूली)',
      eod_items_sold_title: '🛒 सामान के अनुसार बिक्री',
      eod_item_col: 'सामान',
      eod_qty_sold_col: 'बिकी मात्रा',
      eod_sales_val_col: 'बिक्री मूल्य',
      eod_stock_alerts_title: '⚠️ स्टॉक अलर्ट (कम / खत्म स्टॉक)',
      eod_all_stock_ok: '✅ सभी सामान पर्याप्त स्टॉक में उपलब्ध हैं!',
      footer_text: 'बोली-मंडी — स्मार्ट वॉयस बिलिंग, कैटेगरी स्टॉक और डिजिटल खाता • 100% ऑफलाइन',
      parchi_mode_sale: 'बिक्री बिल',
      parchi_mode_purchase: 'खरीद बिल',
      parchi_mode_udhaar: 'उधार बिल',
      parchi_mode_settlement: 'उधार जमा पर्ची',
      parchi_stamp_paid: 'पैड बिल',
      parchi_stamp_udhaar: 'उधार बाकी',
      parchi_stamp_settled: 'जमा पूर्ण',
      wizard_step_1_label: 'नाम',
      wizard_step_2_label: 'दुकान का नाम',
      wizard_step_3_label: 'काम चुनें',
      wizard_step_4_label: '4-अंक पिन',
      edit_btn: 'बदलें',
      delete_btn: 'हटाएं',
      edit_modal_title: '✏️ दुकान की जानकारी बदलें',
      edit_shop_name_label: 'दुकान का नाम',
      edit_owner_name_label: 'मालिक का नाम',
      edit_biz_label: 'काम का प्रकार',
      edit_pin_label: '4-अंकों का पिन (PIN)',
      cancel_btn: 'रद्द करें',
      save_changes_btn: '💾 बदलाव सेव करें',
      delete_modal_title: '⚠️ Delete Shop Warning (सावधानी)',
      delete_cancel_btn: 'रद्द करें (Cancel)',
      delete_confirm_btn: '🗑️ हाँ, हमेशा के लिए हटाएं (Yes, Permanently Delete)',
      logout_modal_title: 'Confirm Logout (लॉगआउट पुष्टि)',
      logout_stay_btn: 'रुकें (Stay Logged In)',
      logout_confirm_btn: '🔄 हाँ, लॉगआउट करें (Yes, Log Out)',
      saved_pin_modal_title: '🔐 4-अंकीय PIN दर्ज करें',
      saved_pin_demo_hint: 'डेमो PIN: 1234',
      saved_pin_input_label: '4-अंकों का PIN (टाइप करें या बोलें)',
      saved_pin_mic_btn: '🎙️ PIN बोलें',
      saved_pin_unlock_btn: '🔓 खोलें / लॉगिन',
      saved_pin_wrong_error: 'गलत PIN। कृपया दोबारा प्रयास करें।',
      step3_tap_or_speak: 'बोलकर या नीचे बटन दबाकर अपना काम चुनें',
      file_tip_banner: '💡 सुझाव: http://localhost:3000 (या HTTPS) पर खोलें ताकि ब्राउज़र माइक्रोफ़ोन अनुमति को हमेशा याद रखे।'
    },
    en: {
      brand_title: '🌾 Boli-Mandi',
      brand_sub: 'Smart Voice Billing, Stock & Digital Khata',
      header_day_vol: 'Selected Day Vol',
      header_week_vol: 'This Week',
      header_total_udhaar: 'Total Udhaar',
      logout_btn: '🔄 Switch / Logout',
      auth_kicker: '🎙️ Voice-First • 100% Offline • Zero API Keys',
      auth_hero_title: 'Open Your Shop on Boli-Mandi',
      auth_hero_lead: 'Create bills by voice, manage your Category Stock Board, track every customer Khata ledger, and view End-of-Day Summary in one place.',
      hl_voice_title: '🗣️ 4-Step Voice Login',
      hl_voice_sub: 'Guided Q&A shop setup',
      hl_stock_title: '📦 Category Stock Board',
      hl_stock_sub: 'Voice update & auto-deduct',
      hl_bill_title: '🧾 Clean Sequential Bills',
      hl_bill_sub: 'Bill #1, #2, #3 + Udhaar',
      demo_title: '⚡ 1-Click Instant Demo Businesses',
      demo_sub: 'Each shop gets an isolated Khata Ledger, Category Stock, and Business Voice Units:',
      demo_veg_title: '🥬 Vegetable Shop',
      demo_veg_sub: 'Vikas Sabzi Bhandar • Tomato, Potato, Onion, Apple',
      demo_kirana_title: '🏪 Kirana Store',
      demo_kirana_sub: 'Sharma Kirana Store • Aata, Rice, Dal, Tea',
      demo_dairy_title: '🥛 Milk Dairy',
      demo_dairy_sub: 'Kesar Dudh Dairy • Milk FAT/SNF, Paneer, Ghee',
      demo_mandi_title: '🌾 Grain Mandi',
      demo_mandi_sub: 'Gopal Krishi Mandi • Wheat, Mustard, Cotton, Cumin',
      wizard_portal_title: '🔐 4-Step Guided Voice Login / Sign-Up',
      lang_hi_btn: 'Hindi (hi-IN)',
      lang_en_btn: 'English (en-IN)',
      step_pill_1: '1. Name',
      step_pill_2: '2. Shop Name',
      step_pill_3: '3. Business Type',
      step_pill_4: '4. PIN',
      mic_boliye: 'SPEAK',
      auth_mic_idle: 'Tap Mic to Start Guided Voice Q&A',
      biz_chip_veg: '🥬 Sabzi',
      biz_chip_kirana: '🏪 Kirana',
      biz_chip_dairy: '🥛 Dairy',
      biz_chip_mandi: '🌾 Mandi',
      wizard_answer_label: 'Current Step Answer (Voice or Type)',
      wizard_answer_ph: 'Answer current question...',
      wizard_next_btn: 'Next →',
      auth_owner_label: '1. Name',
      auth_owner_ph: 'Your name',
      auth_shop_label: '2. Shop Name',
      auth_shop_ph: 'Your shop name',
      auth_biz_label: '3. Business Type',
      auth_pin_label: '4. PIN',
      auth_pin_ph: '4-digit PIN',
      biz_opt_veg: '🥬 Sabzi / Vegetable Vendor',
      biz_opt_kirana: '🏪 Kirana / General Store',
      biz_opt_dairy: '🥛 Milk Dairy / Collection',
      biz_opt_mandi: '🌾 Mandi Commission Agent',
      auth_create_btn: '✅ Create Shop & Enter',
      auth_login_btn: '🔓 Login Existing',
      saved_shops_title: 'Saved Shops on This Device',
      open_btn: 'Open',
      tab_billing: '1. Voice Billing',
      tab_stock: '2. Shop Stock',
      tab_khata: '3. Party Khata',
      tab_eod: '4. End-of-Day Summary',
      billing_date_label: '📅 Billing Date:',
      today_btn: 'Today',
      voice_cmd_heading: '🎙️ Voice Command Center',
      voice_cmd_sub: 'Speak naturally in English, Hindi, or Hinglish — bill auto-builds live',
      mic_idle_status: 'Tap Mic to Speak Trade',
      mic_hint_text: 'Say customer & items • Or say "stock update ..." or "Show summary"',
      transcript_label: 'Live Spoken / Editable Transcript',
      update_bill_btn: '🔄 Update Bill',
      new_bill_btn: '✨ New Bill',
      dairy_engine_title: '🥛 Dairy Rate & CLR Formula Engine',
      dairy_rate_mode: 'Rate Mode',
      dairy_fat_label: '₹ per Fat %',
      dairy_snf_label: '₹ per SNF %',
      dairy_clr_label: 'Quick CLR Reading',
      dairy_apply_clr: 'Apply CLR',
      presets_title: '⚡ Quick Voice Scenarios',
      presets_sub: 'Tap to simulate',
      dobara_title: '🗣️ Speak Again (Missing Detail):',
      dobara_mic_btn: '🎙️ Answer Missing',
      ignore_btn: 'Ignore',
      type_opt_sale: 'SALE',
      type_opt_purchase: 'PURCHASE',
      type_opt_udhaar: 'UDHAAR (Credit)',
      type_opt_settlement: 'SETTLEMENT (Recovery)',
      parchi_customer_label: 'Customer Name',
      settlement_banner_title: '✅ Udhaar Recovery Slip',
      parchi_col_item: 'Item Name',
      parchi_col_qty: 'Quantity + Unit',
      parchi_col_rate: 'Rate (₹)',
      parchi_col_total: 'Item Total (₹)',
      add_item_row_btn: '+ Add Item Row',
      parchi_total_label: 'Total ₹',
      parchi_udhaar_label: 'Udhaar / Balance Due (₹)',
      parchi_footer_note: '🙏 Thank You • Digital Bill generated by Boli-Mandi',
      read_bill_btn: '🔊 Read Aloud',
      save_bill_btn: '💾 Save Bill & Stock',
      whatsapp_btn: '📲 WhatsApp Share',
      print_bill_btn: '🖨️ Print Bill',
      stock_heading: '📦 Category Stock Board',
      stock_sub: 'Add stock by voice or form • Saving any bill auto-deducts sold quantity',
      stock_voice_title: 'Add / Update Stock by Voice',
      stock_voice_sub: 'Tap mic & speak items with quantity and optional rate',
      stock_voice_btn: '⚡ Update Stock',
      stk_col_item: 'Item Name',
      stk_col_category: 'Category',
      stk_unit_label: 'Unit',
      stk_add_qty_label: 'Add Qty',
      stk_rate_label: 'Rate ₹',
      stk_low_alert_label: 'Low Alert <=',
      stk_add_btn: '+ Add Stock',
      stock_search_ph: '🔍 Search stock item or category...',
      stk_col_qty: 'Current Stock',
      stk_col_rate: 'Rate (₹)',
      stk_col_status: 'Status',
      stock_items_suffix: 'Items',
      stock_status_available: 'Available',
      stock_status_low: 'Low',
      stock_status_finished: 'Finished',
      all_label: 'All',
      clear_filter_btn: 'Clear Filter',
      khata_heading: '📒 Party Khata & Persistent Ledger',
      khata_sub: 'Account-isolated digital register • Tap a customer to filter or 1-click Settle Udhaar',
      export_csv_btn: '⬇️ Export CSV',
      reset_account_btn: '↺ Reset Account Data',
      ledger_search_ph: '🔍 Search customer, bill #, item...',
      ledger_date_filter_btn: '📅 Selected Date Only',
      filter_all_btn: 'All',
      filter_udhaar_btn: 'Pending Udhaar',
      filter_settled_btn: 'Settled',
      khata_col_bill: 'Bill # & Time',
      khata_col_customer: 'Customer',
      khata_col_items: 'Type & Items',
      khata_col_total: 'Total ₹',
      khata_col_paid: 'Paid',
      khata_col_udhaar: 'Udhaar / Balance',
      khata_col_action: 'Action',
      ledger_empty_state: 'No transactions match the selected filter. Speak a trade or create a new bill!',
      all_customers_label: 'All Customers',
      clear_label: 'Clear',
      settled_label: 'Settled',
      settle_btn: 'Settle',
      view_btn: 'View',
      eod_heading: '📊 End-of-Day Summary',
      eod_sub: 'Today’s bills breakdown (All, Udhaar, Paid), cash in drawer, items sold & stock alerts',
      eod_speak_btn: '🔊 Read Summary Aloud',
      eod_cat_all_label: 'Total Bills',
      eod_cat_udhaar_label: 'Udhaar Bills',
      eod_cat_paid_label: 'Paid Bills',
      eod_bills_table_title: '🧾 All Bills Done Today',
      eod_bill_col_no: 'Bill No.',
      eod_bill_col_time: 'Time',
      eod_bill_col_customer: 'Customer Name',
      eod_bill_col_items: 'Items Purchased',
      eod_bill_col_cat: 'Category',
      eod_bill_col_total: 'Total Amount (₹)',
      eod_bills_empty: 'No bills found in this category for the selected date.',
      eod_bills_word: 'Bills',
      eod_cat_all_pill: 'Showing: All Bills',
      eod_cat_udhaar_pill: 'Showing: Udhaar Bills',
      eod_cat_paid_pill: 'Showing: Paid Bills',
      eod_badge_udhaar: 'UDHAAR',
      eod_badge_paid: 'PAID',
      eod_kpi_galla: 'Net Cash in Drawer',
      eod_kpi_sales: 'Total Sales',
      eod_kpi_purchases: 'Total Purchases',
      eod_kpi_purchases_sub: 'Supplier procurement',
      eod_kpi_udhaar: 'Udhaar Activity',
      eod_items_sold_title: '🛒 Item-Wise Sold Summary',
      eod_item_col: 'Item',
      eod_qty_sold_col: 'Qty Sold',
      eod_sales_val_col: 'Sales Value',
      eod_stock_alerts_title: '⚠️ Stock Alerts (Low / Finished)',
      eod_all_stock_ok: '✅ All stock items are Available!',
      footer_text: 'Boli-Mandi — Smart Voice Billing, Category Stock & Digital Khata • 100% Offline Local Storage',
      parchi_mode_sale: 'Sale Bill',
      parchi_mode_purchase: 'Purchase Bill',
      parchi_mode_udhaar: 'Udhaar Entry',
      parchi_mode_settlement: 'Payment Recovery',
      parchi_stamp_paid: 'PAID BILL',
      parchi_stamp_udhaar: 'UDHAAR DUE',
      parchi_stamp_settled: 'SETTLED',
      wizard_step_1_label: 'Name',
      wizard_step_2_label: 'Shop Name',
      wizard_step_3_label: 'Business Type',
      wizard_step_4_label: '4-Digit PIN',
      edit_btn: 'Edit',
      delete_btn: 'Delete',
      edit_modal_title: '✏️ Edit Shop Details',
      edit_shop_name_label: 'Shop Name',
      edit_owner_name_label: 'Owner Name',
      edit_biz_label: 'Business Type',
      edit_pin_label: '4-Digit PIN',
      cancel_btn: 'Cancel',
      save_changes_btn: '💾 Save Changes',
      delete_modal_title: '⚠️ Delete Shop Warning (सावधानी)',
      delete_cancel_btn: 'Cancel (रद्द करें)',
      delete_confirm_btn: '🗑️ Yes, Permanently Delete (हाँ, हटाएं)',
      logout_modal_title: 'Confirm Logout (लॉगआउट पुष्टि)',
      logout_stay_btn: 'Stay Logged In (रुकें)',
      logout_confirm_btn: '🔄 Yes, Log Out (लॉगआउट करें)',
      saved_pin_modal_title: '🔐 Enter 4-Digit PIN',
      saved_pin_demo_hint: 'Demo PIN: 1234',
      saved_pin_input_label: '4-Digit PIN (Type or Speak)',
      saved_pin_mic_btn: '🎙️ Speak PIN',
      saved_pin_unlock_btn: '🔓 Unlock / Login',
      saved_pin_wrong_error: 'Incorrect PIN. Please try again.',
      step3_tap_or_speak: 'Tap or speak your business type',
      file_tip_banner: 'Open http://localhost:3000 so Chrome saves microphone permission permanently.'
    }
  };

  function t(key) {
    const lang = state.uiLang === 'en' ? 'en' : 'hi';
    return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || key;
  }

  function applyTranslations() {
    if (typeof document === 'undefined') return;
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('[data-i18n]').forEach((node) => {
        const key = node.getAttribute('data-i18n');
        if (key) node.textContent = t(key);
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
        const key = node.getAttribute('data-i18n-placeholder');
        if (key) node.placeholder = t(key);
      });
    } else {
      // Fallback for minimal mock documents in tests (updates known element refs cleanly)
      const directMap = [
        [el.logoutBtn, 'logout_btn'],
        [el.authStepPill1, 'step_pill_1'],
        [el.authStepPill2, 'step_pill_2'],
        [el.authStepPill3, 'step_pill_3'],
        [el.authStepPill4, 'step_pill_4'],
        [el.authCreateBtn, 'auth_create_btn'],
        [el.authLoginBtn, 'auth_login_btn'],
        [el.tabBtnBilling, 'tab_billing'],
        [el.tabBtnKhata, 'tab_khata'],
        [el.tabBtnEod, 'tab_eod'],
        [el.eodSpeakBtn, 'eod_speak_btn'],
        [el.editModalTitle, 'edit_modal_title'],
        [el.editCancelBtn, 'cancel_btn'],
        [el.editSaveBtn, 'save_changes_btn'],
        [el.deleteModalTitle, 'delete_modal_title'],
        [el.deleteCancelBtn, 'delete_cancel_btn'],
        [el.deleteConfirmBtn, 'delete_confirm_btn'],
        [el.logoutModalTitle, 'logout_modal_title'],
        [el.logoutStayBtn, 'logout_stay_btn'],
        [el.logoutConfirmBtn, 'logout_confirm_btn'],
        [el.savedPinModalTitle, 'saved_pin_modal_title'],
        [el.savedPinDemoHint, 'saved_pin_demo_hint'],
        [el.savedPinMicBtn, 'saved_pin_mic_btn'],
        [el.savedPinCancelBtn, 'cancel_btn'],
        [el.savedPinSubmitBtn, 'saved_pin_unlock_btn']
      ];
      directMap.forEach(([node, key]) => {
        if (node) node.textContent = t(key);
      });
    }

    const isEn = state.uiLang === 'en';
    el.authLangHiBtn?.classList.toggle('active', !isEn);
    el.authLangEnBtn?.classList.toggle('active', isEn);
    el.langHiBtn?.classList.toggle('active', !isEn);
    el.langEnBtn?.classList.toggle('active', isEn);
  }

  function refreshOpenModalMessages() {
    if (state.pendingDeleteAccountId && el.deleteModalMessage) {
      const target = Storage.listAccounts().find((a) => a.accountId === state.pendingDeleteAccountId);
      if (target) {
        el.deleteModalMessage.textContent = state.uiLang === 'en'
          ? `Before editing or removing, please confirm: deleting ${target.shopName} will permanently erase all its saved bills, stock, and khata records on this device. This action cannot happen on one click.`
          : `सावधान: "${target.shopName}" को हटाने से इस डिवाइस पर सेव इसके सभी बिल, स्टॉक और खाता रिकॉर्ड हमेशा के लिए मिट जाएंगे। कृपया पुष्टि करें — एक क्लिक में दुकान नहीं हटाई जाती।`;
      }
    }
    if (state.logoutModalOpen && el.logoutModalMessage) {
      const shopLabel = state.activeAccount?.shopName || 'this shop';
      el.logoutModalMessage.textContent = state.uiLang === 'en'
        ? `Are you sure you want to log out of ${shopLabel}? All your bills, stock, and khata remain safely saved on this device.`
        : `क्या आप वाकई "${shopLabel}" से लॉगआउट करना चाहते हैं? आपके सभी बिल, स्टॉक और खाता इस डिवाइस पर पूरी तरह सुरक्षित रहेंगे।`;
    }
  }

  function setUiLanguage(lang) {
    const uiLang = normalizeUiLang(lang);
    const voiceLang = uiLang === 'en' ? 'en-IN' : 'hi-IN';
    state.uiLang = uiLang;
    state.authVoiceLang = voiceLang;
    state.billingVoiceLang = voiceLang;
    saveUiLang(uiLang);

    voiceMgr?.setLanguage(voiceLang);
    authVoiceMgr?.setLanguage(voiceLang);
    stockVoiceMgr?.setLanguage(voiceLang);
    pinVoiceMgr?.setLanguage(voiceLang);

    applyTranslations();
    refreshOpenModalMessages();
    updateAuthWizardUI();
    renderSavedAccounts();
    if (state.activeAccount) {
      applyBusinessProfile();
      renderParchi();
      refreshAllDataViews();
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities & Formatting
  // ---------------------------------------------------------------------------

  function escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(num) {
    const n = Number(num) || 0;
    try {
      return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    } catch (_err) {
      return '₹' + Math.round(n * 100) / 100;
    }
  }

  function formatBillDate(input) {
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
      const [y, m, d] = input.trim().split('-');
      return `${d}-${m}-${y}`;
    }
    const dt = input instanceof Date ? input : new Date(input || Date.now());
    if (Number.isNaN(dt.getTime())) return '--';
    const d = String(dt.getDate()).padStart(2, '0');
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const y = dt.getFullYear();
    return `${d}-${m}-${y}`;
  }

  function formatBillTime(input) {
    const dt = input instanceof Date ? input : new Date(input || Date.now());
    if (Number.isNaN(dt.getTime())) return '--';
    let h = dt.getHours();
    const min = String(dt.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${min} ${ampm}`;
  }

  function showToast(msg) {
    if (!el.toastContainer) return;
    const div = document.createElement('div');
    div.className = 'bm-toast';
    div.textContent = msg;
    el.toastContainer.appendChild(div);
    setTimeout(() => {
      if (div.parentNode) div.parentNode.removeChild(div);
    }, 3400);
  }

  function flashElement(node) {
    if (!node) return;
    node.classList.remove('bm-flash');
    void node.offsetWidth;
    node.classList.add('bm-flash');
  }

  function getActiveConfig() {
    const biz = state.activeAccount?.businessType || 'mandi';
    return BUSINESS_CONFIG[biz] || BUSINESS_CONFIG.mandi;
  }

  function getBillingNowDate() {
    const key = state.selectedDateKey || Storage.toLocalDateKey(new Date());
    const parts = key.split('-').map(Number);
    const now = new Date();
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      return new Date(parts[0], parts[1] - 1, parts[2], now.getHours(), now.getMinutes(), now.getSeconds(), 0);
    }
    return now;
  }

  function clearDobaraState() {
    state.awaitingField = null;
    state.awaitingItemIndex = 0;
    state.dobaraPromptHi = '';
    if (el.dobaraBoliyeBanner) el.dobaraBoliyeBanner.classList.add('d-none');
  }

  function resetActiveSlip() {
    clearDobaraState();
    if (typeof Speech.clearAccumulatedTranscript === 'function') {
      Speech.clearAccumulatedTranscript();
    }
    const cfg = getActiveConfig();
    const nowD = getBillingNowDate();
    const blank = Parser.createEmptyState(nowD);
    blank.slipId = Storage.peekNextSlipId(undefined, state.selectedDateKey);
    blank.businessType = cfg.id;
    blank.tradeType = cfg.defaultTradeType || 'SALE';
    state.currentParchi = blank;
    state.isViewingSavedBill = false;
    if (el.transcriptInput) el.transcriptInput.value = '';
    renderParchi();
  }

  // ---------------------------------------------------------------------------
  // 4-Step Sequential Voice Login & Sign-Up Wizard
  // ---------------------------------------------------------------------------

  const WIZARD_STEP_HINTS = {
    1: { label: 'Owner Name', prompt: 'Apna naam boliye', enPrompt: 'Speak your name', placeholder: 'e.g. Mera naam Vikas hai' },
    2: { label: 'Shop Name', prompt: 'Apni dukaan ka naam boliye', enPrompt: 'Speak your shop name', placeholder: 'e.g. Meri dukaan ka naam Vikas Sabzi Bhandar hai' },
    3: { label: 'Business Type', prompt: 'Kaam chuniye: Sabzi, Kirana, Dairy, ya Mandi', enPrompt: 'Choose business: Vegetable, Kirana, Dairy, or Mandi', placeholder: 'Say Sabzi, Kirana, Dairy, or Mandi' },
    4: { label: '4-Digit PIN', prompt: '4 digit PIN boliye', enPrompt: 'Speak your 4 digit PIN', placeholder: 'e.g. 1234' }
  };

  function getActiveWizardPromptText(step) {
    const info = WIZARD_STEP_HINTS[step] || WIZARD_STEP_HINTS[1];
    return state.uiLang === 'en' ? (info.enPrompt || info.prompt) : info.prompt;
  }

  function updateAuthWizardUI() {
    const step = state.loginStep || 1;
    const info = WIZARD_STEP_HINTS[step] || WIZARD_STEP_HINTS[1];
    const stepLabel = t(`wizard_step_${step}_label`) || info.label;
    const pills = [el.authStepPill1, el.authStepPill2, el.authStepPill3, el.authStepPill4];
    const filled = [
      Boolean(state.wizardData.ownerName || el.authOwnerInput?.value.trim()),
      Boolean(state.wizardData.shopName || el.authShopInput?.value.trim()),
      step > 3 || Boolean(state.wizardData.businessTypeSelected),
      Boolean(state.wizardData.pin || (el.authPinInput?.value || '').length === 4)
    ];

    pills.forEach((pill, idx) => {
      if (!pill) return;
      const sNum = idx + 1;
      pill.classList.toggle('is-active', sNum === step);
      pill.classList.toggle('is-done', sNum !== step && filled[idx]);
    });

    if (el.authWizardProgressPill) {
      el.authWizardProgressPill.textContent = state.uiLang === 'en'
        ? `Step ${step} of 4 • ${stepLabel}`
        : `स्टेप ${step} / 4 • ${stepLabel}`;
    }
    if (el.authWizardQuestion) {
      el.authWizardQuestion.textContent = `“${getActiveWizardPromptText(step)}”`;
    }
    if (el.authVoiceInput) {
      el.authVoiceInput.placeholder = info.placeholder;
    }
    if (el.authBizChoices) {
      el.authBizChoices.classList.toggle('d-none', step !== 3);
      el.authBizChoices.classList.toggle('is-highlighted', step === 3 && state.step3Attempts >= 2);
    }
  }

  function resetAuthWizard(speakFirstQuestion) {
    state.loginStep = 1;
    state.step3Attempts = 0;
    state.wizardActive = Boolean(speakFirstQuestion);
    state.wizardData = { ownerName: '', shopName: '', businessType: 'vegetable', businessTypeSelected: false, pin: '' };
    if (el.authOwnerInput) el.authOwnerInput.value = '';
    if (el.authShopInput) el.authShopInput.value = '';
    if (el.authBusinessSelect) el.authBusinessSelect.value = 'vegetable';
    if (el.authPinInput) el.authPinInput.value = '';
    if (el.authVoiceInput) el.authVoiceInput.value = '';
    if (el.authAlertBox) el.authAlertBox.classList.add('d-none');
    el.authBizChoices?.classList.remove('is-highlighted');
    updateAuthWizardUI();
    if (speakFirstQuestion && Speech.speakAuthWizardStep) {
      Speech.speakAuthWizardStep(1, authVoiceMgr, { lang: state.authVoiceLang });
    }
  }

  function handleAuthWizardStepAnswer(transcript, alternatives) {
    const clean = String(transcript || '').trim();
    const altList = Array.isArray(alternatives) ? alternatives : [];
    const candidates = [clean, ...altList]
      .map((s) => String(s || '').trim())
      .filter((s, idx, arr) => s && !isAuthPromptEcho(s) && arr.indexOf(s) === idx);
    if (!candidates.length) return { ok: false };

    const step = state.loginStep || 1;
    let parsed = Parser.parseAuthWizardStep(step, candidates[0]);
    if (!parsed.ok && candidates.length > 1) {
      for (let i = 1; i < candidates.length; i++) {
        const tryParsed = Parser.parseAuthWizardStep(step, candidates[i]);
        if (tryParsed.ok) {
          parsed = tryParsed;
          break;
        }
      }
    }

    if (!parsed.ok) {
      if (step === 3) {
        state.step3Attempts = (state.step3Attempts || 0) + 1;
        if (state.step3Attempts >= 2) {
          el.authBizChoices?.classList.remove('d-none');
          el.authBizChoices?.classList.add('is-highlighted');
          if (el.authAlertBox) {
            el.authAlertBox.classList.remove('d-none');
            el.authAlertBox.textContent = `⚠️ ${t('step3_tap_or_speak')}`;
          }
          // Stop repeating audio prompt after 2 failed voice attempts to avoid infinite loop
          return { ok: false, stoppedLoop: true };
        }
      }
      if (el.authAlertBox) {
        el.authAlertBox.classList.remove('d-none');
        el.authAlertBox.textContent = `⚠️ Step ${step}: ${getActiveWizardPromptText(step)}`;
      }
      if (state.wizardActive && Speech.speakAuthWizardStep) {
        Speech.speakAuthWizardStep(step, authVoiceMgr, {
          lang: state.authVoiceLang,
          onEnd: () => {
            if (state.wizardActive && authVoiceMgr && !authVoiceMgr.listening) {
              authVoiceMgr.start();
            }
          }
        });
      }
      return { ok: false };
    }

    if (el.authAlertBox) el.authAlertBox.classList.add('d-none');

    if (step === 1) {
      state.wizardData.ownerName = parsed.value;
      if (el.authOwnerInput) {
        el.authOwnerInput.value = parsed.value;
        flashElement(el.authOwnerInput);
      }
    } else if (step === 2) {
      state.wizardData.shopName = parsed.value;
      if (el.authShopInput) {
        el.authShopInput.value = parsed.value;
        flashElement(el.authShopInput);
      }
    } else if (step === 3) {
      state.step3Attempts = 0;
      el.authBizChoices?.classList.remove('is-highlighted');
      state.wizardData.businessType = parsed.value;
      state.wizardData.businessTypeSelected = true;
      if (el.authBusinessSelect) {
        el.authBusinessSelect.value = parsed.value;
        flashElement(el.authBusinessSelect);
      }
    } else if (step === 4) {
      state.wizardData.pin = parsed.value;
      if (el.authPinInput) {
        el.authPinInput.value = parsed.value;
        flashElement(el.authPinInput);
      }
    }

    if (el.authVoiceInput) el.authVoiceInput.value = '';
    Speech.clearAccumulatedTranscript?.();

    if (step < 4) {
      state.loginStep = step + 1;
      if (state.loginStep === 3) {
        state.step3Attempts = 0;
      }
      updateAuthWizardUI();
      if (state.wizardActive && Speech.speakAuthWizardStep) {
        Speech.speakAuthWizardStep(state.loginStep, authVoiceMgr, {
          lang: state.authVoiceLang,
          onEnd: () => {
            if (state.wizardActive && authVoiceMgr && !authVoiceMgr.listening) {
              authVoiceMgr.start();
            }
          }
        });
      }
      return { ok: true, completed: false, nextStep: state.loginStep };
    }

    // Step 4 complete -> save shop and automatically log user into the workspace
    const payload = {
      ownerName: state.wizardData.ownerName || el.authOwnerInput?.value || '',
      shopName: state.wizardData.shopName || el.authShopInput?.value || '',
      businessType: state.wizardData.businessType || el.authBusinessSelect?.value || 'vegetable',
      pin: parsed.value
    };
    const res = Storage.loginOrSignupWizardAccount(payload);
    if (res.ok) {
      state.wizardActive = false;
      if (authVoiceMgr && authVoiceMgr.listening) authVoiceMgr.stop();
      renderSavedAccounts();
      enterAccountWorkspace(res.account);
      return { ok: true, completed: true, account: res.account };
    }

    if (el.authAlertBox) {
      el.authAlertBox.classList.remove('d-none');
      el.authAlertBox.textContent = `⚠️ ${res.error}`;
    }
    if (state.wizardActive && Speech.speakAndListen) {
      Speech.speakAndListen(res.error || '4 digit PIN boliye', state.authVoiceLang, () => {
        Speech.clearAccumulatedTranscript?.();
        if (state.wizardActive && authVoiceMgr && !authVoiceMgr.listening) {
          authVoiceMgr.start();
        }
      });
    }
    return { ok: false };
  }

  function renderSavedAccounts() {
    if (!el.savedAccountsList) return;
    const accounts = Storage.listAccounts();
    el.savedAccountsList.innerHTML = accounts
      .map((acct) => {
        const cfg = BUSINESS_CONFIG[acct.businessType] || BUSINESS_CONFIG.mandi;
        const acctId = acct.accountId || acct.id;
        return `
          <div class="bm-saved-shop-card" data-shop-card="${escapeHtml(acctId)}">
            <div class="bm-saved-shop-meta">
              <strong style="font-size:0.86rem;">${escapeHtml(cfg.icon)} ${escapeHtml(acct.shopName)}</strong>
              <div style="font-size:0.74rem; color:var(--bm-muted);">${escapeHtml(acct.ownerName)} • ${escapeHtml(cfg.label)}</div>
            </div>
            <div class="bm-saved-shop-actions">
              <button type="button" class="bm-btn bm-btn-sm btn-outline-green quick-acct-btn" data-account-id="${escapeHtml(acctId)}">${escapeHtml(t('open_btn'))}</button>
              <button type="button" class="bm-btn bm-btn-sm btn-outline-muted edit-acct-btn" data-account-id="${escapeHtml(acctId)}">${escapeHtml(t('edit_btn'))}</button>
              <button type="button" class="bm-btn bm-btn-sm btn-outline-danger delete-acct-btn" data-account-id="${escapeHtml(acctId)}">${escapeHtml(t('delete_btn'))}</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  const DEMO_DEFAULT_SHOP_IDS = new Set(['demo-veg', 'demo-kirana', 'demo-dairy', 'demo-mandi']);

  function openSavedShopPinModal(accountId) {
    const acct = Storage.listAccounts().find((a) => a.accountId === accountId || a.id === accountId);
    if (!acct) return false;
    state.pendingPinAccountId = acct.accountId;
    const cfg = BUSINESS_CONFIG[acct.businessType] || BUSINESS_CONFIG.mandi;
    if (el.savedPinShopIcon) el.savedPinShopIcon.textContent = cfg.icon || '🏪';
    if (el.savedPinShopName) el.savedPinShopName.textContent = acct.shopName || '';
    if (el.savedPinOwnerName) el.savedPinOwnerName.textContent = `${acct.ownerName || ''} • ${cfg.label}`;

    const isDefaultDemo = Boolean(acct.isDemo && DEMO_DEFAULT_SHOP_IDS.has(acct.accountId));
    if (el.savedPinDemoHint) {
      el.savedPinDemoHint.textContent = t('saved_pin_demo_hint');
      el.savedPinDemoHint.classList.toggle('d-none', !isDefaultDemo);
    }

    if (el.savedPinInput) el.savedPinInput.value = '';
    if (el.savedPinErrorBox) {
      el.savedPinErrorBox.textContent = '';
      el.savedPinErrorBox.classList.add('d-none');
    }
    if (el.savedPinMicStatus) el.savedPinMicStatus.classList.add('d-none');
    el.savedPinModalCard?.classList.remove('is-shaking');
    el.savedShopPinModal?.classList.remove('d-none');
    el.savedPinInput?.focus();
    return true;
  }

  function closeSavedShopPinModal() {
    if (pinVoiceMgr && pinVoiceMgr.listening) {
      pinVoiceMgr.stop();
    }
    state.pendingPinAccountId = null;
    if (el.savedPinInput) el.savedPinInput.value = '';
    if (el.savedPinErrorBox) el.savedPinErrorBox.classList.add('d-none');
    if (el.savedPinMicStatus) el.savedPinMicStatus.classList.add('d-none');
    el.savedPinModalCard?.classList.remove('is-shaking');
    el.savedShopPinModal?.classList.add('d-none');
  }

  function submitSavedShopPin() {
    if (!state.pendingPinAccountId) return { ok: false, error: 'Shop account not found.' };
    const enteredPin = String(el.savedPinInput?.value || '').replace(/\D/g, '').slice(0, 4);
    if (el.savedPinInput) el.savedPinInput.value = enteredPin;

    const res = Storage.verifyAndLoginAccountById(state.pendingPinAccountId, enteredPin);
    if (res.ok) {
      closeSavedShopPinModal();
      enterAccountWorkspace(res.account);
      return res;
    }

    if (el.savedPinErrorBox) {
      el.savedPinErrorBox.classList.remove('d-none');
      el.savedPinErrorBox.textContent = `⚠️ ${t('saved_pin_wrong_error')}`;
    }
    if (el.savedPinModalCard) {
      el.savedPinModalCard.classList.remove('is-shaking');
      void el.savedPinModalCard.offsetWidth;
      el.savedPinModalCard.classList.add('is-shaking');
    }
    el.savedPinInput?.focus();
    el.savedPinInput?.select?.();
    return res;
  }

  function openEditShopModal(accountId) {
    const acct = Storage.listAccounts().find((a) => a.accountId === accountId || a.id === accountId);
    if (!acct) return false;
    state.editingAccountId = acct.accountId;
    if (el.editModalAlert) el.editModalAlert.classList.add('d-none');
    if (el.editShopNameInput) el.editShopNameInput.value = acct.shopName || '';
    if (el.editOwnerNameInput) el.editOwnerNameInput.value = acct.ownerName || '';
    if (el.editBusinessSelect) el.editBusinessSelect.value = acct.businessType || 'vegetable';
    if (el.editPinInput) el.editPinInput.value = acct.pin || '1234';
    el.editShopModal?.classList.remove('d-none');
    el.editShopNameInput?.focus();
    return true;
  }

  function closeEditShopModal() {
    state.editingAccountId = null;
    if (el.editModalAlert) el.editModalAlert.classList.add('d-none');
    el.editShopModal?.classList.add('d-none');
  }

  function handleSaveEditedShop() {
    if (!state.editingAccountId) return { ok: false, error: 'No shop selected for editing.' };
    const res = Storage.updateAccount(state.editingAccountId, {
      shopName: el.editShopNameInput?.value || '',
      ownerName: el.editOwnerNameInput?.value || '',
      businessType: el.editBusinessSelect?.value || 'vegetable',
      pin: el.editPinInput?.value || ''
    });
    if (!res.ok) {
      if (el.editModalAlert) {
        el.editModalAlert.classList.remove('d-none');
        el.editModalAlert.textContent = `⚠️ ${res.error}`;
      }
      return res;
    }
    if (state.activeAccount && state.activeAccount.accountId === res.account.accountId) {
      state.activeAccount = res.account;
      const cfg = getActiveConfig();
      if (el.activeShopBadge) {
        el.activeShopBadge.textContent = `${cfg.icon} ${res.account.shopName} • ${res.account.ownerName}`;
      }
    }
    closeEditShopModal();
    renderSavedAccounts();
    showToast(`✅ Updated ${res.account.shopName}`);
    return res;
  }

  function openDeleteShopModal(accountId) {
    const acct = Storage.listAccounts().find((a) => a.accountId === accountId || a.id === accountId);
    if (!acct) return false;
    state.pendingDeleteAccountId = acct.accountId;
    refreshOpenModalMessages();
    el.deleteShopModal?.classList.remove('d-none');
    el.deleteCancelBtn?.focus();
    return true;
  }

  function closeDeleteShopModal() {
    state.pendingDeleteAccountId = null;
    el.deleteShopModal?.classList.add('d-none');
  }

  function handleConfirmDeleteShop() {
    if (!state.pendingDeleteAccountId) return { ok: false, error: 'No shop pending deletion.' };
    const res = Storage.deleteAccount(state.pendingDeleteAccountId, { confirmed: true });
    closeDeleteShopModal();
    if (res.ok) {
      renderSavedAccounts();
      showToast(`🗑️ Deleted ${res.shopName} from this device`);
    }
    return res;
  }

  function openLogoutModal() {
    state.logoutModalOpen = true;
    refreshOpenModalMessages();
    el.logoutModal?.classList.remove('d-none');
    el.logoutStayBtn?.focus();
  }

  function closeLogoutModal() {
    state.logoutModalOpen = false;
    el.logoutModal?.classList.add('d-none');
  }

  function handleConfirmLogout() {
    closeLogoutModal();
    exitToAuthScreen();
  }

  function enterAccountWorkspace(acct) {
    if (authVoiceMgr && authVoiceMgr.listening) authVoiceMgr.stop();
    if (stockVoiceMgr && stockVoiceMgr.listening) stockVoiceMgr.stop();
    state.activeAccount = acct;
    state.wizardActive = false;

    Storage.seedDefaultStockIfEmpty(acct.accountId, acct.businessType);
    renderSavedAccounts();

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('is-auth-mode');
    }
    if (el.authScreen) el.authScreen.classList.add('d-none');
    if (el.workspaceScreen) el.workspaceScreen.classList.remove('d-none');
    if (el.headerStatsPill) el.headerStatsPill.classList.remove('d-none');
    if (el.headerAccountBar) el.headerAccountBar.classList.remove('d-none');

    const cfg = getActiveConfig();
    if (el.activeShopBadge) {
      el.activeShopBadge.textContent = `${cfg.icon} ${acct.shopName} • ${acct.ownerName}`;
    }

    const savedRate = Storage.loadRateConfig();
    state.rateConfig = savedRate ? { ...Parser.DEFAULT_RATE_CONFIG, ...savedRate } : { ...Parser.DEFAULT_RATE_CONFIG };
    Parser.setRateConfig(state.rateConfig);
    syncRateConfigUI();

    state.selectedDateKey = Storage.toLocalDateKey(new Date());
    if (el.billingDateInput) el.billingDateInput.value = state.selectedDateKey;
    state.ledgerPartyFilter = '';
    state.ledgerSearchQuery = '';
    state.stockSearchQuery = '';
    state.stockCategoryFilter = 'ALL';
    state.eodBillFilter = 'ALL';
    if (el.ledgerSearchInput) el.ledgerSearchInput.value = '';
    if (el.stockSearchInput) el.stockSearchInput.value = '';
    if (el.lookupBanner) el.lookupBanner.classList.add('d-none');

    applyTranslations();
    applyBusinessProfile();
    resetActiveSlip();
    switchWorkspaceTab('billing');
    refreshAllDataViews();
    startLiveClock();
    showToast(`Signed in: ${acct.shopName} • ${acct.ownerName}`);
  }

  function exitToAuthScreen() {
    if (voiceMgr && voiceMgr.listening) voiceMgr.stop();
    if (stockVoiceMgr && stockVoiceMgr.listening) stockVoiceMgr.stop();
    stopLiveClock();
    Storage.logoutAccount();
    state.activeAccount = null;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('is-auth-mode');
    }
    if (el.workspaceScreen) el.workspaceScreen.classList.add('d-none');
    if (el.headerStatsPill) el.headerStatsPill.classList.add('d-none');
    if (el.headerAccountBar) el.headerAccountBar.classList.add('d-none');
    if (el.authScreen) el.authScreen.classList.remove('d-none');
    applyTranslations();
    resetAuthWizard(false);
    renderSavedAccounts();
  }

  function startLiveClock() {
    stopLiveClock();
    if (typeof setInterval !== 'function') return;
    liveClockTimer = setInterval(() => {
      if (!state.activeAccount || state.isViewingSavedBill || !state.currentParchi) return;
      const nowD = getBillingNowDate();
      state.currentParchi.timestamp = nowD.toISOString();
      if (el.parchiTime) el.parchiTime.textContent = formatBillTime(nowD);
    }, 15000);
    if (liveClockTimer && typeof liveClockTimer.unref === 'function') {
      liveClockTimer.unref();
    }
  }

  function stopLiveClock() {
    if (liveClockTimer) {
      clearInterval(liveClockTimer);
      liveClockTimer = null;
    }
  }

  // ---------------------------------------------------------------------------
  // Business-Specific Configuration & Tab Switching
  // ---------------------------------------------------------------------------

  function applyBusinessProfile() {
    const cfg = getActiveConfig();
    const biz = cfg.id;

    if (el.parchiTitle) {
      el.parchiTitle.textContent = state.uiLang === 'en'
        ? `${state.activeAccount?.shopName || 'Boli-Mandi'} — Digital Bill`
        : `${state.activeAccount?.shopName || 'Boli-Mandi'} — डिजिटल पर्ची`;
    }
    if (el.parchiPartyInput) {
      el.parchiPartyInput.placeholder = cfg.customerPlaceholder;
    }
    if (el.transcriptInput) {
      el.transcriptInput.placeholder = cfg.transcriptPlaceholder;
    }
    if (el.stockVoiceInput) {
      el.stockVoiceInput.placeholder = cfg.stockVoicePlaceholder;
    }
    if (el.stkNameInput) {
      el.stkNameInput.placeholder = cfg.stockNamePlaceholder;
    }
    if (el.stockSectionSub) {
      el.stockSectionSub.textContent = state.uiLang === 'en' ? t('stock_sub') : cfg.stockSubtitle;
    }

    if (el.stkCategorySelect) {
      el.stkCategorySelect.innerHTML = cfg.categories
        .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join('');
    }
    if (el.stkUnitSelect) {
      el.stkUnitSelect.innerHTML = cfg.units
        .map((u) => `<option value="${escapeHtml(u)}">${escapeHtml(u)}</option>`)
        .join('');
    }

    if (el.dairySettingsBox) {
      el.dairySettingsBox.open = biz === 'dairy';
      el.dairySettingsBox.classList.toggle('d-none', biz !== 'dairy');
    }

    if (el.presetsTitle) {
      el.presetsTitle.textContent = state.uiLang === 'en'
        ? `${cfg.icon} Quick Voice Scenarios (${cfg.label})`
        : `${cfg.icon} त्वरित वॉयस उदाहरण (${cfg.label})`;
    }

    if (el.presetsContainer) {
      el.presetsContainer.innerHTML = cfg.presets
        .map((p) => {
          return `
            <button type="button" class="preset-btn" data-preset-text="${escapeHtml(p.text)}">
              <span class="preset-tag ${escapeHtml(p.cls)}">${escapeHtml(p.tag)}</span>
              <span class="preset-quote">“${escapeHtml(p.text)}”</span>
            </button>
          `;
        })
        .join('');
    }
  }

  function switchWorkspaceTab(tabName) {
    state.activeTab = tabName;
    const map = {
      billing: [el.tabBtnBilling, el.billingTabSection],
      stock: [el.tabBtnStock, el.stockPanelSection],
      khata: [el.tabBtnKhata, el.khataLedgerSection],
      eod: [el.tabBtnEod, el.eodPanelSection]
    };

    Object.entries(map).forEach(([key, [btn, section]]) => {
      const active = key === tabName;
      if (btn) btn.classList.toggle('active', active);
      if (section) section.classList.toggle('d-none', !active);
    });

    if (tabName === 'stock') renderStockTable();
    if (tabName === 'khata') renderLedgerAndKPIs();
    if (tabName === 'eod') renderEodReport();
  }

  // ---------------------------------------------------------------------------
  // Voice Processing & Live Parchi Pipeline
  // ---------------------------------------------------------------------------

  function processTranscript(transcript, opts) {
    const cleanText = String(transcript || '').trim();
    if (!cleanText) return;

    const autoTriggered = Boolean(opts?.autoTriggered);
    const fromFinal = Boolean(opts?.fromFinal);
    const cfg = getActiveConfig();

    const cmd = Parser.detectVoiceCommand(cleanText);
    if (cmd && (fromFinal || !autoTriggered)) {
      if (cmd === 'SAVE_PARCHI') {
        handleSaveParchi();
        return;
      }
      if (cmd === 'READ_SLIP') {
        handleSpeakParchi();
        return;
      }
      if (cmd === 'NEW_SLIP') {
        resetActiveSlip();
        showToast('Started a fresh bill');
        return;
      }
    }

    const parsed = Parser.parseVoiceTrade(cleanText, state.currentParchi, {
      rateConfig: state.rateConfig,
      awaitingField: state.awaitingField,
      awaitingItemIndex: state.awaitingItemIndex,
      businessType: cfg.id,
      slipId: state.currentParchi?.slipId || Storage.peekNextSlipId(undefined, state.selectedDateKey),
      stockItems: Storage.getStock(),
      now: getBillingNowDate()
    });

    if (cfg.id !== 'dairy' && parsed.items.some((it) => /milk|doodh/i.test(it.commodity))) {
      if (el.dairySettingsBox) el.dairySettingsBox.classList.remove('d-none');
    }

    // Handle STOCK_ADD directly into the Category Stock Board without consuming customer Bill #
    if (parsed.tradeType === 'STOCK_ADD') {
      if (fromFinal || !autoTriggered) {
        applyStockUpdateText(cleanText, true);
      }
      clearDobaraState();
      return;
    }

    state.currentParchi = parsed;
    state.isViewingSavedBill = false;
    if (!state.currentParchi.slipId) {
      state.currentParchi.slipId = Storage.peekNextSlipId(undefined, state.selectedDateKey);
    }

    if (parsed.tradeType === 'EOD_SUMMARY') {
      clearDobaraState();
      renderParchi();
      switchWorkspaceTab('eod');
      if (fromFinal || !autoTriggered) {
        const eod = Storage.getEndOfDaySummary(state.selectedDateKey);
        if (voiceMgr && voiceMgr.listening) voiceMgr.pauseForTTS();
        Speech.speakEodSummary(eod, state.activeAccount?.shopName, {
          onEnd: () => {
            if (voiceMgr) voiceMgr.resumeAfterTTS();
          }
        });
      }
      return;
    }

    if (parsed.tradeType === 'LOOKUP') {
      clearDobaraState();
      renderParchi();
      state.ledgerPartyFilter = parsed.partyName || '';
      const details = Storage.getPartyBalanceDetails(parsed.partyName);
      renderLookupBanner(details, parsed.partyName);
      if (fromFinal || !autoTriggered) {
        switchWorkspaceTab('khata');
        const msg = Speech.buildBalanceLookupSpeech(details);
        if (voiceMgr && voiceMgr.listening) voiceMgr.pauseForTTS();
        Speech.speakText(msg, {
          onEnd: () => {
            if (voiceMgr) voiceMgr.resumeAfterTTS();
          }
        });
      }
      return;
    }

    if (el.lookupBanner) el.lookupBanner.classList.add('d-none');
    renderParchi();
    flashFieldsOnParchi(parsed.changedFields);

    const validation = Parser.validateParchiState(parsed);
    if (!validation.isValid && parsed.lastAction !== 'RECOVERY') {
      if (fromFinal || !autoTriggered) {
        state.awaitingField = validation.awaitingField;
        state.awaitingItemIndex = validation.awaitingItemIndex;
        state.dobaraPromptHi = validation.promptHi;
        showDobaraBanner(validation);

        const promptKey = `${parsed.slipId}:${validation.awaitingField}:${validation.awaitingItemIndex}`;
        if (fromFinal && voiceMgr && voiceMgr.listening && state.lastClarificationKey !== promptKey) {
          state.lastClarificationKey = promptKey;
          voiceMgr.pauseForTTS();
          Speech.speakText(validation.promptHi, {
            onEnd: () => {
              if (voiceMgr) voiceMgr.resumeAfterTTS();
            }
          });
        }
      }
    } else {
      clearDobaraState();
    }
  }

  function applyStockUpdateText(rawText, switchTabAfter) {
    const clean = String(rawText || '').trim();
    if (!clean) {
      showToast('Speak or enter stock items first');
      return false;
    }
    const cfg = getActiveConfig();
    const parsedStock = Parser.parseStockUpdate(clean, cfg.id);
    if (!parsedStock.items || parsedStock.items.length === 0) {
      showToast('Could not detect stock items. Try e.g. "tomato 5 kg, potato 6 kg"');
      return false;
    }

    const res = Storage.applyStockUpdateBatch(parsedStock.items, cfg.id);
    if (el.stockVoiceInput) el.stockVoiceInput.value = '';
    refreshAllDataViews();

    const summaryStr = res.applied.map((a) => `${a.commodity} +${a.qty} ${a.unit}`).join(', ');
    showToast(`📦 Stock updated: ${summaryStr}`);

    const activeVoice = stockVoiceMgr && stockVoiceMgr.listening ? stockVoiceMgr : (voiceMgr && voiceMgr.listening ? voiceMgr : null);
    if (activeVoice) activeVoice.pauseForTTS();
    Speech.speakText(Speech.buildStockUpdateSpeech(res.applied), {
      onEnd: () => {
        if (activeVoice) activeVoice.resumeAfterTTS();
      }
    });

    if (switchTabAfter) {
      switchWorkspaceTab('stock');
    }
    return true;
  }

  function showDobaraBanner(validation) {
    if (!el.dobaraBoliyeBanner) return;
    el.dobaraBoliyeBanner.classList.remove('d-none');
    if (el.dobaraFieldBadge) {
      el.dobaraFieldBadge.textContent = String(validation.awaitingField || '').toUpperCase();
    }
    if (el.dobaraPromptText) {
      el.dobaraPromptText.textContent = validation.promptHi || '';
    }
  }

  function flashFieldsOnParchi(fields) {
    if (!Array.isArray(fields)) return;
    if (fields.includes('partyName')) flashElement(el.parchiPartyInput);
    if (fields.includes('balanceDue')) flashElement(el.parchiUdhaarInput);
    if (fields.includes('items')) flashElement(el.parchiItemsBody);
  }

  // ---------------------------------------------------------------------------
  // Ultra-Clean Parchi Renderer
  // ---------------------------------------------------------------------------

  function renderParchi() {
    const p = state.currentParchi || Parser.createEmptyState(getBillingNowDate());
    Parser.recalculateTotals(p);
    const cfg = getActiveConfig();

    if (el.parchiSlipId) {
      el.parchiSlipId.textContent = p.slipId || Storage.peekNextSlipId(undefined, state.selectedDateKey);
    }
    if (el.parchiDate) {
      el.parchiDate.textContent = formatBillDate(state.isViewingSavedBill ? p.timestamp : (state.selectedDateKey || p.timestamp));
    }
    if (el.parchiTime) {
      el.parchiTime.textContent = formatBillTime(p.timestamp);
    }

    if (el.parchiTypeSelect) {
      el.parchiTypeSelect.value = p.tradeType || cfg.defaultTradeType || 'SALE';
      el.parchiTypeSelect.className = `parchi-type-select ${
        p.tradeType === 'UDHAAR'
          ? 'parchi-badge-udhaar'
          : p.tradeType === 'SETTLEMENT'
            ? 'parchi-badge-settlement'
            : p.tradeType === 'PURCHASE'
              ? 'parchi-badge-purchase'
              : 'parchi-badge-sale'
      }`;
    }

    const isUdhaarMode = p.tradeType === 'UDHAAR' || p.balanceDue > 0;
    if (el.parchiPaper) el.parchiPaper.classList.toggle('is-udhaar-mode', isUdhaarMode);
    if (el.parchiStamp) {
      el.parchiStamp.textContent =
        p.tradeType === 'SETTLEMENT'
          ? t('parchi_stamp_settled')
          : isUdhaarMode
            ? t('parchi_stamp_udhaar')
            : t('parchi_stamp_paid');
      el.parchiStamp.classList.toggle('is-udhaar', isUdhaarMode);
    }

    if (el.parchiModePill) {
      el.parchiModePill.textContent =
        p.tradeType === 'UDHAAR'
          ? t('parchi_mode_udhaar')
          : p.tradeType === 'SETTLEMENT'
            ? t('parchi_mode_settlement')
            : p.tradeType === 'PURCHASE'
              ? t('parchi_mode_purchase')
              : t('parchi_mode_sale');
    }

    if (el.parchiPartyInput && document.activeElement !== el.parchiPartyInput) {
      el.parchiPartyInput.value = p.partyName || '';
    }
    el.parchiPartyInput?.classList.toggle('bm-unconfirmed-input', state.awaitingField === 'party');

    if (el.parchiLiveUdhaarTag) {
      const pending = p.partyName ? Storage.getPartyPendingUdhaar(p.partyName) : 0;
      el.parchiLiveUdhaarTag.textContent = pending > 0 ? `Previous Udhaar Pending: ${formatINR(pending)}` : '';
      el.parchiLiveUdhaarTag.style.color = pending > 0 ? 'var(--bm-danger)' : 'var(--bm-green)';
    }

    if (el.settlementConfirmBanner) {
      const isSettlement = p.tradeType === 'SETTLEMENT';
      el.settlementConfirmBanner.classList.toggle('d-none', !isSettlement);
      if (isSettlement && el.settlementSummaryText) {
        el.settlementSummaryText.textContent = `${p.partyName || 'Customer'} jama amount: ${formatINR(p.cashPaid)}`;
      }
    }

    if (el.parchiItemsBody) {
      const items = Array.isArray(p.items) ? p.items : [];
      const unitOptions = Array.from(
        new Set([...(cfg.units || []), 'Kg', 'Gram', 'Dhari (5 Kg)', 'Packet', 'Piece', 'Box', 'Gaddi', 'Crate', 'Liter', 'Quintal', 'Bori', 'Mann', 'Head'])
      );

      if (items.length === 0) {
        el.parchiItemsBody.innerHTML = `
          <tr>
            <td colspan="5" style="text-align:center; padding:1rem; color:var(--bm-muted);">
              ${p.tradeType === 'SETTLEMENT' ? 'Udhaar recovery bill — click Save to settle pending balance.' : 'Speak items above or click "+ Add Item Row"'}
            </td>
          </tr>
        `;
      } else {
        el.parchiItemsBody.innerHTML = items
          .map((it, idx) => {
            const qtyWarn = state.awaitingField === 'qty' && state.awaitingItemIndex === idx ? 'bm-unconfirmed-input' : '';
            const rateWarn = state.awaitingField === 'rate' && state.awaitingItemIndex === idx ? 'bm-unconfirmed-input' : '';
            const extraTags = [];
            if (it.bags) extraTags.push(`<span class="parchi-bags-tag">${it.bags} Bori</span>`);
            if (it.fat !== null) extraTags.push(`<span class="parchi-auto-tag">Fat ${it.fat}%</span>`);
            if (it.snf !== null) extraTags.push(`<span class="parchi-auto-tag">SNF ${it.snf}%</span>`);
            if (it.rateAutoCalculated) extraTags.push(`<span class="parchi-auto-tag">Auto Rate</span>`);
            else if (it.rateBreakdown === 'From Shop Stock') extraTags.push(`<span class="parchi-auto-tag">Stock Rate</span>`);

            return `
              <tr data-row-idx="${idx}">
                <td>
                  <input type="text" class="parchi-inline-input item-comm-input" data-idx="${idx}" value="${escapeHtml(it.commodity || '')}" placeholder="Item name" />
                  ${extraTags.length ? `<div style="display:flex; flex-wrap:wrap; gap:0.25rem; margin-top:0.2rem;">${extraTags.join('')}</div>` : ''}
                </td>
                <td class="text-right">
                  <div style="display:flex; gap:0.25rem; justify-content:flex-end;">
                    <input type="number" step="0.01" class="parchi-inline-input font-mono-num item-qty-input ${qtyWarn}" data-idx="${idx}" value="${Number(it.qty) || 0}" style="width:72px; text-align:right;" />
                    <select class="parchi-inline-input item-unit-select" data-idx="${idx}" style="width:94px;">
                      ${unitOptions.map((u) => `<option value="${escapeHtml(u)}" ${it.unit === u ? 'selected' : ''}>${escapeHtml(u)}</option>`).join('')}
                    </select>
                  </div>
                </td>
                <td class="text-right">
                  <input type="number" step="0.5" class="parchi-inline-input font-mono-num item-rate-input ${rateWarn}" data-idx="${idx}" value="${Number(it.rate) || 0}" style="width:84px; text-align:right;" />
                </td>
                <td class="text-right font-mono-num item-line-total" style="font-weight:700;">${formatINR(it.lineTotal)}</td>
                <td class="parchi-remove-col no-print text-center">
                  <button type="button" class="bm-btn bm-btn-sm btn-outline-danger remove-item-btn" data-idx="${idx}" title="Remove">×</button>
                </td>
              </tr>
            `;
          })
          .join('');
      }
    }

    syncParchiSummaryUI();
  }

  function syncParchiSummaryUI() {
    const p = state.currentParchi || Parser.createEmptyState(getBillingNowDate());
    Parser.recalculateTotals(p);
    const cfg = getActiveConfig();

    const isUdhaarMode = p.tradeType === 'UDHAAR' || p.balanceDue > 0;
    if (el.parchiPaper) el.parchiPaper.classList.toggle('is-udhaar-mode', isUdhaarMode);
    if (el.parchiStamp) {
      el.parchiStamp.textContent =
        p.tradeType === 'SETTLEMENT'
          ? 'SETTLED'
          : isUdhaarMode
            ? 'UDHAAR DUE'
            : 'PAID BILL';
      el.parchiStamp.classList.toggle('is-udhaar', isUdhaarMode);
    }

    if (el.parchiDeductionBadge) {
      const hasDed = Number(p.deductions) > 0 || Boolean(p.deductionNote);
      el.parchiDeductionBadge.classList.toggle('d-none', !hasDed);
      el.parchiDeductionBadge.textContent = hasDed
        ? `Deduction: -${formatINR(p.deductions)} (${p.deductionNote || 'Katoti'})`
        : '';
    }

    if (el.parchiNetTotal) el.parchiNetTotal.textContent = formatINR(p.netTotal);

    const showUdhaarBox =
      Boolean(cfg.showUdhaarByDefault) ||
      p.tradeType === 'UDHAAR' ||
      Boolean(p.hasUdhaarIntent) ||
      Number(p.balanceDue) > 0;
    if (el.parchiUdhaarWrap) {
      el.parchiUdhaarWrap.classList.toggle('d-none', !showUdhaarBox);
    }
    if (el.parchiUdhaarInput && document.activeElement !== el.parchiUdhaarInput) {
      el.parchiUdhaarInput.value = Number(p.balanceDue) || 0;
    }
  }

  // ---------------------------------------------------------------------------
  // Read-Only Category Stock Board Renderer (Zero <input> Inside Stock Rows)
  // ---------------------------------------------------------------------------

  function renderStockTable() {
    const stock = Storage.getStock();
    const alerts = Storage.getStockAlerts();
    const alertTotal = alerts.outOfStockItems.length + alerts.lowStockItems.length;
    const cfg = getActiveConfig();

    if (el.stockAlertCountBadge) {
      el.stockAlertCountBadge.textContent = String(alertTotal);
      el.stockAlertCountBadge.className = `bm-badge ${alertTotal > 0 ? 'badge-danger' : 'badge-in-stock'}`;
    }
    if (el.stockTotalItemsBadge) el.stockTotalItemsBadge.textContent = `${stock.length} ${t('stock_items_suffix')}`;
    if (el.stockLowAlertBadge) {
      el.stockLowAlertBadge.textContent = state.uiLang === 'en'
        ? `${alerts.outOfStockItems.length} Finished / ${alerts.lowStockItems.length} Low`
        : `${alerts.outOfStockItems.length} खत्म / ${alerts.lowStockItems.length} कम`;
      el.stockLowAlertBadge.className = `bm-badge ${alertTotal > 0 ? 'badge-danger' : 'badge-in-stock'}`;
    }

    const withCategory = stock.map((s) => ({
      ...s,
      category: s.category || Parser.getCategoryForCommodity(s.commodity, cfg.id)
    }));

    const allCats = Array.from(new Set([...(cfg.categories || []), ...withCategory.map((s) => s.category)]));

    if (el.stockCategoryFilters) {
      el.stockCategoryFilters.innerHTML =
        `<button type="button" class="party-chip ${state.stockCategoryFilter === 'ALL' ? 'active' : ''}" data-stk-cat="ALL">${escapeHtml(t('all_label'))} (${withCategory.length})</button>` +
        allCats
          .map((cat) => {
            const cnt = withCategory.filter((s) => s.category === cat).length;
            return `<button type="button" class="party-chip ${state.stockCategoryFilter === cat ? 'active' : ''}" data-stk-cat="${escapeHtml(cat)}">${escapeHtml(cat)} (${cnt})</button>`;
          })
          .join('');
    }

    if (!el.stockTableBody) return;
    const q = state.stockSearchQuery.trim().toLowerCase();
    const filtered = withCategory.filter((s) => {
      if (state.stockCategoryFilter !== 'ALL' && s.category !== state.stockCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(s.commodity || '').toLowerCase().includes(q) ||
        String(s.commodityHi || '').toLowerCase().includes(q) ||
        String(s.category || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      el.stockTableBody.innerHTML = `
        <tr><td colspan="5" style="text-align:center; padding:1.5rem; color:var(--bm-muted);">${state.uiLang === 'en' ? 'No items in this category yet. Speak or add items above!' : 'इस कैटेगरी में अभी कोई सामान नहीं है। बोलकर या ऊपर फॉर्म से जोड़ें!'}</td></tr>
      `;
      return;
    }

    // Group items by business category for a clean read-only Category Stock Board
    const grouped = new Map();
    for (const cat of allCats) {
      const list = filtered.filter((s) => s.category === cat);
      if (list.length > 0) grouped.set(cat, list);
    }
    for (const s of filtered) {
      if (!grouped.has(s.category)) grouped.set(s.category, [s]);
    }

    const htmlRows = [];
    for (const [catName, list] of grouped.entries()) {
      htmlRows.push(`
        <tr class="bm-category-group-row">
          <td colspan="5">📁 ${escapeHtml(catName)} (${list.length})</td>
        </tr>
      `);
      for (const item of list) {
        const qty = Number(item.qty !== undefined ? item.qty : (item.qtyAvailable !== undefined ? item.qtyAvailable : 0));
        const th = Number(item.lowStockThreshold !== undefined ? item.lowStockThreshold : 10);
        const badgeCls = qty <= 0 ? 'badge-out-stock' : qty <= th ? 'badge-low-stock' : 'badge-in-stock';
        const badgeTxt = qty <= 0 ? t('stock_status_finished') : qty <= th ? t('stock_status_low') : t('stock_status_available');

        htmlRows.push(`
          <tr data-stock-id="${escapeHtml(item.id)}">
            <td>
              <strong>${escapeHtml(item.commodity)}</strong>
              ${item.commodityHi && item.commodityHi !== item.commodity ? `<div style="font-size:0.75rem; color:var(--bm-muted);">${escapeHtml(item.commodityHi)}</div>` : ''}
            </td>
            <td><span class="bm-cat-badge">${escapeHtml(item.category)}</span></td>
            <td class="text-right font-mono-num" style="font-weight:700;">${qty} ${escapeHtml(item.unit || 'Kg')}</td>
            <td class="text-right font-mono-num">${formatINR(item.rate || 0)}</td>
            <td class="text-center"><span class="bm-badge ${badgeCls}">${badgeTxt}</span></td>
          </tr>
        `);
      }
    }
    el.stockTableBody.innerHTML = htmlRows.join('');
  }

  // ---------------------------------------------------------------------------
  // Khata Ledger & KPIs Renderer
  // ---------------------------------------------------------------------------

  function renderLookupBanner(details, spokenName) {
    if (!el.lookupBanner) return;
    el.lookupBanner.classList.remove('d-none');
    const displayName = details.found ? details.partyName : (spokenName || 'Unknown Customer');
    if (el.lookupTitle) el.lookupTitle.textContent = `📒 ${displayName} — ${state.uiLang === 'en' ? 'Khata Balance' : 'खाता बकाया'}`;
    if (el.lookupMeta) {
      el.lookupMeta.textContent = details.found
        ? `Total Business: ${formatINR(details.totalBusiness)} • Paid: ${formatINR(details.totalPaid)} • ${details.pendingCount} Pending Bill(s)`
        : (state.uiLang === 'en' ? 'No bills found for this customer in Khata.' : 'इस नाम का कोई बिल अभी खाता में नहीं है।');
    }
    if (el.lookupAmount) {
      el.lookupAmount.textContent = details.pendingUdhaar > 0 ? `Due ${formatINR(details.pendingUdhaar)}` : '₹0 (Clear)';
      el.lookupAmount.className = `lookup-amount font-mono-num ${details.pendingUdhaar > 0 ? 'text-red' : 'text-green'}`;
    }
  }

  function renderLedgerAndKPIs() {
    const kpis = Storage.getKPIs(getBillingNowDate());
    if (el.kpiTodayVol) el.kpiTodayVol.textContent = formatINR(kpis.todayVolume);
    if (el.kpiWeekVol) el.kpiWeekVol.textContent = formatINR(kpis.weekVolume);
    if (el.kpiTotalUdhaar) el.kpiTotalUdhaar.textContent = formatINR(kpis.totalUdhaar);

    if (el.partyChipsWrap) {
      const summaries = Storage.getPartySummaries();
      el.partyChipsWrap.innerHTML =
        `<button type="button" class="party-chip ${!state.ledgerPartyFilter ? 'active' : ''}" data-party="">${escapeHtml(t('all_customers_label'))} (${summaries.length})</button>` +
        summaries
          .map((s) => {
            const active = state.ledgerPartyFilter && Storage.matchesParty(state.ledgerPartyFilter, s.partyName);
            const udhaarTag = s.pendingUdhaar > 0 ? `<span class="chip-amt text-red">${formatINR(s.pendingUdhaar)}</span>` : `<span class="chip-amt text-green">${escapeHtml(t('clear_label'))}</span>`;
            return `
              <button type="button" class="party-chip ${active ? 'active' : ''}" data-party="${escapeHtml(s.partyName)}">
                <span>${escapeHtml(s.partyName)}</span>
                ${udhaarTag}
              </button>
            `;
          })
          .join('');
    }

    const baseList = state.ledgerDateOnly
      ? Storage.getLedgerByDate(state.selectedDateKey)
      : Storage.getLedger();

    const filtered = baseList.filter((e) => {
      if (state.ledgerPartyFilter && !Storage.matchesParty(e.partyName, state.ledgerPartyFilter)) {
        return false;
      }
      if (state.ledgerFilterStatus === 'UDHAAR' && (e.settled || !(e.balanceDue > 0))) {
        return false;
      }
      if (state.ledgerFilterStatus === 'SETTLED' && !e.settled) {
        return false;
      }
      if (state.ledgerSearchQuery.trim()) {
        const q = state.ledgerSearchQuery.trim().toLowerCase();
        const itemText = (e.items || []).map((i) => `${i.commodity} ${i.commodityHi}`).join(' ').toLowerCase();
        const hay = `${e.slipId} ${e.partyName} ${e.tradeType} ${itemText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (el.ledgerTableBody) {
      el.ledgerTableBody.innerHTML = filtered
        .map((e) => {
          const dateKey = Storage.toLocalDateKey(e.timestamp);
          const dateTimeStr = `${formatBillDate(e.timestamp)} • ${formatBillTime(e.timestamp)}`;
          const itemsStr = (e.items || [])
            .map((it) => `${it.qty} ${it.unit} ${it.commodity}`)
            .join(', ') || 'Udhaar Recovery';
          const udhaarBadge = !e.settled && e.balanceDue > 0
            ? `<span class="bm-badge badge-danger font-mono-num">${formatINR(e.balanceDue)}</span>`
            : `<span class="bm-badge badge-success">${escapeHtml(t('settled_label'))}</span>`;

          return `
            <tr>
              <td>
                <strong class="font-mono-num">${escapeHtml(e.slipId)}</strong>
                <div style="font-size:0.74rem; color:var(--bm-muted);">${escapeHtml(dateTimeStr)}</div>
              </td>
              <td>
                <strong>${escapeHtml(e.partyName || 'Walk-in Customer')}</strong>
              </td>
              <td>
                <span class="bm-badge badge-blue" style="margin-bottom:0.2rem;">${escapeHtml(e.tradeType)}</span>
                <div style="font-size:0.8rem; color:#334155;">${escapeHtml(itemsStr)}</div>
              </td>
              <td class="text-right font-mono-num" style="font-weight:700;">${formatINR(e.netTotal)}</td>
              <td class="text-right font-mono-num">${formatINR(e.cashPaid)}</td>
              <td class="text-right">${udhaarBadge}</td>
              <td class="text-center">
                <div style="display:inline-flex; gap:0.35rem;">
                  ${!e.settled && e.balanceDue > 0 ? `<button type="button" class="bm-btn bm-btn-sm btn-outline-green settle-slip-btn" data-slip-id="${escapeHtml(e.slipId)}" data-date-key="${escapeHtml(dateKey)}">${escapeHtml(t('settle_btn'))}</button>` : ''}
                  <button type="button" class="bm-btn bm-btn-sm btn-outline-muted load-slip-btn" data-slip-id="${escapeHtml(e.slipId)}" data-date-key="${escapeHtml(dateKey)}">${escapeHtml(t('view_btn'))}</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    if (el.ledgerEmptyState) {
      el.ledgerEmptyState.classList.toggle('d-none', filtered.length > 0);
    }
  }

  // ---------------------------------------------------------------------------
  // End-of-Day Closing Report Renderer
  // ---------------------------------------------------------------------------

  function renderEodReport() {
    const eod = Storage.getEndOfDaySummary(state.selectedDateKey);

    if (el.eodDateBadge) el.eodDateBadge.textContent = formatBillDate(eod.dateKey);

    // 3 Category Summary Cards & Filter State
    if (el.eodAllBillsTotal) el.eodAllBillsTotal.textContent = formatINR(eod.allBillsTotal);
    if (el.eodAllBillsCount) el.eodAllBillsCount.textContent = `${eod.allBillsCount} ${t('eod_bills_word')}`;
    if (el.eodUdhaarBillsTotal) el.eodUdhaarBillsTotal.textContent = formatINR(eod.udhaarBillsTotal);
    if (el.eodUdhaarBillsCount) el.eodUdhaarBillsCount.textContent = `${eod.udhaarBillsCount} ${t('eod_bills_word')}`;
    if (el.eodPaidBillsTotal) el.eodPaidBillsTotal.textContent = formatINR(eod.paidBillsTotal);
    if (el.eodPaidBillsCount) el.eodPaidBillsCount.textContent = `${eod.paidBillsCount} ${t('eod_bills_word')}`;

    const activeFilter = state.eodBillFilter || 'ALL';
    el.eodFilterAllCard?.classList.toggle('active', activeFilter === 'ALL');
    el.eodFilterUdhaarCard?.classList.toggle('active', activeFilter === 'UDHAAR');
    el.eodFilterPaidCard?.classList.toggle('active', activeFilter === 'PAID');

    if (el.eodActiveFilterPill) {
      el.eodActiveFilterPill.textContent = activeFilter === 'UDHAAR'
        ? t('eod_cat_udhaar_pill')
        : activeFilter === 'PAID'
          ? t('eod_cat_paid_pill')
          : t('eod_cat_all_pill');
      el.eodActiveFilterPill.className = `bm-badge ${
        activeFilter === 'UDHAAR' ? 'badge-danger' : activeFilter === 'PAID' ? 'badge-success' : 'badge-blue'
      }`;
    }

    const allBills = Array.isArray(eod.billsOnDate) ? eod.billsOnDate : [];
    const filteredBills = activeFilter === 'ALL'
      ? allBills
      : allBills.filter((b) => b.category === activeFilter);

    if (el.eodBillsTableBody) {
      el.eodBillsTableBody.innerHTML = filteredBills
        .map((bill) => {
          const itemsSummary = (bill.items || [])
            .map((it) => `${it.qty} ${it.unit} ${it.commodity}`)
            .join(', ') || bill.tradeType;
          const isUdhaar = bill.category === 'UDHAAR';
          const badgeCls = isUdhaar ? 'badge-danger' : 'badge-success';
          const badgeLabel = isUdhaar ? t('eod_badge_udhaar') : t('eod_badge_paid');
          const partialNote = isUdhaar && bill.udhaarAmount > 0 && bill.udhaarAmount < bill.totalAmount
            ? `<div style="font-size:0.72rem; color:var(--bm-danger); font-weight:600;">Udhaar: ${formatINR(bill.udhaarAmount)}</div>`
            : '';

          return `
            <tr>
              <td><strong class="font-mono-num">${escapeHtml(bill.slipId || 'Bill')}</strong></td>
              <td class="font-mono-num" style="white-space:nowrap;">${escapeHtml(formatBillTime(bill.timestamp))}</td>
              <td><strong>${escapeHtml(bill.partyName || 'Customer')}</strong></td>
              <td style="font-size:0.84rem; color:#334155;">${escapeHtml(itemsSummary)}</td>
              <td class="text-center"><span class="bm-badge ${badgeCls}">${escapeHtml(badgeLabel)}</span></td>
              <td class="text-right font-mono-num" style="font-weight:700;">${formatINR(bill.totalAmount)}${partialNote}</td>
            </tr>
          `;
        })
        .join('');
    }
    if (el.eodBillsEmptyState) {
      el.eodBillsEmptyState.classList.toggle('d-none', filteredBills.length > 0);
    }

    if (el.eodNetGallaVal) el.eodNetGallaVal.textContent = formatINR(eod.netCashInDrawer);
    if (el.eodCashSplitSub) {
      el.eodCashSplitSub.textContent = state.uiLang === 'en'
        ? `Collected: ${formatINR(eod.cashCollected)} • Paid Out: ${formatINR(eod.cashPaidOut)}`
        : `आवक: ${formatINR(eod.cashCollected)} • जावक: ${formatINR(eod.cashPaidOut)}`;
    }
    if (el.eodTotalSalesVal) el.eodTotalSalesVal.textContent = formatINR(eod.totalSales);
    if (el.eodSalesCountSub) {
      el.eodSalesCountSub.textContent = state.uiLang === 'en'
        ? `${eod.salesBillCount} sale/credit bill(s)`
        : `${eod.salesBillCount} बिक्री / उधार बिल`;
    }
    if (el.eodTotalPurchasesVal) el.eodTotalPurchasesVal.textContent = formatINR(eod.totalPurchases);
    if (el.eodUdhaarSummaryVal) el.eodUdhaarSummaryVal.textContent = formatINR(eod.newUdhaarToday);
    if (el.eodUdhaarSub) {
      el.eodUdhaarSub.textContent = state.uiLang === 'en'
        ? `New Due: ${formatINR(eod.newUdhaarToday)} • Recovered: ${formatINR(eod.udhaarRecoveredToday)}`
        : `नया उधार: ${formatINR(eod.newUdhaarToday)} • वसूली: ${formatINR(eod.udhaarRecoveredToday)}`;
    }

    if (el.eodItemsSoldBody) {
      if (eod.itemsSoldSummary.length === 0) {
        el.eodItemsSoldBody.innerHTML = `<tr><td colspan="3" style="text-align:center; padding:1rem; color:var(--bm-muted);">${state.uiLang === 'en' ? `No items sold on ${escapeHtml(formatBillDate(eod.dateKey))}.` : `${escapeHtml(formatBillDate(eod.dateKey))} को कोई बिक्री दर्ज नहीं।`}</td></tr>`;
      } else {
        el.eodItemsSoldBody.innerHTML = eod.itemsSoldSummary
          .map((it) => `
            <tr>
              <td><strong>${escapeHtml(it.commodity)}</strong></td>
              <td class="text-right font-mono-num">${it.qty} ${escapeHtml(it.unit)}</td>
              <td class="text-right font-mono-num" style="font-weight:700;">${formatINR(it.totalAmount)}</td>
            </tr>
          `)
          .join('');
      }
    }

    if (el.eodStockAlertsList) {
      const rows = [
        ...eod.outOfStockItems.map((it) => ({ ...it, isOut: true })),
        ...eod.lowStockItems.map((it) => ({ ...it, isOut: false }))
      ];
      if (rows.length === 0) {
        el.eodStockAlertsList.innerHTML = `<div style="font-size:0.86rem; color:var(--bm-green); font-weight:700;">${escapeHtml(t('eod_all_stock_ok'))}</div>`;
      } else {
        el.eodStockAlertsList.innerHTML = rows
          .map((it) => `
            <div class="bm-alert-item">
              <span><strong>${escapeHtml(it.commodity)}</strong> (${escapeHtml(it.commodityHi || it.commodity)})</span>
              <span class="bm-badge ${it.isOut ? 'badge-out-stock' : 'badge-low-stock'}">
                ${it.isOut
                  ? (state.uiLang === 'en' ? 'Finished (0)' : 'खत्म (0)')
                  : (state.uiLang === 'en' ? `Low: ${it.qty} ${escapeHtml(it.unit)}` : `कम: ${it.qty} ${escapeHtml(it.unit)}`)}
              </span>
            </div>
          `)
          .join('');
      }
    }
  }

  function refreshAllDataViews() {
    renderStockTable();
    renderLedgerAndKPIs();
    renderEodReport();
  }

  // ---------------------------------------------------------------------------
  // Action Handlers (Save, Speak, WhatsApp, Print, Stock Update)
  // ---------------------------------------------------------------------------

  function handleSaveParchi() {
    if (!state.currentParchi) return;
    if (state.currentParchi.tradeType === 'EOD_SUMMARY') {
      switchWorkspaceTab('eod');
      return;
    }
    if (state.currentParchi.tradeType === 'LOOKUP') {
      switchWorkspaceTab('khata');
      return;
    }

    const p = state.currentParchi;
    Parser.recalculateTotals(p);

    if (p.tradeType !== 'SETTLEMENT' && p.items.length === 0) {
      showToast('⚠️ Please add at least 1 item before saving.');
      return;
    }
    if (!p.partyName) {
      p.partyName = 'Walk-in Customer';
    }
    if (!state.isViewingSavedBill) {
      p.timestamp = getBillingNowDate().toISOString();
    }

    const result = Storage.saveEntry(p);
    clearDobaraState();
    refreshAllDataViews();

    const stockMsg = result.stockSummary && result.stockSummary.changes.length > 0
      ? ` • Stock updated (${result.stockSummary.changes.map((c) => `${c.commodity}: ${c.after}`).join(', ')})`
      : '';
    showToast(`✅ Saved ${result.record.slipId} to Khata${stockMsg}`);

    const cfg = getActiveConfig();
    const nextBlank = Parser.createEmptyState(getBillingNowDate());
    nextBlank.slipId = result.nextSlipId;
    nextBlank.businessType = cfg.id;
    nextBlank.tradeType = cfg.defaultTradeType || 'SALE';
    state.currentParchi = nextBlank;
    state.isViewingSavedBill = false;
    if (el.transcriptInput) el.transcriptInput.value = '';
    renderParchi();
  }

  function handleSpeakParchi() {
    if (!state.currentParchi) return;
    if (state.currentParchi.tradeType === 'EOD_SUMMARY') {
      const eod = Storage.getEndOfDaySummary(state.selectedDateKey);
      Speech.speakEodSummary(eod, state.activeAccount?.shopName);
      return;
    }
    if (voiceMgr && voiceMgr.listening) voiceMgr.pauseForTTS();
    Speech.speakParchi(state.currentParchi, {
      onEnd: () => {
        if (voiceMgr) voiceMgr.resumeAfterTTS();
      }
    });
  }

  function handleWhatsAppShare() {
    const p = state.currentParchi;
    if (!p) return;
    Parser.recalculateTotals(p);
    const shop = state.activeAccount?.shopName || 'Boli-Mandi';
    const itemLines = (p.items || [])
      .map((it) => `• ${it.bags ? it.bags + ' Bori ' : ''}${it.qty} ${it.unit} ${it.commodity} @ ₹${it.rate} = ${formatINR(it.lineTotal)}`)
      .join('\n');

    const lines = [
      `*${shop} — Digital Parchi*`,
      `${p.slipId} | ${formatBillDate(p.timestamp)} ${formatBillTime(p.timestamp)}`,
      `Customer: ${p.partyName || 'Walk-in Customer'}`,
      itemLines || 'Udhaar Recovery',
      `*Total: ${formatINR(p.netTotal)}*`,
      p.balanceDue > 0 ? `*Udhaar / Baaki: ${formatINR(p.balanceDue)}*` : 'Status: Paid'
    ]
      .filter(Boolean)
      .join('\n');

    const url = `https://wa.me/?text=${encodeURIComponent(lines)}`;
    window.open(url, '_blank', 'noopener');
  }

  function syncRateConfigUI() {
    if (el.rateModeSelect) el.rateModeSelect.value = state.rateConfig.mode || 'fat_only';
    if (el.fatMultiplierInput) el.fatMultiplierInput.value = state.rateConfig.fatOnlyMult || 9.0;
    if (el.snfMultiplierInput) el.snfMultiplierInput.value = state.rateConfig.snfAxisMult || 3.5;
  }

  function updateDairyRatesFromConfig() {
    state.rateConfig = {
      ...state.rateConfig,
      mode: el.rateModeSelect ? el.rateModeSelect.value : 'fat_only',
      fatOnlyMult: Number(el.fatMultiplierInput?.value) || 9.0,
      snfAxisMult: Number(el.snfMultiplierInput?.value) || 3.5
    };
    Parser.setRateConfig(state.rateConfig);
    Storage.saveRateConfig(state.rateConfig);
    if (state.currentParchi && Array.isArray(state.currentParchi.items)) {
      for (const it of state.currentParchi.items) {
        if (it.rateAutoCalculated && it.fat !== null) {
          const calc = Parser.calculateDairyRate(it.fat, it.snf, state.rateConfig, it.clr);
          it.rate = calc.rate;
          it.rateBreakdown = calc.breakdown;
        }
      }
      renderParchi();
    }
  }

  // ---------------------------------------------------------------------------
  // Voice Managers Initialization
  // ---------------------------------------------------------------------------

  function isAuthPromptEcho(text) {
    const lower = String(text || '').toLowerCase().trim().replace(/[.,!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!lower) return true;
    return /^(?:apna naam boliye|apni dukaan ka naam boliye|apna kaam chuniye(?: sabzi kirana dairy ya mandi)?|kaam chuniye(?: sabzi kirana dairy ya mandi)?|4 digit pin boliye|speak your name|speak your shop name|choose business(?: vegetable kirana dairy or mandi)?|speak your 4 digit pin|अपना नाम बोलिए|अपनी दुकान का नाम बोलिए)$/i.test(lower);
  }

  function initVoiceManagers() {
    if (!Speech.VoiceManager) return;

    authVoiceMgr = new Speech.VoiceManager({
      lang: state.authVoiceLang,
      continuous: true,
      onStateChange: (listening) => {
        if (el.authMicWrapper) el.authMicWrapper.classList.toggle('is-listening', listening);
        if (el.authMicStatus) {
          el.authMicStatus.textContent = listening
            ? (state.uiLang === 'en'
                ? `🔴 Listening (Step ${state.loginStep}/4) — Speak now`
                : `🔴 सुन रहा हूँ (स्टेप ${state.loginStep}/4) — अभी बोलिए`)
            : t('auth_mic_idle');
        }
      },
      onResult: ({ transcript, latestFinalChunk, isFinal, alternatives }) => {
        const altList = Array.isArray(alternatives) ? alternatives : [];
        const rawDisplay = (latestFinalChunk || altList[0] || transcript || '').trim();
        const nonEchoAlts = altList.filter((a) => !isAuthPromptEcho(a));
        const displayChunk = (!isAuthPromptEcho(rawDisplay) ? rawDisplay : nonEchoAlts[0] || '').trim();
        if (!displayChunk) return;
        if (el.authVoiceInput) el.authVoiceInput.value = displayChunk;
        if (isFinal) {
          handleAuthWizardStepAnswer(displayChunk, nonEchoAlts);
        }
      },
      onError: (errMsg) => {
        if (el.authAlertBox) {
          el.authAlertBox.classList.remove('d-none');
          el.authAlertBox.textContent = `⚠️ ${errMsg}`;
        }
      }
    });

    pinVoiceMgr = new Speech.VoiceManager({
      lang: state.authVoiceLang,
      continuous: false,
      onStateChange: (listening) => {
        if (el.savedPinMicStatus) {
          el.savedPinMicStatus.classList.toggle('d-none', !listening);
          if (listening) {
            el.savedPinMicStatus.textContent = state.uiLang === 'en'
              ? '🔴 Listening — Speak your 4-digit PIN...'
              : '🔴 सुन रहा हूँ — अपना 4-अंकों का PIN बोलें...';
          }
        }
      },
      onResult: ({ transcript, latestFinalChunk, isFinal, alternatives }) => {
        const candidates = [latestFinalChunk, ...(Array.isArray(alternatives) ? alternatives : []), transcript].filter(Boolean);
        let extracted = '';
        for (const cand of candidates) {
          const parsed = Parser.parseAuthWizardStep(4, cand);
          if (parsed.ok) {
            extracted = parsed.value;
            break;
          }
        }
        if (extracted && el.savedPinInput) {
          el.savedPinInput.value = extracted;
          if (pinVoiceMgr && pinVoiceMgr.listening) pinVoiceMgr.stop();
          submitSavedShopPin();
        } else if (isFinal && candidates[0] && el.savedPinErrorBox) {
          el.savedPinErrorBox.classList.remove('d-none');
          el.savedPinErrorBox.textContent = `⚠️ ${t('saved_pin_wrong_error')}`;
        }
      },
      onError: (errMsg) => {
        if (el.savedPinErrorBox) {
          el.savedPinErrorBox.classList.remove('d-none');
          el.savedPinErrorBox.textContent = `⚠️ ${errMsg}`;
        }
      }
    });

    stockVoiceMgr = new Speech.VoiceManager({
      lang: state.billingVoiceLang,
      onStateChange: (listening) => {
        if (el.stockMicWrapper) el.stockMicWrapper.classList.toggle('is-listening', listening);
        if (el.stockMicStatus) {
          el.stockMicStatus.textContent = listening
            ? '🔴 Sun raha hoon... (Speak stock items)'
            : 'Tap mic & speak items with qty and optional rate';
        }
      },
      onResult: ({ transcript, latestFinalChunk, isFinal }) => {
        const chunk = latestFinalChunk || transcript;
        if (el.stockVoiceInput) el.stockVoiceInput.value = chunk;
        if (isFinal && chunk) {
          applyStockUpdateText(chunk, false);
          Speech.clearAccumulatedTranscript?.();
        }
      },
      onError: (errMsg) => showToast(`⚠️ ${errMsg}`)
    });

    voiceMgr = new Speech.VoiceManager({
      lang: state.billingVoiceLang,
      onStateChange: (listening) => {
        if (el.micWrapper) el.micWrapper.classList.toggle('is-listening', listening);
        if (el.micStatusText) {
          el.micStatusText.textContent = listening ? '🔴 Sun raha hoon... (Auto-updating Bill)' : 'Tap Mic to Speak Trade';
          el.micStatusText.classList.toggle('is-listening', listening);
        }
      },
      onResult: ({ transcript, isFinal }) => {
        if (el.transcriptInput) el.transcriptInput.value = transcript;
        clearTimeout(liveDebounceTimer);
        if (isFinal) {
          processTranscript(transcript, { autoTriggered: true, fromFinal: true });
        } else {
          liveDebounceTimer = setTimeout(() => {
            processTranscript(transcript, { autoTriggered: true, fromFinal: false });
          }, 650);
        }
      },
      onError: (errMsg) => {
        if (el.speechFeedbackAlert) {
          el.speechFeedbackAlert.classList.remove('d-none');
          el.speechFeedbackAlert.textContent = `⚠️ ${errMsg}`;
        }
      }
    });

    if (!voiceMgr.supported && el.speechSupportAlert) {
      el.speechSupportAlert.classList.remove('d-none');
      el.speechSupportAlert.textContent = Speech.getUnsupportedReasonMessage
        ? Speech.getUnsupportedReasonMessage()
        : 'Live browser mic unavailable here — type Hinglish/Hindi below or tap Quick Scenarios!';
    }
  }

  // ---------------------------------------------------------------------------
  // Event Binding
  // ---------------------------------------------------------------------------

  function startMicSafely(mgr, opts) {
    const { onUnsupported, onError, onReady } = opts || {};
    if (!mgr || !mgr.supported) {
      if (onUnsupported) onUnsupported();
      return;
    }
    if (Speech.canFastStartSync && Speech.canFastStartSync()) {
      if (onReady) onReady();
      return;
    }
    if (Speech.ensureMicPermission) {
      Speech.ensureMicPermission().then((perm) => {
        if (perm && !perm.ok) {
          if (onError) onError(perm.message || 'Microphone access denied.');
          return;
        }
        if (perm && perm.prompted && typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
          window.setTimeout(() => { if (onReady) onReady(); }, 60);
        } else if (onReady) {
          onReady();
        }
      });
      return;
    }
    if (onReady) onReady();
  }

  function bindEvents() {
    el.fileProtocolDismissBtn?.addEventListener('click', () => {
      el.fileProtocolBanner?.classList.add('d-none');
    });

    // Auth language toggles (full Hindi <-> English UI translation)
    el.authLangHiBtn?.addEventListener('click', () => setUiLanguage('hi'));
    el.authLangEnBtn?.addEventListener('click', () => setUiLanguage('en'));

    // 4-Step Wizard Mic & Step Controls
    el.authMicBtn?.addEventListener('click', () => {
      updateAuthWizardUI();
      if (authVoiceMgr && authVoiceMgr.listening) {
        state.wizardActive = false;
        authVoiceMgr.stop();
        Speech.stopSpeaking?.();
        return;
      }
      startMicSafely(authVoiceMgr, {
        onUnsupported: () => {
          state.wizardActive = true;
          const msg = Speech.getUnsupportedReasonMessage
            ? Speech.getUnsupportedReasonMessage()
            : 'Mic unavailable in this browser — answer in the box below!';
          if (el.authAlertBox) {
            el.authAlertBox.classList.remove('d-none');
            el.authAlertBox.textContent = `ℹ️ ${msg}`;
          }
          Speech.speakAuthWizardStep?.(state.loginStep, null, { lang: state.authVoiceLang });
          el.authVoiceInput?.focus();
        },
        onError: (errMsg) => {
          state.wizardActive = false;
          if (el.authAlertBox) {
            el.authAlertBox.classList.remove('d-none');
            el.authAlertBox.textContent = `⚠️ ${errMsg}`;
          }
        },
        onReady: () => {
          state.wizardActive = true;
          if (el.authAlertBox) el.authAlertBox.classList.add('d-none');
          Speech.clearAccumulatedTranscript?.();
          if (Speech.speakAuthWizardStep) {
            Speech.speakAuthWizardStep(state.loginStep, authVoiceMgr, {
              lang: state.authVoiceLang,
              onEnd: () => {
                if (state.wizardActive && authVoiceMgr && !authVoiceMgr.listening) {
                  authVoiceMgr.start();
                }
              }
            });
          } else {
            authVoiceMgr.start();
          }
        }
      });
    });

    el.authWizardSteps?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-wizard-step]');
      if (!pill) return;
      state.loginStep = Number(pill.getAttribute('data-wizard-step')) || 1;
      if (state.loginStep === 3) {
        state.step3Attempts = 0;
        el.authBizChoices?.classList.remove('is-highlighted');
      }
      updateAuthWizardUI();
      if (state.wizardActive) {
        Speech.speakAuthWizardStep?.(state.loginStep, authVoiceMgr, {
          lang: state.authVoiceLang,
          onEnd: () => {
            if (state.wizardActive && authVoiceMgr && !authVoiceMgr.listening) {
              authVoiceMgr.start();
            }
          }
        });
      }
      el.authVoiceInput?.focus();
    });

    el.authBizChoices?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-biz-choice]');
      if (!chip) return;
      const choice = chip.getAttribute('data-biz-choice') || '';
      handleAuthWizardStepAnswer(choice);
    });

    el.authVoiceNextBtn?.addEventListener('click', () => {
      handleAuthWizardStepAnswer(el.authVoiceInput?.value || '');
    });

    el.authVoiceInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAuthWizardStepAnswer(el.authVoiceInput?.value || '');
      }
    });

    el.authWizardResetBtn?.addEventListener('click', () => {
      resetAuthWizard(state.wizardActive);
    });

    el.authCreateBtn?.addEventListener('click', () => {
      const res = Storage.signupAccount({
        ownerName: el.authOwnerInput?.value || '',
        shopName: el.authShopInput?.value || '',
        businessType: el.authBusinessSelect?.value || 'vegetable',
        pin: el.authPinInput?.value || '1234'
      });
      if (res.ok) {
        if (el.authAlertBox) el.authAlertBox.classList.add('d-none');
        renderSavedAccounts();
        enterAccountWorkspace(res.account);
      } else if (el.authAlertBox) {
        el.authAlertBox.classList.remove('d-none');
        el.authAlertBox.textContent = `⚠️ ${res.error}`;
      }
    });

    el.authLoginBtn?.addEventListener('click', () => {
      const id = (el.authShopInput?.value || el.authOwnerInput?.value || '').trim();
      const pin = (el.authPinInput?.value || '').trim();
      const res = Storage.loginAccount(id, pin);
      if (res.ok) {
        if (el.authAlertBox) el.authAlertBox.classList.add('d-none');
        enterAccountWorkspace(res.account);
      } else if (el.authAlertBox) {
        el.authAlertBox.classList.remove('d-none');
        el.authAlertBox.textContent = `⚠️ ${res.error}`;
      }
    });

    // 4 One-Click Demo Login Cards
    [el.demoVegBtn, el.demoKiranaBtn, el.demoDairyBtn, el.demoMandiBtn].forEach((btn) => {
      btn?.addEventListener('click', () => {
        const biz = btn.getAttribute('data-demo-biz');
        const res = Storage.loginDemoAccount(biz);
        if (res.ok) enterAccountWorkspace(res.account);
      });
    });

    el.savedAccountsList?.addEventListener('click', (e) => {
      const editBtn = e.target?.closest?.('.edit-acct-btn');
      if (editBtn) {
        openEditShopModal(editBtn.getAttribute('data-account-id'));
        return;
      }

      const deleteBtn = e.target?.closest?.('.delete-acct-btn');
      if (deleteBtn) {
        openDeleteShopModal(deleteBtn.getAttribute('data-account-id'));
        return;
      }

      const openBtn = e.target?.closest?.('.quick-acct-btn');
      const cardEl = openBtn || e.target?.closest?.('[data-shop-card]');
      if (!cardEl) return;
      const acctId = openBtn
        ? openBtn.getAttribute('data-account-id')
        : cardEl.getAttribute('data-shop-card');
      if (!acctId) return;
      openSavedShopPinModal(acctId);
    });

    // Saved Shop PIN Verification Modal Controls
    el.savedPinModalCloseBtn?.addEventListener('click', closeSavedShopPinModal);
    el.savedPinCancelBtn?.addEventListener('click', closeSavedShopPinModal);
    el.savedPinSubmitBtn?.addEventListener('click', submitSavedShopPin);
    el.savedShopPinModal?.addEventListener('click', (e) => {
      if (e.target === el.savedShopPinModal) closeSavedShopPinModal();
    });
    el.savedPinInput?.addEventListener('input', () => {
      const cleaned = String(el.savedPinInput.value || '').replace(/\D/g, '').slice(0, 4);
      if (el.savedPinInput.value !== cleaned) el.savedPinInput.value = cleaned;
      if (el.savedPinErrorBox) el.savedPinErrorBox.classList.add('d-none');
      if (cleaned.length === 4) {
        submitSavedShopPin();
      }
    });
    el.savedPinInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitSavedShopPin();
      }
    });
    el.savedPinMicBtn?.addEventListener('click', () => {
      if (pinVoiceMgr && pinVoiceMgr.listening) {
        pinVoiceMgr.stop();
        return;
      }
      startMicSafely(pinVoiceMgr, {
        onUnsupported: () => {
          if (el.savedPinErrorBox) {
            el.savedPinErrorBox.classList.remove('d-none');
            el.savedPinErrorBox.textContent = 'ℹ️ Mic unavailable here — type 4-digit PIN above.';
          }
          el.savedPinInput?.focus();
        },
        onError: (errMsg) => {
          if (el.savedPinErrorBox) {
            el.savedPinErrorBox.classList.remove('d-none');
            el.savedPinErrorBox.textContent = `⚠️ ${errMsg}`;
          }
        },
        onReady: () => {
          if (el.savedPinErrorBox) el.savedPinErrorBox.classList.add('d-none');
          Speech.clearAccumulatedTranscript?.();
          pinVoiceMgr.start();
        }
      });
    });

    // Edit Shop Modal Controls
    el.editModalCloseBtn?.addEventListener('click', closeEditShopModal);
    el.editCancelBtn?.addEventListener('click', closeEditShopModal);
    el.editSaveBtn?.addEventListener('click', handleSaveEditedShop);
    el.editShopModal?.addEventListener('click', (e) => {
      if (e.target === el.editShopModal) closeEditShopModal();
    });

    // Two-Step Delete Warning Modal Controls (Never Delete on One Click)
    el.deleteModalCloseBtn?.addEventListener('click', closeDeleteShopModal);
    el.deleteCancelBtn?.addEventListener('click', closeDeleteShopModal);
    el.deleteConfirmBtn?.addEventListener('click', handleConfirmDeleteShop);
    el.deleteShopModal?.addEventListener('click', (e) => {
      if (e.target === el.deleteShopModal) closeDeleteShopModal();
    });

    // Header Logout Button -> Opens Confirmation Warning Modal (Never 1-Click Logout)
    el.logoutBtn?.addEventListener('click', openLogoutModal);
    el.logoutModalCloseBtn?.addEventListener('click', closeLogoutModal);
    el.logoutStayBtn?.addEventListener('click', closeLogoutModal);
    el.logoutConfirmBtn?.addEventListener('click', handleConfirmLogout);
    el.logoutModal?.addEventListener('click', (e) => {
      if (e.target === el.logoutModal) closeLogoutModal();
    });

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (state.editingAccountId) closeEditShopModal();
        if (state.pendingDeleteAccountId) closeDeleteShopModal();
        if (state.logoutModalOpen) closeLogoutModal();
      });
    }

    // Workspace 4 Tabs & Global Date
    el.tabBtnBilling?.addEventListener('click', () => switchWorkspaceTab('billing'));
    el.tabBtnStock?.addEventListener('click', () => switchWorkspaceTab('stock'));
    el.tabBtnKhata?.addEventListener('click', () => switchWorkspaceTab('khata'));
    el.tabBtnEod?.addEventListener('click', () => switchWorkspaceTab('eod'));

    const applyDateSelection = (newKey) => {
      state.selectedDateKey = newKey;
      if (state.currentParchi && !state.isViewingSavedBill) {
        state.currentParchi.timestamp = getBillingNowDate().toISOString();
        state.currentParchi.slipId = Storage.peekNextSlipId(undefined, state.selectedDateKey);
        renderParchi();
      }
      refreshAllDataViews();
    };

    el.billingDateInput?.addEventListener('change', () => {
      if (el.billingDateInput.value) {
        applyDateSelection(el.billingDateInput.value);
      }
    });

    el.billingTodayBtn?.addEventListener('click', () => {
      const todayKey = Storage.toLocalDateKey(new Date());
      if (el.billingDateInput) el.billingDateInput.value = todayKey;
      applyDateSelection(todayKey);
    });

    // Billing UI + Voice Language toggles
    el.langHiBtn?.addEventListener('click', () => setUiLanguage('hi'));
    el.langEnBtn?.addEventListener('click', () => setUiLanguage('en'));

    el.micBtn?.addEventListener('click', () => {
      if (voiceMgr && voiceMgr.listening) {
        voiceMgr.stop();
        return;
      }
      startMicSafely(voiceMgr, {
        onUnsupported: () => {
          const msg = Speech.getUnsupportedReasonMessage
            ? Speech.getUnsupportedReasonMessage()
            : 'Microphone unavailable here — type transcript below or tap a preset.';
          if (el.speechSupportAlert) {
            el.speechSupportAlert.classList.remove('d-none');
            el.speechSupportAlert.textContent = msg;
          }
          el.transcriptInput?.focus();
          showToast(msg);
        },
        onError: (errMsg) => {
          if (el.speechFeedbackAlert) {
            el.speechFeedbackAlert.classList.remove('d-none');
            el.speechFeedbackAlert.textContent = `⚠️ ${errMsg}`;
          }
          showToast(`⚠️ ${errMsg}`);
        },
        onReady: () => {
          if (el.speechFeedbackAlert) el.speechFeedbackAlert.classList.add('d-none');
          if (!el.transcriptInput?.value.trim()) {
            Speech.clearAccumulatedTranscript?.();
          }
          voiceMgr.start();
        }
      });
    });

    el.transcriptInput?.addEventListener('input', () => {
      clearTimeout(liveDebounceTimer);
      liveDebounceTimer = setTimeout(() => {
        processTranscript(el.transcriptInput.value, { autoTriggered: true, fromFinal: false });
      }, 650);
    });

    el.parseTranscriptBtn?.addEventListener('click', () => {
      processTranscript(el.transcriptInput?.value || '', { autoTriggered: false, fromFinal: true });
    });

    el.clearAllBtn?.addEventListener('click', () => {
      resetActiveSlip();
      showToast('Started a fresh bill');
    });

    // Presets
    el.presetsContainer?.addEventListener('click', (e) => {
      const btn = e.target.closest('.preset-btn');
      if (!btn) return;
      const text = btn.getAttribute('data-preset-text') || '';
      if (el.transcriptInput) el.transcriptInput.value = text;
      processTranscript(text, { autoTriggered: false, fromFinal: true });
    });

    // Dairy Settings & CLR
    el.rateModeSelect?.addEventListener('change', updateDairyRatesFromConfig);
    el.fatMultiplierInput?.addEventListener('change', updateDairyRatesFromConfig);
    el.snfMultiplierInput?.addEventListener('change', updateDairyRatesFromConfig);
    el.applyClrBtn?.addEventListener('click', () => {
      const clr = parseFloat(el.clrReadingInput?.value);
      if (!Number.isFinite(clr) || clr <= 0 || !state.currentParchi || !state.currentParchi.items.length) {
        showToast('Enter valid CLR reading with a Milk item in bill');
        return;
      }
      const it = state.currentParchi.items[0];
      it.clr = clr;
      if (it.fat !== null) {
        const calc = Parser.calculateDairyRate(it.fat, null, state.rateConfig, clr);
        it.snf = calc.snf;
        it.rate = calc.rate;
        it.rateAutoCalculated = true;
        it.rateBreakdown = calc.breakdown;
      } else {
        it.snf = Parser.calculateSnfFromClr(clr, 6.0);
      }
      renderParchi();
      showToast(`CLR ${clr} applied -> SNF ${it.snf}%`);
    });

    // Dobara Boliye Clarification Controls
    el.dobaraMicBtn?.addEventListener('click', () => {
      startMicSafely(voiceMgr, {
        onUnsupported: () => {
          el.transcriptInput?.focus();
        },
        onError: (errMsg) => showToast(`⚠️ ${errMsg}`),
        onReady: () => {
          if (state.dobaraPromptHi) {
            if (voiceMgr.listening) voiceMgr.pauseForTTS();
            Speech.speakText(state.dobaraPromptHi, {
              onEnd: () => {
                if (voiceMgr.listening) {
                  voiceMgr.resumeAfterTTS();
                } else {
                  voiceMgr.start();
                }
              }
            });
          } else if (!voiceMgr.listening) {
            voiceMgr.start();
          }
        }
      });
    });
    el.dobaraDismissBtn?.addEventListener('click', clearDobaraState);

    // Inline Parchi Editing (Customer Name, Items, Udhaar/Baaki Amount)
    el.parchiTypeSelect?.addEventListener('change', () => {
      if (!state.currentParchi) return;
      state.currentParchi.tradeType = el.parchiTypeSelect.value;
      if (state.currentParchi.tradeType === 'UDHAAR') {
        state.currentParchi.hasUdhaarIntent = true;
        if (state.currentParchi.balanceDue === 0 && state.currentParchi.netTotal > 0) {
          state.currentParchi.cashPaid = 0;
          state.currentParchi.cashOnlyPaid = 0;
        }
      } else if (state.currentParchi.tradeType === 'SALE' && state.currentParchi.balanceDue > 0) {
        state.currentParchi.cashPaid = state.currentParchi.netTotal;
        state.currentParchi.cashOnlyPaid = state.currentParchi.netTotal;
        state.currentParchi.hasUdhaarIntent = false;
      }
      renderParchi();
    });

    el.parchiPartyInput?.addEventListener('input', () => {
      if (!state.currentParchi) return;
      state.currentParchi.partyName = el.parchiPartyInput.value;
      state.currentParchi.customerName = el.parchiPartyInput.value;
      if (state.awaitingField === 'party' && el.parchiPartyInput.value.trim()) {
        clearDobaraState();
      }
      renderParchi();
    });

    el.parchiItemsBody?.addEventListener('input', (e) => {
      const target = e.target;
      const idx = Number(target.getAttribute('data-idx'));
      if (!state.currentParchi || !state.currentParchi.items[idx]) return;
      const it = state.currentParchi.items[idx];
      const prevTotal = state.currentParchi.netTotal;
      if (target.classList.contains('item-comm-input')) it.commodity = target.value;
      if (target.classList.contains('item-qty-input')) {
        it.qty = parseFloat(target.value) || 0;
        it.grossQty = it.qty;
      }
      if (target.classList.contains('item-rate-input')) {
        it.rate = parseFloat(target.value) || 0;
        it.rateAutoCalculated = false;
      }
      Parser.recalculateTotals(state.currentParchi);
      if (state.currentParchi.tradeType === 'SALE' && !state.currentParchi.hasUdhaarIntent && state.currentParchi.cashPaid === prevTotal) {
        state.currentParchi.cashPaid = state.currentParchi.netTotal;
        state.currentParchi.cashOnlyPaid = state.currentParchi.netTotal;
      }
      const tr = target.closest('tr');
      const totalCell = tr ? tr.querySelector('.item-line-total') : null;
      if (totalCell) {
        totalCell.textContent = formatINR(it.lineTotal);
      }
      syncParchiSummaryUI();
    });

    el.parchiItemsBody?.addEventListener('change', (e) => {
      const target = e.target;
      if (target.classList.contains('item-unit-select')) {
        const idx = Number(target.getAttribute('data-idx'));
        if (state.currentParchi && state.currentParchi.items[idx]) {
          state.currentParchi.items[idx].unit = target.value;
          renderParchi();
        }
      }
    });

    el.parchiItemsBody?.addEventListener('click', (e) => {
      const btn = e.target.closest('.remove-item-btn');
      if (!btn || !state.currentParchi) return;
      const idx = Number(btn.getAttribute('data-idx'));
      state.currentParchi.items.splice(idx, 1);
      renderParchi();
    });

    el.addRowBtn?.addEventListener('click', () => {
      if (!state.currentParchi) return;
      const cfg = getActiveConfig();
      state.currentParchi.items.push({
        id: 'row-' + Math.random().toString(36).slice(2, 7),
        commodity: '',
        commodityHi: '',
        qty: 1,
        grossQty: 1,
        tareKg: 0,
        unit: cfg.defaultUnit || 'Kg',
        bags: null,
        fat: null,
        snf: null,
        clr: null,
        rate: 0,
        rateAutoCalculated: false,
        rateBreakdown: '',
        lineTotal: 0
      });
      renderParchi();
    });

    el.parchiUdhaarInput?.addEventListener('input', () => {
      if (!state.currentParchi) return;
      const net = Number(state.currentParchi.netTotal) || 0;
      const udhaar = Math.max(0, Math.min(net, parseFloat(el.parchiUdhaarInput.value) || 0));
      state.currentParchi.cashPaid = Math.max(0, Math.round((net - udhaar) * 100) / 100);
      state.currentParchi.cashOnlyPaid = state.currentParchi.cashPaid;
      state.currentParchi.upiPaid = 0;
      state.currentParchi.hasUdhaarIntent = udhaar > 0;
      if (udhaar > 0 && state.currentParchi.tradeType === 'SALE') {
        state.currentParchi.tradeType = 'UDHAAR';
      } else if (udhaar === 0 && state.currentParchi.tradeType === 'UDHAAR') {
        state.currentParchi.tradeType = getActiveConfig().defaultTradeType || 'SALE';
      }
      renderParchi();
    });

    // Parchi Action Buttons
    el.saveKhataBtn?.addEventListener('click', handleSaveParchi);
    el.speakHindiBtn?.addEventListener('click', handleSpeakParchi);
    el.whatsappBtn?.addEventListener('click', handleWhatsAppShare);
    el.printParchiBtn?.addEventListener('click', () => window.print());

    // Stock Tab Voice & Form Updater + Category Filter
    el.stockMicBtn?.addEventListener('click', () => {
      if (stockVoiceMgr && stockVoiceMgr.listening) {
        stockVoiceMgr.stop();
        return;
      }
      startMicSafely(stockVoiceMgr, {
        onUnsupported: () => {
          const msg = Speech.getUnsupportedReasonMessage
            ? Speech.getUnsupportedReasonMessage()
            : 'Microphone unavailable here — type stock update e.g. "tomato 5 kg, potato 6 kg"';
          showToast(msg);
          el.stockVoiceInput?.focus();
        },
        onError: (errMsg) => showToast(`⚠️ ${errMsg}`),
        onReady: () => {
          Speech.clearAccumulatedTranscript?.();
          stockVoiceMgr.start();
        }
      });
    });

    el.stockVoiceBtn?.addEventListener('click', () => {
      applyStockUpdateText(el.stockVoiceInput?.value || '', false);
    });

    el.stockVoiceInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyStockUpdateText(el.stockVoiceInput?.value || '', false);
      }
    });

    el.stkAddBtn?.addEventListener('click', () => {
      const cfg = getActiveConfig();
      const commodity = (el.stkNameInput?.value || '').trim();
      const category = el.stkCategorySelect?.value || Parser.getCategoryForCommodity(commodity, cfg.id);
      const qty = parseFloat(el.stkQtyInput?.value) || 0;
      const rate = parseFloat(el.stkRateInput?.value) || 0;
      const unit = el.stkUnitSelect?.value || cfg.defaultUnit || 'Kg';
      const threshold = parseFloat(el.stkThresholdInput?.value);
      if (!commodity) {
        showToast('Enter stock item name first');
        return;
      }
      Storage.upsertStockItem({
        commodity,
        category,
        businessType: cfg.id,
        unit,
        qty,
        rate,
        lowStockThreshold: Number.isFinite(threshold) ? threshold : 10,
        mode: 'ADD'
      });
      if (el.stkNameInput) el.stkNameInput.value = '';
      if (el.stkQtyInput) el.stkQtyInput.value = '';
      if (el.stkRateInput) el.stkRateInput.value = '';
      refreshAllDataViews();
      showToast(`📦 Added ${qty} ${unit} ${commodity} (${category})`);
    });

    el.stockSearchInput?.addEventListener('input', () => {
      state.stockSearchQuery = el.stockSearchInput.value || '';
      renderStockTable();
    });

    el.stockCategoryFilters?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stk-cat]');
      if (!btn) return;
      state.stockCategoryFilter = btn.getAttribute('data-stk-cat') || 'ALL';
      renderStockTable();
    });

    // Khata Ledger Controls
    el.lookupClearBtn?.addEventListener('click', () => {
      state.ledgerPartyFilter = '';
      el.lookupBanner?.classList.add('d-none');
      renderLedgerAndKPIs();
    });

    el.partyChipsWrap?.addEventListener('click', (e) => {
      const chip = e.target.closest('.party-chip');
      if (!chip) return;
      state.ledgerPartyFilter = chip.getAttribute('data-party') || '';
      if (state.ledgerPartyFilter) {
        renderLookupBanner(Storage.getPartyBalanceDetails(state.ledgerPartyFilter), state.ledgerPartyFilter);
      } else {
        el.lookupBanner?.classList.add('d-none');
      }
      renderLedgerAndKPIs();
    });

    el.ledgerSearchInput?.addEventListener('input', () => {
      state.ledgerSearchQuery = el.ledgerSearchInput.value || '';
      renderLedgerAndKPIs();
    });

    el.ledgerDateFilterBtn?.addEventListener('click', () => {
      state.ledgerDateOnly = !state.ledgerDateOnly;
      el.ledgerDateFilterBtn.classList.toggle('active', state.ledgerDateOnly);
      renderLedgerAndKPIs();
    });

    const setLedgerFilter = (status) => {
      state.ledgerFilterStatus = status;
      el.filterAllBtn?.classList.toggle('active', status === 'ALL');
      el.filterUdhaarBtn?.classList.toggle('active', status === 'UDHAAR');
      el.filterSettledBtn?.classList.toggle('active', status === 'SETTLED');
      renderLedgerAndKPIs();
    };
    el.filterAllBtn?.addEventListener('click', () => setLedgerFilter('ALL'));
    el.filterUdhaarBtn?.addEventListener('click', () => setLedgerFilter('UDHAAR'));
    el.filterSettledBtn?.addEventListener('click', () => setLedgerFilter('SETTLED'));

    el.ledgerTableBody?.addEventListener('click', (e) => {
      const settleBtn = e.target.closest('.settle-slip-btn');
      if (settleBtn) {
        const slipId = settleBtn.getAttribute('data-slip-id');
        const dateKey = settleBtn.getAttribute('data-date-key');
        if (Storage.markEntrySettled(slipId, undefined, dateKey)) {
          refreshAllDataViews();
          showToast(`✅ Settled Udhaar for ${slipId}`);
        }
        return;
      }
      const loadBtn = e.target.closest('.load-slip-btn');
      if (loadBtn) {
        const slipId = loadBtn.getAttribute('data-slip-id');
        const dateKey = loadBtn.getAttribute('data-date-key');
        const found = Storage.getLedger().find(
          (x) => x.slipId === slipId && (!dateKey || Storage.toLocalDateKey(x.timestamp) === dateKey)
        );
        if (found) {
          state.currentParchi = JSON.parse(JSON.stringify(found));
          state.isViewingSavedBill = true;
          renderParchi();
          switchWorkspaceTab('billing');
          showToast(`Loaded ${slipId} onto Parchi`);
        }
      }
    });

    el.exportCsvBtn?.addEventListener('click', () => {
      const csv = Storage.exportCSV();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `boli-mandi-ledger-${state.selectedDateKey}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('⬇️ Ledger CSV exported');
    });

    el.resetDemoBtn?.addEventListener('click', () => {
      Storage.resetDemoData();
      resetActiveSlip();
      refreshAllDataViews();
      showToast('↺ Account ledger & stock reset');
    });

    // End-of-Day Audio Button & Category Filter Cards
    el.eodSpeakBtn?.addEventListener('click', () => {
      const eod = Storage.getEndOfDaySummary(state.selectedDateKey);
      Speech.speakEodSummary(eod, state.activeAccount?.shopName);
    });

    const setEodBillFilter = (filterMode) => {
      state.eodBillFilter = filterMode || 'ALL';
      renderEodReport();
    };
    el.eodFilterAllCard?.addEventListener('click', () => setEodBillFilter('ALL'));
    el.eodFilterUdhaarCard?.addEventListener('click', () => setEodBillFilter('UDHAAR'));
    el.eodFilterPaidCard?.addEventListener('click', () => setEodBillFilter('PAID'));
  }

  // ---------------------------------------------------------------------------
  // Startup Initialization
  // ---------------------------------------------------------------------------

  function checkFileProtocolBanner() {
    if (!el.fileProtocolBanner) return;
    let isFile = false;
    try {
      const loc = typeof window !== 'undefined' ? window.location : root.location;
      isFile = Boolean(loc && loc.protocol === 'file:');
    } catch (_err) {
      isFile = false;
    }
    el.fileProtocolBanner.classList.toggle('d-none', !isFile);
  }

  function init() {
    initVoiceManagers();
    bindEvents();
    applyTranslations();
    checkFileProtocolBanner();

    // Always render the Login / Welcome Screen first on initial startup (never auto-login)
    exitToAuthScreen();
  }

  BoliMandi.App = {
    setUiLanguage,
    getUiLanguage: () => state.uiLang,
    applyTranslations,
    TRANSLATIONS,
    renderSavedAccounts,
    openSavedShopPinModal,
    closeSavedShopPinModal,
    submitSavedShopPin,
    openEditShopModal,
    closeEditShopModal,
    handleSaveEditedShop,
    openDeleteShopModal,
    closeDeleteShopModal,
    handleConfirmDeleteShop,
    openLogoutModal,
    closeLogoutModal,
    handleConfirmLogout,
    renderStockTable,
    renderEodReport,
    handleSaveParchi,
    setEodBillFilter: (mode) => {
      state.eodBillFilter = mode || 'ALL';
      renderEodReport();
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
