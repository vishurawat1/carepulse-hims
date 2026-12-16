"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { BedDouble, CheckCircle2, ClipboardPlus, ShieldAlert } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { admissionSchema, dischargeSchema } from "@/lib/validators";

type AdmitFormValues = z.infer<typeof admissionSchema>;
type DischargeFormValues = z.input<typeof dischargeSchema>;

interface PatientOption {
  id: string;
  uhid: string;
  fullName: string;
}

interface DoctorOption {
  id: string;
  name: string;
  department: string;
}

interface WardWithBeds {
  id: string;
  name: string;
  type: string;
  dailyRate: number;
  beds: Array<{ id: string; bedNumber: string; status: string }>;
}

interface AdmissionRow {
  id: string;
  department: string;
  reason: string;
  admissionAt: string;
  status: "ADMITTED" | "DISCHARGED";
  dischargedAt: string | null;
  patient: { id: string; uhid: string; fullName: string; phone: string };
  doctor: { id: string; name: string; department: string };
  bed: { id: string; bedNumber: string; ward: { name: string; type: string } };
  bills: Array<{
    id: string;
    billNumber: string;
    grandTotal: number;
    paidAmount: number;
    balance: number;
    paymentStatus: string;
  }>;
  discharge: {
    id: string;
    finalDiagnosis: string;
    adminOverride: boolean;
    overrideReason: string | null;
  } | null;
}

export default function AdmissionsPage() {
  const [admissions, setAdmissions] = useState<AdmissionRow[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [wards, setWards] = useState<WardWithBeds[]>([]);
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ADMITTED" | "DISCHARGED">("ALL");

  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitError, setAdmitError] = useState<string | null>(null);
  const [dischargeTarget, setDischargeTarget] = useState<AdmissionRow | null>(null);
  const [dischargeError, setDischargeError] = useState<string | null>(null);
  const [overrideEnabled, setOverrideEnabled] = useState(false);

  const admitForm = useForm<AdmitFormValues>({
    resolver: zodResolver(admissionSchema),
    defaultValues: {
      patientId: "",
      doctorId: "",
      bedId: "",
      department: "",
      reason: "",
    },
  });

  const dischargeForm = useForm<DischargeFormValues>({
    resolver: zodResolver(dischargeSchema),
    defaultValues: {
      admissionId: "",
      finalDiagnosis: "",
      summary: "",
      advice: "",
      followUpDate: "",
      adminOverride: false,
      overrideReason: "",
    },
  });

  const refreshAll = useCallback(async () => {
    const [admRes, wardRes] = await Promise.all([
      fetch("/api/admissions"),
      fetch("/api/wards"),
    ]);
    const admData = await admRes.json();
    const wardData = await wardRes.json();
    if (admRes.ok) setAdmissions(admData.admissions || []);
    if (wardRes.ok) setWards(wardData.wards || []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admissions").then((r) => r.json()),
      fetch("/api/patients").then((r) => r.json()),
      fetch("/api/doctors?active=true").then((r) => r.json()),
      fetch("/api/wards").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ])
      .then(([admData, patData, docData, wardData, meData]) => {
        if (!active) return;
        setAdmissions(admData.admissions || []);
        setPatients(patData.patients || []);
        setDoctors(docData.doctors || []);
        setWards(wardData.wards || []);
        setUserRole(meData.user?.role || "");
      })
      .catch(() => {
        if (active) toast.error("Failed to load IPD admissions");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const availableBeds = wards.flatMap((w) =>
    w.beds
      .filter((b) => b.status === "AVAILABLE")
      .map((b) => ({
        id: b.id,
        label: `${w.name} (${w.type}) — Bed ${b.bedNumber} · ${formatCurrency(w.dailyRate)}/day`,
      }))
  );

  async function onAdmitSubmit(values: AdmitFormValues) {
    setAdmitError(null);
    const res = await fetch("/api/admissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setAdmitError(data.error || "Admission failed");
      toast.error(data.error || "Admission failed");
      return;
    }
    toast.success(
      `Admitted ${data.admission.patient.fullName} to Bed ${data.admission.bed.bedNumber}`
    );
    admitForm.reset();
    setAdmitOpen(false);
    await refreshAll();
  }

  function openDischargeModal(adm: AdmissionRow) {
    setDischargeTarget(adm);
    setDischargeError(null);
    setOverrideEnabled(false);
    dischargeForm.reset({
      admissionId: adm.id,
      finalDiagnosis: "",
      summary: "",
      advice: "",
      followUpDate: "",
      adminOverride: false,
      overrideReason: "",
    });
  }

  async function onDischargeSubmit(values: DischargeFormValues) {
    setDischargeError(null);
    const res = await fetch("/api/discharges", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        adminOverride: overrideEnabled,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setDischargeError(data.error || "Discharge blocked");
      toast.error(data.error || "Discharge blocked");
      return;
    }
    toast.success(
      `Discharged ${dischargeTarget?.patient.fullName} & released Bed ${dischargeTarget?.bed.bedNumber}`
    );
    setDischargeTarget(null);
    await refreshAll();
  }

  const canAdmit = userRole === "ADMIN" || userRole === "RECEPTION";
  const canDischarge =
    userRole === "ADMIN" || userRole === "RECEPTION" || userRole === "DOCTOR";
  const isAdmin = userRole === "ADMIN";

  const filtered = admissions.filter(
    (a) => statusFilter === "ALL" || a.status === statusFilter
  );

  const targetPendingDue = dischargeTarget
    ? dischargeTarget.bills.reduce((sum, b) => sum + b.balance, 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            IPD Admissions &amp; Discharge
          </h1>
          <p className="text-sm text-slate-600">
            Atomic bed allocation during admission and financial-clearance governed discharge.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter admissions by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ADMITTED" | "DISCHARGED")
            }
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Admissions</option>
            <option value="ADMITTED">Admitted Only</option>
            <option value="DISCHARGED">Discharged Only</option>
          </select>

          {canAdmit && (
            <Button
              onClick={() => {
                setAdmitError(null);
                setAdmitOpen(true);
              }}
            >
              <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
              Admit Patient (IPD)
            </Button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="IPD admissions table"
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[840px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Patient
                </th>
                <th scope="col" className="px-4 py-3">
                  Ward &amp; Bed
                </th>
                <th scope="col" className="px-4 py-3">
                  Attending Doctor
                </th>
                <th scope="col" className="px-4 py-3">
                  Admitted At
                </th>
                <th scope="col" className="px-4 py-3">
                  Pending Dues
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading IPD admissions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No IPD admissions match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((adm) => {
                  const balance = adm.bills.reduce((s, b) => s + b.balance, 0);
                  return (
                    <tr key={adm.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-xs">
                        <Link
                          href={`/patients/${adm.patient.id}`}
                          className="font-semibold text-slate-900 hover:text-teal-700"
                        >
                          {adm.patient.fullName}
                        </Link>
                        <span className="block font-mono text-[11px] text-slate-500 tabular-nums">
                          {adm.patient.uhid}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-900 tabular-nums">
                          <BedDouble className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                          {adm.bed.bedNumber}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {adm.bed.ward.name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span className="font-semibold text-slate-800">{adm.doctor.name}</span>
                        <span className="block text-slate-500">{adm.department}</span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateTime(adm.admissionAt)}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold tabular-nums">
                        {balance > 0 ? (
                          <span className="text-rose-700">{formatCurrency(balance)}</span>
                        ) : (
                          <span className="text-emerald-700">₹0.00</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-1 items-start">
                          <Badge variant={adm.status === "ADMITTED" ? "info" : "success"}>
                            {adm.status}
                          </Badge>
                          {adm.discharge?.adminOverride && (
                            <Badge variant="warning">Admin Override</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {adm.status === "ADMITTED" && canDischarge ? (
                          <Button
                            size="sm"
                            variant={balance > 0 ? "outline" : "default"}
                            onClick={() => openDischargeModal(adm)}
                          >
                            Initiate Discharge
                          </Button>
                        ) : adm.status === "DISCHARGED" ? (
                          <Link
                            href={`/patients/${adm.patient.id}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            View Summary
                          </Link>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Admit Patient Modal */}
      <ModalDialog
        open={admitOpen}
        onClose={() => setAdmitOpen(false)}
        title="Admit Patient (IPD)"
        description="Atomically allocates an AVAILABLE bed inside a database transaction."
      >
        <form onSubmit={admitForm.handleSubmit(onAdmitSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="adm-patient">Patient</Label>
            <select
              id="adm-patient"
              {...admitForm.register("patientId")}
              className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">Select patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.uhid} — {p.fullName}
                </option>
              ))}
            </select>
            {admitForm.formState.errors.patientId && (
              <p className="mt-1 text-xs text-rose-600">
                {admitForm.formState.errors.patientId.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="adm-doctor">Attending Doctor</Label>
              <select
                id="adm-doctor"
                {...admitForm.register("doctorId", {
                  onChange: (e) => {
                    const doc = doctors.find((d) => d.id === e.target.value);
                    if (doc) admitForm.setValue("department", doc.department);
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
            </div>

            <div>
              <Label htmlFor="adm-dept">Department</Label>
              <Input
                id="adm-dept"
                {...admitForm.register("department")}
                placeholder="Department"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="adm-bed">Select AVAILABLE Bed ({availableBeds.length} free)</Label>
            <select
              id="adm-bed"
              {...admitForm.register("bedId")}
              className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="">Select an available bed...</option>
              {availableBeds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
            {admitForm.formState.errors.bedId && (
              <p className="mt-1 text-xs text-rose-600">
                {admitForm.formState.errors.bedId.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="adm-reason">Admission Reason / Clinical Indication</Label>
            <Input
              id="adm-reason"
              placeholder="e.g., Post-op monitoring, IV antibiotic therapy"
              {...admitForm.register("reason")}
            />
            {admitForm.formState.errors.reason && (
              <p className="mt-1 text-xs text-rose-600">
                {admitForm.formState.errors.reason.message}
              </p>
            )}
          </div>

          {admitError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {admitError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setAdmitOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={admitForm.formState.isSubmitting}>
              {admitForm.formState.isSubmitting
                ? "Allocating Bed..."
                : "Admit & Occupy Bed"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Finalize Discharge Modal (wired to Phase 5 /api/discharges) */}
      <ModalDialog
        open={Boolean(dischargeTarget)}
        onClose={() => setDischargeTarget(null)}
        title={
          dischargeTarget
            ? `Finalize Discharge — ${dischargeTarget.patient.fullName}`
            : "Finalize Discharge"
        }
        description={
          dischargeTarget
            ? `Bed ${dischargeTarget.bed.bedNumber} (${dischargeTarget.bed.ward.name}) will be released to AVAILABLE.`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {dischargeTarget && (
          <form onSubmit={dischargeForm.handleSubmit(onDischargeSubmit)} className="space-y-4">
            {/* Financial Clearance Banner */}
            {targetPendingDue > 0 ? (
              <div className="space-y-3">
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 bg-rose-50 p-4 space-y-2 text-xs text-rose-950 shadow-2xs ring-1 ring-rose-200/80"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 font-bold text-rose-800">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                      <span>Discharge Blocked — Unsettled Invoice Balance</span>
                    </div>
                    <span className="rounded-full bg-rose-100 border border-rose-300 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-800 tabular-nums whitespace-nowrap">
                      {formatCurrency(targetPendingDue)}
                    </span>
                  </div>
                  <p className="text-rose-900/90 leading-relaxed">
                    Final discharge is blocked when linked invoice balance &gt; ₹0. Settle dues in{" "}
                    <Link href="/billing" className="underline font-semibold text-rose-950">
                      Billing &amp; Payments
                    </Link>{" "}
                    before releasing Bed {dischargeTarget.bed.bedNumber}.
                  </p>
                </div>

                {isAdmin && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 space-y-3 text-xs text-amber-950 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-amber-900">
                        <ShieldAlert className="h-4 w-4 text-amber-700" aria-hidden="true" />
                        <span>Admin Override Authorization</span>
                      </div>
                      <Badge variant="warning" dot={false}>
                        ADMIN ONLY · AUDITED
                      </Badge>
                    </div>
                    <label className="flex items-center gap-2.5 font-semibold text-amber-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overrideEnabled}
                        onChange={(e) => setOverrideEnabled(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-400 accent-amber-700"
                      />
                      <span>Approve discharge with pending balance (saved to AuditLog)</span>
                    </label>
                    {overrideEnabled && (
                      <div>
                        <Label htmlFor="d-override-reason" className="text-amber-950">
                          Mandatory Admin Override Reason
                        </Label>
                        <Input
                          id="d-override-reason"
                          placeholder="e.g., Corporate TPA guarantee letter verified"
                          className="mt-1 bg-white border-amber-300"
                          {...dischargeForm.register("overrideReason")}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 flex items-center gap-2 tabular-nums">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Financial clearance verified (₹0.00 pending balance).
              </div>
            )}

            <div>
              <Label htmlFor="d-dx">Final Diagnosis</Label>
              <Input
                id="d-dx"
                placeholder="Resolved hypertension / stable on oral meds"
                {...dischargeForm.register("finalDiagnosis")}
              />
              {dischargeForm.formState.errors.finalDiagnosis && (
                <p className="mt-1 text-xs text-rose-600">
                  {dischargeForm.formState.errors.finalDiagnosis.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="d-summary">Clinical Discharge Summary</Label>
              <textarea
                id="d-summary"
                rows={3}
                {...dischargeForm.register("summary")}
                placeholder="Hospital course, procedures, vitals at discharge..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
              />
              {dischargeForm.formState.errors.summary && (
                <p className="mt-1 text-xs text-rose-600">
                  {dischargeForm.formState.errors.summary.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="d-advice">Discharge Advice</Label>
                <Input
                  id="d-advice"
                  placeholder="Medications, diet & red-flag warnings"
                  {...dischargeForm.register("advice")}
                />
                {dischargeForm.formState.errors.advice && (
                  <p className="mt-1 text-xs text-rose-600">
                    {dischargeForm.formState.errors.advice.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="d-followup">Follow-Up Date</Label>
                <Input
                  id="d-followup"
                  type="date"
                  {...dischargeForm.register("followUpDate")}
                />
              </div>
            </div>

            {dischargeError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
              >
                {dischargeError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="outline" onClick={() => setDischargeTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  dischargeForm.formState.isSubmitting ||
                  (targetPendingDue > 0 && (!isAdmin || !overrideEnabled))
                }
              >
                {dischargeForm.formState.isSubmitting
                  ? "Finalizing..."
                  : "Finalize Discharge & Release Bed"}
              </Button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
}
