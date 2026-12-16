"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, FileText, IndianRupee, Stethoscope, User } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";

interface PatientDetail {
  id: string;
  uhid: string;
  fullName: string;
  dob: string;
  age: number;
  gender: string;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  createdAt: string;
  appointments: Array<{
    id: string;
    department: string;
    dateTime: string;
    timeSlot: string;
    status: string;
    reason: string;
    doctor: { name: string; department: string };
  }>;
  consultations: Array<{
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
    createdAt: string;
    doctor: { name: string; department: string };
  }>;
  admissions: Array<{
    id: string;
    department: string;
    reason: string;
    admissionAt: string;
    status: string;
    dischargedAt: string | null;
    doctor: { name: string };
    bed: { bedNumber: string; ward: { name: string; type: string } };
    discharge: {
      id: string;
      dischargeAt: string;
      finalDiagnosis: string;
      summary: string;
      advice: string;
      followUpDate: string | null;
      adminOverride: boolean;
      overrideReason: string | null;
      overrideByUser: { name: string; role: string } | null;
    } | null;
  }>;
  bills: Array<{
    id: string;
    billNumber: string;
    subtotal: number;
    discount: number;
    tax: number;
    grandTotal: number;
    paidAmount: number;
    balance: number;
    paymentStatus: string;
    createdAt: string;
    items: Array<{
      id: string;
      category: string;
      description: string;
      quantity: number;
      unitPrice: number;
      total: number;
    }>;
    payments: Array<{
      id: string;
      amount: number;
      mode: string;
      reference: string | null;
      paidAt: string;
    }>;
  }>;
}

type ProfileTab =
  | "demographics"
  | "appointments"
  | "consultations"
  | "admissions"
  | "bills"
  | "discharges";

export default function PatientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ProfileTab>("demographics");

  useEffect(() => {
    let active = true;
    fetch(`/api/patients/${id}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) toast.error(data.error || "Failed to load patient");
        else setPatient(data.patient as PatientDetail);
      })
      .catch(() => {
        if (active) toast.error("Network error loading patient");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-white border border-slate-200" />
        <div className="h-64 animate-pulse rounded-xl bg-white border border-slate-200" />
      </div>
    );
  }

  if (!patient) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800">Patient not found.</p>
          <Link href="/patients" className="text-xs font-semibold text-teal-700 hover:underline">
            ← Back to Patients
          </Link>
        </CardContent>
      </Card>
    );
  }

  const discharges = patient.admissions.filter((a) => a.discharge !== null);

  const tabs: Array<{ id: ProfileTab; label: string; count?: number }> = [
    { id: "demographics", label: "Demographics" },
    { id: "appointments", label: "Appointments", count: patient.appointments.length },
    { id: "consultations", label: "Consultations", count: patient.consultations.length },
    { id: "admissions", label: "Admissions", count: patient.admissions.length },
    { id: "bills", label: "Bills", count: patient.bills.length },
    { id: "discharges", label: "Discharge Summaries", count: discharges.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/patients"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-teal-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All Patients
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{patient.fullName}</h1>
            <Badge variant="info" className="font-mono">
              {patient.uhid}
            </Badge>
            <Badge variant="muted">
              {patient.age} yrs · {patient.gender}
            </Badge>
          </div>
          <p className="text-xs text-slate-500">
            Phone: {patient.phone} · Registered {formatDate(patient.createdAt)}
          </p>
        </div>
      </div>

      {/* Tab Strip */}
      <div
        role="tablist"
        aria-label="Patient record sections"
        className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-teal-700 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active ? "bg-teal-800 text-white" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === "demographics" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Demographics &amp; Emergency Contact
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
            <div>
              <span className="block text-xs text-slate-500">Full Name</span>
              <span className="font-semibold text-slate-900">{patient.fullName}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">UHID</span>
              <span className="font-mono font-semibold text-teal-800">{patient.uhid}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Date of Birth / Age</span>
              <span className="font-semibold text-slate-900">
                {formatDate(patient.dob)} ({patient.age} yrs)
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Gender</span>
              <span className="font-semibold text-slate-900">{patient.gender}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Phone</span>
              <span className="font-mono font-semibold text-slate-900">{patient.phone}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Address</span>
              <span className="font-medium text-slate-800">{patient.address}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Emergency Contact</span>
              <span className="font-semibold text-slate-900">
                {patient.emergencyContactName}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Emergency Phone</span>
              <span className="font-mono font-semibold text-slate-900">
                {patient.emergencyContactPhone}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "appointments" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Appointments ({patient.appointments.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {patient.appointments.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No appointments recorded.</p>
            ) : (
              patient.appointments.map((a) => (
                <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {formatDate(a.dateTime)} · {a.timeSlot} — {a.doctor.name} ({a.department})
                    </p>
                    <p className="text-slate-600 mt-0.5">{a.reason}</p>
                  </div>
                  <Badge variant={a.status === "COMPLETED" ? "success" : a.status === "CANCELLED" ? "danger" : "info"}>
                    {a.status}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "consultations" && (
        <div className="space-y-4">
          {patient.consultations.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No completed consultations yet.
              </CardContent>
            </Card>
          ) : (
            patient.consultations.map((c) => (
              <Card key={c.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <Stethoscope className="h-4 w-4 text-teal-700" aria-hidden="true" />
                      {c.doctor.name} ({c.doctor.department})
                    </CardTitle>
                    <span className="text-xs text-slate-500">{formatDateTime(c.createdAt)}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-700">Diagnosis: </span>
                    <span className="text-slate-900 font-medium">{c.diagnosis}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Symptoms: </span>
                    <span className="text-slate-700">{c.symptoms}</span>
                  </div>
                  {c.notes && (
                    <div>
                      <span className="font-semibold text-slate-700">Clinical Notes: </span>
                      <span className="text-slate-700">{c.notes}</span>
                    </div>
                  )}
                  <div>
                    <span className="font-semibold text-slate-700">Advice: </span>
                    <span className="text-slate-700">{c.advice}</span>
                  </div>
                  {Array.isArray(c.prescription) && c.prescription.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="font-semibold text-slate-800 mb-1.5">Prescription</p>
                      <ul className="space-y-1">
                        {c.prescription.map((rx, idx) => (
                          <li key={idx} className="text-slate-700">
                            <strong>{rx.medicine}</strong> — {rx.dosage} · {rx.frequency} ({rx.duration})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "admissions" && (
        <div className="space-y-4">
          {patient.admissions.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No IPD admissions on file.
              </CardContent>
            </Card>
          ) : (
            patient.admissions.map((adm) => (
              <Card key={adm.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-semibold text-sm text-slate-900">
                      {adm.bed.ward.name} · Bed {adm.bed.bedNumber}
                    </p>
                    <p className="text-slate-600">
                      Doctor: {adm.doctor.name} ({adm.department}) · Reason: {adm.reason}
                    </p>
                    <p className="text-slate-500">
                      Admitted: {formatDateTime(adm.admissionAt)}
                      {adm.dischargedAt && ` · Discharged: ${formatDateTime(adm.dischargedAt)}`}
                    </p>
                  </div>
                  <Badge variant={adm.status === "ADMITTED" ? "info" : "success"}>
                    {adm.status}
                  </Badge>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "bills" && (
        <div className="space-y-4">
          {patient.bills.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No invoices generated yet.
              </CardContent>
            </Card>
          ) : (
            patient.bills.map((b) => (
              <Card key={b.id}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <IndianRupee className="h-4 w-4 text-teal-700" aria-hidden="true" />
                      {b.billNumber}
                    </CardTitle>
                    <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(b.createdAt)}</p>
                  </div>
                  <Badge
                    variant={
                      b.paymentStatus === "PAID"
                        ? "success"
                        : b.paymentStatus === "PARTIALLY_PAID"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {b.paymentStatus}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg bg-slate-50 p-3 border border-slate-200">
                    <div>
                      <span className="text-slate-500 block">Grand Total</span>
                      <span className="font-bold text-slate-900">{formatCurrency(b.grandTotal)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Paid</span>
                      <span className="font-bold text-emerald-700">{formatCurrency(b.paidAmount)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Balance</span>
                      <span className="font-bold text-rose-700">{formatCurrency(b.balance)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Items</span>
                      <span className="font-bold text-slate-900">{b.items.length}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === "discharges" && (
        <div className="space-y-4">
          {discharges.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No discharge summaries recorded yet.
              </CardContent>
            </Card>
          ) : (
            discharges.map((adm) => {
              const d = adm.discharge!;
              return (
                <Card key={d.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-sm">
                        <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
                        Discharge Summary · {adm.department}
                      </CardTitle>
                      {d.adminOverride && (
                        <Badge variant="warning">
                          Admin Override ({d.overrideByUser?.name})
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <p>
                      <strong>Final Diagnosis:</strong> {d.finalDiagnosis}
                    </p>
                    <p>
                      <strong>Summary:</strong> {d.summary}
                    </p>
                    <p>
                      <strong>Advice:</strong> {d.advice}
                    </p>
                    {d.followUpDate && (
                      <p>
                        <strong>Follow-up Date:</strong> {formatDate(d.followUpDate)}
                      </p>
                    )}
                    {d.adminOverride && d.overrideReason && (
                      <p className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-900">
                        <strong>Override Reason:</strong> {d.overrideReason}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
