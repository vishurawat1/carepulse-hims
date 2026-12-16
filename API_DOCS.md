# CarePulse HIMS — API Documentation

All protected endpoints authenticate via the `hims_session` HTTP-only JWT cookie (`jose`) and enforce role permissions server-side via `requireAuth(allowedRoles)`.

- `401 Unauthorized`: Missing or invalid session cookie.
- `403 Forbidden`: Authenticated user lacks the required role (`ADMIN`, `RECEPTION`, `DOCTOR`, `BILLING`).
- `409 Conflict`: Business rule violation (double-booked doctor slot, unavailable bed, or pending-dues discharge block).

| Method | Path | Allowed Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Verify email/password (`bcryptjs`) & set `hims_session` cookie |
| `POST` | `/api/auth/logout` | Public | Clear `hims_session` cookie |
| `GET` | `/api/auth/me` | All Roles | Return active authenticated user |
| `GET` | `/api/dashboard` | All Roles | 5 KPIs + Today's Appointments + Active Admissions |
| `GET` | `/api/patients?q=` | All Roles | Search patients by UHID, name, or phone |
| `POST` | `/api/patients` | `ADMIN`, `RECEPTION` | Register patient + auto-generate `HIMS-YYYY-NNNN` UHID |
| `GET` | `/api/patients/[id]` | All Roles | Longitudinal patient record (OP, Rx, IPD, Bills, Discharges) |
| `PATCH` | `/api/patients/[id]` | `ADMIN`, `RECEPTION` | Update patient demographics |
| `GET` | `/api/doctors` | All Roles | List doctors (`?active=true` supported) |
| `POST` | `/api/doctors` | `ADMIN` | Create doctor |
| `PATCH` | `/api/doctors/[id]` | `ADMIN` | Update doctor / toggle active status |
| `GET` | `/api/appointments` | `ADMIN`, `RECEPTION`, `DOCTOR` | Filterable appointments list |
| `POST` | `/api/appointments` | `ADMIN`, `RECEPTION` | Book appointment; enforces `activeSlotKey` uniqueness (`409` on conflict) |
| `PATCH` | `/api/appointments/[id]` | `ADMIN`, `RECEPTION`, `DOCTOR` | Update status (`CANCELLED` releases slot) |
| `GET` | `/api/consultations` | `ADMIN`, `DOCTOR`, `RECEPTION` | List consultations |
| `POST` | `/api/consultations` | `ADMIN`, `DOCTOR` | Save diagnosis/notes/prescription & mark appointment `COMPLETED` |
| `GET` | `/api/wards` | All Roles | List wards, beds & current IPD occupants |
| `PATCH` | `/api/beds/[id]` | `ADMIN`, `RECEPTION` | Update bed status (`AVAILABLE`, `CLEANING`, `MAINTENANCE`) |
| `GET` | `/api/admissions` | All Roles | List IPD admissions |
| `POST` | `/api/admissions` | `ADMIN`, `RECEPTION` | Admit patient + atomically set `AVAILABLE` bed to `OCCUPIED` |
| `GET` | `/api/bills` | `ADMIN`, `RECEPTION`, `BILLING` | List itemized invoices |
| `POST` | `/api/bills` | `ADMIN`, `BILLING` | Create itemized bill with server-side totals |
| `POST` | `/api/bills/[id]/items` | `ADMIN`, `BILLING` | Append itemized charge & recompute balance |
| `POST` | `/api/bills/[id]/payments` | `ADMIN`, `BILLING` | Record partial/full payment & update `paymentStatus` |
| `POST` | `/api/discharges` | `ADMIN`, `RECEPTION`, `DOCTOR` | Finalize discharge, enforce `balance == 0` (or `ADMIN` override + reason), release bed -> `AVAILABLE` |
| `GET` | `/api/audit-logs` | `ADMIN` | Fetch latest 100 governance audit log entries |
