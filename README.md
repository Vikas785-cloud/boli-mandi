# 🌾 Boli-Mandi — Voice-First Billing, Stock & Digital Khata for Small Businesses

**Boli-Mandi** (*Livelihoods & Small Business*) is an offline-capable, voice-first billing, category stock, and digital credit ledger (*Digital Parchi & Khata*) application built by **Vikas** (`Vikas785-cloud`) in **pure vanilla HTML5, CSS3, and ES6+ JavaScript** for local Indian merchants—requiring **zero external frameworks, zero backend databases, and zero API keys**.

- **Repository:** https://github.com/Vikas785-cloud/boli-mandi

---

## Quick Start

### Option 1: Docker (Single Command)
No `.env` file or API keys are required. From the project root folder, run:

```bash
docker compose up --build
```

Then open **http://localhost:3000** in Chrome, Edge, or Brave.

> The container serves static assets cleanly via `nginx:alpine` on port `80` mapped to host port `3000`.

### Option 2: Direct Browser / Zero Setup
- **Direct file:** Open [index.html](index.html) directly in Chrome, Edge, or Brave for full offline billing, stock board, khata, and printed receipts.
- **Local HTTP for live Web Speech mic:** For persistent browser microphone permissions on desktop Chrome/Edge, you can also run:
  ```bash
  node server.js
  ```
  and open **http://localhost:3000**.

See [.env.example](.env.example) for an optional configuration template (`Boli-Mandi` runs 100% out of the box with no `.env` file).

---

## Core Features

1. **4-Step Guided Voice Sign-In & Persistent Saved Shops**
   - Sequential Hindi/English voice Q&A wizard captures **Owner Name**, **Shop Name**, **Business Type**, and **4-Digit PIN** with progress pills.
   - Includes **4 One-Click Instant Demo Businesses** (*Sabzi Bhandar*, *Kirana Store*, *Milk Dairy*, *Anaj Mandi*).
   - Every new shop persists in `localStorage` under **Saved Shops on This Device** with **Open**, **Edit** (preserving existing bills and stock), and **Two-Step Safe Delete** (requiring explicit confirmation), plus a **Logout Confirmation** warning modal.

2. **4 Business-Adaptive Modes (Zero Cross-Contamination)**
   - **Sabzi / Fruit Vendor:** Tailored vegetables/fruits, categories (`Sabzi`, `Phal`, `Hari Sabzi`), and units (`Kg`, `Dozen`, `Dhari (5 Kg)`, `Crate`, `Gaddi`).
   - **Kirana & General Store:** Grocery staples (`Aata`, `Basmati Rice`, `Toor Dal`, `Sugar`, `Mustard Oil`, `Tea`) and credit billing.
   - **Milk Dairy Collection Center:** Morning/Evening shift support, live `FAT` / `SNF` / `CLR` auto-rate formula engine, and dairy products (`Paneer`, `Desi Ghee`, `Curd`).
   - **Agricultural Mandi Agent:** Bulk crops (`Wheat`, `Mustard`, `Cotton`, `Bajra`, `Cumin`), *Bori* bag tare weight, and *Hammali / Tulai* deductions.

3. **Zero-Click Hindi, Hinglish & English Voice Billing + Full UI Language Toggle**
   - Custom deterministic Devanagari & Hinglish parser extracts customer names cleanly (filtering stutters and fillers), quantities, units, bidirectional rates (`100 ke rate`, `₹5000`, `FAT 6.5`), multi-item clauses, and credit intent (`udhaar`, `baaki`, `baad mein dega`).
   - One-click **Hindi ↔ English** UI toggle switches the entire interface (wizard, navigation tabs, forms, stock board, khata, EOD summary, and confirmation modals) and persists preference in `localStorage`.
   - Includes **Sequential Bill Numbers** (`Bill #1`, `Bill #2`, `Bill #3` per account and calendar date), **Hindi TTS Audio Read-Back** (`speechSynthesis`), **WhatsApp Parchi Sharing**, and **Print Slip** (`@media print`).

4. **Read-Only Category Stock Board + Voice Stock Updates & Auto-Deduction**
   - Pre-seeds realistic business stock on account entry.
   - Speak `"tomato 5 kg, potato 6 kg"` or `"tamatar 5 kilo rate 30, aloo 6 kilo rate 20"` from either the main mic (`stock update ...`) or the Stock Board mic to add/create categorized items immediately.
   - Saving any customer bill automatically matches English and Hindi item names case-insensitively and deducts sold quantities (clamping safely at `0`), updating stock status badges (`Available`, `Low`, `Finished`) and header alert counters live.

5. **Party Khata & End-of-Day Hisab (*Aaj Ka Hisab*)**
   - Account-isolated customer ledger with voice balance lookup (`"Rahul ka kitna udhaar baaki hai?"`), 1-click Udhaar settlement, and CSV export.
   - **End-of-Day Summary** features clickable **Total Bills**, **Udhaar Bills**, and **Paid Bills** category cards filtering the sequential **All Bills Done Today** table (`Bill #1`, `Bill #2`, `Bill #3`...), drawer cash (*Galla*), item-wise sales totals, and Low/Finished stock alerts.

---

## Automated Tests

Run the full Node.js parser and integration test suites (zero external test dependencies required):

```bash
node tests/parser.test.js
node tests/integration.test.js
```
