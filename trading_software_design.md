**Complete Software Architecture and Business Logic Design for a Trading & Supply Firm with Bank of Baroda Integration and Fraud-Proofing**

---

### COMPANY DETAILS
**LOGO:** (Use logo image file separately at the top)

**Business Name:** AP Enterprises  
**Address:** 1st Floor, Oxford Towers, No.139, Old Airport Road, Karnataka 560008 IN  
**Phone:** +91 9900070265  
**Email:** apenterprises802@gmail.com  
**GSTIN:** 29ABPFA4686C1Z3
**GSTIN**: 29ABPFA4686C1Z3  

**NOTE**: We are your one-stop source for quality and economical **Housekeeping, STP, WTP, Swimming Pool Chemicals and Consumables**.

**Products & Solutions for:**  
Apartments, Industries, Institutions, Offices, Malls, Schools, Hotels, Banks, Airports, Colleges, and more...

---

## AGENT.md
**Purpose & Executive Summary:**
This system is a mobile-first, web-enabled, fraud-proof, compliance-driven, growth-oriented trading & supply platform for AP Enterprises. It integrates deeply with Bank of Baroda, Tally, and provides dynamic CRM/marketing, transparent incentive mechanics, and real-time reporting. The architecture prioritizes auditability, statutory compliance, scalability, and operational resilience.  

---

### 1. OVERVIEW
Design a fully integrated, self-auditable, legally compliant software system for a partnership-based trading and supply firm. The platform includes modules for procurement, inventory, CRM, fund management, marketing automation, incentivisation, banking integration (Bank of Baroda), and deep fraud prevention. The application will be hosted as a real-time SEO and geo-optimized website with advanced discovery logic for identifying new selling opportunities. All employees will primarily access the application through a fully optimized mobile application with offline-first capability and efficient background sync. PC access is secondary and used for administrative or high-volume tasks.

---

### 2. MODULES & KEY COMPONENTS

### 📱 MOBILE LAYOUT STRUCTURE

#### 2.A Mobile Layouts

**1. Dashboard**  
- Welcome header with dynamic date & user role 
- Metrics cards: Today’s Orders, Total Stock Value, Receivables, Payment Due
- Smart alerts section: Stock, Delivery, PO Approvals
- CTA buttons: New PO, New Lead, New Collection

**2. Orders & Procurement**  
- Tabs: Orders | Procurement
- Order List View with status badges (Pending, Completed, Delayed)
- Create PO button (auto-suggested vendor & product based on stock threshold)
- Filter by Supplier, Status, Date Range

**3. Inventory Management**  
- Searchable item list with stock count, batch no., expiry indicator
- Add Stock / Dispatch buttons per item
- Alerts: Low Stock, Expired Items
- Filters: Godown, Category, Movement Type

**4. CRM & Leads**  
- Customer list with tag (Bulk Buyer / Active / Dormant)
- Lead form with auto-location capture, notes, image upload
- Call, WhatsApp, Email shortcuts
- Follow-up scheduler and history log

**5. Payments & Fund Flow**  
- Scheduled Payments view
- Pay Now button (RTGS/NEFT via BoB integration)
- TDS/GST Deduction Review
- Collection by Customer with Virtual Account tag

**6. Campaign & Incentives**  
- Create Campaign screen (choose audience, content, schedule)
- Performance cards: Open Rate, Clicks, Redemption
- Loyalty Points ledger
- Referral Code generator and reward tracker

**7. Self-Audit & Alerts**  
- Audit flags dashboard (color-coded by risk)
- Compliance Tracker (GST, TDS, MCA, CA Review)
- Partner notification & override button
- Log viewer with export option (PDF/Excel)

**8. Settings & Admin**  
- Role-based access manager
- Biometric registration
- System sync tracker (Offline vs Online)
- Notification manager, Language selection, Dark Mode

#### 2.1 Procurement & Automated Ordering
- Demand Forecasting using AI/ML
- Reorder level alerts with supplier rate benchmarking
- Auto-PO generation with digital signature flow
- Supplier performance scoring
- **Mobile-First Design:** Raise POs, review rates, approve purchases directly from mobile

#### 2.2 Inventory Management (Single Godown)
- Real-time stock updates (batch-wise, category-wise)
- GRN-based inwarding with QR/Barcode scan
- FIFO-based depletion logic
- Auto alert on dead stock, expiry, excess
- **Mobile Enablement:** QR code scanning and GRN recording via mobile device at godown site

#### 2.3 Vendor Management
- Digital KYC onboarding with PAN, GST, UDYAM verification
- Contract repository and rate locking
- Blacklist/whitelist tracking
- **Vendor Communication Tools:** WhatsApp-based updates & document sharing from mobile

#### 2.4 Finance & Fund Management
- Bank of Baroda integration for RTGS/NEFT/IMPS
- Virtual Account auto-mapping for collections
- Auto-TDS/GST calculation and challan generation
- Payment prioritization logic (criticality, discount, aging)
- Fund scheduling with OTP/DSC/biometric approval
- **Mobile Dashboard:** View approvals, initiate payments, and review fund schedules securely on-the-go

#### 2.5 Customer CRM
- 360° customer profile: history, complaints, payments, engagement
- Auto follow-ups, delayed payment triggers, upsell scoring
- WhatsApp/email/SMS communication log with consent tracking
- Bulk Buyer Intelligence and Geo-clustering
- **Sales Force Ready:** Field staff use mobile to update visit logs, add new leads, and check client profiles

#### 2.6 Automated Marketing
- Campaign builder: product alerts, festive offers, inactivity triggers
- Targeted WhatsApp/SMS/email drip campaigns
- Open/click conversion tracker
- Localized and Bulk Buyer Targeting
- **Mobile CRM Marketing:** Send and monitor campaign status and leads from mobile

#### 2.7 Incentive Engine (Comprehensive & Business-Driven)
- Loyalty Program, Referral Program, Target Bonuses, Combo Promotions
- Inactivity Offers, Gamification, B2B Promotions
- **Mobile Notifications:** Instant push alerts for milestone achievements and redemptions

#### 2.8 SEO & GEO-Optimized Web Hosting and Sales Discovery
- Responsive web application and mobile PWA
- Real-time SEO Engine, GEO Optimization, AI Discovery Engine
- Lead Capture Enhancements
- **Mobile Site Optimization:** Seamless experience for mobile users, with fast load time and voice search readiness

#### 2.9 Self-Audit Engine
- Daily ledger & transaction audit with flagging logic
- GST/TDS audit reports
- Partner capital/drawings tracker
- Immutable audit logs
- **Partner Access from Mobile:** Instant notifications and approvals for flagged items

#### 2.10 Dashboard & Reporting
- Real-time dashboards with KPIs
- CA/Auditor legal dashboard
- Profitability, campaign ROI, vendor ROI, zone CRM reports
- **Mobile Dashboards:** Condensed yet interactive versions for mobile decision-making on the move

---

### 2.11 Invoice Revisions & Write-Off Management

**Purpose:** Allow authorized personnel to revise invoices or process write-offs (partial or full) for valid operational, compliance, or commercial reasons, while ensuring traceability and enabling analysis for root cause and corrective action (RCA).

**Process Flow:**
1. **Trigger:** Invoice flagged for revision or write-off by Finance, Sales, or CRM due to:
   - Pricing error
   - Quantity discrepancy
   - Taxation/GST mismatch
   - Customer complaint/return
   - Credit note issuance
   - Long-term pending receivables

2. **Review & Justification:**
   - Required fields: Invoice No., Reason Code, Description, Initiator ID
   - Optional fields: Customer PO ref, supporting document upload

3. **Approval Workflow:**
   - Dual-layer approval (Finance Controller + Partner or CA override)
   - Digital signature/OTP for finalization

4. **Action:**
   - System auto-generates revised invoice or credit note
   - Write-off tagged as operational loss, visible in P&L
   - Journal entries adjusted accordingly

5. **Audit & RCA Monitoring:**
   - Every revised or written-off invoice logged in RCA Tracker
   - Monthly RCA Dashboard highlights trends:
     - Repetition by item, vendor, customer
     - User-wise triggers
     - Most common failure points (pricing, tax, returns)
   - Output used to revise SOPs, user access, validations

---

### 2.12 Advanced Features for Compliance, Efficiency & Profitability

**Statutory Compliance Enhancements:**
- Auto-GST returns mapping and reconciliation (GSTR-1, 3B, 9, 9C)
- TDS/TCS deduction engine with section logic (194C, 194Q, 206C)
- e-Invoice, e-Way Bill, and B2B QR code API integration
- Partner capital accounting + partner current account reconciliation
- Automated MSME vendor compliance alerts (Sec 15, 45-day rule)

**Efficiency-Boosting Automations:**
- Auto-reorder + vendor selection engine with AI cost/rating logic
- Field sales GPS route tracking with visit status and geofencing
- WhatsApp bot for PO approvals, payment reminders, and CRM pings
- OCR upload for invoices, POs, challans, and delivery docs
- Auto-PDF generator for bills, receipts, gate pass, inspection sheets

**Profitability Drivers:**
- Bulk buyer dynamic pricing matrix based on historical volume
- AI-driven margin analysis: alerts for loss-making deals or customers
- Incentive payout optimizer: suggests cost-effective offers & rewards
- ROI-based marketing campaign reallocation engine
- Predictive profitability engine for incoming orders

**Reporting & Intelligence:**
- Consolidated P&L by customer, product, territory
- Auto-generated partner dashboard with drawdowns and distribution
- Multi-layer profitability stack: gross, net, operational, delivery-adjusted
- Vendor scorecard: fulfillment %, complaints, price history
- Customer profitability matrix: by volume, retention, payment behavior

**Security & Governance Add-ons:**
- Role-linked OTP & biometric for payments and POs
- Partner-only override ledger (every manual exception tagged)
- Auto-block user after X failed login or fraud flags
- Geo-lock for critical transactions (e.g., GRN, dispatch)
- Time-bound session & escalation alerts for idle users

**Purpose:** Allow authorized personnel to revise invoices or process write-offs (partial or full) for valid operational, compliance, or commercial reasons, while ensuring traceability and enabling analysis for root cause and corrective action (RCA).

**Process Flow:**
1. **Trigger:** Invoice flagged for revision or write-off by Finance, Sales, or CRM due to:
   - Pricing error
   - Quantity discrepancy
   - Taxation/GST mismatch
   - Customer complaint/return
   - Credit note issuance
   - Long-term pending receivables

2. **Review & Justification:**
   - Required fields: Invoice No., Reason Code, Description, Initiator ID
   - Optional fields: Customer PO ref, supporting document upload

3. **Approval Workflow:**
   - Dual-layer approval (Finance Controller + Partner or CA override)
   - Digital signature/OTP for finalization

4. **Action:**
   - System auto-generates revised invoice or credit note
   - Write-off tagged as operational loss, visible in P&L
   - Journal entries adjusted accordingly

5. **Audit & RCA Monitoring:**
   - Every revised or written-off invoice logged in RCA Tracker
   - Monthly RCA Dashboard highlights trends:
     - Repetition by item, vendor, customer
     - User-wise triggers
     - Most common failure points (pricing, tax, returns)
   - Output used to revise SOPs, user access, validations

---

### 3. BUSINESS LOGIC FOR FRAUD PROOFING
(Includes same items, with mobile-specific triggers and alerts integrated for user tracking, biometrics, GPS tracking for delivery validation, and alert-based push notifications)

---

### 4. SECURITY & DEPLOYMENT
- Hosted on Indian servers with backup
- SSL, 2FA, biometric logins
- Hash-locked logs
- OTP/DSC-secured workflows
- **Mobile Security:** App sandboxing, biometric login, device ID tracking, offline caching with periodic sync

---

### 2.13 Banking Integration API Map with Bank of Baroda

**Purpose:** Define the technical scope, endpoints, and API use cases that enable seamless integration with Bank of Baroda’s CMS/API banking platform for payment automation, reconciliation, and regulatory compliance.

#### A. API Modules Required:

| Use Case                         | API Name / Function                             | Notes                                    |
|----------------------------------|--------------------------------------------------|------------------------------------------|
| Fund Transfers (RTGS/NEFT/IMPS) | `bulkPaymentAPI`                                 | With OTP & dual approval logic          |
| Collection via Virtual Accounts | `virtualAccountAPI`                              | Auto-tagged to invoice/customer         |
| Balance & BRS                    | `accountStatementAPI`                            | Used daily for reconciliation            |
| TDS/GST Challan API             | `taxChallanAPI`                                  | For automated tax payments              |
| Vendor Bank Validation           | `beneficiaryValidationAPI`                       | Linked to PO/Invoice approval           |
| Status Updates & Alerts         | `transactionWebhookAPI`                          | Payment confirmation updates             |

---

### 2.14 Technical Onboarding Checklist for Bank of Baroda (CMS/API Suite)

**Business Preparation:**
- [ ] Finalize current account with CMS capability
- [ ] Appoint nodal finance/tech SPOCs
- [ ] Sign NDA + API onboarding agreement

**Bank Coordination:**
- [ ] Request access to BoB CMS API sandbox
- [ ] Provide test scenarios for fund flow & collection
- [ ] Obtain UAT credentials for all required modules

**Platform Setup:**
- [ ] Map internal flows to CMS API endpoints
- [ ] Configure token-based API auth + callback URLs
- [ ] Implement webhook listeners for success/fail alerts
- [ ] Create payment priority matrix (e.g., ageing, vendor ranking)

**Security & Approval Flows:**
- [ ] Enable partner-level OTP for payment release
- [ ] Activate dual authentication for high-value transfers
- [ ] Geo/IP lock critical approval routes

**Compliance Integration:**
- [ ] Sync GST & TDS deduction mapping to invoice module
- [ ] Connect e-Invoice & B2B QR API workflows
- [ ] Automate ledger tagging for every fund movement

---

### 2.15 Role-Based Access Control (RBAC) and Dynamic Feature Visibility

**Purpose:** Ensure granular control over user access by enabling fully configurable, admin-controlled role-based access. All features, screens, and permissions will be adjustable through a centralized admin panel.

#### A. Default Roles:
- **Partner/Admin** – Full access to all modules, approvals, overrides, audit logs
- **Finance Controller** – Fund management, invoice revision, reconciliation, P&L reports
- **Procurement Officer** – PO creation, vendor management, approval submission
- **Inventory Manager** – GRN entry, stock tracking, godown operations
- **Sales Executive** – Lead capture, CRM follow-ups, quote sharing, campaign responses
- **Customer Service** – Complaint resolution, CRM updates, loyalty handling
- **Auditor (CA/Internal)** – View-only access to financial, audit, and statutory modules

#### B. Admin Configurable Features:
- Toggle feature/module access per role via interface
- Time-bound access delegation (e.g., for temporary staff)
- User-wise operation logs and session tracker
- Override requests (only Partner/Admin can approve manually granted access)
- Screen-level feature visibility control (view/create/edit/delete)
- Custom role creator with feature template inheritance
- Multi-device sync: Permissions persist across mobile & web

#### C. Admin Panel Functionalities:
- Create/edit/delete user roles
- Set user-level permissions using checkboxes per feature/module
- Bulk assign roles to new users via CSV import
- View role access matrix and change history
- Alerts for high-risk permissions (e.g., financial override, approval rights)

---

### 2.16 Tally Integration Layer

(Section content unchanged, added new section below.)

**Purpose:** Integrate the application with Tally (ERP 9 and Prime) to streamline accounting, statutory compliance, audit preparation, and avoid duplicate entries.

#### A. Integration Modes Supported:
- **Tally ODBC**: For real-time read/write from Tally to app and vice versa on same system
- **Tally HTTP/XML API**: POST/GET voucher and ledger entries over LAN or secure network
- **Tally Prime REST API** (licensed): For ERP-level RESTful integration
- **Bridge/Middleware-based Integration**: For syncing remote Tally data (e.g. field app to head office)
- **File-based Import**: Export invoice/ledger data in CSV/XML from app → Tally import

#### B. Sync Capabilities:
- Sales Invoices, Credit Notes
- Purchase Bills, GRNs
- Payments, Receipts, Journal Entries
- GST/TDS Split ledgers
- Partner drawings & capital ledger auto-updates
- Trial Balance and audit snapshots for CA access

#### C. Automation & Reconciliation:
- Daily ledger sync (ODBC/XML)
- Duplicate detection & skip logic
- GST e-Invoice tagged directly in Tally
- Write-offs posted as journal vouchers automatically

#### D. Setup Requirements:
- Tally with HTTP Server enabled (port 9000)
- Mapped ledgers and voucher types defined
- Company path and name registered in system settings

#### E. Optional Extensions:
- Auto-PDF invoice pushed to Tally per transaction
- CA-specific read-only report dashboard with mismatch alerting

---

### 2.17 Custom Report Writer (Configurable & Scheduled)

**Purpose:** Allow users (especially Admins, Partners, and Auditors) to define, schedule, and export dynamic reports across all modules with granular data filtering, aggregation, and format controls.

#### A. Key Capabilities:
- Visual report builder (drag and drop fields)
- Module-specific data views (Inventory, Finance, CRM, Procurement, Audit)
- Field-level condition builder: date range, vendor, customer type, status
- Multiple output formats: PDF, Excel, JSON

#### B. Report Scheduling:
- Define schedule: Daily, Weekly, Monthly
- Report delivery via email, download link, or WhatsApp PDF
- Auto-folder archival with naming conventions
- Notifications to Admin when failed or skipped

#### C. Advanced Features:
- Multi-level grouping, subtotaling, dynamic charts
- Save report templates per role or user
- Define report visibility (private/public/shared)
- Real-time report preview before generation
- Role-based report restrictions
- Usage analytics (most used reports, edit history)

#### D. Use Cases:
- GST summary for CA (monthly auto-mail)
- Top 10 customers by value/volume (weekly)
- Vendor performance by delivery accuracy
- Daily closing stock by batch + expiry
- P&L comparison across product types

#### E. Integration Hooks:
- Access control based on RBAC
- Pull real-time data from audit, finance, CRM tables
- Compatible with Tally & BoB integration modules for statutory data feed

---

### 2.18 Referral & Incentive Compliance Module

**Purpose:** Replace any opaque kickbacks with transparent, auditable referral, commission, and incentive schemes underpinned by written agreements, conflict declarations, and compliance controls. Ensure all rewards align with policy, are taxed, and are reversible if conditions fail.

#### A. Core Components & Data Model:
- **IncentiveScheme:** scheme_id, name, type (referral/volume_rebate/performance), criteria_json, payout_formula, start_date, end_date, max_payout, approval_required, clawback_period_days
- **IncentiveTrigger:** trigger_id, scheme_id (FK), source_order_id, introducer_id (user/vendor/partner), referred_customer_id, order_value, computed_payout, status (pending/approved/paid/reversed), created_at, risk_score
- **IncentivePayout:** payout_id, trigger_id (FK), recipient_id, payment_date, gross_amount, tax_deducted, net_amount, payment_mode, approval_signature, remarks
- **ReferralAgreement:** agreement_id, party_id, effective_date, terms_json, signed_by, expiration_date, active_flag
- **ConflictDeclaration:** declaration_id, user_id, related_party, relation_type, submitted_at, approved_by, notes
- **IncentiveAuditLog:** log_id, action, performed_by, performed_at, details_json (captures changes, approvals, reversals)

#### B. Workflow:
1. Referral/introduction or qualifying order occurs; system creates an IncentiveTrigger with calculated payout.  
2. Rule engine evaluates against scheme criteria; risk rules (self-referral, repeated cycles) flag high-risk triggers.  
3. Pending approval is routed based on role (dual approval for internal staff). Digital signature or OTP required.  
4. On approval, IncentivePayout is scheduled and executed; tax/TDS logic applied.  
5. If underlying order is canceled/returned within clawback window, reversal workflow triggers and payout is marked reversed; audit log records reason.

#### C. Compliance Controls:
- Written referral/commission agreements maintained as ReferralAgreement.  
- Conflict-of-interest declarations required for internal beneficiaries.  
- Caps, cooling-off, and duplicate detection to prevent abuse.  
- Transparent ledger entries with full metadata.  
- Monthly and quarterly incentive effectiveness audits including cost vs uplift and anomaly detection.

#### D. Sample UI Elements:
- Referral Dashboard: pending triggers, approved rewards, history, clawback alerts.  
- Approval Panel: shows rule match rationale, risk score, linked agreement, and quick approve/reject with comments.  
- Conflict Declaration Popup: prompted when user stands to benefit from related party deal.  
- Dispute Resolution Flow: recipient can raise discrepancy, link to original trigger, and track resolution status.

#### E. Reports & Alerts:
- Referral effectiveness report (conversion rate, cost per acquisition).  
- Incentive payout aging and reversal summary.  
- Risk alert feed for unusual clustering or high aggregate payouts.  
- Compliance checklist status per payout before disbursement.

---

### 5. IMPLEMENTATION PHASES
1. Mobile-First UI/UX and Core Modules (Procurement, Inventory, CRM)
2. Finance & Bank Integration (BoB)
3. Marketing & Incentives with Mobile Push & Notification Layer
4. Self-Audit & CA Dashboards
5. SEO, GEO Optimization & Sales Discovery Engine
6. Security, Mobile Performance Optimization & Governance
1. Mobile-First UI/UX and Core Modules (Procurement, Inventory, CRM)
2. Finance & Bank Integration (BoB)
3. Marketing & Incentives with Mobile Push & Notification Layer
4. Self-Audit & CA Dashboards
5. SEO, GEO Optimization & Sales Discovery Engine
6. Security, Mobile Performance Optimization & Governance

---

This architecture ensures real-time, mobile-first business operations that are legally compliant, secure, and fraud-resistant. Employees at all levels can perform daily tasks efficiently via mobile, while backend systems ensure auditability, automation, and growth scalability.

