# CarePulse HIMS — Hospital Information Management System

A production-grade **Hospital Information Management System (HIMS)** MVP built with **Next.js (App Router)**, **TypeScript (strict mode)**, **PostgreSQL**, **Prisma ORM**, and **JWT + RBAC** authentication.

## Key Capabilities & 8-Step Patient Journey

1. **Patient Registration (`/patients`):** Create patient records with automatic sequential UHID generation (`HIMS-2026-NNNN`) and longitudinal 6-tab clinical profiles (`/patients/[id]`).
2. **Appointment Booking (`/appointments`):** Assign patient, doctor, department, date, and slot with database-level (`activeSlotKey` unique constraint) and transactional double-booking prevention (`HTTP 409`).
3. **OP Consultation (`/appointments`):** Doctors record symptoms, clinical diagnosis, notes, advice, and structured prescriptions—atomically marking the appointment `COMPLETED`.
4. **IPD Admission (`/admissions`):** Admit patients with attending doctor, department, and reason.
5. **Atomic Bed Allocation (`/beds` & `/admissions`):** Inside `prisma.$transaction`, conditionally locks `AVAILABLE -> OCCUPIED` so occupied/cleaning/maintenance beds can never be double-allocated.
6. **Itemized Billing & Payments (`/billing`):** Add line items across `CONSULTATION`, `ROOM_BED`, `PROCEDURE`, `LAB`, `PHARMACY`, `OTHER` with server-calculated subtotal, discount, tax, grand total, and live balance across `CASH`, `CARD`, `UPI`, and `INSURANCE` payments.
7. **Discharge Governance (`/admissions`):** Blocks final discharge (`HTTP 409`) whenever linked bills have `balance > 0`, unless an authenticated `ADMIN` triggers a documented **Admin Override** with a mandatory reason saved to `AuditLog`.
8. **Atomic Bed Release:** On successful discharge, atomically updates the admission to `DISCHARGED` and releases the occupied bed back to `AVAILABLE`.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (`strict: true`)
- **UI & Forms:** Tailwind CSS v4 + `shadcn/ui`-style components + `lucide-react` + `react-hook-form` + `zod` + `sonner`
- **Database & ORM:** PostgreSQL + Prisma ORM (`prisma/schema.prisma`)
- **Auth & RBAC:** HTTP-only JWT cookies via `jose`, `bcryptjs` password hashing, and server-side `requireAuth(allowedRoles)` checks on every API route

## Walkthrough

See the visual 8-step end-to-end clinical workflow walkthrough in [docs/WALKTHROUGH.md](./docs/WALKTHROUGH.md).

## Live Demo & Repository

- **Live Demo:** Not currently published. Run the application locally using the setup instructions below.
- **GitHub Repo URL:** https://github.com/vishurawat1/carepulse-hims

## Reviewer Credentials (One-Click Login Available on `/login`)

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin@carepulse.in` | `Admin@123` | Full access, Doctor CRUD, Admin Discharge Override, Audit Logs |
| `RECEPTION` | `reception@carepulse.in` | `Reception@123` | Patient registration, Appointments, IPD admissions, Bed status |
| `DOCTOR` | `doctor@carepulse.in` | `Doctor@123` | View appointments, Record consultations & prescriptions |
| `BILLING` | `billing@carepulse.in` | `Billing@123` | Itemized bills, Add charges, Record payments |

## Local Setup

1. **Configure environment variables:**
   ```bash
   cp .env.example .env
   # Update DATABASE_URL (Neon/PostgreSQL) and JWT_SECRET in .env
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Push Prisma schema & seed PostgreSQL:**
   ```bash
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## API Docs

- Interactive in-app reference: `/api-docs` (linked in the sidebar)
- Markdown reference: [API_DOCS.md](./API_DOCS.md)

## Key Design Assumptions

- **Slot Uniqueness:** Non-cancelled appointments enforce uniqueness on `(doctorId, date, timeSlot)` via a nullable `activeSlotKey` unique column (`null` when `CANCELLED`), ensuring cancelled slots can immediately be rebooked.
- **Bed Release Default:** Successful discharge atomically releases beds directly to `AVAILABLE` to streamline evaluation, while Reception/Admin can toggle beds to `CLEANING` or `MAINTENANCE` anytime on `/beds`.
- **Financial Precision:** All invoice subtotals, discounts, taxes, payments, and balances are recomputed server-side inside `prisma.$transaction` blocks.
