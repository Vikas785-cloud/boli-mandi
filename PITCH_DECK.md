# Boli-Mandi — Pitch Deck

**Track:** Livelihoods and Small Business  
**Built by:** Vikas Choudhary (`https://github.com/Vikas785-cloud/boli-mandi`)  
**Runtime:** 100% Client-Side Offline-Capable Web App (Zero API Keys, Docker Ready)

---

## Slide 1 — Title & Overview
**Boli-Mandi: Voice-First Billing, Stock & Digital Khata Operating System for Small Businesses**

- Turns natural **Hindi, Hinglish, and English speech** into sequential digital receipts (`Bill #1, #2, #3...`), live inventory deductions, Hindi audio read-backs (*Bolkar Sunayein*), and PIN-protected party *Udhaar* ledgers in seconds—without backend servers or paid API keys.
- Built around **4 isolated business modes** (*Sabzi/Fruit*, *Kirana*, *Milk Dairy*, and *Agricultural Mandi*), accessible via `docker compose up --build` (`http://localhost:3000`), `node server.js`, or direct `index.html`.

---

## Slide 2 — 1. Problem and Solution
### Who Has the Problem
- Local vegetable and fruit vendors (*Sabzi/Phal*), neighborhood *Kirana* shopkeepers, village milk collection centers (*Dairy*), and agricultural *Mandi* commission agents (*Aadhatiyas*) working in noisy, hands-busy counters.
- Typing into English-first billing software slows rush-hour queues, forcing merchants back onto fragile paper slips (*kachhi parchi*) and mental math across mixed units (`Kg`, `Dozen`, `Liter`, `Quintal`, `Bori`) and dairy `FAT / SNF / CLR` calculations—causing disputes, unrecorded credit (*Udhaar*), and unmonitored stockouts.

### How Boli-Mandi Solves It
1. **Secure Login Screen & PIN-Gated Saved Shops + 4-Step Voice Wizard:**
   - Always opens on the Login Screen first (never auto-logs in silently); clicking any saved shop card opens a **4-Digit PIN Verification Modal** (typed or spoken, showing `Demo PIN: 1234` only for pre-seeded demo shops while protecting user PINs).
   - New merchants onboard hands-free via a **4-Step Guided Hindi/English Voice Q&A Wizard** with phonetic and STT-mishearing tolerance (handling English words like `"dairy"` in Hindi mode, `"डेरी"`, `"किराना"` / `"किरण"`, plus a 2-attempt loop guard highlighting clickable cards).
2. **Zero-Click Voice Billing & Bilingual UI:**
   - Natural speech (e.g., *"Ram ne 2 kilo tamatar 30 ke rate aur 3 kilo aloo 20 ke rate liya, udhaar likho"*) extracts party name, multi-item quantities/units/rates (even without commas), and *Udhaar* intent into sequential digital receipts (`Bill #1, #2, #3`), speaks totals aloud in Hindi, prints slips, and formats WhatsApp receipts.
   - Includes a 1-click **Hindi ↔ English** UI language toggle persisted in `localStorage`.
3. **Voice Stock Board & End-of-Day Hisab (*Aaj Ka Hisab*):**
   - Read-only Category Stock Board updates by natural voice (*"tomato 5 kg potato 6 kg"*), deducts sold quantities automatically in English or Hindi upon saving any bill (clamping cleanly at `0`), and surfaces *Galla* drawer cash, Low/Finished alerts, and clickable All / Udhaar / Paid EOD summaries.

---

## Slide 3 — 2. Who It Is For
### 4 Specialized Business Modes (Zero Cross-Contamination)
1. **🥬 Sabzi & Fruit Vendors (`Vikas Sabzi Bhandar`):** Vegetables & fruits stock, *Sabzi / Phal / Hari Sabzi* categories, and `Kg`, `Gram`, `Dozen`, `Dhari`, `Crate`, `Gaddi` units.
2. **🏪 Kirana & General Stores (`Sharma Kirana Store`):** Grocery staples (*Aata, Basmati Rice, Toor Dal, Sugar, Mustard Oil, Tea*), multi-item billing, and party-wise *Udhaar*.
3. **🥛 Milk Dairies & Collection Centers (`Kesar Dudh Dairy`):** Morning/Evening shift tracking, built-in `FAT / SNF / CLR` pricing engine, and *Paneer, Ghee, Dahi* stock.
4. **🌾 Agricultural Mandi Agents (`Gopal Krishi Mandi`):** Bulk grains and spices (*Gehu, Sarso, Kapas, Bajra, Jeera*), `Quintal` / `Bori` counts, tare, and *Hammali / Tulai* deductions.

### Addressable Market in India
- **63M+ Indian MSMEs** across retail, food, and agri-trade.
- **12M+ Kirana & general retail stores** and **10M+ fruit & vegetable vendors**.
- **7,000+ APMC mandis** and **190,000+ village dairy cooperatives**.

---

## Slide 4 — 3. What It Depends On
### Architecture, Dependencies & Failure Resilience
- **Core Stack (100% Self-Contained):** Pure HTML5, CSS3, and modular ES6+ JavaScript (`js/app.js`, `js/parser.js`, `js/speech.js`, `js/storage.js`) with isolated per-shop `localStorage` namespaces and single-command Docker nginx packaging (`Dockerfile`, `docker-compose.yml`).
- **Voice & Accessibility Pipeline:** Browser-native `SpeechRecognition` (`hi-IN` / `en-IN` single persistent instance, one-time `getUserMedia` check + immediate track release, `1.3s` silence auto-commit, multi-alternative inspection, and TTS collision prevention via `speakAndListen()`) paired with `window.speechSynthesis`.
- **Automated Verification:** **224 automated Node.js tests** (**135 parser unit tests** + **89 integration tests**) covering multi-item parsing, stock deduction, UI translation, PIN login gating, safe two-step delete warnings, and voice resilience.
- **What Happens If Voice/Cloud Fails:** **Zero external API keys or token costs** are required—even if browser speech goes offline or mic access is blocked, merchants continue uninterrupted using live editable text boxes, clickable Step 3 chips, inline bill/stock editors, 1-click scenarios, and CSV exports.

---

## Slide 5 — 4. Launch Plan
### 3-Phase Go-To-Market & Rollout
- **Phase 1 — Hyper-Local Pilot (Days 1–30):** Onboard **50 merchants** across sabzi mandis, kirana lanes, and dairy booths in **Jaipur & Pali (Rajasthan)** via 5-minute Android Chrome voice setup; expand regional slang dictionaries weekly targeting ≥60% Week-4 retention.
- **Phase 2 — Viral WhatsApp Parchi Loop (Months 2–4):** Every customer/farmer receiving an itemized **WhatsApp Digital Parchi** discovers Boli-Mandi organically; 1-click demo shops and instant browser launch enable near-zero CAC referrals.
- **Phase 3 — Unions, FPOs & Sustainable Pro Tier (Months 5–12):** Partner with **Dairy Unions, APMC associations, and FPOs**; keep local voice billing, stock, and on-device khata **100% free forever**, alongside an optional **₹99/month Pro Tier** for multi-device encrypted cloud sync, automated WhatsApp *Udhaar* reminders, and GST/accountant exports.
