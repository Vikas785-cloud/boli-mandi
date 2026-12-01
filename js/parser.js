/**
 * Boli-Mandi Deterministic Hinglish & Hindi Voice Trade Parser
 * Zero external API keys or servers required. Runs 100% client-side.
 *
 * Exposes window.BoliMandi.Parser
 */
(function (global) {
  'use strict';

  const BoliMandi = (global.BoliMandi = global.BoliMandi || {});

  // ---------------------------------------------------------------------------
  // 1. Configurable Authentic Dairy Rate Engine (FAT-Only, Two-Axis, CLR)
  // ---------------------------------------------------------------------------

  const DEFAULT_RATE_CONFIG = {
    mode: 'auto',       // 'auto' | 'fat_only' | 'fat_snf' | 'clr'
    fatOnlyMult: 9.0,   // FAT-Only Mode: Rate = FAT% * ₹9.00
    fatAxisMult: 7.0,   // Two-Axis Mode: FAT% * ₹7.00
    snfAxisMult: 3.5    // Two-Axis Mode: SNF% * ₹3.50
  };

  let activeRateConfig = { ...DEFAULT_RATE_CONFIG };

  function getRateConfig() {
    return { ...activeRateConfig };
  }

  function setRateConfig(partial) {
    if (!partial || typeof partial !== 'object') return getRateConfig();
    if (['auto', 'fat_only', 'fat_snf', 'clr'].includes(partial.mode)) {
      activeRateConfig.mode = partial.mode;
    }
    const fatOnly = Number(partial.fatOnlyMult ?? partial.fatMultiplier);
    const fatAxis = Number(partial.fatAxisMult);
    const snfAxis = Number(partial.snfAxisMult ?? partial.snfMultiplier);
    if (Number.isFinite(fatOnly) && fatOnly > 0) activeRateConfig.fatOnlyMult = fatOnly;
    if (Number.isFinite(fatAxis) && fatAxis > 0) activeRateConfig.fatAxisMult = fatAxis;
    if (Number.isFinite(snfAxis) && snfAxis >= 0) activeRateConfig.snfAxisMult = snfAxis;
    return getRateConfig();
  }

  function round2(n) {
    const num = Number(n);
    if (!Number.isFinite(num)) return 0;
    return Math.round(num * 100) / 100;
  }

  /**
   * Richmond Lactometer Formula:
   * SNF% = (CLR / 4) + (0.21 * FAT%) + 0.36
   */
  function calculateSnfFromClr(clr, fat) {
    const c = Number(clr);
    const f = Number(fat);
    if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(f) || f < 0) return null;
    return round2(c / 4 + 0.21 * f + 0.36);
  }

  function calculateDairyRate(fat, snf, customConfig, clr) {
    const cfg = customConfig ? { ...activeRateConfig, ...customConfig } : activeRateConfig;
    const f = Number(fat);
    if (!Number.isFinite(f) || f <= 0) {
      return { rate: 0, snf: snf ?? null, clr: clr ?? null, breakdown: '' };
    }

    const hasClr = clr !== null && clr !== undefined && Number.isFinite(Number(clr)) && Number(clr) > 0;
    const clrVal = hasClr ? Number(clr) : null;
    const hasSpokenSnf = snf !== null && snf !== undefined && Number.isFinite(Number(snf)) && Number(snf) > 0;
    const derivedSnf = hasClr ? calculateSnfFromClr(clrVal, f) : null;
    const effectiveSnf = hasSpokenSnf ? Number(snf) : derivedSnf;

    let finalRate = 0;
    let breakdown = '';

    const useTwoAxis =
      cfg.mode === 'fat_snf' ||
      cfg.mode === 'clr' ||
      (cfg.mode === 'auto' && effectiveSnf !== null);

    if (cfg.mode !== 'fat_only' && useTwoAxis && effectiveSnf !== null) {
      const fatPart = round2(f * cfg.fatAxisMult);
      const snfPart = round2(effectiveSnf * cfg.snfAxisMult);
      finalRate = round2(Math.max(1, fatPart + snfPart));
      const clrPrefix = hasClr ? `CLR ${clrVal} → SNF ${effectiveSnf}% | ` : '';
      breakdown = `${clrPrefix}FAT ${f}%×₹${cfg.fatAxisMult.toFixed(2)} + SNF ${effectiveSnf}%×₹${cfg.snfAxisMult.toFixed(2)} = ₹${finalRate.toFixed(2)}/L`;
    } else {
      finalRate = round2(Math.max(1, f * cfg.fatOnlyMult));
      breakdown = `FAT ${f}% × ₹${cfg.fatOnlyMult.toFixed(2)} = ₹${finalRate.toFixed(2)}/L`;
    }

    return {
      rate: finalRate,
      snf: effectiveSnf,
      clr: clrVal,
      breakdown
    };
  }

  // ---------------------------------------------------------------------------
  // 2. Dictionaries: Commodities, Units, Hindi Numbers, Devanagari Mappings
  // ---------------------------------------------------------------------------

  const BUSINESS_PROFILES = {
    vegetable: {
      id: 'vegetable',
      label: 'Vegetable & Fruit Vendor',
      hiLabel: 'सब्जी व फल दुकान',
      icon: '🥬',
      units: ['Kg', 'Gram', 'Dhari (5 Kg)', 'Dozen', 'Crate', 'Gaddi'],
      categories: ['Sabzi (Vegetables)', 'Phal (Fruits)', 'Hari Sabzi (Leafy)'],
      defaultUnit: 'Kg',
      defaultTradeType: 'SALE',
      presets: [
        { tag: '1. Multi-Item Customer Bill', cls: 'tag-green', text: 'Seema ne 2 kilo tamatar 30 ke rate aur 3 kilo aloo 20 ke rate liya' },
        { tag: '2. Fruits & Udhaar', cls: 'tag-amber', text: 'Rahul ne 1 kilo seb 120 ke rate aur 1 kilo kela 50 ke rate liya, baad mein dega' },
        { tag: '3. Voice Stock Update', cls: 'tag-blue', text: 'stock update tamatar 5 kilo rate 30, aloo 6 kilo rate 20' },
        { tag: '4. End-of-Day Hisab', cls: 'tag-slate', text: 'Aaj ka hisab dikhao' }
      ]
    },
    kirana: {
      id: 'kirana',
      label: 'Kirana & General Store',
      hiLabel: 'किराना स्टोर',
      icon: '🏪',
      units: ['Kg', 'Gram', 'Packet', 'Piece', 'Box', 'Liter'],
      categories: ['Atta & Chawal', 'Dal & Masale', 'Oil & Packaged'],
      defaultUnit: 'Kg',
      defaultTradeType: 'SALE',
      presets: [
        { tag: '1. Grocery Sale Bill', cls: 'tag-green', text: 'Sunita ji ne 5 kilo aata 40 ke rate aur 2 packet chai 50 ke rate liya' },
        { tag: '2. Kirana Udhaar Bill', cls: 'tag-amber', text: 'Manoj ne 2 kilo chawal 60 ke rate aur 1 kilo toor dal 140 ke rate liya, udhaar likho' },
        { tag: '3. Voice Stock Update', cls: 'tag-blue', text: 'stock update chini 20 kilo rate 45, sarso tel 10 liter rate 150' },
        { tag: '4. Voice Khata Lookup', cls: 'tag-slate', text: 'Manoj ka kitna udhaar baaki hai?' }
      ]
    },
    dairy: {
      id: 'dairy',
      label: 'Milk Dairy & Collection',
      hiLabel: 'दूध डेयरी',
      icon: '🥛',
      units: ['Liter', 'Kg'],
      categories: ['Fresh Milk', 'Milk Products'],
      defaultUnit: 'Liter',
      defaultTradeType: 'PURCHASE',
      presets: [
        { tag: '1. Dairy Milk Collection', cls: 'tag-green', text: 'Mahesh bhai se 25 liter bhains ka doodh fat 6.5 rate 58 liya' },
        { tag: '2. FAT + SNF Auto-Rate', cls: 'tag-blue', text: 'Kamla Devi se 20 liter gay ka doodh fat 4.5 snf 8.5 liya, baaki udhaar' },
        { tag: '3. Voice Stock Update', cls: 'tag-amber', text: 'stock update paneer 5 kilo rate 360, dahi 10 kilo rate 80' },
        { tag: '4. Khata Lookup', cls: 'tag-slate', text: 'Mahesh bhai ka kitna udhaar baaki hai?' }
      ]
    },
    mandi: {
      id: 'mandi',
      label: 'Agricultural Mandi Agent',
      hiLabel: 'अनाज मंडी आढ़तिया',
      icon: '🌾',
      units: ['Quintal', 'Bori', 'Kg', 'Nag'],
      categories: ['Rabi Crops', 'Kharif & Spices'],
      defaultUnit: 'Quintal',
      defaultTradeType: 'PURCHASE',
      presets: [
        { tag: '1. Mandi Crop Purchase', cls: 'tag-green', text: 'Bhanwar Singh se 15 quintal sarso 5450 ke rate kharida' },
        { tag: '2. Mandi Crop Udhaar', cls: 'tag-amber', text: 'Hukmaram ko 10 quintal gehu 2450 ke rate becha, baaki udhaar' },
        { tag: '3. Voice Stock Update', cls: 'tag-blue', text: 'stock update bajra 25 quintal rate 2350, gwar 10 quintal rate 5200' },
        { tag: '4. Voice Khata Lookup', cls: 'tag-slate', text: 'Bhanwar Singh ka kitna udhaar baaki hai?' }
      ]
    }
  };

  const COMMODITY_DICT = [
    // Longer phrases first so "bhains ka doodh" matches before "bhains" or "doodh", and "sarso tel" before "sarso"
    { keys: ['bhains ka doodh', 'bhains doodh', 'buffalo milk'], name: 'Buffalo Milk', hi: 'भैंस का दूध', defaultUnit: 'Liter', isDairy: true },
    { keys: ['gay ka doodh', 'gaay ka doodh', 'cow milk'], name: 'Cow Milk', hi: 'गाय का दूध', defaultUnit: 'Liter', isDairy: true },
    { keys: ['doodh', 'dudh', 'milk'], name: 'Milk', hi: 'दूध', defaultUnit: 'Liter', isDairy: true },
    { keys: ['sarso ka tel', 'sarson ka tel', 'sarso tel', 'sarson tel', 'mustard oil'], name: 'Mustard Oil (Sarso Tel)', hi: 'सरसों तेल', defaultUnit: 'Liter' },
    { keys: ['chai patti', 'chai', 'tea'], name: 'Tea (Chai Patti)', hi: 'चाय पत्ती', defaultUnit: 'Packet' },
    { keys: ['toor dal', 'tuar dal', 'arhar dal'], name: 'Toor Dal', hi: 'तूर दाल', defaultUnit: 'Kg' },
    { keys: ['sarso', 'sarson', 'mustard'], name: 'Mustard (Sarso)', hi: 'सरसों', defaultUnit: 'Quintal' },
    { keys: ['gehu', 'gehun', 'gehoon', 'wheat'], name: 'Wheat (Gehu)', hi: 'गेहूँ', defaultUnit: 'Quintal' },
    { keys: ['bajra', 'bajri', 'pearl millet', 'millet'], name: 'Pearl Millet (Bajra)', hi: 'बाजरा', defaultUnit: 'Quintal' },
    { keys: ['kapas', 'ka paas', 'ka pas', 'narma', 'cotton', 'rui'], name: 'Cotton (Kapas)', hi: 'कपास', defaultUnit: 'Quintal' },
    { keys: ['jeera', 'jira', 'cumin'], name: 'Cumin (Jeera)', hi: 'जीरा', defaultUnit: 'Quintal' },
    { keys: ['gwar', 'guar', 'cluster bean'], name: 'Cluster Bean (Gwar)', hi: 'ग्वार', defaultUnit: 'Quintal' },
    { keys: ['chana', 'gram', 'chickpea'], name: 'Chickpea (Chana)', hi: 'चना', defaultUnit: 'Quintal' },
    { keys: ['moong', 'mung'], name: 'Moong Dal', hi: 'मूंग', defaultUnit: 'Quintal' },
    { keys: ['moth'], name: 'Moth Bean', hi: 'मोठ', defaultUnit: 'Quintal' },
    { keys: ['makka', 'maize', 'corn'], name: 'Maize (Makka)', hi: 'मक्का', defaultUnit: 'Quintal' },
    { keys: ['jowar', 'sorghum'], name: 'Sorghum (Jowar)', hi: 'ज्वार', defaultUnit: 'Quintal' },
    { keys: ['til', 'sesame'], name: 'Sesame (Til)', hi: 'तिल', defaultUnit: 'Quintal' },
    { keys: ['pyaz', 'pyaj', 'pyaaz', 'onion'], name: 'Onion (Pyaz)', hi: 'प्याज', defaultUnit: 'Kg' },
    { keys: ['aloo', 'alu', 'aaloo', 'potato'], name: 'Potato (Aloo)', hi: 'आलू', defaultUnit: 'Kg' },
    { keys: ['tamatar', 'tomato'], name: 'Tomato (Tamatar)', hi: 'टमाटर', defaultUnit: 'Kg' },
    { keys: ['palak', 'spinach'], name: 'Spinach (Palak)', hi: 'पालक', defaultUnit: 'Gaddi' },
    { keys: ['methi', 'fenugreek'], name: 'Fenugreek (Methi)', hi: 'मेथी', defaultUnit: 'Gaddi' },
    { keys: ['gobhi', 'gobi', 'cauliflower'], name: 'Cauliflower (Gobhi)', hi: 'गोभी', defaultUnit: 'Kg' },
    { keys: ['bhindi', 'okra'], name: 'Okra (Bhindi)', hi: 'भिंडी', defaultUnit: 'Kg' },
    { keys: ['dhaniya', 'coriander'], name: 'Coriander (Dhaniya)', hi: 'धनिया', defaultUnit: 'Gaddi' },
    { keys: ['mirch', 'mirchi', 'chilli'], name: 'Green Chilli (Mirch)', hi: 'हरी मिर्च', defaultUnit: 'Kg' },
    { keys: ['matar', 'peas'], name: 'Green Peas (Matar)', hi: 'मटर', defaultUnit: 'Kg' },
    { keys: ['baingan', 'brinjal'], name: 'Brinjal (Baingan)', hi: 'बैंगन', defaultUnit: 'Kg' },
    { keys: ['lauki', 'bottle gourd'], name: 'Bottle Gourd (Lauki)', hi: 'लौकी', defaultUnit: 'Kg' },
    { keys: ['gajar', 'carrot'], name: 'Carrot (Gajar)', hi: 'गाजर', defaultUnit: 'Kg' },
    { keys: ['kheera', 'khira', 'cucumber'], name: 'Cucumber (Kheera)', hi: 'खीरा', defaultUnit: 'Kg' },
    { keys: ['adrak', 'ginger'], name: 'Ginger (Adrak)', hi: 'अदरक', defaultUnit: 'Kg' },
    { keys: ['lahsun', 'garlic'], name: 'Garlic (Lahsun)', hi: 'लहसुन', defaultUnit: 'Kg' },
    { keys: ['nimbu', 'lemon'], name: 'Lemon (Nimbu)', hi: 'नींबू', defaultUnit: 'Kg' },
    { keys: ['kela', 'banana'], name: 'Banana (Kela)', hi: 'केला', defaultUnit: 'Kg' },
    { keys: ['seb', 'apple'], name: 'Apple (Seb)', hi: 'सेब', defaultUnit: 'Kg' },
    { keys: ['aam', 'mango'], name: 'Mango (Aam)', hi: 'आम', defaultUnit: 'Kg' },
    { keys: ['angoor', 'grapes'], name: 'Grapes (Angoor)', hi: 'अंगूर', defaultUnit: 'Kg' },
    { keys: ['santra', 'orange'], name: 'Orange (Santra)', hi: 'संतरा', defaultUnit: 'Kg' },
    { keys: ['papita', 'papaya'], name: 'Papaya (Papita)', hi: 'पपीता', defaultUnit: 'Kg' },
    { keys: ['anar', 'pomegranate'], name: 'Pomegranate (Anar)', hi: 'अनार', defaultUnit: 'Kg' },
    { keys: ['namak', 'salt'], name: 'Salt (Namak)', hi: 'नमक', defaultUnit: 'Packet' },
    { keys: ['cheeni', 'chini', 'sugar'], name: 'Sugar (Cheeni)', hi: 'चीनी', defaultUnit: 'Kg' },
    { keys: ['tel', 'oil', 'cooking oil'], name: 'Cooking Oil (Tel)', hi: 'तेल', defaultUnit: 'Liter' },
    { keys: ['aata', 'atta', 'flour'], name: 'Wheat Flour (Aata)', hi: 'आटा', defaultUnit: 'Kg' },
    { keys: ['dal', 'daal', 'lentils'], name: 'Toor Dal', hi: 'दाल', defaultUnit: 'Kg' },
    { keys: ['basmati rice', 'basmati chawal', 'chawal', 'rice'], name: 'Rice (Chawal)', hi: 'चावल', defaultUnit: 'Kg' },
    { keys: ['biscuit', 'biscuits'], name: 'Biscuits', hi: 'बिस्कुट', defaultUnit: 'Packet' },
    { keys: ['sabun', 'soap'], name: 'Soap (Sabun)', hi: 'साबुन', defaultUnit: 'Piece' },
    { keys: ['masala', 'spices'], name: 'Masala', hi: 'मसाला', defaultUnit: 'Packet' },
    { keys: ['surf', 'detergent'], name: 'Detergent (Surf)', hi: 'सर्फ', defaultUnit: 'Packet' },
    { keys: ['besan'], name: 'Besan', hi: 'बेसन', defaultUnit: 'Kg' },
    { keys: ['suji', 'sooji'], name: 'Suji', hi: 'सूजी', defaultUnit: 'Kg' },
    { keys: ['poha'], name: 'Poha', hi: 'पोहा', defaultUnit: 'Kg' },
    { keys: ['gud', 'jaggery'], name: 'Jaggery (Gud)', hi: 'गुड़', defaultUnit: 'Kg' },
    { keys: ['maggi', 'noodles'], name: 'Noodles (Maggi)', hi: 'मैगी', defaultUnit: 'Packet' },
    { keys: ['dhan', 'dhaan', 'paddy'], name: 'Paddy (Dhan)', hi: 'धान', defaultUnit: 'Quintal' },
    { keys: ['dahi', 'curd', 'yogurt'], name: 'Curd (Dahi)', hi: 'दही', defaultUnit: 'Kg' },
    { keys: ['makkhan', 'makhan', 'butter'], name: 'Butter (Makkhan)', hi: 'मक्खन', defaultUnit: 'Kg' },
    { keys: ['ghee'], name: 'Desi Ghee', hi: 'देसी घी', defaultUnit: 'Kg' },
    { keys: ['mawa', 'khoya'], name: 'Mawa / Khoya', hi: 'मावा', defaultUnit: 'Kg' },
    { keys: ['paneer'], name: 'Paneer', hi: 'पनीर', defaultUnit: 'Kg' },
    { keys: ['bakri', 'bakra', 'goat'], name: 'Livestock (Goat)', hi: 'बकरी/बकरा', defaultUnit: 'Head' },
    { keys: ['bhains', 'buffalo'], name: 'Livestock (Buffalo)', hi: 'भैंस', defaultUnit: 'Head' },
    { keys: ['gay', 'gaay', 'cow'], name: 'Livestock (Cow)', hi: 'गाय', defaultUnit: 'Head' },
    { keys: ['pashu', 'livestock', 'cattle'], name: 'Livestock', hi: 'पशु', defaultUnit: 'Head' }
  ];

  const UNIT_MAP = {
    liter: 'Liter', litres: 'Liter', litre: 'Liter', ltr: 'Liter', ltrs: 'Liter', l: 'Liter',
    quintal: 'Quintal', quintals: 'Quintal', qtl: 'Quintal', kwintal: 'Quintal', kuntal: 'Quintal', kantal: 'Quintal',
    kg: 'Kg', kgs: 'Kg', kilo: 'Kg', kilos: 'Kg', kilogram: 'Kg',
    gram: 'Gram', grams: 'Gram', gm: 'Gram', gms: 'Gram',
    dhari: 'Dhari (5 Kg)', dhadhi: 'Dhari (5 Kg)',
    crate: 'Crate', crates: 'Crate',
    dozen: 'Dozen', dozens: 'Dozen', darjan: 'Dozen',
    gaddi: 'Gaddi', gaddiyan: 'Gaddi',
    packet: 'Packet', packets: 'Packet', pkt: 'Packet',
    piece: 'Piece', pieces: 'Piece', pcs: 'Piece', pc: 'Piece',
    box: 'Box', boxes: 'Box', dabba: 'Box',
    bottle: 'Bottle', bottles: 'Bottle',
    ton: 'Ton', tonne: 'Ton', tonnes: 'Ton',
    bori: 'Bori', bore: 'Bori', boriyan: 'Bori', bag: 'Bag', bags: 'Bag', katta: 'Katta',
    mann: 'Mann', maund: 'Mann',
    nag: 'Nag', head: 'Head', heads: 'Head'
  };

  const BAG_UNITS = new Set(['bori', 'bore', 'boriyan', 'bag', 'bags', 'katta']);
  const WEIGHT_UNITS = new Set([
    'quintal', 'quintals', 'qtl', 'kwintal', 'kuntal', 'kantal',
    'kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'gram', 'grams', 'gm', 'gms',
    'dhari', 'dhadhi', 'ton', 'tonne', 'tonnes', 'mann', 'maund'
  ]);

  const DEVANAGARI_REPLACEMENTS = [
    [/भैंस का दूध/g, 'bhains ka doodh'],
    [/गाय का दूध/g, 'gay ka doodh'],
    [/दूध/g, 'doodh'],
    [/सरसों\s+का\s+तेल|सरसो\s+का\s+तेल|सरसों\s+तेल|सरसो\s+तेल/g, 'sarso tel'],
    [/तूर\s+दाल|अरहर\s+दाल/g, 'toor dal'],
    [/सरसों|सरसो/g, 'sarso'],
    [/गेहूं|गेहूँ/g, 'gehu'],
    [/बाजरा|बाजरी/g, 'bajra'],
    [/का\s+पास|कपास|नरमा/g, 'kapas'],
    [/जीरा/g, 'jeera'],
    [/ग्वार/g, 'gwar'],
    [/चना/g, 'chana'],
    [/मूंग/g, 'moong'],
    [/मोठ/g, 'moth'],
    [/मक्का/g, 'makka'],
    [/ज्वार/g, 'jowar'],
    [/तिल/g, 'til'],
    [/प्याज/g, 'pyaz'],
    [/आलू/g, 'aloo'],
    [/टमाटर/g, 'tamatar'],
    [/पालक/g, 'palak'],
    [/मेथी/g, 'methi'],
    [/गोभी/g, 'gobhi'],
    [/भिंडी/g, 'bhindi'],
    [/धनिया/g, 'dhaniya'],
    [/मिर्च/g, 'mirch'],
    [/मटर/g, 'matar'],
    [/बैंगन/g, 'baingan'],
    [/लौकी/g, 'lauki'],
    [/गाजर/g, 'gajar'],
    [/खीरा/g, 'kheera'],
    [/अदरक/g, 'adrak'],
    [/लहसुन/g, 'lahsun'],
    [/नींबू|निम्बू/g, 'nimbu'],
    [/केला/g, 'kela'],
    [/सेब/g, 'seb'],
    [/आम/g, 'aam'],
    [/अंगूर/g, 'angoor'],
    [/संतरा/g, 'santra'],
    [/पपीता/g, 'papita'],
    [/अनार/g, 'anar'],
    [/नमक/g, 'namak'],
    [/चीनी/g, 'cheeni'],
    [/तेल/g, 'tel'],
    [/चाय पत्ती|चाय/g, 'chai patti'],
    [/आटा/g, 'aata'],
    [/दाल/g, 'dal'],
    [/चावल/g, 'chawal'],
    [/बिस्कुट/g, 'biscuit'],
    [/साबुन/g, 'sabun'],
    [/मसाला/g, 'masala'],
    [/सर्फ/g, 'surf'],
    [/बेसन/g, 'besan'],
    [/सूजी/g, 'suji'],
    [/पोहा/g, 'poha'],
    [/गुड़/g, 'gud'],
    [/मैगी/g, 'maggi'],
    [/धान/g, 'dhan'],
    [/दही/g, 'dahi'],
    [/मक्खन/g, 'makkhan'],
    [/घी/g, 'ghee'],
    [/मावा|खोया/g, 'mawa'],
    [/पनीर/g, 'paneer'],
    [/बकरी/g, 'bakri'],
    [/बकरा/g, 'bakra'],
    [/भैंस/g, 'bhains'],
    [/गाय/g, 'gay'],
    [/लीटर|लिटर/g, 'liter'],
    [/क्विंटल|क्विण्टल|कुंतल|कुण्टल|कंटल/g, 'quintal'],
    [/किलोग्राम|किलो/g, 'kg'],
    [/ग्राम/g, 'gram'],
    [/धड़ी/g, 'dhari'],
    [/दर्जन/g, 'dozen'],
    [/क्रेट/g, 'crate'],
    [/गड्डी/g, 'gaddi'],
    [/पैकेट/g, 'packet'],
    [/पीस/g, 'piece'],
    [/बॉक्स|डब्बा/g, 'box'],
    [/बोतल/g, 'bottle'],
    [/बोरी|बोरे|बोरियां|बोरियाँ/g, 'bori'],
    [/कट्टा/g, 'katta'],
    [/नग/g, 'nag'],
    [/(?<=^|[\s,।])मन(?=$|[\s,।])/g, 'mann'],
    [/स्टॉक|माल स्टॉक/g, 'stock'],
    [/अपडेट/g, 'update'],
    [/गल्ला/g, 'galla'],
    [/दिन भर/g, 'din bhar'],
    [/आज/g, 'aaj'],
    [/यूपीआई|फोनपे|गूगल पे|पेटीएम/g, 'upi'],
    [/फैट/g, 'fat'],
    [/एसएनएफ|एस एन एफ/g, 'snf'],
    [/सीएलआर|सी एल आर/g, 'clr'],
    [/सुबह|सवेरे/g, 'subah'],
    [/शाम/g, 'shaam'],
    [/हमाली|हम्माली/g, 'hammali'],
    [/तुलाई/g, 'tulai'],
    [/कटौती/g, 'katoti'],
    [/बारदाना/g, 'bardaana'],
    [/टेयर/g, 'tare'],
    [/हिसाब/g, 'hisab'],
    [/खाते में/g, 'khate mein'],
    [/खाता/g, 'khata'],
    [/रेट|भाव|दर/g, 'rate'],
    [/रुपये|रुपए|रूपये|रुपया/g, 'rupaye'],
    [/पैसे|पैसा/g, 'paise'],
    [/कैश|नकद|नगद/g, 'cash'],
    [/जमा/g, 'jama'],
    [/बाद\s+में\s+(?:देगा|देगी|दूँगा|दूंगा|देंगे|देंगी)/g, 'baad mein dega'],
    [/उधारी/g, 'udhaari'],
    [/उधार|उधर/g, 'udhaar'],
    [/बाकी/g, 'baaki'],
    [/लिखो|लिख दो/g, 'likho'],
    [/चुकाया|चुकाए|चुकता/g, 'chukta'],
    [/कितना|कितने/g, 'kitna'],
    [/बताओ|बताइए|दिखाओ/g, 'batao'],
    [/हटा दो|निकाल दो/g, 'hata do'],
    [/सेव/g, 'save'],
    [/सुनाओ|सुनाइए/g, 'sunao'],
    [/बोलकर/g, 'bolkar'],
    [/पर्ची/g, 'parchi'],
    [/नया|नई/g, 'naya'],
    [/बिल/g, 'bill'],
    [/साफ/g, 'saaf'],
    [/डालो/g, 'daalo'],
    [/वाला/g, 'wala'],
    [/वाली/g, 'wali'],
    [/वाले/g, 'wale'],
    [/प्रति/g, 'prati'],
    [/हुआ/g, 'hua'],
    [/(?<=^|[\s,।0-9])(?:मैं|में)(?=$|[\s,।])/g, 'mein'],
    [/लिया|खरीदा|खरीदी/g, 'liya'],
    [/(?<=^|[\s,।])ली(?=$|[\s,।])/g, 'liya'],
    [/बेचा|बेची|बेच/g, 'becha'],
    [/दिया|दिए/g, 'diya'],
    [/(?<=^|[\s,।])दी(?=$|[\s,।])/g, 'diya'],
    [/हो गए|हो गया/g, 'ho gaye'],
    [/(?<=^|[\s,।])(?:है|हैं)(?=$|[\s,।])/g, 'hai'],
    [/कर दो|करो/g, 'kar do'],
    [/बदल कर|बदलकर/g, 'badal kar'],
    [/नहीं/g, 'nahi'],
    [/तथा|और/g, 'aur'],
    [/साथ में/g, 'saath mein'],
    [/भाई/g, 'bhai'],
    [/(?<=^|[\s,।])जी(?=$|[\s,।])/g, 'ji'],
    [/काका/g, 'kaka'],
    [/(?<=^|[\s,।])से(?=$|[\s,।])/g, 'se'],
    [/(?<=^|[\s,।])को(?=$|[\s,।])/g, 'ko'],
    [/(?<=^|[\s,।])ने(?=$|[\s,।])/g, 'ne'],
    [/(?<=^|[\s,।])का(?=$|[\s,।])/g, 'ka'],
    [/(?<=^|[\s,।])की(?=$|[\s,।])/g, 'ki'],
    [/(?<=^|[\s,।])के(?=$|[\s,।])/g, 'ke'],
    [/(?<=^|[\s,।])एक(?=$|[\s,।])/g, 'ek'],
    [/(?<=^|[\s,।])दो(?=$|[\s,।])/g, 'do'],
    [/(?<=^|[\s,।])तीन(?=$|[\s,।])/g, 'teen'],
    [/(?<=^|[\s,।])चार(?=$|[\s,।])/g, 'chaar'],
    [/(?<=^|[\s,।])(?:पांच|पाँच)(?=$|[\s,।])/g, 'paanch'],
    [/(?<=^|[\s,।])(?:छह|छः)(?=$|[\s,।])/g, 'chhah'],
    [/(?<=^|[\s,।])सात(?=$|[\s,।])/g, 'saat'],
    [/(?<=^|[\s,।])आठ(?=$|[\s,।])/g, 'aath'],
    [/(?<=^|[\s,।])नौ(?=$|[\s,।])/g, 'nau'],
    [/(?<=^|[\s,।])दस(?=$|[\s,।])/g, 'das'],
    [/(?<=^|[\s,।])ग्यारह(?=$|[\s,।])/g, 'gyarah'],
    [/(?<=^|[\s,।])बारह(?=$|[\s,।])/g, 'barah'],
    [/(?<=^|[\s,।])तेरह(?=$|[\s,।])/g, 'terah'],
    [/(?<=^|[\s,।])चौदह(?=$|[\s,।])/g, 'chaudah'],
    [/(?<=^|[\s,।])(?:पंद्रह|पन्द्रह)(?=$|[\s,।])/g, 'pandrah'],
    [/(?<=^|[\s,।])सोलह(?=$|[\s,।])/g, 'solah'],
    [/(?<=^|[\s,।])सत्रह(?=$|[\s,।])/g, 'satrah'],
    [/(?<=^|[\s,।])अठारह(?=$|[\s,।])/g, 'atharah'],
    [/(?<=^|[\s,।])उन्नीस(?=$|[\s,।])/g, 'unnis'],
    [/(?<=^|[\s,।])बीस(?=$|[\s,।])/g, 'bees'],
    [/(?<=^|[\s,।])पच्चीस(?=$|[\s,।])/g, 'pachees'],
    [/(?<=^|[\s,।])तीस(?=$|[\s,।])/g, 'tees'],
    [/(?<=^|[\s,।])चालीस(?=$|[\s,।])/g, 'chalees'],
    [/(?<=^|[\s,।])पचास(?=$|[\s,।])/g, 'pachaas'],
    [/(?<=^|[\s,।])साठ(?=$|[\s,।])/g, 'saath'],
    [/(?<=^|[\s,।])सत्तर(?=$|[\s,।])/g, 'sattar'],
    [/(?<=^|[\s,।])अस्सी(?=$|[\s,।])/g, 'assi'],
    [/(?<=^|[\s,।])नब्बे(?=$|[\s,।])/g, 'nabbe'],
    [/(?<=^|[\s,।])सौ(?=$|[\s,।])/g, 'sau'],
    [/हजार|हज़ार/g, 'hazaar'],
    [/आधा|आधे/g, 'aadha'],
    [/पाव/g, 'paav'],
    [/सवा/g, 'sava'],
    [/साढ़े|साढे/g, 'sadhe'],
    [/पौने/g, 'paune'],
    [/डेढ़|डेढ/g, 'dedh'],
    [/ढाई/g, 'dhai']
  ];

  const NUMBER_WORDS = {
    ek: 1,
    do: 2,
    teen: 3,
    chaar: 4, char: 4,
    paanch: 5, panch: 5,
    chhah: 6, chhe: 6, che: 6,
    saat: 7, sat: 7,
    aath: 8, ath: 8,
    nau: 9,
    das: 10,
    gyarah: 11,
    barah: 12,
    terah: 13,
    chaudah: 14,
    pandrah: 15,
    solah: 16,
    satrah: 17,
    atharah: 18,
    unnis: 19,
    bees: 20, bis: 20,
    pachees: 25, pachis: 25,
    tees: 30, tis: 30,
    chalees: 40, chalis: 40,
    pachaas: 50, pachas: 50,
    saath: 60, sath: 60,
    sattar: 70,
    assi: 80,
    nabbe: 90,
    sau: 100,
    hazaar: 1000, hajar: 1000, hazar: 1000
  };

  const DO_VERB_PRECEDERS = new Set(['kar', 'de', 'likh', 'bhej', 'bana', 'jama', 'chukta', 'badal', 'hata', 'nikal']);

  const DEV_VOWELS = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
    'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri'
  };

  const DEV_MATRAS = {
    'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo',
    'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri',
    'ं': 'n', 'ँ': 'n', 'ः': 'h'
  };

  const DEV_CONSONANTS = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
    'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
    'ष': 'sh', 'स': 's', 'ह': 'h',
    'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f'
  };

  // ---------------------------------------------------------------------------
  // 3. Normalization Helpers
  // ---------------------------------------------------------------------------

  function devanagariDigitsToAscii(str) {
    const devDigits = '०१२३४५६७८९';
    return str.replace(/[०-९]/g, (ch) => String(devDigits.indexOf(ch)));
  }

  function transliterateRemainingDevanagari(str) {
    if (!/[\u0900-\u097F]/.test(str)) return str;
    return str.replace(/[\u0900-\u097F]+/g, (word) => {
      let res = '';
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const next = word[i + 1];
        if (DEV_VOWELS[ch]) {
          res += DEV_VOWELS[ch];
        } else if (DEV_CONSONANTS[ch]) {
          res += DEV_CONSONANTS[ch];
          if (next === '्') {
            i++;
          } else if (next === 'ं' || next === 'ँ' || next === 'ः') {
            res += 'a' + DEV_MATRAS[next];
            i++;
          } else if (next && DEV_MATRAS[next]) {
            res += DEV_MATRAS[next];
            i++;
            if (word[i + 1] === 'ं' || word[i + 1] === 'ँ') {
              res += 'n';
              i++;
            }
          } else if (next && next !== '्' && i < word.length - 1) {
            res += 'a';
          }
        } else if (DEV_MATRAS[ch]) {
          res += DEV_MATRAS[ch];
        }
      }
      return res;
    });
  }

  function normalizeDevanagariWords(str) {
    let out = devanagariDigitsToAscii(str);
    for (const [pattern, replacement] of DEVANAGARI_REPLACEMENTS) {
      out = out.replace(pattern, replacement);
    }
    return transliterateRemainingDevanagari(out);
  }

  function normalizeHindiNumbers(text) {
    // Fractional prefixes: aadha (0.5), paav (0.25), dedh (1.5), dhai (2.5), sava (+0.25), sadhe (+0.5), paune (-0.25)
    let cleaned = text
      .replace(/\b(?:ek\s+)?(?:paav|pao)\s+(?!kg|kgs|kilo|liter|litre|ltr|quintal|gram|grams|gm)\b/gi, '0.25 kg ')
      .replace(/\b(?:ek\s+)?(?:paav|pao)\b/gi, '0.25')
      .replace(/\baadha\s+(?!kg|kgs|kilo|liter|litre|ltr|quintal|gram|grams|gm|sau|hazaar)\b/gi, '0.5 kg ')
      .replace(/\baadha\s+sau\b/gi, '50')
      .replace(/\baadha\s+(?:hazaar|hajar|hazar)\b/gi, '500')
      .replace(/\baadha\b/gi, '0.5')
      .replace(/\bdedh\s+sau\b/gi, '150')
      .replace(/\bdedh\s+(?:hazaar|hajar|hazar)\b/gi, '1500')
      .replace(/\bdedh\b/gi, '1.5')
      .replace(/\bdhai\s+sau\b/gi, '250')
      .replace(/\bdhai\s+(?:hazaar|hajar|hazar)\b/gi, '2500')
      .replace(/\bdhai\b/gi, '2.5')
      .replace(/\bsava\s+sau\b/gi, '125')
      .replace(/\bsava\s+(?:hazaar|hajar|hazar)\b/gi, '1250')
      .replace(/\bsava\s+(\d+(?:\.\d+)?)\b/gi, (_, n) => String(parseFloat(n) + 0.25))
      .replace(/\bpaune\s+sau\b/gi, '75')
      .replace(/\bpaune\s+(\d+(?:\.\d+)?)\b/gi, (_, n) => String(Math.max(0.75, parseFloat(n) - 0.25)));

    const wordKeys = Object.keys(NUMBER_WORDS).filter((k) => k !== 'sau' && k !== 'hazaar' && k !== 'hajar' && k !== 'hazar');
    const wordUnion = wordKeys.join('|');
    cleaned = cleaned
      .replace(new RegExp(`\\bsadhe\\s+(${wordUnion}|\\d+)\\b`, 'gi'), (_, w) => {
        const base = NUMBER_WORDS[w.toLowerCase()] ?? parseFloat(w);
        return String(base + 0.5);
      })
      .replace(new RegExp(`\\bsava\\s+(${wordUnion})\\b`, 'gi'), (_, w) => {
        const base = NUMBER_WORDS[w.toLowerCase()];
        return String(base + 0.25);
      })
      .replace(new RegExp(`\\bpaune\\s+(${wordUnion})\\b`, 'gi'), (_, w) => {
        const base = NUMBER_WORDS[w.toLowerCase()];
        return String(Math.max(0.75, base - 0.25));
      })
      .replace(/\bsava\b/gi, '1.25');

    const tokens = cleaned.split(/(\s+|[,।|;?]+)/);
    const out = [];

    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      const lower = tok.toLowerCase();

      if (!lower || /^[\s,।|;?]+$/.test(lower)) {
        out.push(tok);
        i++;
        continue;
      }

      // Guard against "saath mein" being interpreted as 60
      if (lower === 'saath') {
        let nextWord = '';
        for (let k = i + 1; k < tokens.length; k++) {
          if (tokens[k].trim()) {
            nextWord = tokens[k].trim().toLowerCase();
            break;
          }
        }
        if (nextWord === 'mein' || nextWord === 'me') {
          out.push(tok);
          i++;
          continue;
        }
      }

      // Guard against "kar do" / "de do" / "hata do"
      if (lower === 'do') {
        let prevWord = '';
        for (let k = out.length - 1; k >= 0; k--) {
          if (out[k].trim()) {
            prevWord = out[k].trim().toLowerCase();
            break;
          }
        }
        if (DO_VERB_PRECEDERS.has(prevWord)) {
          out.push(tok);
          i++;
          continue;
        }
      }

      const isNumWord = Object.prototype.hasOwnProperty.call(NUMBER_WORDS, lower);
      const isPlainNum = /^\d+(?:\.\d+)?$/.test(lower);

      if (isNumWord || isPlainNum) {
        let total = 0;
        let current = isNumWord ? NUMBER_WORDS[lower] : parseFloat(lower);
        let consumed = 1;
        let j = i + 1;
        let hasMultiplier = false;

        if (lower === 'sau' || lower === 'hazaar' || lower === 'hajar' || lower === 'hazar') {
          current = NUMBER_WORDS[lower];
          hasMultiplier = true;
        }

        while (j < tokens.length) {
          if (/^\s+$/.test(tokens[j])) {
            j++;
            continue;
          }
          const nextLower = tokens[j].toLowerCase();
          if (nextLower === 'hazaar' || nextLower === 'hajar' || nextLower === 'hazar') {
            total += (current || 1) * 1000;
            current = 0;
            consumed = j - i + 1;
            hasMultiplier = true;
            j++;
          } else if (nextLower === 'sau') {
            total += (current || 1) * 100;
            current = 0;
            consumed = j - i + 1;
            hasMultiplier = true;
            j++;
          } else if (Object.prototype.hasOwnProperty.call(NUMBER_WORDS, nextLower) && hasMultiplier) {
            current += NUMBER_WORDS[nextLower];
            consumed = j - i + 1;
            j++;
          } else if (/^\d+(?:\.\d+)?$/.test(nextLower) && hasMultiplier) {
            current += parseFloat(nextLower);
            consumed = j - i + 1;
            j++;
          } else {
            break;
          }
        }

        const finalVal = total + current;
        if (isNumWord || hasMultiplier) {
          out.push(String(finalVal));
          i += consumed;
          continue;
        }
      }

      out.push(tok);
      i++;
    }

    return out.join('');
  }

  function stripCurrencyAndNumericCommas(str) {
    return String(str || '')
      .replace(/₹\s*/g, ' ')
      .replace(/\bRs\.?\s*/gi, ' ')
      .replace(/(?<=\d),(?=\d)/g, '');
  }

  function dedupeSpeechStutters(text) {
    let out = String(text || '').replace(/\s+/g, ' ').trim();
    // Collapse consecutive repeated 1-4 word speech stutters across both Latin and Devanagari scripts
    for (let pass = 0; pass < 3; pass++) {
      out = out.replace(/(?:^|(?<=\s))(\S+(?:\s+\S+){0,3})(?:\s+\1)+(?=\s|$)/gi, '$1');
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  function normalizeTranscript(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const preClean = stripCurrencyAndNumericCommas(raw.trim());
    let text = normalizeDevanagariWords(preClean);
    text = normalizeHindiNumbers(text);
    text = dedupeSpeechStutters(text);
    return text;
  }

  function toTitleCase(str) {
    if (!str) return '';
    return str
      .trim()
      .split(/\s+/)
      .map((w) => (/^[\u0900-\u097F]/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
      .join(' ');
  }

  /**
   * Produces a script-agnostic phonetic key so Devanagari "भंवर सिंह"
   * and Latin "Bhanwar Singh" match seamlessly in Khata lookup/settlement.
   */
  function toPhoneticKey(name) {
    const raw = String(name || '').trim();
    if (!raw) return '';
    let latin = normalizeDevanagariWords(raw);
    latin = transliterateRemainingDevanagari(latin).toLowerCase();
    return latin
      .replace(/\b(?:ji|jee|bhai)\b/g, (m) => (m === 'jee' ? 'ji' : m))
      .replace(/singh/g, 'sinh')
      .replace(/w/g, 'v')
      .replace(/ee/g, 'i')
      .replace(/oo/g, 'u')
      .replace(/aa/g, 'a')
      .replace(/[^a-z0-9]/g, '');
  }

  // ---------------------------------------------------------------------------
  // 4. Entity & Intent Extractors
  // ---------------------------------------------------------------------------

  function maskNonCommodityPhrases(text) {
    // Mask "<num> gram/gm" weights (avoid matching "gram" as Chickpea) and Hindi verb "stock mein daal do" ("do" becomes "2" during normalization)
    return String(text || '')
      .toLowerCase()
      .replace(/\b\d+(?:\.\d+)?\s*(?:gram|grams|gm|gms)\b/gi, (m) => ' '.repeat(m.length))
      .replace(/\b(?:stock|khata|list|inventory)\s+(?:mein|me)\s+daal(?:\s+(?:do|2|diya|diye|dena|du))?\b/gi, (m) => ' '.repeat(m.length))
      .replace(/\bdaal\s+(?:do|diya|diye|dena|du)\b/gi, (m) => ' '.repeat(m.length));
  }

  function findCommodity(clause) {
    const lower = maskNonCommodityPhrases(clause);
    for (const item of COMMODITY_DICT) {
      for (const key of item.keys) {
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${escaped}\\b`, 'i');
        if (re.test(lower)) {
          return { name: item.name, hi: item.hi, defaultUnit: item.defaultUnit, isDairy: Boolean(item.isDairy) };
        }
      }
    }
    return null;
  }

  const STOP_TOKENS_FOR_NAME = (() => {
    const devStops = [
      'किलो', 'किलोग्राम', 'ग्राम', 'लीटर', 'लिटर', 'क्विंटल', 'क्विण्टल', 'कुंतल', 'कुण्टल', 'कंटल',
      'धड़ी', 'क्रेट', 'गड्डी', 'पैकेट', 'पीस', 'बॉक्स', 'डब्बा', 'बोतल', 'बोरी', 'बोरे', 'बोरियां', 'बोरियाँ', 'कट्टा', 'नग', 'मन',
      'दूध', 'भैंस', 'गाय', 'बकरी', 'बकरा', 'सरसों', 'सरसो', 'गेहूं', 'गेहूँ', 'बाजरा', 'बाजरी', 'कपास', 'का पास', 'नरमा',
      'जीरा', 'ग्वार', 'चना', 'मूंग', 'मोठ', 'मक्का', 'ज्वार', 'तिल', 'प्याज', 'आलू', 'टमाटर', 'पालक',
      'मेथी', 'गोभी', 'भिंडी', 'धनिया', 'मिर्च', 'मटर', 'बैंगन', 'लौकी', 'गाजर', 'खीरा', 'अदरक', 'लहसुन',
      'नींबू', 'निम्बू', 'केला', 'सेब', 'आम', 'अंगूर', 'संतरा', 'पपीता', 'अनार', 'नमक', 'चीनी', 'तेल', 'चाय',
      'आटा', 'दाल', 'चावल', 'बिस्कुट', 'साबुन', 'मसाला', 'सर्फ', 'बेसन', 'सूजी', 'पोहा', 'गुड़', 'मैगी',
      'धान', 'दही', 'मक्खन', 'घी', 'मावा', 'खोया', 'पनीर',
      'एक', 'दो', 'तीन', 'चार', 'पांच', 'पाँच', 'छह', 'छः', 'सात', 'आठ', 'नौ', 'दस',
      'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'पन्द्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस', 'पच्चीस',
      'तीस', 'चालीस', 'पचास', 'साठ', 'सत्तर', 'अस्सी', 'नब्बे', 'सौ', 'हजार', 'हज़ार',
      'आधा', 'आधे', 'पाव', 'सवा', 'साढ़े', 'साढे', 'पौने', 'डेढ़', 'डेढ', 'ढाई',
      'स्टॉक', 'अपडेट', 'रेट', 'भाव', 'दर', 'फैट', 'एसएनएफ', 'सीएलआर', 'हिसाब', 'खाता', 'खाते', 'गल्ला',
      'उधार', 'उधारी', 'बाकी', 'कैश', 'नकद', 'नगद', 'जमा', 'यूपीआई', 'हमाली', 'तुलाई', 'कटौती', 'टेयर', 'बारदाना',
      'लिया', 'खरीदा', 'खरीदी', 'बेचा', 'बेची', 'दिया', 'दिए', 'पैसे', 'पैसा', 'रुपये', 'रुपए', 'रुपया', 'कितना', 'कितने', 'बाद'
    ];
    const latinStops = [
      ...Object.keys(NUMBER_WORDS),
      ...Object.keys(UNIT_MAP),
      ...COMMODITY_DICT.flatMap((c) => c.keys),
      'aadha', 'paav', 'pao', 'sava', 'sadhe', 'paune', 'dedh', 'dhai',
      'stock', 'update', 'rate', 'bhav', 'bhaav', 'dar', 'fat', 'snf', 'clr',
      'hisab', 'hisaab', 'khata', 'khate', 'galla', 'udhaar', 'udhar', 'udhaari', 'baaki', 'baki',
      'cash', 'nakad', 'nagad', 'jama', 'upi', 'gpay', 'phonepe', 'paytm', 'online',
      'hammali', 'tulai', 'katoti', 'tare', 'bardaana', 'bardana',
      'liya', 'kharida', 'kharidi', 'becha', 'bechi', 'sold', 'bought', 'purchase', 'sale', 'bikri',
      'diya', 'diye', 'paise', 'paisa', 'rupaye', 'rs', 'inr', 'kitna', 'kitne', 'baad', 'total', 'bill', 'parchi'
    ];
    const unique = Array.from(new Set([...devStops, ...latinStops]))
      .sort((a, b) => b.length - a.length)
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return new RegExp(`(?:^|(?<=[\\s,।]))(?:\\d+(?:\\.\\d+)?|[०-९]+(?:\\.[०-९]+)?|${unique.join('|')})(?=$|[\\s,।?])`, 'i');
  })();

  function extractPartyName(rawOrNormalized) {
    let pre = stripCurrencyAndNumericCommas(rawOrNormalized)
      .replace(/(?:^|(?<=[\s,।]))(?:gaon|gram|village|tehsil|गांव|ग्राम)\s+(?:mandi\s+)?[a-zA-Z\u0900-\u097F]{2,}/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    pre = dedupeSpeechStutters(pre);
    if (!pre) return null;

    // Strip leading greeting / time modifiers ("aaj", "subah", "shaam", "namaste")
    const trimmedStart = pre.replace(/^(?:aaj|abhi|subah|shaam|savere|namaste|hello|आज|अभी|सुबह|शाम|नमस्ते)[\s,।]+/i, '').trim();
    const working = trimmedStart || pre;

    // Truncate everything from the first number, quantity, unit, commodity, or command keyword onward
    const stopIdx = working.search(STOP_TOKENS_FOR_NAME);
    const hasFollowingTradeToken = stopIdx > 0;
    const prefix = (stopIdx === -1 ? working : working.slice(0, stopIdx)).replace(/[,।.?!]+$/g, '').trim();
    if (!prefix) return null;

    const nonNames = new Set([
      'nahi', 'aur', 'and', 'cash', 'upi', 'jama', 'baaki', 'baki', 'udhaar', 'udhar', 'udhaari', 'rate', 'fat', 'snf', 'clr',
      'liter', 'quintal', 'kg', 'kilo', 'gram', 'dhari', 'crate', 'gaddi', 'packet', 'piece', 'box', 'bottle', 'bori', 'stock',
      'total', 'bill', 'parchi', 'rupaye', 'paise', 'isme', 'usme', 'unse', 'unko', 'aaj', 'din', 'bhar', 'galla', 'ek', 'do',
      'bhains', 'gay', 'gaay', 'doodh', 'sarso', 'gehu', 'hammali', 'tulai', 'hisab', 'khata', 'kitna', 'update', 'add',
      'aloo', 'pyaz', 'pyaaz', 'tamatar', 'palak', 'gobhi', 'namak', 'cheeni', 'tel', 'aata', 'dal', 'chawal',
      'hello', 'namaste', 'kaise', 'mausam', 'accha', 'hai', 'hoon', 'ka', 'ke', 'ki', 'ko', 'ne', 'se', 'mein', 'me', 'par',
      'ya', 'bhi', 'toh', 'kya', 'kaun', 'dikhao', 'batao', 'sunao',
      'नहीं', 'और', 'कैश', 'जमा', 'बाकी', 'उधार', 'रेट', 'भाव', 'लीटर', 'क्विंटल', 'किलो', 'बोरी', 'स्टॉक',
      'रुपये', 'पैसे', 'भैंस', 'गाय', 'दूध', 'सरसों', 'गेहूं', 'गेहूँ', 'बकरी', 'जीरा', 'कपास', 'बाजरा', 'ग्वार',
      'आलू', 'प्याज', 'टमाटर', 'नमक', 'चीनी', 'तेल', 'आटा', 'दाल', 'चावल', 'गल्ला', 'आज', 'दिन', 'भर',
      'हिसाब', 'खाता', 'कितना', 'है', 'हूँ', 'हूं', 'में', 'मैं', 'का', 'के', 'की', 'को', 'ने', 'से'
    ]);

    const postPos = '(?:se|ko|ne|ka|ki|ke|से|को|ने|का|की|के)';
    const wordPat = `(?:&|[a-zA-Z\\u0900-\\u097F=()-]{2,})`;
    const partyRegex = new RegExp(
      `(?:^|[,\\.\\n।]\\s*)(${wordPat}(?:\\s+(?!${postPos}(?:\\s|$))${wordPat}){0,3})\\s+${postPos}(?=\\s|$)`,
      'i'
    );
    const match = prefix.match(partyRegex);
    if (match && match[1]) {
      let candidate = match[1].trim();
      const words = candidate.split(/\s+/);
      if (words.some((w) => nonNames.has(w.toLowerCase()))) {
        return null;
      }
      if (words.length >= 3 && (words[words.length - 1] === 'जी' || words[words.length - 1].toLowerCase() === 'ji')) {
        words.pop();
        candidate = words.join(' ');
      }
      return toTitleCase(candidate);
    }

    // Fallback when customer name precedes quantity/unit/commodity directly without a postposition
    // e.g. "राम 400 किलो गेहूं राम राम" -> "राम"
    if (hasFollowingTradeToken) {
      let words = prefix.split(/\s+/).filter(Boolean);
      while (words.length > 1 && ['जी', 'ji', 'ka', 'ke', 'ki', 'ne', 'se', 'ko', 'de', 'di', 'do', 'le', 'lo', 'dena', 'lena', 'का', 'के', 'की', 'ने', 'से', 'को', 'दे', 'दी', 'दो', 'ले', 'लो'].includes(words[words.length - 1].toLowerCase())) {
        words.pop();
      }
      if (words.length >= 1 && words.length <= 3 && !words.some((w) => nonNames.has(w.toLowerCase()) || /^\d/.test(w))) {
        return toTitleCase(words.join(' '));
      }
    }

    return null;
  }

  function extractVillage(text) {
    // Ignore weight phrases like "500 gram" so "gram" is only matched as village prefix
    const cleaned = text.replace(/\b\d+(?:\.\d+)?\s*gram\b/gi, ' ');
    const match = cleaned.match(/\b(?:gaon|gram|village|tehsil)\s+([a-zA-Z\u0900-\u097F]{2,})(?:\s+(?!(?:se|ko|ne|ka|ki|ke|mein|par)\b)([a-zA-Z\u0900-\u097F]{2,}))?/i);
    if (match && match[1]) {
      const combined = match[2] ? `${match[1]} ${match[2]}` : match[1];
      return toTitleCase(combined);
    }
    return null;
  }

  function isEodSummaryTranscript(text, partyName) {
    const lower = text.toLowerCase();
    if (partyName || findCommodity(lower)) return false;
    return (
      /\b(?:aaj\s+ka\s+(?:hisab|hisaab|galla|bikri)|din\s+bhar\s+ka\s+(?:hisab|hisaab|galla|bikri)|galla\s+(?:dikhao|batao|sunao|check)|eod\s*(?:report|summary|hisab)?|end\s+of\s+day)\b/i.test(lower) ||
      /(?:आज\s+का\s+(?:हिसाब|गल्ला|बिक्री)|दिन\s*भर\s+का\s+(?:हिसाब|गल्ला)|गल्ला\s+(?:दिखाओ|बताओ|सुनाओ))/i.test(lower)
    );
  }

  function isStockAddTranscript(text, partyName) {
    const lower = text.toLowerCase();
    if (/\bstock\b.*\b(?:add|daal|daalo|update|jama|kar)\b|\b(?:update|add)\s+stock\b|\bstock\s+mein\b|\badd\s+to\s+stock\b/i.test(lower)) {
      return true;
    }
    // Restock phrasing without supplier party name: "aaj 100 kilo pyaaz 25 ke bhav kharida"
    if (!partyName && /\b(?:kharida|kharidi)\b/i.test(lower) && Boolean(findCommodity(lower))) {
      return true;
    }
    return false;
  }

  function isLookupTranscript(text) {
    const lower = text.toLowerCase();
    // Avoid misclassifying trades that contain "ka" or "ke hisab se"
    if (findCommodity(lower)) return false;
    if (isEodSummaryTranscript(lower, null)) return false;
    const hasLookupIntent =
      /\b(?:kitna|kitne)\s+(?:udhaar|udhar|baaki|baki|paisa|paise|rupaye|balance|hisab|hisaab)\b/i.test(lower) ||
      /\b(?:udhaar|udhar|baaki|baki|hisab|hisaab|khata|balance)\s+(?:batao|bataye|bataiye|dikhao|check|kitna|hai)\b/i.test(lower) ||
      /\bka\s+(?:hisab|hisaab|khata|udhaar|udhar|balance)\b/i.test(lower) ||
      /\b(?:hisab|hisaab)\s+pucho\b/i.test(lower);
    return hasLookupIntent;
  }

  function isCorrectionTranscript(text) {
    const lower = text.toLowerCase();
    return (
      /\bnahi\b.*\bkar\s*do\b/i.test(lower) ||
      /\bbadal\s*kar\b/i.test(lower) ||
      /\bchange\b/i.test(lower) ||
      /\bki\s+jagah\b/i.test(lower) ||
      /\bgalti\s+se\b/i.test(lower) ||
      /\bcorrection\b/i.test(lower) ||
      /\b(?:hata|nikal|delete|remove)\s*(?:do|kar\s*do)?\b/i.test(lower) ||
      /\b(\d+(?:\.\d+)?)\s+nahi\s+(\d+(?:\.\d+)?)\b/i.test(lower) ||
      (!findCommodity(lower) && /\b(?:cash|nakad|jama|upi|rate|bhav|fat|snf|hammali|tulai)\b.*\bkar\s*do\b/i.test(lower))
    );
  }

  function isSettlementTranscript(text) {
    const lower = text.toLowerCase();
    if (isLookupTranscript(lower)) return false;
    const hasSettlementSignal =
      /\b(?:baaki|udhaar|udhar|hisaab|hisab)\s+(?:jama|chukta|clear|wapas|diya|diye|kar\s*diye|kar\s*diya)\b/i.test(lower) ||
      /\bjama\s+kar\s+(?:diye|diya|rahe|raha)\b/i.test(lower) ||
      /\bjama\s+(?:kiye|kiya)\b/i.test(lower) ||
      /\bhisab\s+chukta\b/i.test(lower) ||
      /\budhaar\s+(?:chukta|chukaya|wapas|paid|settle|settled)\b/i.test(lower) ||
      /\bpayment\s+(?:jama|diya|kar\s*diya|kar\s*diye|wapas)\b/i.test(lower);

    if (!hasSettlementSignal) return false;
    return !findCommodity(lower);
  }

  function hasUdhaarKeyword(text) {
    const lower = String(text || '').toLowerCase();
    return /\b(?:udhaar|udhar|udhaari|baaki|baki|khate\s+mein\s+likho|baad\s+mein\s+(?:dega|degi|dunga|denge|dengi)|baad\s+me\s+(?:dega|degi|dunga|denge|dengi))\b/i.test(lower);
  }

  function detectTradeType(text, cashInfo, partyName, businessType) {
    const lower = text.toLowerCase();
    if (isEodSummaryTranscript(lower, partyName)) return 'EOD_SUMMARY';
    if (isStockAddTranscript(lower, partyName)) return 'STOCK_ADD';
    if (isLookupTranscript(lower)) return 'LOOKUP';
    if (isSettlementTranscript(lower)) return 'SETTLEMENT';

    const hasTradeActionVerb = /\b(?:liya|li|kharida|kharidi|purchase|bought|becha|bechi|sold|bikri)\b/i.test(lower);
    const isRetailCustomerTake = /\bne\b[^,]*\b(?:liya|li)\b/i.test(lower) && !/\bse\b/i.test(lower);
    const hasStrictUdhaarPhrase =
      /\b(?:ke\s+paise\s+baaki|paise\s+baaki\s+hai|baaki\s+likho|udhaar\s+likho|khate\s+mein\s+likho|udhaari|baad\s+mein\s+(?:dega|degi|dunga|denge|dengi)|baad\s+me\s+(?:dega|degi|dunga|denge|dengi))\b/i.test(lower) ||
      (/\budhaar\b/i.test(lower) && (!hasTradeActionVerb || isRetailCustomerTake)) ||
      (/\bbaaki\b/i.test(lower) && isRetailCustomerTake);

    if (hasStrictUdhaarPhrase && !(cashInfo && cashInfo.fullPaid)) {
      return 'UDHAAR';
    }

    // Retail customer taking items from shop ("Ram ne 2 kilo aloo liya") -> SALE
    if (isRetailCustomerTake) {
      return 'SALE';
    }

    if (/\b(?:becha|bechi|bech|sale|sold|bikri)\b/i.test(lower) || /\bko\b[^,]*\b(?:diya|diye)\b/i.test(lower)) {
      if (/\b(?:liya|li|kharida|kharidi|purchase|bought)\b/i.test(lower) && !/\b(?:becha|bechi|sold|bikri)\b/i.test(lower)) {
        return 'PURCHASE';
      }
      return 'SALE';
    }
    if (/\b(?:liya|li|kharida|kharidi|purchase|bought|kharid)\b/i.test(lower) || /\bse\b/i.test(lower)) {
      return 'PURCHASE';
    }
    if (businessType === 'vegetable' || businessType === 'kirana') {
      return 'SALE';
    }
    return 'PURCHASE';
  }

  function detectDairyShift(text, nowDate) {
    const lower = String(text || '').toLowerCase();
    if (/\b(?:subah|morning|savere|pratah)\b/i.test(lower)) return 'Morning';
    if (/\b(?:shaam|sham|evening|raat|sandhya)\b/i.test(lower)) return 'Evening';
    const d = nowDate instanceof Date && !Number.isNaN(nowDate.getTime()) ? nowDate : new Date();
    return d.getHours() < 14 ? 'Morning' : 'Evening';
  }

  /**
   * Extract Hammali / Tulai / Katoti rupee deductions AND optional Tare / Bardaana weight or fee.
   */
  function extractDeductions(text) {
    const lower = text.toLowerCase();
    let total = 0;
    let tareKg = 0;
    let tarePerBagKg = 0;
    const parts = [];

    const hammaliMatch =
      lower.match(/\bhammali\s*(?:charges?|kharch|ka|ke)?\s*(\d+(?:\.\d+)?)\b/i) ||
      lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs)?\s*hammali\b/i);
    if (hammaliMatch) {
      const amt = parseFloat(hammaliMatch[1]) || 0;
      total += amt;
      parts.push(`Hammali ₹${amt}`);
    }

    const tulaiMatch =
      lower.match(/\btulai\s*(?:charges?|kharch|ka|ke)?\s*(\d+(?:\.\d+)?)\b/i) ||
      lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs)?\s*tulai\b/i);
    if (tulaiMatch) {
      const amt = parseFloat(tulaiMatch[1]) || 0;
      total += amt;
      parts.push(`Tulai ₹${amt}`);
    }

    const katotiMatch =
      lower.match(/\b(?:katoti|deduction|mandi\s*kharch)\s*(?:charges?|ka|ke)?\s*(\d+(?:\.\d+)?)\b/i) ||
      lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs)?\s*(?:katoti|deduction)\b/i);
    if (katotiMatch) {
      const amt = parseFloat(katotiMatch[1]) || 0;
      total += amt;
      parts.push(`Katoti ₹${amt}`);
    }

    // Tare / Bardaana: weight-based ("tare 500 gram per bori", "tare 10 kg") OR rupee fee ("tare 100 rupaye")
    const tarePerBagMatch = lower.match(/\b(?:tare|bardaana|bardana)\s*(\d+(?:\.\d+)?)\s*(kg|kilo|gram|g)\s*(?:per|prati|har)\s*(?:bori|bag|katta)\b/i);
    const tareWeightMatch = !tarePerBagMatch && lower.match(/\b(?:tare|bardaana|bardana)\s*(\d+(?:\.\d+)?)\s*(kg|kilo|gram|g)\b/i);
    const tareRupeeMatch =
      !tarePerBagMatch &&
      !tareWeightMatch &&
      (lower.match(/\b(?:tare|bardaana|bardana)\s*(?:charges?|ka|ke)?\s*(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs)\s*(?:tare|bardaana|bardana)\b/i));

    if (tarePerBagMatch) {
      const val = parseFloat(tarePerBagMatch[1]) || 0;
      const unit = tarePerBagMatch[2].toLowerCase();
      tarePerBagKg = unit === 'gram' || unit === 'g' ? val / 1000 : val;
    } else if (tareWeightMatch) {
      const val = parseFloat(tareWeightMatch[1]) || 0;
      const unit = tareWeightMatch[2].toLowerCase();
      tareKg = unit === 'gram' || unit === 'g' ? val / 1000 : val;
    } else if (tareRupeeMatch) {
      const amt = parseFloat(tareRupeeMatch[1]) || 0;
      total += amt;
      parts.push(`Tare ₹${amt}`);
    }

    return {
      amount: round2(total),
      tareKg: round2(tareKg),
      tarePerBagKg,
      note: parts.join(' + ')
    };
  }

  function extractCashPaid(text) {
    const lower = text.toLowerCase();

    if (/\b(?:poora|pura|full|sab)\s+(?:cash|upi|jama|paid|payment)\b/i.test(lower) && !/\b\d+\s*(?:cash|upi|jama)\b/i.test(lower)) {
      return { fullPaid: true, amount: null, cashOnlyPaid: null, upiPaid: 0 };
    }
    if (/\b(?:sab|poora|pura)\s+udhaar\b/i.test(lower)) {
      return { fullPaid: false, amount: 0, cashOnlyPaid: 0, upiPaid: 0 };
    }

    // Check explicit UPI / digital payment amount ("50 upi", "upi 200")
    let upiPaid = 0;
    const upiMatch =
      lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:upi|gpay|phonepe|paytm|online)\b/i) ||
      lower.match(/\b(?:upi|gpay|phonepe|paytm|online)\s*(?:kiya|kiye|hua|diya|=|:)?\s*(\d+(?:\.\d+)?)\b/i);
    if (upiMatch && upiMatch[1]) {
      upiPaid = parseFloat(upiMatch[1]) || 0;
    }

    // Strip UPI segment before checking cash/jama patterns so "50 cash aur 50 upi diya" gives cashOnly=50, upi=50
    const withoutUpi = lower
      .replace(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:upi|gpay|phonepe|paytm|online)\b/gi, '')
      .replace(/\b(?:upi|gpay|phonepe|paytm|online)\s*(?:kiya|kiye|hua|diya|=|:)?\s*\d+(?:\.\d+)?\b/gi, '');

    let cashOnlyPaid = 0;
    let foundCash = false;
    const patterns = [
      /(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:baaki\s+)?(?:cash|nakad|nagad|jama|paid|advance)\b/i,
      /\b(?:cash|nakad|nagad|jama|paid|advance)\s*(?:kiya|kiye|hua|huye|ho\s*gaye|hai|=|:)?\s*(\d+(?:\.\d+)?)\b/i,
      /(\d+(?:\.\d+)?)\s*(?:rupaye|rs)\s*(?:de\s*diya|de\s*diye|jama\s*ho\s*gaye|jama\s*kar\s*diye|jama\s*kiye|wapas\s*diye|diya|diye)\b/i,
      /(\d+(?:\.\d+)?)\s*(?:de\s*diya|de\s*diye|jama\s*ho\s*gaye|jama\s*kar\s*diye|jama\s*kiye|wapas\s*diye)\b/i
    ];

    for (const pat of patterns) {
      const m = withoutUpi.match(pat);
      if (m && m[1]) {
        cashOnlyPaid = parseFloat(m[1]) || 0;
        foundCash = true;
        break;
      }
    }

    if (foundCash || upiPaid > 0) {
      return {
        fullPaid: false,
        amount: round2(cashOnlyPaid + upiPaid),
        cashOnlyPaid: round2(cashOnlyPaid),
        upiPaid: round2(upiPaid)
      };
    }

    return null;
  }

  const MULTI_SPLIT_UNIT_PATTERN = '(?:liter|litres|litre|ltr|ltrs|quintal|quintals|qtl|kwintal|kuntal|kantal|kg|kgs|kilo|kilos|kilogram|gram|grams|gm|gms|dhari|dhadhi|dozen|dozens|darjan|crate|crates|gaddi|gaddiyan|packet|packets|pkt|pkts|piece|pieces|pcs|pc|box|boxes|dabba|bottle|bottles|ton|tonne|tonnes|bori|bore|boriyan|bag|bags|katta|mann|maund|nag|head|heads)';
  const QTY_UNIT_TEST_RE = new RegExp(`\\d+(?:\\.\\d+)?\\s*${MULTI_SPLIT_UNIT_PATTERN}\\b`, 'i');
  const TRAILING_QTY_UNIT_RE = new RegExp(`(?:^|\\s)((?:\\d+(?:\\.\\d+)?\\s*${MULTI_SPLIT_UNIT_PATTERN}\\b\\s*)+)$`, 'i');

  function findAllCommodityHits(text) {
    const masked = maskNonCommodityPhrases(text);

    const rawHits = [];
    for (const entry of COMMODITY_DICT) {
      for (const key of entry.keys) {
        const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${escaped}\\b`, 'gi');
        let m;
        while ((m = re.exec(masked)) !== null) {
          rawHits.push({ start: m.index, end: m.index + m[0].length, entry });
        }
      }
    }
    rawHits.sort((a, b) => (a.start - b.start) || ((b.end - b.start) - (a.end - a.start)));
    const nonOverlapping = [];
    let lastEnd = -1;
    const seenInChunk = new Set();
    for (const hit of rawHits) {
      if (hit.start >= lastEnd) {
        lastEnd = hit.end;
        // Skip speech stutters repeating the same commodity within a single comma-free chunk (e.g. "kapas ... ka pas")
        if (!seenInChunk.has(hit.entry.name)) {
          seenInChunk.add(hit.entry.name);
          nonOverlapping.push(hit);
        }
      }
    }
    return nonOverlapping;
  }

  /**
   * Splits transcripts into individual item clauses even when users omit commas,
   * "aur", or "and" (e.g., "Sunitaji de kilo gehu 1kg sugar 5kg" -> two items).
   */
  function splitMultiItemClauses(text) {
    const baseChunks = String(text || '')
      .split(/\s*(?:,|\baur\b|\band\b|\bsaath\s+mein\b)\s*/i)
      .map((c) => c.trim())
      .filter(Boolean);

    const out = [];
    for (const chunk of baseChunks) {
      const hits = findAllCommodityHits(chunk);
      if (hits.length <= 1) {
        out.push(chunk);
        continue;
      }

      let prevCut = 0;
      for (let i = 0; i < hits.length - 1; i++) {
        const cur = hits[i];
        const next = hits[i + 1];
        const beforeCur = chunk.slice(prevCut, cur.start);
        const between = chunk.slice(cur.end, next.start);
        const afterNextLimit = i + 2 < hits.length ? hits[i + 2].start : chunk.length;
        const afterNext = chunk.slice(next.end, afterNextLimit);

        let splitPos = next.start;
        const beforeHasQty = QTY_UNIT_TEST_RE.test(beforeCur) || /\b\d+(?:\.\d+)?\s*$/.test(beforeCur);
        const afterHasQty = QTY_UNIT_TEST_RE.test(afterNext);
        const trailingQtyMatch = between.match(TRAILING_QTY_UNIT_RE);

        if (trailingQtyMatch) {
          const allQtyInBetween = [...between.matchAll(new RegExp(QTY_UNIT_TEST_RE.source, 'gi'))];
          if (!beforeHasQty && afterHasQty && allQtyInBetween.length <= 1) {
            // Quantity after Item 1 belongs to Item 1 because Item 2 already has its own quantity after it (e.g., "gehu 1kg sugar 5kg")
            splitPos = next.start;
          } else {
            const matchOffset = between.length - trailingQtyMatch[1].length;
            splitPos = cur.end + matchOffset;
          }
        } else if (!afterHasQty) {
          const bareNumMatch = between.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*$/);
          if (bareNumMatch && !/(?:rate|bhav|bhaav|dar|fat|snf|clr|rupaye|rs|inr|mein|me|ke|ka|ki|@)\s*\d+(?:\.\d+)?\s*$/i.test(between)) {
            splitPos = cur.end + (between.length - bareNumMatch[1].length);
          }
        }

        const part = chunk.slice(prevCut, splitPos).trim();
        if (part) out.push(part);
        prevCut = splitPos;
      }
      const tail = chunk.slice(prevCut).trim();
      if (tail) out.push(tail);
    }
    return out;
  }

  /**
   * Parse a single clause for item attributes (commodity, qty, unit, bags, fat, snf, rate).
   */
  function parseItemClause(clause, rateConfig, clauseOpts) {
    const lower = clause.toLowerCase();
    const commodity = findCommodity(lower);

    // Strip payment & deduction sub-phrases
    const cleanForItem = lower
      .replace(/\b\d+(?:\.\d+)?\s*(?:rupaye|rs|inr)?\s*(?:cash|nakad|nagad|jama|paid|upi|gpay|phonepe|paytm|online|de\s*diya|de\s*diye|jama\s*ho\s*gaye|hammali|tulai|katoti|tare|bardaana|bardana)\b/gi, '')
      .replace(/\b(?:cash|nakad|nagad|jama|paid|upi|gpay|phonepe|paytm|online|hammali|tulai|katoti)\s*\d+(?:\.\d+)?(?:\s*(?:rupaye|rs|inr))?\b/gi, '')
      .replace(/\b(?:tare|bardaana|bardana)\s*\d+(?:\.\d+)?\s*(?:kg|kilo|gram|grams|gm|g)?(?:\s*(?:per|prati|har)\s*(?:bori|bag|katta))?\b/gi, '');

    // Extract Fat %
    let fat = null;
    const fatMatch =
      cleanForItem.match(/\bfat\s*(?:hai|=|:)?\s*(\d+(?:\.\d+)?)\s*%?/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*%?\s*fat\b/i);
    if (fatMatch) {
      fat = parseFloat(fatMatch[1]);
    }

    // Extract SNF %
    let snf = null;
    const snfMatch =
      cleanForItem.match(/\bsnf\s*(?:hai|=|:)?\s*(\d+(?:\.\d+)?)\s*%?/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*%?\s*snf\b/i);
    if (snfMatch) {
      snf = parseFloat(snfMatch[1]);
    }

    // Extract CLR (Lactometer reading)
    let clr = null;
    const clrMatch =
      cleanForItem.match(/\bclr\s*(?:hai|=|:)?\s*(\d+(?:\.\d+)?)\b/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*clr\b/i);
    if (clrMatch) {
      clr = parseFloat(clrMatch[1]);
    }

    // Extract Rate (explicit: "rate 100", "@ 100", "100 ke rate", "100 rupaye liter" + implicit: "₹5000 मैं / 5000 mein / 100 prati / 100 hisab se / 100 wala")
    let rate = null;
    const rateMatch =
      cleanForItem.match(/(?:\b(?:rate|bhav|bhaav|dar)\b|@)\s*(?:hai|=|:)?\s*(\d+(?:\.\d+)?)\b/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:ke|ka|ki)?\s*(?:rate|bhav|bhaav|dar)\b/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|\/)\s*(?:prati|per|ke\s*hisab\s*se|ka)?\s*(?:liter|litres|litre|ltr|quintal|qtl|kuntal|kantal|kg|kilo|gram|dhari|crate|gaddi|packet|pkt|piece|pcs|box|bottle|ton|bori|bore|mann|nag|head)?\b/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:mein|me|prati|ke\s+hisab\s+se|hisab\s+se|wala|wali|wale)\b/i) ||
      cleanForItem.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)\b/i);
    if (rateMatch) {
      rate = parseFloat(rateMatch[1]);
    }

    // Extract all "<number> <unit>" pairs so "20 bori sarso 10 quintal" captures BOTH bags=20 AND qty=10 Quintal!
    const unitPattern = '(liter|litres|litre|ltr|ltrs|quintal|quintals|qtl|kwintal|kuntal|kantal|kg|kgs|kilo|kilos|kilogram|gram|grams|gm|gms|dhari|dhadhi|dozen|dozens|darjan|crate|crates|gaddi|gaddiyan|packet|packets|pkt|pkts|piece|pieces|pcs|pc|box|boxes|dabba|bottle|bottles|ton|tonne|tonnes|bori|bore|boriyan|bag|bags|katta|mann|maund|nag|head|heads)';
    const qtyUnitGlobal = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unitPattern}\\b`, 'gi');
    const matches = [...cleanForItem.matchAll(qtyUnitGlobal)];

    let qty = null;
    let unit = null;
    let bags = null;

    if (matches.length > 0) {
      const bagMatch = matches.find((m) => BAG_UNITS.has(m[2].toLowerCase()));
      const weightOrOtherMatch = matches.find((m) => !BAG_UNITS.has(m[2].toLowerCase()));

      if (bagMatch && weightOrOtherMatch) {
        bags = parseFloat(bagMatch[1]);
        qty = parseFloat(weightOrOtherMatch[1]);
        unit = UNIT_MAP[weightOrOtherMatch[2].toLowerCase()] || toTitleCase(weightOrOtherMatch[2]);
      } else {
        const primary = weightOrOtherMatch || bagMatch || matches[0];
        qty = parseFloat(primary[1]);
        unit = UNIT_MAP[primary[2].toLowerCase()] || toTitleCase(primary[2]);
        if (bagMatch && primary === bagMatch) {
          bags = qty;
        }
      }
    } else if (commodity) {
      const withoutRateSub = cleanForItem
        .replace(/(?:\b(?:rate|bhav|bhaav|dar)\b|@)\s*(?:hai|=|:)?\s*\d+(?:\.\d+)?/gi, ' ')
        .replace(/\d+(?:\.\d+)?\s*(?:rupaye|rs|inr)?\s*(?:ke|ka|ki)?\s*(?:rate|bhav|bhaav|dar|mein|me|wala|wali|wale)\b/gi, ' ');
      const beforeCommodity = withoutRateSub.match(/(\d+(?:\.\d+)?)\s+(?:(?:desi|taaza|taza|hari|lal|sukha|pakka|kachcha)\s+){0,2}(?:bhains|gay|gaay|bakri|bakra|doodh|sarso|gehu|bajra|kapas|jeera|gwar|chana|moong|moth|makka|til|pyaz|pyaj|pyaaz|aloo|alu|dhan|tamatar|palak|methi|gobhi|gobi|bhindi|dhaniya|mirch|mirchi|matar|baingan|lauki|gajar|kheera|adrak|lahsun|nimbu|kela|seb|aam|angoor|santra|papita|anar|namak|cheeni|chini|tel|chai|aata|atta|dal|daal|chawal|biscuit|sabun|masala|surf|besan|suji|poha|gud|maggi|dahi|makkhan|ghee|paneer|mawa)/i);
      if (beforeCommodity) {
        qty = parseFloat(beforeCommodity[1]);
      }
      unit = commodity.defaultUnit;
    }

    // Attribute-only clause (e.g., "fat 6.8", "snf 8.5", "clr 28", "rate 58 rupaye liter", "10 quintal")
    if (!commodity && qty === null && (fat !== null || snf !== null || clr !== null || rate !== null)) {
      return {
        type: 'ATTRS',
        fat,
        snf,
        clr,
        rate,
        qty: null,
        unit: null,
        bags: null
      };
    }

    // Weight-only follow-up clause after bags, e.g. "20 bori sarso, 10 quintal"
    if (!commodity && qty !== null && WEIGHT_UNITS.has((unit || '').toLowerCase()) && !clauseOpts?.allowCustomName) {
      return {
        type: 'ATTRS',
        fat,
        snf,
        clr,
        rate,
        qty,
        unit,
        bags: null
      };
    }

    if (!commodity && qty === null) {
      return null;
    }

    let customName = null;
    if (!commodity && clauseOpts?.allowCustomName) {
      const stripped = cleanForItem
        .replace(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unitPattern}\\b`, 'gi'), ' ')
        .replace(/(?:\b(?:rate|bhav|bhaav|dar)\b|@)\s*(?:hai|=|:)?\s*\d+(?:\.\d+)?/gi, ' ')
        .replace(/\d+(?:\.\d+)?\s*(?:rupaye|rs|inr)?\s*(?:ke|ka|ki)?\s*(?:rate|bhav|bhaav|dar|mein|me|wala|wali|wale)\b/gi, ' ')
        .replace(/\b(?:stock|update|add|mein|me|daal|daalo|kar|do|hai|ke|ka|ki|se|aur|and)\b/gi, ' ')
        .replace(/\b\d+(?:\.\d+)?\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (stripped) {
        customName = toTitleCase(stripped);
      }
    }

    const finalQty = qty !== null ? qty : 1;
    const finalUnit = unit || (commodity ? commodity.defaultUnit : 'Kg');
    const finalCommodity = commodity ? commodity.name : (customName || 'Agri Commodity');
    const finalCommodityHi = commodity ? commodity.hi : (customName || 'कृषि उपज');
    const isDairy = commodity ? commodity.isDairy : (finalUnit === 'Liter');

    let finalRate = rate !== null ? rate : 0;
    let finalSnf = snf;
    let rateAutoCalculated = false;
    let rateBreakdown = '';

    // Smart Dairy Rate Engine (FAT-Only, Two-Axis FAT+SNF, or Richmond CLR)
    if (rate === null && isDairy && fat !== null) {
      const calc = calculateDairyRate(fat, snf, rateConfig, clr);
      finalRate = calc.rate;
      if (finalSnf === null && calc.snf !== null) {
        finalSnf = calc.snf;
      }
      rateAutoCalculated = true;
      rateBreakdown = calc.breakdown;
    } else if (isDairy && fat !== null && clr !== null && finalSnf === null) {
      finalSnf = calculateSnfFromClr(clr, fat);
    }

    return {
      type: 'ITEM',
      isDairy,
      item: {
        id: 'item-' + Math.random().toString(36).slice(2, 8),
        commodity: finalCommodity,
        commodityHi: finalCommodityHi,
        qty: finalQty,
        grossQty: finalQty,
        tareKg: 0,
        unit: finalUnit,
        bags: bags,
        fat: fat,
        snf: finalSnf,
        clr: clr,
        rate: finalRate,
        rateAutoCalculated,
        rateBreakdown,
        lineTotal: round2(finalQty * finalRate)
      }
    };
  }

  // ---------------------------------------------------------------------------
  // 5. Correction Mode Handler
  // ---------------------------------------------------------------------------

  function applyCorrection(normalizedText, currentState, rateConfig) {
    const next = JSON.parse(JSON.stringify(currentState || createEmptyState()));
    const changedFields = [];

    const scrubbed = normalizedText
      .replace(/\b\d+(?:\.\d+)?\s+nahi\b/gi, ' ')
      .replace(/\bnahi\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const clauses = splitMultiItemClauses(scrubbed);

    for (const clause of clauses) {
      const lower = clause.toLowerCase();

      // 0. Item deletion ("gehu hata do", "sarso delete kar do")
      if (/\b(?:hata|nikal|delete|remove)\b/i.test(lower) && next.items && next.items.length > 0) {
        const comm = findCommodity(lower);
        if (comm) {
          const idx = next.items.findIndex((it) => it.commodity === comm.name);
          if (idx !== -1) {
            next.items.splice(idx, 1);
            changedFields.push('items');
          }
        } else {
          next.items.pop();
          changedFields.push('items');
        }
        continue;
      }

      // 1. Cash / UPI / Jama update
      const upiCorrMatch =
        lower.match(/\b(?:upi|gpay|phonepe|paytm|online)\s*(?:ko)?\s*(\d+(?:\.\d+)?)\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:upi|gpay|phonepe|paytm|online)\b/i);
      if (upiCorrMatch) {
        next.upiPaid = parseFloat(upiCorrMatch[1]) || 0;
        next.cashOnlyPaid = safeNum(next.cashOnlyPaid, Math.max(0, safeNum(next.cashPaid, 0)));
        next.cashPaid = round2(next.cashOnlyPaid + next.upiPaid);
        changedFields.push('upiPaid', 'cashPaid');
        continue;
      }

      const cashMatch =
        lower.match(/\b(?:cash|nakad|nagad|jama|paid)\s*(?:ko)?\s*(\d+(?:\.\d+)?)\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs)?\s*(?:cash|nakad|nagad|jama|paid)\b/i);
      if (cashMatch) {
        next.cashOnlyPaid = parseFloat(cashMatch[1]) || 0;
        next.cashPaid = round2(next.cashOnlyPaid + safeNum(next.upiPaid, 0));
        changedFields.push('cashPaid');
        continue;
      }

      // 2. Hammali / Tulai / Deduction update
      const ded = extractDeductions(lower);
      if (ded.amount > 0) {
        next.deductions = ded.amount;
        next.deductionNote = ded.note;
        changedFields.push('deductions');
        continue;
      }

      // 3. Fat update
      const fatMatch =
        lower.match(/\bfat\s*(?:ko)?\s*(\d+(?:\.\d+)?)\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*%?\s*fat\b/i);
      if (fatMatch && next.items && next.items.length > 0) {
        const targetIdx = findTargetItemIndex(lower, next.items);
        const item = next.items[targetIdx];
        item.fat = parseFloat(fatMatch[1]);
        if (item.rateAutoCalculated) {
          const calc = calculateDairyRate(item.fat, item.snf, rateConfig, item.clr);
          item.rate = calc.rate;
          if (item.clr && calc.snf !== null) item.snf = calc.snf;
          item.rateBreakdown = calc.breakdown;
        }
        changedFields.push(`item-${targetIdx}-fat`);
      }

      // 4. SNF update
      const snfMatch =
        lower.match(/\bsnf\s*(?:ko)?\s*(\d+(?:\.\d+)?)\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*%?\s*snf\b/i);
      if (snfMatch && next.items && next.items.length > 0) {
        const targetIdx = findTargetItemIndex(lower, next.items);
        const item = next.items[targetIdx];
        item.snf = parseFloat(snfMatch[1]);
        if (item.rateAutoCalculated || (item.fat !== null && /milk|doodh/i.test(item.commodity))) {
          const calc = calculateDairyRate(item.fat, item.snf, rateConfig, item.clr);
          if (calc.rate > 0) {
            item.rate = calc.rate;
            item.rateAutoCalculated = true;
            item.rateBreakdown = calc.breakdown;
          }
        }
        changedFields.push(`item-${targetIdx}-snf`);
      }

      // 4b. CLR update
      const clrMatch =
        lower.match(/\bclr\s*(?:ko)?\s*(\d+(?:\.\d+)?)\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*clr\b/i);
      if (clrMatch && next.items && next.items.length > 0) {
        const targetIdx = findTargetItemIndex(lower, next.items);
        const item = next.items[targetIdx];
        item.clr = parseFloat(clrMatch[1]);
        if (item.fat !== null) {
          const calc = calculateDairyRate(item.fat, null, rateConfig, item.clr);
          item.snf = calc.snf;
          if (item.rateAutoCalculated || item.rate === 0) {
            item.rate = calc.rate;
            item.rateAutoCalculated = true;
            item.rateBreakdown = calc.breakdown;
          }
        }
        changedFields.push(`item-${targetIdx}-snf`);
      }

      // 5. Rate update (forward or backward: "rate 120 kar do" or "120 ke rate kar do")
      const rateMatch =
        lower.match(/(?:\b(?:rate|bhav|bhaav|dar)\b|@)\s*(?:ko|badal\s*kar)?\s*(\d+(?:\.\d+)?)\b/i) ||
        lower.match(/(\d+(?:\.\d+)?)\s*(?:rupaye|rs|inr)?\s*(?:ke|ka|ki)?\s*(?:rate|bhav|bhaav|dar)\b/i);
      if (rateMatch && next.items && next.items.length > 0) {
        const targetIdx = findTargetItemIndex(lower, next.items);
        next.items[targetIdx].rate = parseFloat(rateMatch[1]);
        next.items[targetIdx].rateAutoCalculated = false;
        next.items[targetIdx].rateBreakdown = '';
        changedFields.push(`item-${targetIdx}-rate`);
      }

      // 6. Qty + unit update
      const unitPattern = '(liter|litres|litre|ltr|ltrs|quintal|quintals|qtl|kwintal|kuntal|kantal|kg|kgs|kilo|kilos|kilogram|gram|grams|gm|gms|dhari|dhadhi|dozen|dozens|darjan|crate|crates|gaddi|gaddiyan|packet|packets|pkt|pkts|piece|pieces|pcs|pc|box|boxes|dabba|bottle|bottles|ton|tonne|tonnes|bori|bore|boriyan|bag|bags|katta|mann|maund|nag|head|heads)';
      const qtyUnitRe = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unitPattern}\\b`, 'i');
      const qtyMatch = lower.match(qtyUnitRe);
      if (qtyMatch && next.items && next.items.length > 0) {
        const targetIdx = findTargetItemIndex(lower, next.items);
        const rawUnit = qtyMatch[2].toLowerCase();
        if (BAG_UNITS.has(rawUnit) && WEIGHT_UNITS.has((next.items[targetIdx].unit || '').toLowerCase())) {
          next.items[targetIdx].bags = parseFloat(qtyMatch[1]);
        } else {
          next.items[targetIdx].qty = parseFloat(qtyMatch[1]);
          next.items[targetIdx].unit = UNIT_MAP[rawUnit] || next.items[targetIdx].unit;
        }
        changedFields.push(`item-${targetIdx}-qty`);
      }

      // 7. Party name update
      const nameMatch = clause.match(/\b(?:naam|party)\s+([a-zA-Z\u0900-\u097F]+(?:\s+(?:bhai|ji|kaka))?)/i);
      if (nameMatch) {
        next.partyName = toTitleCase(nameMatch[1]);
        changedFields.push('partyName');
      }

      // 8. Commodity rename
      const comm = findCommodity(lower);
      if (comm && !qtyMatch && !rateMatch && !fatMatch && !snfMatch && next.items && next.items.length > 0) {
        const targetIdx = findTargetItemIndex(lower, next.items);
        next.items[targetIdx].commodity = comm.name;
        next.items[targetIdx].commodityHi = comm.hi;
        changedFields.push(`item-${targetIdx}-commodity`);
      }
    }

    recalculateTotals(next);
    next.lastAction = 'CORRECTION';
    next.changedFields = changedFields;
    return next;
  }

  function findTargetItemIndex(clauseLower, items) {
    const comm = findCommodity(clauseLower);
    if (comm) {
      const idx = items.findIndex((it) => it.commodity === comm.name);
      if (idx !== -1) return idx;
    }
    return 0;
  }

  // ---------------------------------------------------------------------------
  // 6. Totals & State Helpers (Zero-NaN Invariant & Overpayment Clamping)
  // ---------------------------------------------------------------------------

  function createEmptyState(nowDate) {
    return {
      slipId: 'Bill #1',
      timestamp: (nowDate instanceof Date ? nowDate : new Date()).toISOString(),
      shift: detectDairyShift('', nowDate),
      businessType: 'mandi',
      tradeType: 'PURCHASE',
      partyName: '',
      customerName: '',
      village: '',
      hasUdhaarIntent: false,
      items: [],
      subtotal: 0,
      tareKg: 0,
      deductions: 0,
      deductionNote: '',
      netTotal: 0,
      cashPaid: 0,
      cashOnlyPaid: 0,
      upiPaid: 0,
      customerGave: 0,
      changeToReturn: 0,
      balanceDue: 0,
      excessPaid: 0,
      stockAdjusted: false,
      notes: '',
      lastAction: 'NEW',
      changedFields: []
    };
  }

  function safeNum(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function recalculateTotals(state) {
    let subtotal = 0;
    if (Array.isArray(state.items)) {
      for (const item of state.items) {
        item.qty = Math.max(0, safeNum(item.qty, 0));
        item.rate = Math.max(0, safeNum(item.rate, 0));
        item.fat = item.fat !== null && item.fat !== undefined && item.fat !== '' && Number.isFinite(Number(item.fat))
          ? Number(item.fat)
          : null;
        item.snf = item.snf !== null && item.snf !== undefined && item.snf !== '' && Number.isFinite(Number(item.snf))
          ? Number(item.snf)
          : null;
        item.clr = item.clr !== null && item.clr !== undefined && item.clr !== '' && Number.isFinite(Number(item.clr))
          ? Number(item.clr)
          : null;
        item.bags = item.bags !== null && item.bags !== undefined && item.bags !== '' && Number.isFinite(Number(item.bags))
          ? Number(item.bags)
          : null;
        item.lineTotal = round2(item.qty * item.rate);
        subtotal += item.lineTotal;
      }
    }

    state.customerName = state.partyName || '';
    state.subtotal = round2(subtotal);
    state.deductions = Math.max(0, round2(safeNum(state.deductions, 0)));
    state.upiPaid = Math.max(0, round2(safeNum(state.upiPaid, 0)));
    state.cashPaid = Math.max(0, round2(safeNum(state.cashPaid, 0)));
    if (state.upiPaid > 0 && state.cashPaid < state.upiPaid) {
      state.cashPaid = round2(Math.max(0, safeNum(state.cashOnlyPaid, 0)) + state.upiPaid);
    }
    state.cashOnlyPaid = Math.max(0, round2(state.cashPaid - state.upiPaid));
    state.customerGave = Math.max(0, round2(safeNum(state.customerGave, 0)));

    if (state.tradeType === 'SETTLEMENT') {
      state.subtotal = state.cashPaid;
      state.deductions = 0;
      state.netTotal = state.cashPaid;
      state.balanceDue = 0;
      state.excessPaid = 0;
      state.changeToReturn = 0;
    } else if (state.tradeType === 'LOOKUP' || state.tradeType === 'EOD_SUMMARY') {
      state.netTotal = 0;
      state.balanceDue = 0;
      state.excessPaid = 0;
      state.changeToReturn = 0;
    } else if (state.tradeType === 'STOCK_ADD') {
      state.netTotal = round2(Math.max(0, state.subtotal - state.deductions));
      state.cashPaid = state.netTotal;
      state.cashOnlyPaid = Math.max(0, round2(state.netTotal - state.upiPaid));
      state.balanceDue = 0;
      state.excessPaid = 0;
      state.changeToReturn = 0;
    } else {
      state.netTotal = round2(Math.max(0, state.subtotal - state.deductions));
      const diff = round2(state.netTotal - state.cashPaid);
      state.balanceDue = diff > 0 ? diff : 0;
      state.excessPaid = diff < 0 ? Math.abs(diff) : 0;
      state.changeToReturn = state.customerGave > state.netTotal ? round2(state.customerGave - state.netTotal) : 0;
    }
    return state;
  }

  // ---------------------------------------------------------------------------
  // 7. Hands-Free Voice Commands, Smart Validation & Single-Field Recovery
  // ---------------------------------------------------------------------------

  function detectVoiceCommand(transcript) {
    const norm = normalizeTranscript(transcript).toLowerCase();
    if (!norm) return null;

    if (
      /\b(?:save\s+(?:parchi|slip|to\s+khata)|parchi\s+save\s+(?:kar\s*do|karo)|khate\s+mein\s+daalo|khata\s+save)\b/i.test(norm) ||
      /\b(?:parchi|slip)\s+save\b/i.test(norm)
    ) {
      return 'SAVE_PARCHI';
    }
    if (
      /\b(?:read\s+(?:slip|parchi)|bolkar\s+sunao|parchi\s+sunao|bill\s+sunao)\b/i.test(norm)
    ) {
      return 'READ_SLIP';
    }
    if (
      /\b(?:clear\s+(?:slip|parchi)|new\s+(?:slip|parchi)|naya\s+(?:bill|parchi)|saaf\s+kar\s*do)\b/i.test(norm)
    ) {
      return 'NEW_SLIP';
    }
    return null;
  }

  function validateParchiState(state) {
    const unconfirmedFields = [];
    if (!state || state.tradeType === 'LOOKUP' || state.tradeType === 'EOD_SUMMARY') {
      return {
        isValid: true,
        unconfirmedFields,
        awaitingField: null,
        awaitingItemIndex: 0,
        promptHi: ''
      };
    }

    const isStockAdd = state.tradeType === 'STOCK_ADD';
    const hasParty = Boolean(
      state.partyName &&
      state.partyName.trim() &&
      state.partyName !== 'Walk-in Trader' &&
      state.partyName !== 'Walk-in Customer'
    );
    if (!isStockAdd && !hasParty) {
      unconfirmedFields.push({
        field: 'party',
        itemIndex: 0,
        labelEn: 'Customer Name',
        labelHi: 'ग्राहक / व्यापारी का नाम',
        promptHi: 'ग्राहक या व्यापारी का नाम समझ नहीं आया, कृपया नाम दोबारा बोलिए।'
      });
    }

    if (state.tradeType === 'SETTLEMENT') {
      if (!(Number(state.cashPaid) > 0)) {
        unconfirmedFields.push({
          field: 'cashPaid',
          itemIndex: 0,
          labelEn: 'Payment Amount',
          labelHi: 'जमा राशि (₹)',
          promptHi: `${hasParty ? state.partyName + ' जी की ' : ''}जमा राशि समझ नहीं आई, कृपया रुपये दोबारा बोलिए।`
        });
      }
    } else {
      const items = Array.isArray(state.items) ? state.items : [];
      if (items.length === 0) {
        unconfirmedFields.push({
          field: 'commodity',
          itemIndex: 0,
          labelEn: 'Commodity',
          labelHi: 'सामान / फसल का नाम',
          promptHi: 'सामान का नाम समझ नहीं आया, कृपया सामान का नाम और मात्रा दोबारा बोलिए।'
        });
      } else {
        items.forEach((it, idx) => {
          const itemLabel = it.commodityHi || it.commodity || 'माल';
          const prefix = hasParty ? `${state.partyName} जी के ` : '';
          if (!it.commodity || it.commodity === 'Agri Commodity') {
            unconfirmedFields.push({
              field: 'commodity',
              itemIndex: idx,
              labelEn: 'Commodity',
              labelHi: 'माल का नाम',
              promptHi: `${prefix}माल का नाम समझ नहीं आया, कृपया सामान का नाम दोबारा बोलिए।`
            });
          }
          if (!(Number(it.qty) > 0)) {
            unconfirmedFields.push({
              field: 'qty',
              itemIndex: idx,
              labelEn: 'Quantity',
              labelHi: 'मात्रा (Qty)',
              promptHi: `${prefix}${itemLabel} की मात्रा समझ नहीं आई, कृपया सिर्फ मात्रा दोबारा बोलिए।`
            });
          }
          if (!(Number(it.rate) > 0)) {
            const qtyDesc = Number(it.qty) > 0 ? `${it.qty} ${it.unit} ` : '';
            unconfirmedFields.push({
              field: 'rate',
              itemIndex: idx,
              labelEn: 'Rate ₹',
              labelHi: 'रेट (Rate ₹)',
              promptHi: `${prefix}${qtyDesc}${itemLabel} का रेट समझ नहीं आया, कृपया सिर्फ रेट दोबारा बोलिए।`
            });
          }
        });
      }
    }

    const first = unconfirmedFields[0] || null;
    return {
      isValid: unconfirmedFields.length === 0,
      unconfirmedFields,
      awaitingField: first ? first.field : null,
      awaitingItemIndex: first ? first.itemIndex : 0,
      promptHi: first ? first.promptHi : ''
    };
  }

  function applyFieldRecovery(transcript, currentState, awaitingField, awaitingItemIndex, rateConfig) {
    const normalized = normalizeTranscript(transcript);
    if (!normalized || !currentState || !awaitingField) return null;

    // If user spoke a complete new trade (has commodity + action verb OR commodity + quantity), do not treat as single-field recovery
    const hasNewCommodity = Boolean(findCommodity(normalized));
    const hasActionVerb = /\b(?:liya|kharida|becha|sold|bikri|baaki\s+likho|khate\s+mein\s+likho|ke\s+paise\s+baaki)\b/i.test(normalized);
    const hasQtyNumber = /\d/.test(normalized);
    if (hasNewCommodity && (hasActionVerb || hasQtyNumber)) {
      return null;
    }

    const next = JSON.parse(JSON.stringify(currentState));
    const idx = Number.isInteger(awaitingItemIndex) && awaitingItemIndex >= 0 ? awaitingItemIndex : 0;
    const numMatch = normalized.match(/(\d+(?:\.\d+)?)/);
    const numVal = numMatch ? parseFloat(numMatch[1]) : null;

    if (awaitingField === 'rate' && numVal !== null && numVal > 0 && next.items && next.items[idx]) {
      next.items[idx].rate = numVal;
      next.items[idx].rateAutoCalculated = false;
      next.items[idx].rateBreakdown = '';
      recalculateTotals(next);
      next.lastAction = 'RECOVERY';
      next.changedFields = [`item-${idx}-rate`, 'balanceDue'];
      return next;
    }

    if (awaitingField === 'qty' && numVal !== null && numVal > 0 && next.items && next.items[idx]) {
      next.items[idx].qty = numVal;
      next.items[idx].grossQty = numVal;
      recalculateTotals(next);
      next.lastAction = 'RECOVERY';
      next.changedFields = [`item-${idx}-qty`, 'balanceDue'];
      return next;
    }

    if (awaitingField === 'cashPaid' && numVal !== null && numVal >= 0) {
      next.cashPaid = numVal;
      recalculateTotals(next);
      next.lastAction = 'RECOVERY';
      next.changedFields = ['cashPaid', 'balanceDue'];
      return next;
    }

    if (awaitingField === 'party') {
      const deduped = dedupeSpeechStutters(String(transcript || '').replace(/[।?!,]+/g, ' ').trim());
      const stopIdx = deduped.search(STOP_TOKENS_FOR_NAME);
      const sliced = stopIdx > 0 ? deduped.slice(0, stopIdx).trim() : (stopIdx === 0 ? '' : deduped);
      const extracted = extractPartyName(transcript) || (sliced ? toTitleCase(sliced) : '');
      if (extracted && !/^\d+$/.test(extracted)) {
        next.partyName = extracted;
        next.lastAction = 'RECOVERY';
        next.changedFields = ['partyName'];
        recalculateTotals(next);
        return next;
      }
    }

    if (awaitingField === 'commodity') {
      const comm = findCommodity(normalized);
      if (comm) {
        if (!next.items || next.items.length === 0) {
          const itemParsed = parseItemClause(normalized, rateConfig);
          next.items = [
            itemParsed && itemParsed.type === 'ITEM'
              ? itemParsed.item
              : {
                  id: 'item-' + Math.random().toString(36).slice(2, 8),
                  commodity: comm.name,
                  commodityHi: comm.hi,
                  qty: 1,
                  grossQty: 1,
                  tareKg: 0,
                  unit: comm.defaultUnit,
                  bags: null,
                  fat: null,
                  snf: null,
                  clr: null,
                  rate: 0,
                  rateAutoCalculated: false,
                  rateBreakdown: '',
                  lineTotal: 0
                }
          ];
        } else {
          next.items[idx].commodity = comm.name;
          next.items[idx].commodityHi = comm.hi;
        }
        recalculateTotals(next);
        next.lastAction = 'RECOVERY';
        next.changedFields = ['items'];
        return next;
      }
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // 8. Main Public Entry Point: parseVoiceTrade(transcript, currentState, opts)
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

  function getCommodityTokens(objOrStr) {
    const tokens = new Set();
    const rawList = typeof objOrStr === 'string'
      ? [objOrStr]
      : [objOrStr?.commodity, objOrStr?.name, objOrStr?.commodityHi, objOrStr?.hi].filter(Boolean);

    for (const raw of rawList) {
      const cleaned = String(raw).trim().toLowerCase().replace(/ँ/g, 'ं');
      if (!cleaned) continue;
      tokens.add(cleaned);
      const outer = cleaned.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
      if (outer) tokens.add(outer);
      for (const m of cleaned.matchAll(/\(([^)]+)\)/g)) {
        const inner = m[1].trim();
        if (inner) tokens.add(inner);
      }
      const norm = normalizeDevanagariWords(cleaned);
      const found = findCommodity(norm);
      if (found) {
        tokens.add(found.name.toLowerCase());
        tokens.add(found.hi.toLowerCase().replace(/ँ/g, 'ं'));
      }
    }
    return tokens;
  }

  function matchesCommodity(a, b) {
    const tokensA = getCommodityTokens(a);
    const tokensB = getCommodityTokens(b);
    for (const t of tokensA) {
      if (tokensB.has(t)) return true;
    }
    return false;
  }

  function lookupStockRate(item, stockItems) {
    if (!item || !Array.isArray(stockItems) || stockItems.length === 0) return null;
    if (!String(item.commodity || '').trim() && !String(item.commodityHi || '').trim()) return null;

    const match = stockItems.find((s) => matchesCommodity(s, item));
    if (!match) return null;

    const baseRate = Number(match.saleRate || match.rate || 0);
    if (!(baseRate > 0)) return null;

    const itemKg = getWeightKgFactor(item.unit);
    const stockKg = getWeightKgFactor(match.unit || item.unit);
    if (itemKg !== null && stockKg !== null) {
      return round2(baseRate * (itemKg / stockKg));
    }
    return baseRate;
  }

  function parseVoiceAuth(transcript) {
    const raw = String(transcript || '').trim();
    if (!raw) {
      return { action: 'UNKNOWN', ownerName: '', shopName: '', businessType: '', pin: '', identifier: '', raw: '' };
    }

    let text = raw.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)));
    const authReplacements = [
      [/मेरा\s+नाम/g, 'mera naam'],
      [/नाम/g, 'naam'],
      [/दुकान\s+का\s+नाम/g, 'shop'],
      [/शॉप|दुकान/g, 'shop'],
      [/बिज़नेस|बिजनेस|व्यापार|धंधा/g, 'business'],
      [/सब्ज़ी|सब्जी|फल/g, 'vegetable'],
      [/किराना|परचून|जनरल/g, 'kirana'],
      [/डेयरी|दूध/g, 'dairy'],
      [/मंडी|अनाज/g, 'mandi'],
      [/पिन/g, 'pin'],
      [/अकाउंट|खाता/g, 'account'],
      [/खोलो|लॉगिन|लॉग\s*इन/g, 'kholo'],
      [/बनाओ|नया/g, 'create'],
      [/है/g, 'hai']
    ];
    for (const [re, rep] of authReplacements) {
      text = text.replace(re, ` ${rep} `);
    }
    text = text.replace(/[,।]+/g, ', ').replace(/\s+/g, ' ').trim();
    const lower = text.toLowerCase();

    const pinMatch =
      text.match(/\bpin\s*(?:hai|number|no|=|:)?\s*(\d{4,6})\b/i) ||
      text.match(/\b(\d{4,6})\b(?=\s*(?:pin\b|$))/i);
    const pin = pinMatch ? pinMatch[1] : '';

    let businessType = '';
    if (/\b(?:vegetable|veg|sabzi|sabji|phal|fruit)\b/i.test(lower)) businessType = 'vegetable';
    else if (/\b(?:kirana|grocery|general|parchun|provision)\b/i.test(lower)) businessType = 'kirana';
    else if (/\b(?:dairy|milk|doodh|dudh)\b/i.test(lower)) businessType = 'dairy';
    else if (/\b(?:mandi|agri|anaj|grain|livestock|fasal)\b/i.test(lower)) businessType = 'mandi';

    let ownerName = '';
    const ownerMatch = text.match(/(?:\bmera\s+naam|\bowner(?:\s+name)?|\bnaam)\s+([^,]+?)(?=\s*(?:\bhai\b|,|\bshop\b|\bdukan\b|\bbusiness\b|\bvyapar\b|\bpin\b|$))/i);
    if (ownerMatch) {
      ownerName = toTitleCase(ownerMatch[1].trim());
    }

    let shopName = '';
    const shopMatch = text.match(/\b(?:shop(?:\s+name)?|dukan(?:\s+ka\s+naam)?)\s+([^,]+?)(?=\s*(?:\bhai\b|,|\bbusiness\b|\bvyapar\b|\btype\b|\bpin\b|$))/i);
    if (shopMatch) {
      shopName = toTitleCase(shopMatch[1].trim());
    }

    const hasLoginSignal = /\b(?:kholo|login|sign\s*in|signin|open)\b/i.test(lower);
    const hasSignupSignal =
      Boolean(shopName) ||
      Boolean(ownerName && businessType) ||
      /\b(?:mera\s+naam|signup|sign\s*up|register|create)\b/i.test(lower);

    if (hasSignupSignal && !hasLoginSignal) {
      return {
        action: 'SIGNUP',
        ownerName,
        shopName: shopName || (ownerName ? `${ownerName} Traders` : ''),
        businessType: businessType || 'vegetable',
        pin,
        identifier: ownerName || shopName,
        raw
      };
    }

    if (hasLoginSignal || pin) {
      const cleanedId = text
        .replace(/\b(?:login|sign\s*in|signin|open|account|kholo|mera|pin\s*(?:hai|number|no|=|:)?\s*\d{4,6}|\d{4,6})\b/gi, ' ')
        .replace(/[,\s]+/g, ' ')
        .trim();
      const identifier = ownerName || shopName || toTitleCase(cleanedId);
      return {
        action: 'LOGIN',
        ownerName,
        shopName,
        businessType,
        pin,
        identifier,
        raw
      };
    }

    return { action: 'UNKNOWN', ownerName, shopName, businessType, pin, identifier: '', raw };
  }

  // ---------------------------------------------------------------------------
  // 8b. 4-Step Sequential Auth Wizard Extractor & Category Stock Update Parser
  // ---------------------------------------------------------------------------

  const DIGIT_SPOKEN_MAP = {
    zero: '0', shunya: '0', '0': '0',
    ek: '1', one: '1', '1': '1',
    do: '2', two: '2', '2': '2',
    teen: '3', three: '3', '3': '3',
    chaar: '4', char: '4', four: '4', '4': '4',
    paanch: '5', panch: '5', five: '5', '5': '5',
    chhah: '6', chhe: '6', che: '6', six: '6', '6': '6',
    saat: '7', sat: '7', seven: '7', '7': '7',
    aath: '8', ath: '8', eight: '8', '8': '8',
    nau: '9', nine: '9', '9': '9'
  };

  const BUSINESS_TYPE_MATCHERS = [
    {
      type: 'dairy',
      terms: ['dairy', 'dery', 'diary', 'milk', 'doodh', 'dudh', 'डेयरी', 'डेरी', 'देरी', 'डायरी', 'डैरी', 'दूध', 'दुध', 'मिल्क', 'ग्वाला']
    },
    {
      type: 'kirana',
      terms: ['kirana', 'kiran', 'kirane', 'kiraya', 'kariyana', 'karyana', 'grocery', 'general', 'ration', 'store', 'parchun', 'provision', 'किराना', 'किरण', 'किराने', 'किराया', 'करियाना', 'करयाना', 'राशन', 'जनरल', 'परचून', 'ग्रोसरी']
    },
    {
      type: 'vegetable',
      terms: ['vegetable', 'veggie', 'sabzi', 'sabji', 'subzi', 'phal', 'fruits', 'fruit', 'tarkari', 'सब्जी', 'सब्ज़ी', 'सबजी', 'फल', 'भाजी', 'तरकारी', 'वेजिटेबल']
    },
    {
      type: 'mandi',
      terms: ['mandi', 'grain', 'anaj', 'anaaj', 'gehu', 'wheat', 'fasal', 'krishi', 'aadhat', 'arhat', 'agri', 'agriculture', 'मंडी', 'मन्डी', 'अनाज', 'गेहूं', 'गेहूँ', 'फसल', 'कृषि', 'आढ़त']
    }
  ];

  function resolveBusinessType(input) {
    const candidates = Array.isArray(input) ? input : [input];
    for (const candidate of candidates) {
      const norm = String(candidate || '').toLowerCase().trim();
      if (!norm) continue;
      for (const group of BUSINESS_TYPE_MATCHERS) {
        if (group.terms.some((term) => norm.includes(term))) {
          return group.type;
        }
      }
    }
    return '';
  }

  function parseAuthWizardStep(step, transcript) {
    const raw = String(transcript || '').trim();
    const cleanedPunct = raw.replace(/[।?!,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanedPunct) {
      return { ok: false, step, field: '', value: '' };
    }

    if (step === 1) {
      let text = dedupeSpeechStutters(cleanedPunct);
      const ownerStrip = [
        /(?:^|(?<=[\s,।]))(?:mera\s+naam|मेरा\s+नाम|my\s+name\s+is|my\s+name|i\s+am|i'm)(?=$|[\s,।])/gi,
        /(?:^|(?<=[\s,।]))(?:main|मैं|naam|नाम|hai|है|हैं|hoon|हूँ|हूं|ji|जी|is|am)(?=$|[\s,।])/gi
      ];
      for (const re of ownerStrip) {
        text = text.replace(re, ' ');
      }
      text = dedupeSpeechStutters(text.replace(/\s+/g, ' ').trim());
      const value = text ? toTitleCase(text) : '';
      return { ok: Boolean(value), step: 1, field: 'ownerName', value };
    }

    if (step === 2) {
      let text = dedupeSpeechStutters(cleanedPunct);
      const shopStrip = [
        /(?:^|(?<=[\s,।]))(?:meri\s+dukaan\s+ka\s+naam|meri\s+dukan\s+ka\s+naam|मेरी\s+दुकान\s+का\s+नाम)(?=$|[\s,।])/gi,
        /(?:^|(?<=[\s,।]))(?:dukaan\s+ka\s+naam|dukan\s+ka\s+naam|दुकान\s+का\s+नाम|my\s+shop\s+name\s+is|shop\s+name\s+is|shop\s+name|my\s+shop)(?=$|[\s,।])/gi,
        /(?:^|(?<=[\s,।]))(?:dukaan|dukan|दुकान|shop|शॉप|ka\s+naam|का\s+नाम|naam|नाम|meri|मेरी|hai|है|हैं|hoon|हूँ|हूं|is)(?=$|[\s,।])/gi
      ];
      for (const re of shopStrip) {
        text = text.replace(re, ' ');
      }
      text = dedupeSpeechStutters(text.replace(/\s+/g, ' ').trim());
      const value = text ? toTitleCase(text) : '';
      return { ok: Boolean(value), step: 2, field: 'shopName', value };
    }

    if (step === 3) {
      const biz = resolveBusinessType(cleanedPunct);
      return { ok: Boolean(biz), step: 3, field: 'businessType', value: biz };
    }

    if (step === 4) {
      let text = devanagariDigitsToAscii(cleanedPunct);
      text = text
        .replace(/शून्य/g, ' 0 ')
        .replace(/एक/g, ' 1 ')
        .replace(/दो/g, ' 2 ')
        .replace(/तीन/g, ' 3 ')
        .replace(/चार/g, ' 4 ')
        .replace(/पांच|पाँच/g, ' 5 ')
        .replace(/छह|छः/g, ' 6 ')
        .replace(/सात/g, ' 7 ')
        .replace(/आठ/g, ' 8 ')
        .replace(/नौ/g, ' 9 ');
      const tokens = text.toLowerCase().split(/\s+/);
      const converted = tokens
        .map((t) => (Object.prototype.hasOwnProperty.call(DIGIT_SPOKEN_MAP, t) ? DIGIT_SPOKEN_MAP[t] : t))
        .join(' ');
      const compactDigits = converted.replace(/(?<=\d)\s+(?=\d)/g, '');
      const pinMatch = compactDigits.match(/(\d{4})/);
      const value = pinMatch ? pinMatch[1] : '';
      return { ok: value.length === 4, step: 4, field: 'pin', value };
    }

    return { ok: false, step, field: '', value: '' };
  }

  function getCategoryForCommodity(commodityName, businessType) {
    const name = String(commodityName || '').toLowerCase();
    const biz = businessType || 'vegetable';

    if (biz === 'vegetable') {
      if (/(?:apple|seb|banana|kela|mango|aam|grapes|angoor|orange|santra|papaya|papita|pomegranate|anar|fruit)/i.test(name)) {
        return 'Phal (Fruits)';
      }
      if (/(?:spinach|palak|coriander|dhaniya|fenugreek|methi|mint|pudina|leafy)/i.test(name)) {
        return 'Hari Sabzi (Leafy)';
      }
      return 'Sabzi (Vegetables)';
    }

    if (biz === 'kirana') {
      if (/(?:flour|aata|atta|rice|chawal|maida|suji|besan|poha)/i.test(name)) {
        return 'Atta & Chawal';
      }
      if (/(?:dal|salt|namak|sugar|cheeni|chini|jaggery|gud|masala|spice|jeera|cumin|haldi|mirch)/i.test(name)) {
        return 'Dal & Masale';
      }
      return 'Oil & Packaged';
    }

    if (biz === 'dairy') {
      if (/(?:milk|doodh)/i.test(name)) {
        return 'Fresh Milk';
      }
      return 'Milk Products';
    }

    if (/(?:wheat|gehu|mustard|sarso|chickpea|chana|cumin|jeera)/i.test(name)) {
      return 'Rabi Crops';
    }
    return 'Kharif & Spices';
  }

  function parseStockUpdate(transcript, businessType) {
    const raw = String(transcript || '').trim();
    if (!raw) return { items: [], businessType: businessType || 'vegetable', raw: '' };

    const strippedPrefix = raw
      .replace(/^\s*(?:stock\s+update|update\s+stock|stock\s+add|add\s+stock|add\s+to\s+stock|स्टॉक\s+अपडेट|स्टॉक\s+जमा)\b[:\s,-]*/i, '')
      .trim();

    const normalized = normalizeTranscript(strippedPrefix || raw);
    const clauses = splitMultiItemClauses(normalized);

    const items = [];
    for (const clause of clauses) {
      const parsed = parseItemClause(clause, activeRateConfig, { allowCustomName: true });
      if (!parsed) continue;
      if (parsed.type === 'ITEM') {
        parsed.item.category = getCategoryForCommodity(parsed.item.commodity, businessType);
        items.push(parsed.item);
      } else if (parsed.type === 'ATTRS' && items.length > 0 && parsed.rate !== null) {
        items[items.length - 1].rate = parsed.rate;
        items[items.length - 1].lineTotal = round2(items[items.length - 1].qty * parsed.rate);
      }
    }

    return {
      items,
      businessType: businessType || 'vegetable',
      raw
    };
  }

  function parseVoiceTrade(transcript, currentState, options) {
    const rateConfig = options?.rateConfig || activeRateConfig;
    const nowDate = options?.now instanceof Date ? options.now : new Date();
    const normalized = normalizeTranscript(transcript);
    const baseState = currentState ? JSON.parse(JSON.stringify(currentState)) : createEmptyState(nowDate);

    if (!normalized) {
      return recalculateTotals(baseState);
    }

    // Contextual single-field recovery ("Dobara Boliye" loop)
    if (options?.awaitingField) {
      const recovered = applyFieldRecovery(
        transcript,
        baseState,
        options.awaitingField,
        options.awaitingItemIndex ?? 0,
        rateConfig
      );
      if (recovered) return recovered;
    }

    // Live voice correction on active receipt
    if (isCorrectionTranscript(normalized) && baseState.items && baseState.items.length > 0) {
      return applyCorrection(normalized, baseState, rateConfig);
    }

    const next = createEmptyState(nowDate);
    next.slipId = options?.slipId || baseState.slipId || next.slipId;
    next.businessType = options?.businessType || baseState.businessType || 'mandi';
    next.timestamp = nowDate.toISOString();
    next.shift = detectDairyShift(normalized, nowDate);

    const partyName = extractPartyName(transcript) || extractPartyName(normalized);
    const village = extractVillage(normalized);
    const cashInfo = extractCashPaid(normalized);
    const tradeType = detectTradeType(normalized, cashInfo, partyName, next.businessType);
    const deductions = extractDeductions(normalized);

    next.partyName = partyName || (['LOOKUP', 'EOD_SUMMARY', 'STOCK_ADD'].includes(tradeType) ? '' : (baseState.partyName || 'Walk-in Customer'));
    next.customerName = next.partyName;
    next.village = village || '';
    next.tradeType = tradeType;
    next.hasUdhaarIntent = hasUdhaarKeyword(normalized) || tradeType === 'UDHAAR';

    // 0. End-of-Day Summary trigger ("Aaj ka hisab dikhao", "Din bhar ka galla batao")
    if (tradeType === 'EOD_SUMMARY') {
      next.items = [];
      next.lastAction = 'EOD_SUMMARY';
      next.changedFields = ['tradeType'];
      recalculateTotals(next);
      return next;
    }

    // 1. Voice Khata Balance Lookup ("Ramesh bhai ka kitna udhaar baaki hai?")
    if (tradeType === 'LOOKUP') {
      next.items = [];
      next.lastAction = 'LOOKUP';
      next.changedFields = ['partyName'];
      recalculateTotals(next);
      return next;
    }

    // 2. Udhaar Settlement ("Ramesh bhai ne 1436 rupaye baaki jama kar diye")
    if (tradeType === 'SETTLEMENT') {
      const numMatch = normalized.match(/(\d+(?:\.\d+)?)/);
      const amount = cashInfo && cashInfo.amount !== null
        ? cashInfo.amount
        : (numMatch ? parseFloat(numMatch[1]) : 0);
      next.items = [];
      next.cashPaid = Math.max(0, safeNum(amount, 0));
      next.upiPaid = cashInfo && cashInfo.upiPaid ? cashInfo.upiPaid : 0;
      next.cashOnlyPaid = Math.max(0, round2(next.cashPaid - next.upiPaid));
      next.notes = 'Baaki Udhaar Jama (Credit Settlement)';
      next.lastAction = 'SETTLEMENT';
      next.changedFields = ['tradeType', 'partyName', 'cashPaid'];
      recalculateTotals(next);
      return next;
    }

    // 3. Multi-item splitting by "aur", "and", ",", "saath mein", or natural item boundaries without commas
    const rawClauses = splitMultiItemClauses(normalized);

    const parsedItems = [];
    for (const clause of rawClauses) {
      const isPurePaymentOrDeduction =
        (/^\s*(?:tare|bardaana|bardana|hammali|tulai|katoti)\b/i.test(clause) && !findCommodity(clause)) ||
        (/\b(?:cash|nakad|nagad|jama|upi|gpay|phonepe|paytm|online|udhaar|udhar|baaki|baad\s+mein|hammali|tulai|katoti|tare|bardaana|bardana)\b/i.test(clause) &&
          !findCommodity(clause) &&
          !/\b(?:rate|bhav|bhaav|dar|fat|snf|clr|liter|quintal|kuntal|kantal|kg|kilo|gram|dhari|crate|gaddi|packet|piece|box|bottle|bori|bore|mann)\b/i.test(clause));
      if (isPurePaymentOrDeduction) continue;

      const parsed = parseItemClause(clause, rateConfig, { allowCustomName: tradeType === 'STOCK_ADD' });
      if (!parsed) continue;

      if (parsed.type === 'ITEM') {
        if (tradeType === 'STOCK_ADD') {
          parsed.item.category = getCategoryForCommodity(parsed.item.commodity, next.businessType);
        }
        parsedItems.push(parsed.item);
      } else if (parsed.type === 'ATTRS' && parsedItems.length > 0) {
        const lastItem = parsedItems[parsedItems.length - 1];
        if (parsed.fat !== null) lastItem.fat = parsed.fat;
        if (parsed.snf !== null) lastItem.snf = parsed.snf;
        if (parsed.clr !== null) lastItem.clr = parsed.clr;
        if (parsed.rate !== null) {
          lastItem.rate = parsed.rate;
          lastItem.rateAutoCalculated = false;
          lastItem.rateBreakdown = '';
        }
        if (parsed.qty !== null && parsed.unit) {
          // Handle "20 bori sarso, 10 quintal" where weight arrives in the second clause
          if (BAG_UNITS.has((lastItem.unit || '').toLowerCase())) {
            lastItem.bags = lastItem.qty;
          }
          lastItem.qty = parsed.qty;
          lastItem.grossQty = parsed.qty;
          lastItem.unit = parsed.unit;
        }
        // Re-evaluate smart dairy rate if dairy item now has fat/snf/clr and no explicit spoken rate
        const isDairy = /milk|doodh/i.test(lastItem.commodity) || lastItem.unit === 'Liter';
        if (isDairy && lastItem.fat !== null && (lastItem.rate === 0 || lastItem.rateAutoCalculated) && parsed.rate === null) {
          const calc = calculateDairyRate(lastItem.fat, lastItem.snf, rateConfig, lastItem.clr);
          lastItem.rate = calc.rate;
          if (lastItem.snf === null && calc.snf !== null) {
            lastItem.snf = calc.snf;
          }
          lastItem.rateAutoCalculated = true;
          lastItem.rateBreakdown = calc.breakdown;
        } else if (isDairy && lastItem.fat !== null && lastItem.clr !== null && lastItem.snf === null) {
          lastItem.snf = calculateSnfFromClr(lastItem.clr, lastItem.fat);
        }
        lastItem.lineTotal = round2(lastItem.qty * lastItem.rate);
      }
    }

    // Automatic Shop Stock Rate Lookup when sale/trade rate was omitted
    if (Array.isArray(options?.stockItems) && options.stockItems.length > 0 && tradeType !== 'STOCK_ADD') {
      for (const item of parsedItems) {
        if (!item.rateAutoCalculated && Number(item.rate) === 0) {
          const stockRate = lookupStockRate(item, options.stockItems);
          if (stockRate !== null && stockRate > 0) {
            item.rate = stockRate;
            item.rateBreakdown = 'From Shop Stock';
            item.lineTotal = round2(item.qty * item.rate);
          }
        }
      }
    }

    // Apply optional Tare / Bardaana weight deduction onto primary weighed item
    let tareNote = '';
    if (parsedItems.length > 0 && (deductions.tareKg > 0 || deductions.tarePerBagKg > 0)) {
      const target = parsedItems[0];
      const totalTareKg = deductions.tareKg > 0
        ? deductions.tareKg
        : round2(deductions.tarePerBagKg * (target.bags || target.qty || 0));
      let deductQty = 0;
      if (target.unit === 'Kg') deductQty = totalTareKg;
      else if (target.unit === 'Quintal') deductQty = totalTareKg / 100;
      else if (target.unit === 'Ton') deductQty = totalTareKg / 1000;

      if (deductQty > 0) {
        target.grossQty = target.qty;
        target.tareKg = round2(totalTareKg);
        target.qty = round2(Math.max(0, target.qty - deductQty));
        target.lineTotal = round2(target.qty * target.rate);
        next.tareKg = target.tareKg;
        tareNote = `Tare -${target.tareKg} kg`;
      }
    }

    next.items = parsedItems;
    next.deductions = deductions.amount;
    next.deductionNote = [deductions.note, tareNote].filter(Boolean).join(' + ');
    recalculateTotals(next);

    if (cashInfo) {
      if (cashInfo.fullPaid) {
        next.cashPaid = next.netTotal;
        if (/\b(?:upi|gpay|phonepe|paytm|online)\b/i.test(normalized) && !/\b(?:cash|nakad|nagad)\b/i.test(normalized)) {
          next.upiPaid = next.netTotal;
          next.cashOnlyPaid = 0;
        } else {
          next.upiPaid = 0;
          next.cashOnlyPaid = next.netTotal;
        }
      } else if (cashInfo.amount !== null) {
        next.cashPaid = cashInfo.amount;
        next.upiPaid = cashInfo.upiPaid || 0;
        next.cashOnlyPaid = cashInfo.cashOnlyPaid !== undefined && cashInfo.cashOnlyPaid !== null
          ? cashInfo.cashOnlyPaid
          : round2(Math.max(0, next.cashPaid - next.upiPaid));
      }
    } else if ((next.businessType === 'vegetable' || next.businessType === 'kirana') && tradeType === 'SALE' && !next.hasUdhaarIntent) {
      // Retail cash sale by default unless user explicitly asks for Udhaar / Baaki / Baad mein dega
      next.cashPaid = next.netTotal;
      next.cashOnlyPaid = next.netTotal;
      next.upiPaid = 0;
    } else {
      next.cashPaid = 0;
      next.upiPaid = 0;
      next.cashOnlyPaid = 0;
    }

    recalculateTotals(next);
    next.lastAction = tradeType === 'STOCK_ADD' ? 'STOCK_ADD' : 'NEW_PARSE';
    next.changedFields = ['tradeType', 'partyName', 'items', 'deductions', 'cashPaid', 'balanceDue'];

    return next;
  }

  BoliMandi.Parser = {
    parseVoiceTrade,
    parseVoiceAuth,
    parseAuthWizardStep,
    resolveBusinessType,
    parseStockUpdate,
    getCategoryForCommodity,
    findCommodity,
    matchesCommodity,
    recalculateTotals,
    createEmptyState,
    normalizeTranscript,
    toPhoneticKey,
    calculateSnfFromClr,
    calculateDairyRate,
    detectDairyShift,
    detectVoiceCommand,
    validateParchiState,
    applyFieldRecovery,
    getRateConfig,
    setRateConfig,
    DEFAULT_RATE_CONFIG,
    BUSINESS_PROFILES,
    COMMODITY_DICT
  };
})(typeof window !== 'undefined' ? window : globalThis);
