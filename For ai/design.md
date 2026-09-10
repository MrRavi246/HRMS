# DESIGN STYLE — FYNIX MODERN AI SAAS & FINTECH DASHBOARD

Use the following design language consistently throughout the entire application.

Create a premium, modern, minimal SaaS interface matching the **Fynix AI Finance & Workforce Management SaaS** design system: vibrant lime green accents, sleek dark pills, left sidebar with upgrade banner, top search bar with `⌘ K` shortcuts, glowing AI assistant copilot, and rich data visualizations.

---

## 1. VISUAL LANGUAGE & COLOR PALETTE

### Backgrounds & Surfaces
* **Canvas Background:** `#F4F5F8` / `#F1F2F6` (Clean soft grayish-white background)
* **Card Surface:** `#FFFFFF` (Pure white cards, 24px–28px border radius, subtle 1px `#E8EAEF` border, ultra-soft shadow)
* **Dark Contrast Elements:** `#111318` / `#0F281E` (Jet black / deep forest dark containers and active sidebar pills)
* **Hero Gradient Surface:** Linear/radial gradient from `#A3E635` (Lime Green) to `#4ADE80` / `#84CC16` with soft organic concentric wave patterns.

### Core Accents & Brand Palette
* **Vibrant Lime Green:** `#A3E635` / `#84CC16` (Primary hero card, active buttons, growth tags, AI send button)
* **Deep Forest / Jet Black:** `#0F281E` / `#111318` (Active sidebar items, chart primary bars, secondary action buttons)
* **Soft Mint / Pastel Green:** `#ECFCCB` / `#F0FDF4` (Pill backgrounds, light status badges, metric chips)
* **Coral / Red:** `#EF4444` / `#F87171` (Negative cashflow, expense warnings, cancel states)
* **Primary Text:** `#111318` (Crisp dark charcoal / deep black)
* **Secondary Text:** `#6B7280` / `#7E8B9B` (Muted gray for subtitles, table headers, and metadata)
* **Border:** `#E8EAEF` / `#E5E7EB` (Subtle 1px border lines)

---

## 2. NAVIGATION & SIDEBAR

### Left Sidebar System
* **Brand Logo:** Circular green emblem with building/enterprise icon + bold modern typography (`CMK HRMS`).
* **User Account Switcher Card:** Top card with circular avatar, user name (`Jenny Wilson` / `Aarav Sharma`), subtitle (`Personal Account`), and dropdown chevron.
* **Navigation Menus:**
  * **MAIN MENU:** `Dashboard` (Active: Solid black rounded-2xl container with white text), `AI Copilot`, `Transactions`, `My Wallet`, `Invoices`, `Reports`.
  * **PREFERENCE:** `Settings`, `Help Center`.
* **Bottom Upgrade Plan Card:**
  * Clean rounded card with floating gift/box icon.
  * Title: `Upgrade plan`.
  * Description: `"Upgrade today to unlock smarter AI insights and financial control."`
  * Action: Dark pill button `Upgrade your Plan ↗`.

---

## 3. HEADER & TOP SEARCH

* **Page Title & Subtitle:** `Home` / `Executive Overview` — `"Track finances & HR operations easily with AI insights."`
* **Search Bar:** Clean pill input with search icon, placeholder `"Search anything"`, and keyboard shortcut badge `⌘ K`.
* **Action Icons:** Settings gear icon circle button, Help question circle button, and notification bell with unread indicator dot.

---

## 4. DASHBOARD CARD ARCHITECTURE

### Top Row (Hero, AI Enhancements, Score)
1. **Lime Green Hero Card ("Total Balance / My Workspace"):**
   - Rich lime green gradient with organic concentric wave graphic.
   - Header: `Total Balance` with white circular `+` button.
   - Large bold typography: `$20,670 USD` / `₹1,23,600`.
   - Dual action pill buttons:
     - White pill: `Deposit ▾` (or `Clock In / Out`).
     - Dark black pill: `Send ↗` (or `Apply Leave`).
2. **AI Enhancements Card:**
   - Header with `+ Add Enhancements` button.
   - 3 equal sub-cards: `Income ($14,480.24, +12.6%)`, `Expense ($14,480.24, +12.6%)`, `Savings ($14,480.24, +12.6%)`.
3. **Finance / Health Score Card:**
   - Header with `...` more options menu.
   - Title: `Finance Quality — Excellent`, large score `92%`.
   - Thick two-tone progress bar (Dark green + Lime green).

### Middle Row (Cashflow Chart & AI Assistant)
1. **Cashflow Bar Chart:**
   - Dual-tone vertical rounded bars (Dark green for Income, Lime green for Expense).
   - Timeframe filter pill: `This Year ▾`.
   - Active hover card showing monthly comparison (`June 2029: Income $6,000, Expense $4,000`).
2. **AI Assistant Conversational Card:**
   - Glowing circular AI orb avatar in center.
   - Header: `What Can I help with?`
   - Suggested prompt chips:
     - `Show me my cash flow`
     - `Help me set a savings goal`
     - `Forecast my balance`
     - `Detect unusual transactions`
   - Bottom input bar: `Ask anything...` with filter pills (`Finance ▾`, `Choose Model ▾`), attachment icon, microphone, and bright lime `↑ Send` pill button.

### Bottom Row (Transactions, Donut Statistics, Exchange)
1. **Recent Transactions Table:**
   - Search bar with filter icon.
   - Table columns: `Transaction Name`, `Account`, `Date & Time`, `Amount`, `Status`.
   - Soft colored status pills: `Completed` in soft green, `Pending` in soft orange.
2. **Statistic Donut Chart Card:**
   - Segmented donut ring chart with centered `Total Expense $3,500`.
   - Breakdown list with percentage color badges: `60% Rent & Living`, `15% Investment`, `12% Education`.
3. **Currency / Asset Exchange Card:**
   - Exchange rate indicator: `1 USD = 0.77 GBP`.
   - From / To selector cards with switch button `⇄`.
   - Amount input with available balance.
   - Full-width lime green pill action button: `Exchange`.

---

## 5. BUTTONS & INTERACTIVE PILLS

* **Primary Action:** Solid lime green pill button (`bg-[#A3E635] text-[#111214] hover:bg-[#84CC16] font-bold`).
* **Dark Contrast Action:** Solid black pill button (`bg-[#111214] text-white hover:bg-slate-800`).
* **Filter Pills:** Compact white pills with subtle border and down chevron (`This Month ▾`, `This Year ▾`, `Currencies ▾`).
* **Prompt Chips:** Soft gray rounded-full pills with subtle hover transitions.

---

## 6. AUTHENTICATION & LOGIN PAGE DESIGN

* **Layout:** Split-screen container on `#F0F1F5` canvas:
  * **Left Hero Banner:** Dark contrast `#111214` card with vibrant `#A3E635` emblem, core value proposition bullets (*Geofenced Attendance*, *Automated Payroll*, *AI ATS Pipeline*), and SOC2 Type II compliance badge.
  * **Right Form Card:** Pure white card with:
    * 1-Click Quick Demo Personas (Super Admin, HR Manager, Dept Manager, Employee ESS).
    * Work Email & Password fields with show/hide password toggle.
    * Corporate Single Sign-On (Google Workspace, Microsoft 365 / Entra ID).
    * Solid high-contrast `Sign In to Workspace` action button.