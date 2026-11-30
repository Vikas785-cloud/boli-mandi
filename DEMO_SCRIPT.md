# Boli-Mandi — 3-Minute Demo Video Script (YouTube)

**Target Duration:** ~2 minutes 45 seconds (under 3:00 limit)
**Setup before recording:**
- Open `http://localhost:3000` (started via `docker compose up --build` or `node server.js`) in Chrome/Edge.
- Click **🔄 Reset Demo Data** so the 3 Rajasthan Khata entries (`Bhanwar Singh`, `Gopal Traders`, `Kesar Devi`) are fresh.

---

### [0:00 – 0:25] The Problem & Intro
- **Show:** Top navbar + Voice Command Center + clean empty Parchi.
- **Say:** *"Across India's rural dairy collection centers and agricultural mandis, agents settle dozens of fast deals verbally every hour and scribble fragile paper slips ('kachhi parchi'). Typing on a small screen in noisy markets isn't practical—leading to calculation mistakes and lost Udhaar records. Meet Boli-Mandi: a voice-first Digital Parchi and Digital Khata built for Hindi and Hinglish."*

### [0:25 – 0:55] Flow 1 — Hindi Voice Udhaar Bill + In-Place Voice Correction
- **Action:** Tap the Microphone button (or click **Preset 1**: `"भंवर सिंह जी के पैसे बाकी है 1 किलो गेहूं के ₹100 के रेट के हिसाब से"`).
- **Show:** Parchi automatically shifts to `UDHAAR / CREDIT (उधार खाता)`, highlights the border in amber-red, fills `भंवर सिंह`, `Wheat (Gehu)`, `1 Kg @ ₹100 = ₹100`, and pulses `Baaki Udhaar ₹100`.
- **Action:** Click **Preset 4** (`"नहीं 1 नहीं 2 किलो कर दो और रेट 120 कर दो"`).
- **Show:** Updates `2 Kg @ ₹120 = ₹240` in-place without losing the party name or Udhaar mode.

### [0:55 – 1:30] Flow 2 — Dairy Rate Engine (FAT + SNF / CLR) & Multi-Item Mandi Sale
- **Action:** Expand **Dairy Rate Engine** briefly, then click **Preset 3** (or speak a dairy deal with `CLR 28, fat 6.5` / `fat 6.8, snf 8.5`).
- **Show:** Auto-calculated rate breakdown + Morning/Evening Shift badge + **🔊 Bolkar Sunayein** reading the receipt aloud in Hindi for mutual trust with the farmer.
- **Action:** Click **Preset 2** (`"1 किलो गेहूं 100 के रेट से और 2 किलो सरसों 60 के रेट से बेचा"`).
- **Show:** Multi-item itemized table (`Wheat` + `Mustard`), auto-shifted to `SALE / BIKRI`, plus **📲 WhatsApp Parchi** and **🖨️ Print / PDF** preview.

### [1:30 – 2:20] Flow 3 — Voice Khata Balance Lookup ("Hisab Pucho") & Settlement
- **Action:** Click **Preset 5** (`"भंवर सिंह जी का कितना बाकी है?"`).
- **Show:** App automatically scrolls down to the **Party-Wise Khata Ledger**, filters to `Bhanwar Singh`, highlights `Udhaar ₹1,900`, and speaks the pending balance aloud in Hindi.
- **Action:** Click **Preset 6** (`"भंवर सिंह ने 1900 रुपये जमा कर दिए"`).
- **Show:** Shifts to `JAMA / PAYMENT RECEIVED`, displays the green `✓ UDHAAR SETTLED / JAMA` confirmation card, updates `Bhanwar Singh`'s Udhaar to `Settled ✓`, and drops the header `Total Udhaar Pending` KPI.

### [2:20 – 2:45] Zero-Key Reliability & Closing
- **Action:** Show **📥 Export CSV** download and summarize architecture.
- **Say:** *"Boli-Mandi runs out-of-the-box with zero API keys required, using deterministic Hindi/Hinglish NLP, Web Speech APIs, and LocalStorage—with one-command Docker startup on port 3000. Thank you!"*
