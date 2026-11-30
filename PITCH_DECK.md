# Boli-Mandi — Pitch Deck (Text Outline)

## Slide 1 — Title
**Boli-Mandi: Voice-First Digital Parchi & Khata for Rural India**
Turning messy spoken Hindi & Hinglish trade deals into verified digital receipts, Hindi audio confirmations, and party-wise Udhaar ledgers in seconds.

## Slide 2 — Problem & Solution
### The Problem
- Rural dairy collectors, livestock traders, and agricultural mandi agents negotiate rapid multi-item deals verbally in noisy markets.
- They still rely on fragile paper slips (*kachhi parchi*), manual mental math (FAT/SNF milk pricing, *bori* tare weight, *hammali/tulai* deductions), and physical notebooks for credit (*Udhaar*).
- Typing on a phone keyboard mid-negotiation is impractical, causing billing errors, disputes with farmers, and lost credit balances.

### Our Solution: Boli-Mandi
- **Speak Once, Bill Instantly:** A trader speaks naturally in Hindi or Hinglish (e.g., *"भंवर सिंह जी के पैसे बाकी है 1 किलो गेहूं के ₹100 के रेट के हिसाब से"* or *"Ramesh bhai se 42 liter bhains ka doodh liya, fat 6.8, snf 8.5"*).
- **Verified Digital Parchi:** Automatically extracts party name, trade mode (`PURCHASE`, `SALE`, `UDHAAR`, `JAMA`), quantities, *bori* counts, tare, *hammali/tulai*, and FAT/SNF/CLR dairy rates into an itemized paper-style receipt.
- **Mutual Trust & Zero-Dispute Khata:** Speaks the full bill back aloud in Hindi (`🔊 Bolkar Sunayein`), shares cleanly via WhatsApp (`wa.me`), prints a thermal/paper receipt, and logs party-wise Udhaar in a persistent ledger with voice balance lookup (*"Hisab Pucho"*).

## Slide 3 — Who It Is For & Market Size
### Target Users
1. **Village Milk Collection Centers (MCCs) & Private Dairy Agents:** Need daily Morning/Evening shift billing with FAT, SNF, and CLR lactometer pricing.
2. **APMC Mandi Commission Agents (*Aarhatiyas*) & Grain Traders:** Need multi-item billing (*Sarso, Gehu, Jeera, Bajra, Kapas, Gwar*), bag (*bori*) tracking, tare weight, and *hammali/tulai* deductions.
3. **Rural Livestock & Local Kirana/Agri-Input Traders:** Need fast credit (*Udhaar*) recording and instant *Jama* payment receipts.

### Market Opportunity in India
- **6,900+ regulated APMC mandis & 22,000+ rural periodic markets (*haats*)** across India.
- **190,000+ village dairy cooperative societies** plus hundreds of thousands of private dairy collection centers handling daily milk procurement from **80M+ rural dairy-farming households**.
- **60M+ MSMEs and rural micro-merchants** managing informal *Udhaar* ledgers—an addressable base of **5M+ voice-first mandi, dairy, and agri-trade operators**.

## Slide 4 — Technical Architecture & Dependencies (Resilience Plan)
### Core Stack & Dependencies
- **Frontend & Domain Engine (100% Self-Contained):** Vanilla HTML5, CSS3, ES6+ JavaScript, deterministic client-side Hinglish & Devanagari NLP (`js/parser.js`), Richmond CLR & Two-Axis dairy math, and `localStorage` persistence (`js/storage.js`).
- **Voice Input & Output:** Browser-native Web Speech API (`SpeechRecognition` with `hi-IN` → `en-IN` fallback) and `window.speechSynthesis` for Hindi audio read-back.
- **Container & Static Serving:** Zero-dependency Node.js HTTP server (`server.js`) packaged in Docker (`docker-compose.yml` on port `3000`).

### What Happens If External Voice/AI Services Get Costly or Stop Working?
- **Zero External Paid API Dependency:** Boli-Mandi requires **zero paid LLM or cloud transcription keys** to operate—our deterministic Hinglish/Devanagari parser runs 100% locally in the browser at **₹0 marginal cost per transaction**.
- **Graceful Fallback:** If browser `SpeechRecognition` is unavailable, offline, or mic permission is denied, users seamlessly use the editable live transcript box, inline-editable Parchi fields, and 1-click commands—so billing and Khata tracking never stop even in low-connectivity rural mandis.
- **Future Optional AI Tier:** Optional cloud ASR (e.g., Indic Whisper / Bhashini) can plug into the same parser interface as a progressive enhancement without ever breaking offline/zero-key core functionality.

## Slide 5 — Launch Plan & Growth Strategy
### Phase 1: Ground-Zero Pilot (Months 1–2)
- Partner with **20 dairy collection centers and grain mandi agents in Rajasthan** (Sikar, Nagaur, Bikaner belt) where Hindi/Marwari-accented Hinglish and *Jeera/Sarso/Dairy* workflows match our engine natively.
- Provide zero-install mobile web access + WhatsApp Parchi sharing directly to farmers' phones.

### Phase 2: Viral Farmer-to-Agent Loop (Months 3–6)
- Every shared **WhatsApp Parchi** carries a *"Generated via Boli-Mandi"* signature—farmers receiving transparent itemized bills and Hindi voice read-backs request the same digital slip from neighboring collectors.
- Onboard **Farmer Producer Organizations (FPOs)** and regional dairy federations via local mandi associations.

### Phase 3: Monetization & Scale (Months 6–12)
- **Freemium Core:** Free voice Parchi & local Khata forever for single-device rural operators.
- **Pro Tier (₹199/month):** Multi-device cloud sync, automated WhatsApp payment reminders, GST/mandi cess reports, and Bluetooth thermal printer integration.
