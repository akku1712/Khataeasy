# KhataEasy – Architecture, Production Guide & Documentation

## Core Promise
> **"Simple to use. Works offline. Your business data stays yours."**

---

## 1. Project Overview & Deliverables
KhataEasy is a multilingual, offline-first Indian business companion and split expense platform built for small shopkeepers, retailers, wholesalers, friends and families.

### Modules Implemented:
1. **Digital Khata (Customer Credit)**:
   - Udhaar (money given/credit) and Jama (money received).
   - Strict integer paise arithmetic (no floating-point rounding bugs).
   - Optional transaction descriptions (maximum 80 characters) with quick Indian retail chips.
   - Due-date tracking with overdue badges and days overdue calculation.
   - Direct phone call (`tel:`) and instant WhatsApp/SMS payment reminders.
2. **Supplier Khata**:
   - Strictly isolated from customer records.
   - Purchase bills (goods in) and payments made.
   - Separate supplier ledger, statement exports, and payable balance tracking.
3. **Split Expenses (Splitwise inspired)**:
   - Group creation (trips, home, friends, business).
   - Equal, Exact, Percentage, and Share-based (Premium) splits.
   - Deterministic integer paise distribution algorithm ensuring `sum(splits) === expenseTotal`.
   - Minimal debt simplification ("Who Owes Whom") algorithm.
   - One-tap "Settle Up" recording with instant balance recalculation.
4. **Inventory & Stock Management**:
   - Product catalog with SKU, Unit (kg, pcs, litre, packet, box, dozen), purchase & selling prices.
   - Stock in & stock out with mandatory audit reasons.
   - Low-stock alerts and stock movement audit history.
5. **Business Reports & Exports**:
   - Daily Cashbook (today's in/out), Monthly Overview, Customer Outstanding Statement, Supplier Payables.
   - 4 Export formats:
     1. Printable / PDF Passbook view (`window.print()`).
     2. Microsoft Excel / CSV Ledger.
     3. Complete structured JSON backup.
     4. Individual customer statement.
6. **Multilingual Architecture (8 Indian Languages)**:
   - English (`en`), Hindi (`hi`), Telugu (`te`), Tamil (`ta`), Kannada (`kn`), Malayalam (`ml`), Marathi (`mr`), Bengali (`bn`).
   - Extensible resource dictionary architecture ready for Gujarati, Punjabi, Odia, and Assamese.
7. **Offline-First & Data Ownership**:
   - Local durable persistence + synchronization queue with unique operation IDs (`SyncOperation`).
   - Reversal and append-only financial records to guarantee ledger integrity.
   - Cloud Plus (₹99/year) highlight and JSON backup restoration for changing phones.
8. **Admin Console**:
   - Web console restricted by role: Super Admin, Support Admin, Finance Admin, Operations Admin.
   - KPI metrics: 14,280 registered users, 8,920 shops, ₹3.42L MRR, 99.8% sync health.
   - User directory, shop directory, plan & pricing configuration, immutable audit logs.

---

## 2. Feature Status Matrix

| Feature | Status | Notes |
| :--- | :--- | :--- |
| **Customer Ledger (Udhaar / Jama)** | **Fully Implemented** | Integer paise math, 80-char description |
| **Supplier Khata** | **Fully Implemented** | Fully isolated from customer ledger |
| **Split Expenses & Debt Simplification** | **Fully Implemented** | Minimal transaction algorithm, deterministic paise |
| **8 Indian Languages** | **Fully Implemented** | En, Hi, Te, Ta, Kn, Ml, Mr, Bn |
| **Passbook & CSV/JSON Export** | **Fully Implemented** | 4 export formats & backup restoration |
| **Offline-First Storage Engine** | **Fully Implemented** | LocalStorage + sync queue with online/offline listener |
| **Admin Console & Remote Pricing** | **Fully Implemented** | Multi-role switch and audit logs |
| **Payment Gateway Integration** | *Planned Future* | Architecture prepared; Razorpay/UPI placeholders provided |
| **Live SMS/WhatsApp Gateway** | *Prepared (Native URIs)* | Generates localized text and opens WhatsApp / SMS apps |

---

## 3. Flutter & Dart Production Migration Strategy
As designed in the project specification, this web application uses a repository/service architecture (`StorageService`, `splitwise.ts`, `reminder.ts`) that maps directly to:
- **Mobile Framework**: Flutter 3.x with Material 3 design.
- **State Management**: Riverpod (`StateNotifierProvider` / `AsyncNotifierProvider`).
- **Routing**: `go_router`.
- **Local Database**: SQLite with `drift` ORM for offline durability.
- **Cloud Backend**: Firebase Cloud Firestore with the security rules provided in `firestore.rules`.
