import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface EndpointSpec {
  method: "GET" | "POST" | "PATCH";
  path: string;
  roles: string[];
  summary: string;
  requestBody?: string;
  sampleResponse: string;
}

const ENDPOINTS: EndpointSpec[] = [
  {
    method: "POST",
    path: "/api/auth/login",
    roles: ["Public"],
    summary: "Authenticate staff user and set HTTP-only JWT cookie (hims_session).",
    requestBody: `{ "email": "admin@carepulse.in", "password": "Admin@123" }`,
    sampleResponse: `{ "user": { "id": "...", "name": "Dr. Meera Deshmukh", "role": "ADMIN" } }`,
  },
  {
    method: "POST",
    path: "/api/auth/logout",
    roles: ["Public"],
    summary: "Clear active session cookie.",
    sampleResponse: `{ "ok": true }`,
  },
  {
    method: "GET",
    path: "/api/auth/me",
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    summary: "Return current authenticated user from JWT cookie.",
    sampleResponse: `{ "user": { "id": "...", "name": "...", "role": "DOCTOR" } }`,
  },
  {
    method: "GET",
    path: "/api/dashboard",
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    summary: "Fetch 5 hospital KPI counts, today's appointments, and active inpatients.",
    sampleResponse: `{ "kpis": { "totalPatients": 6, "occupiedBeds": 2, "pendingDues": 12700 } }`,
  },
  {
    method: "GET",
    path: "/api/patients?q=",
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    summary: "Search registered patients by UHID, full name, or phone.",
    sampleResponse: `{ "patients": [ { "uhid": "HIMS-2026-0001", "fullName": "Rajesh Sharma" } ] }`,
  },
  {
    method: "POST",
    path: "/api/patients",
    roles: ["ADMIN", "RECEPTION"],
    summary: "Register new patient and auto-generate sequential UHID inside transaction.",
    requestBody: `{ "fullName": "Rohan Deshpande", "dob": "1992-05-10", "gender": "MALE", "phone": "+91 9876543210", "address": "Bengaluru", "emergencyContactName": "Meera", "emergencyContactPhone": "+91 9876500000" }`,
    sampleResponse: `{ "patient": { "id": "...", "uhid": "HIMS-2026-0007" } }`,
  },
  {
    method: "GET",
    path: "/api/patients/[id]",
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    summary: "Fetch full longitudinal record (appointments, consultations, admissions, bills, discharges).",
    sampleResponse: `{ "patient": { "uhid": "HIMS-2026-0001", "appointments": [], "bills": [] } }`,
  },
  {
    method: "GET",
    path: "/api/doctors",
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    summary: "List doctors (supports ?active=true).",
    sampleResponse: `{ "doctors": [ { "name": "Dr. Vikramaditya Rao", "department": "Cardiology" } ] }`,
  },
  {
    method: "POST",
    path: "/api/doctors",
    roles: ["ADMIN"],
    summary: "Create doctor profile with consultation fee and availability slots.",
    requestBody: `{ "name": "Dr. Aditi Rao", "department": "Neurology", "speciality": "Stroke", "consultationFee": 1100 }`,
    sampleResponse: `{ "doctor": { "id": "...", "name": "Dr. Aditi Rao" } }`,
  },
  {
    method: "POST",
    path: "/api/appointments",
    roles: ["ADMIN", "RECEPTION"],
    summary: "Book appointment; enforces unique activeSlotKey to block double booking (HTTP 409).",
    requestBody: `{ "patientId": "...", "doctorId": "...", "department": "Cardiology", "date": "2026-12-15", "timeSlot": "10:00 AM", "reason": "Follow-up" }`,
    sampleResponse: `{ "appointment": { "id": "...", "status": "BOOKED" } }`,
  },
  {
    method: "PATCH",
    path: "/api/appointments/[id]",
    roles: ["ADMIN", "RECEPTION", "DOCTOR"],
    summary: "Update status (CONFIRMED, CHECKED_IN, COMPLETED, CANCELLED). Cancelling frees activeSlotKey.",
    requestBody: `{ "status": "CHECKED_IN" }`,
    sampleResponse: `{ "appointment": { "id": "...", "status": "CHECKED_IN" } }`,
  },
  {
    method: "POST",
    path: "/api/consultations",
    roles: ["ADMIN", "DOCTOR"],
    summary: "Record clinical diagnosis, notes, advice, prescription[] and mark appointment COMPLETED.",
    requestBody: `{ "appointmentId": "...", "symptoms": "Fever", "diagnosis": "Viral URI", "notes": "Vitals stable", "advice": "Hydrate", "prescription": [{ "medicine": "Paracetamol 500mg", "dosage": "1 tab", "frequency": "SOS", "duration": "3 days" }] }`,
    sampleResponse: `{ "consultation": { "id": "...", "diagnosis": "Viral URI" } }`,
  },
  {
    method: "GET",
    path: "/api/wards",
    roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    summary: "Fetch wards, beds, and current IPD occupant details.",
    sampleResponse: `{ "wards": [ { "name": "General Ward A", "beds": [] } ] }`,
  },
  {
    method: "PATCH",
    path: "/api/beds/[id]",
    roles: ["ADMIN", "RECEPTION"],
    summary: "Update non-occupied bed status (AVAILABLE, CLEANING, MAINTENANCE).",
    requestBody: `{ "status": "AVAILABLE" }`,
    sampleResponse: `{ "bed": { "id": "...", "status": "AVAILABLE" } }`,
  },
  {
    method: "POST",
    path: "/api/admissions",
    roles: ["ADMIN", "RECEPTION"],
    summary: "Admit patient to IPD and atomically lock AVAILABLE bed -> OCCUPIED (HTTP 409 if unavailable).",
    requestBody: `{ "patientId": "...", "doctorId": "...", "bedId": "...", "department": "Cardiology", "reason": "Observation" }`,
    sampleResponse: `{ "admission": { "id": "...", "status": "ADMITTED" } }`,
  },
  {
    method: "POST",
    path: "/api/bills",
    roles: ["ADMIN", "BILLING"],
    summary: "Create itemized bill with server-side subtotal, discount, tax, grand total, and balance.",
    requestBody: `{ "patientId": "...", "admissionId": "...", "discount": 200, "taxPercent": 0, "items": [{ "category": "ROOM_BED", "description": "Ward Stay", "quantity": 1, "unitPrice": 1800 }] }`,
    sampleResponse: `{ "bill": { "billNumber": "INV-2026-0003", "grandTotal": 1600, "balance": 1600 } }`,
  },
  {
    method: "POST",
    path: "/api/bills/[id]/payments",
    roles: ["ADMIN", "BILLING"],
    summary: "Record partial or full payment and recalculate balance & paymentStatus.",
    requestBody: `{ "amount": 1600, "mode": "UPI", "reference": "UPI-9988" }`,
    sampleResponse: `{ "bill": { "paidAmount": 1600, "balance": 0, "paymentStatus": "PAID" } }`,
  },
  {
    method: "POST",
    path: "/api/discharges",
    roles: ["ADMIN", "RECEPTION", "DOCTOR"],
    summary: "Finalize discharge and release bed -> AVAILABLE. Blocks with HTTP 409 if balance > 0 unless ADMIN override + reason.",
    requestBody: `{ "admissionId": "...", "finalDiagnosis": "Recovered", "summary": "Stable", "advice": "Rest", "adminOverride": false }`,
    sampleResponse: `{ "discharge": { "id": "...", "adminOverride": false } }`,
  },
  {
    method: "GET",
    path: "/api/audit-logs",
    roles: ["ADMIN"],
    summary: "List latest 100 clinical governance & audit events.",
    sampleResponse: `{ "logs": [ { "action": "DISCHARGE_ADMIN_OVERRIDE", "entity": "Admission" } ] }`,
  },
];

export default function ApiDocsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          REST API Reference
        </h1>
        <p className="text-sm text-slate-600">
          All endpoints use HTTP-only JWT cookie authentication and server-side RBAC checks via{" "}
          <code className="font-mono text-xs bg-slate-200 px-1.5 py-0.5 rounded">
            requireAuth(allowedRoles)
          </code>
          .
        </p>
      </div>

      <div className="space-y-4">
        {ENDPOINTS.map((ep) => (
          <Card key={`${ep.method}-${ep.path}`}>
            <CardHeader className="py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 font-mono text-sm">
                  <Badge
                    variant={
                      ep.method === "GET"
                        ? "info"
                        : ep.method === "POST"
                          ? "success"
                          : "warning"
                    }
                  >
                    {ep.method}
                  </Badge>
                  <span>{ep.path}</span>
                </CardTitle>
                <div className="flex flex-wrap gap-1">
                  {ep.roles.map((r) => (
                    <Badge key={r} variant="muted">
                      {r}
                    </Badge>
                  ))}
                </div>
              </div>
              <p className="text-xs text-slate-600 pt-1">{ep.summary}</p>
            </CardHeader>
            <CardContent className="space-y-2 pt-3 text-xs">
              {ep.requestBody && (
                <div>
                  <span className="font-semibold text-slate-500 block mb-1">
                    Request JSON
                  </span>
                  <pre className="overflow-x-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-100 font-mono">
                    {ep.requestBody}
                  </pre>
                </div>
              )}
              <div>
                <span className="font-semibold text-slate-500 block mb-1">
                  Sample Response
                </span>
                <pre className="overflow-x-auto rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-800 font-mono">
                  {ep.sampleResponse}
                </pre>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
