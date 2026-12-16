"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarPlus,
  Plus,
  Search,
  Stethoscope,
  Trash2,
} from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import { appointmentSchema, consultationSchema } from "@/lib/validators";

type BookFormValues = z.infer<typeof appointmentSchema>;
type ConsultFormValues = z.input<typeof consultationSchema>;

interface PatientOption {
  id: string;
  uhid: string;
  fullName: string;
}

interface DoctorOption {
  id: string;
  name: string;
  department: string;
  speciality: string;
  consultationFee: number;
  active: boolean;
  availability: { slots?: string[] };
}

interface AppointmentRow {
  id: string;
  department: string;
  dateTime: string;
  timeSlot: string;
  status: string;
  reason: string;
  patient: { id: string; uhid: string; fullName: string; phone: string };
  doctor: { id: string; name: string; department: string };
  consultation: {
    id: string;
    symptoms: string;
    diagnosis: string;
    notes: string;
    advice: string;
    prescription: Array<{
      medicine: string;
      dosage: string;
      frequency: string;
      duration: string;
    }>;
  } | null;
}

function apptStatusBadge(status: string) {
  switch (status) {
    case "COMPLETED":
      return <Badge variant="success">COMPLETED</Badge>;
    case "CHECKED_IN":
      return <Badge variant="info">CHECKED IN</Badge>;
    case "CONFIRMED":
      return <Badge variant="warning">CONFIRMED</Badge>;
    case "CANCELLED":
      return <Badge variant="danger">CANCELLED</Badge>;
    default:
      return <Badge variant="muted">{status}</Badge>;
  }
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [bookOpen, setBookOpen] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [consultTarget, setConsultTarget] = useState<AppointmentRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AppointmentRow | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);

  const bookForm = useForm<BookFormValues>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      patientId: "",
      doctorId: "",
      department: "",
      date: todayStr,
      timeSlot: "09:00 AM",
      reason: "",
    },
  });

  const consultForm = useForm<ConsultFormValues>({
    resolver: zodResolver(consultationSchema),
    defaultValues: {
      appointmentId: "",
      symptoms: "",
      diagnosis: "",
      notes: "",
      advice: "",
      prescription: [
        { medicine: "", dosage: "", frequency: "", duration: "" },
      ],
    },
  });

  const rxFields = useFieldArray({
    control: consultForm.control,
    name: "prescription",
  });

  const refreshAppointments = useCallback(async () => {
    const res = await fetch("/api/appointments");
    const data = await res.json();
    if (res.ok) setAppointments(data.appointments || []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/appointments").then((r) => r.json()),
      fetch("/api/patients").then((r) => r.json()),
      fetch("/api/doctors?active=true").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ])
      .then(([apptData, patData, docData, meData]) => {
        if (!active) return;
        setAppointments(apptData.appointments || []);
        setPatients(patData.patients || []);
        setDoctors(docData.doctors || []);
        setUserRole(meData.user?.role || "");
      })
      .catch(() => {
        if (active) toast.error("Failed to load appointments");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedDoctorId = useWatch({
    control: bookForm.control,
    name: "doctorId",
  });
  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);
  const availableSlots = selectedDoctor?.availability?.slots ?? [
    "09:00 AM",
    "09:30 AM",
    "10:00 AM",
    "10:30 AM",
    "11:00 AM",
    "02:00 PM",
    "02:30 PM",
    "03:00 PM",
  ];

  async function onBookSubmit(values: BookFormValues) {
    setBookError(null);
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setBookError(data.error || "Could not book appointment");
      toast.error(data.error || "Booking conflict");
      return;
    }
    toast.success("Appointment booked successfully");
    bookForm.reset({
      patientId: "",
      doctorId: "",
      department: "",
      date: todayStr,
      timeSlot: "09:00 AM",
      reason: "",
    });
    setBookOpen(false);
    await refreshAppointments();
  }

  async function updateStatus(apptId: string, status: string) {
    const res = await fetch(`/api/appointments/${apptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to update status");
      return;
    }
    toast.success(`Appointment marked ${status}`);
    setCancelTarget(null);
    await refreshAppointments();
  }

  function openConsultModal(appt: AppointmentRow) {
    setConsultTarget(appt);
    consultForm.reset({
      appointmentId: appt.id,
      symptoms: appt.consultation?.symptoms || "",
      diagnosis: appt.consultation?.diagnosis || "",
      notes: appt.consultation?.notes || "",
      advice: appt.consultation?.advice || "",
      prescription:
        appt.consultation?.prescription && appt.consultation.prescription.length > 0
          ? appt.consultation.prescription
          : [{ medicine: "", dosage: "", frequency: "", duration: "" }],
    });
  }

  async function onConsultSubmit(values: ConsultFormValues) {
    const cleanedRx = (values.prescription || []).filter(
      (item) => item.medicine.trim() !== ""
    );
    const res = await fetch("/api/consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, prescription: cleanedRx }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to save consultation");
      return;
    }
    toast.success("Consultation saved & appointment marked COMPLETED");
    setConsultTarget(null);
    await refreshAppointments();
  }

  const canBook = userRole === "ADMIN" || userRole === "RECEPTION";
  const canConsult = userRole === "ADMIN" || userRole === "DOCTOR";

  const q = query.trim().toLowerCase();
  const filtered = appointments.filter((a) => {
    if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
    if (!q) return true;
    return `${a.patient.fullName} ${a.patient.uhid} ${a.doctor.name} ${a.department} ${a.reason}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Appointments &amp; OPD Consultations
          </h1>
          <p className="text-sm text-slate-600">
            Schedule doctor slots with duplicate-booking protection and record consultations &amp; prescriptions.
          </p>
        </div>

        {canBook && (
          <Button
            onClick={() => {
              setBookError(null);
              setBookOpen(true);
            }}
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Book Appointment
          </Button>
        )}
      </div>

      <search className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="appt-search" className="visually-hidden">
            Search appointments
          </label>
          <Input
            id="appt-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient, UHID, doctor, department..."
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter appointments by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
        >
          <option value="ALL">All Statuses</option>
          <option value="BOOKED">Booked</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CHECKED_IN">Checked In</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </search>

      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Appointments list"
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Date &amp; Slot
                </th>
                <th scope="col" className="px-4 py-3">
                  Patient
                </th>
                <th scope="col" className="px-4 py-3">
                  Doctor &amp; Dept
                </th>
                <th scope="col" className="px-4 py-3">
                  Reason
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Workflow Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading appointments...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No appointments found.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 text-xs">
                      <span className="block font-semibold text-slate-900">
                        {formatDate(a.dateTime)}
                      </span>
                      <span className="font-mono text-teal-800 font-semibold">
                        {a.timeSlot}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <Link
                        href={`/patients/${a.patient.id}`}
                        className="font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {a.patient.fullName}
                      </Link>
                      <span className="block font-mono text-[11px] text-slate-500">
                        {a.patient.uhid}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="font-semibold text-slate-800">{a.doctor.name}</span>
                      <span className="block text-slate-500">{a.department}</span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs">
                      {a.reason}
                      {a.consultation && (
                        <span className="block mt-1 text-[11px] font-semibold text-emerald-700">
                          Dx: {a.consultation.diagnosis}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">{apptStatusBadge(a.status)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {a.status === "BOOKED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateStatus(a.id, "CONFIRMED")}
                          >
                            Confirm
                          </Button>
                        )}
                        {(a.status === "BOOKED" || a.status === "CONFIRMED") && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateStatus(a.id, "CHECKED_IN")}
                          >
                            Check In
                          </Button>
                        )}
                        {canConsult && a.status !== "CANCELLED" && (
                          <Button
                            size="sm"
                            onClick={() => openConsultModal(a)}
                          >
                            <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                            {a.consultation ? "Edit Rx" : "Consult"}
                          </Button>
                        )}
                        {a.status !== "COMPLETED" && a.status !== "CANCELLED" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => setCancelTarget(a)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Book Appointment Modal */}
      <ModalDialog
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        title="Book New OPD Appointment"
        description="Double booking for the same doctor, date, and time slot is strictly blocked."
      >
        <form onSubmit={bookForm.handleSubmit(onBookSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="b-patient">Patient</Label>
            <select
              id="b-patient"
              {...bookForm.register("patientId")}
              className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.uhid} — {p.fullName}
                </option>
              ))}
            </select>
            {bookForm.formState.errors.patientId && (
              <p className="mt-1 text-xs text-rose-600">
                {bookForm.formState.errors.patientId.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="b-doctor">Doctor</Label>
              <select
                id="b-doctor"
                {...bookForm.register("doctorId", {
                  onChange: (e) => {
                    const doc = doctors.find((d) => d.id === e.target.value);
                    if (doc) bookForm.setValue("department", doc.department);
                  },
                })}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Select doctor...</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.department})
                  </option>
                ))}
              </select>
              {bookForm.formState.errors.doctorId && (
                <p className="mt-1 text-xs text-rose-600">
                  {bookForm.formState.errors.doctorId.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="b-dept">Department</Label>
              <Input
                id="b-dept"
                readOnly
                placeholder="Auto-filled from doctor"
                {...bookForm.register("department")}
                className="bg-slate-50"
              />
            </div>

            <div>
              <Label htmlFor="b-date">Date</Label>
              <Input id="b-date" type="date" {...bookForm.register("date")} />
            </div>

            <div>
              <Label htmlFor="b-slot">Time Slot</Label>
              <select
                id="b-slot"
                {...bookForm.register("timeSlot")}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                {availableSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label htmlFor="b-reason">Reason for Visit</Label>
            <Input
              id="b-reason"
              placeholder="e.g., Chest pain, follow-up ECG review"
              {...bookForm.register("reason")}
            />
            {bookForm.formState.errors.reason && (
              <p className="mt-1 text-xs text-rose-600">
                {bookForm.formState.errors.reason.message}
              </p>
            )}
          </div>

          {bookError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {bookError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setBookOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={bookForm.formState.isSubmitting}>
              {bookForm.formState.isSubmitting ? "Booking..." : "Confirm Booking"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Clinical Consultation & Prescription Modal */}
      <ModalDialog
        open={Boolean(consultTarget)}
        onClose={() => setConsultTarget(null)}
        title={
          consultTarget
            ? `Consultation — ${consultTarget.patient.fullName} (${consultTarget.patient.uhid})`
            : "Consultation"
        }
        description={
          consultTarget
            ? `${consultTarget.doctor.name} · ${consultTarget.department} · Current status: ${consultTarget.status}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={consultForm.handleSubmit(onConsultSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="c-symptoms">Presenting Symptoms</Label>
              <textarea
                id="c-symptoms"
                rows={2}
                {...consultForm.register("symptoms")}
                placeholder="Fever, cough, vitals..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
              {consultForm.formState.errors.symptoms && (
                <p className="mt-1 text-xs text-rose-600">
                  {consultForm.formState.errors.symptoms.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="c-dx">Clinical Diagnosis</Label>
              <textarea
                id="c-dx"
                rows={2}
                {...consultForm.register("diagnosis")}
                placeholder="Primary working diagnosis..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
              {consultForm.formState.errors.diagnosis && (
                <p className="mt-1 text-xs text-rose-600">
                  {consultForm.formState.errors.diagnosis.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="c-notes">Clinical Notes</Label>
              <textarea
                id="c-notes"
                rows={2}
                {...consultForm.register("notes")}
                placeholder="Examination findings, lab orders..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
            </div>

            <div>
              <Label htmlFor="c-advice">Patient Advice</Label>
              <textarea
                id="c-advice"
                rows={2}
                {...consultForm.register("advice")}
                placeholder="Rest, hydration, warning signs..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
              {consultForm.formState.errors.advice && (
                <p className="mt-1 text-xs text-rose-600">
                  {consultForm.formState.errors.advice.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Prescription Items
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  rxFields.append({
                    medicine: "",
                    dosage: "",
                    frequency: "",
                    duration: "",
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Medicine
              </Button>
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {rxFields.fields.map((field, idx) => (
                <div
                  key={field.id}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-9 items-center rounded-lg border border-slate-200 bg-slate-50 p-2"
                >
                  <Input
                    placeholder="Medicine"
                    className="sm:col-span-3 h-8 text-xs"
                    {...consultForm.register(`prescription.${idx}.medicine`)}
                  />
                  <Input
                    placeholder="Dosage"
                    className="sm:col-span-2 h-8 text-xs"
                    {...consultForm.register(`prescription.${idx}.dosage`)}
                  />
                  <Input
                    placeholder="Frequency"
                    className="sm:col-span-2 h-8 text-xs"
                    {...consultForm.register(`prescription.${idx}.frequency`)}
                  />
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <Input
                      placeholder="Duration"
                      className="h-8 text-xs"
                      {...consultForm.register(`prescription.${idx}.duration`)}
                    />
                    <button
                      type="button"
                      aria-label="Remove medicine row"
                      onClick={() => rxFields.remove(idx)}
                      className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setConsultTarget(null)}>
              Close
            </Button>
            <Button type="submit" disabled={consultForm.formState.isSubmitting}>
              {consultForm.formState.isSubmitting
                ? "Saving..."
                : "Save & Complete Appointment"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Cancel Appointment Confirmation Dialog */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Appointment?"
        description="Cancelling frees this doctor's time slot for other patients."
      >
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to cancel{" "}
              <strong>{cancelTarget.patient.fullName}</strong>&apos;s{" "}
              <strong>{cancelTarget.timeSlot}</strong> appointment with{" "}
              <strong>{cancelTarget.doctor.name}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCancelTarget(null)}>
                Keep Appointment
              </Button>
              <Button
                variant="destructive"
                onClick={() => updateStatus(cancelTarget.id, "CANCELLED")}
              >
                Confirm Cancel
              </Button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
