# CarePulse HIMS — 8-Step End-to-End Clinical Workflow Walkthrough

Verified live against **Neon PostgreSQL** at desktop viewport (`1440×900`, `2×` DPI) following the full clinical and financial governance workflow.

---

### 1. RBAC Login & Clinical Operations Dashboard

![Login and Clinical Operations Dashboard](./walkthrough/01-login-and-dashboard.png)

Signed in via the one-click **Admin** quick-access button on `/login` (HTTP-only JWT session cookie + role badge verified in header) and loaded `/dashboard`.  
Expected result: All 5 KPI cards (`6` registered patients, `4` today's appointments, `2 / 10` occupied/available beds, `2` active IPD admissions, `₹12,700.00` pending dues) and both operational tables render live counts from Neon PostgreSQL.

---

### 2. Patient Registration & Auto-Generated UHID

![Patient Registration with Auto-Generated UHID](./walkthrough/02-register-patient.png)

Registered **Kavya Deshpande** via the **Register Patient** modal on `/patients` with demographic and emergency contact details.  
Expected result: Server-side transactional UHID generation automatically assigns sequential ID `HIMS-2026-0007`, writes an audit entry, and displays the newly created patient record at the top of the Patient Registry table.

---

### 3. Appointment Booking & Double-Booking Prevention

![Booked Appointment and Duplicate Slot Prevention](./walkthrough/03-book-appointment.png)

Booked a `02:00 PM` Cardiology appointment for **Kavya Deshpande** with **Dr. Vikramaditya Rao**, then immediately attempted to book **Sneha Chatterjee** into the exact same doctor, date, and `02:00 PM` slot.  
Expected result: Kavya's appointment saves as `BOOKED`, while the duplicate attempt is rejected with `HTTP 409` (`Double booking blocked: this doctor already has an active appointment at that date and time slot`) enforced by both transactional lookup and the `activeSlotKey` unique index.

---

### 4. OP Consultation & Structured Prescription

![Consultation Record and Completed Status](./walkthrough/04-consultation.png)

Opened **Consult** on Kavya's `02:00 PM` appointment and recorded presenting symptoms, diagnosis (`Sinus tachycardia — rule out subclinical hyperthyroidism`), clinical notes, patient advice, and structured prescription (`Propranolol 20mg`, `1 tablet`, `Twice daily`, `14 days`).  
Expected result: Saving persists the consultation record in `prisma.$transaction`, links it to the appointment, and atomically transitions the appointment status to `COMPLETED`.

---

### 5. IPD Admission & Atomic Bed Lock

![IPD Admission and Bed Grid Occupied Status](./walkthrough/05-ipd-admission-bed-lock.png)

Admitted **Kavya Deshpande** on `/admissions` under **Dr. Vikramaditya Rao** and selected available bed `G-102` in **General Ward A**.  
Expected result: `prisma.$transaction` performs an atomic conditional update (`AVAILABLE → OCCUPIED`) so no two concurrent admissions can claim the same bed; the **Wards & Bed Management** matrix (`/beds`) reflects `G-102` as `OCCUPIED` with patient name, UHID (`HIMS-2026-0007`), and attending doctor.

---

### 6. Itemized Billing, Charge Addition & Partial Payment

![Itemized Invoice and Partial Payment Live Balance](./walkthrough/06-itemized-billing-payment.png)

Created itemized invoice `INV-2026-0003` linked to Kavya's admission (`General Ward A` room charge `₹1,800.00`), appended a `LAB` charge (`24h Holter ECG & Thyroid Panel`, `₹2,200.00`) for a `₹4,000.00` grand total, and recorded a `₹1,500.00` partial `UPI` payment (`UPI-889120441`).  
Expected result: Server-side billing recalculates `Grand Total: ₹4,000.00`, `Paid Amount: ₹1,500.00`, and `Live Balance: ₹2,500.00` with invoice status `PARTIALLY_PAID` and full payment history recorded.

---

### 7. Blocked Discharge Governance & Admin Override

![Discharge Blocked Alert and Admin Override Panel](./walkthrough/07-discharge-blocked-and-override.png)

Triggered **Initiate Discharge** for **Kavya Deshpande** while `₹2,500.00` remained unpaid on her linked IPD bill.  
Expected result: Discharge is strictly blocked (`HTTP 409` + high-contrast rose alert banner displaying the `₹2,500.00` pending balance); the `ADMIN`-only **Admin Override Authorization** panel allows an authenticated `ADMIN` to document a mandatory override reason (`Corporate TPA cashless pre-authorization #TPA-8821 verified`) alongside the discharge summary.

---

### 8. Bed Release & Immutable Governance Audit Log

![Bed Released and Immutable Audit Log Entry](./walkthrough/08-bed-released-audit.png)

Finalized the Admin-overridden discharge on `/admissions`, verified bed `G-102` returned to `AVAILABLE` on `/beds`, and opened `/audit-logs`.  
Expected result: Discharge atomically sets the admission to `DISCHARGED`, releases bed `G-102` back to `AVAILABLE`, and logs `DISCHARGE_ADMIN_OVERRIDE` with full actor, bed, pending balance (`2500`), and override reason metadata at the top of the immutable audit trail.
