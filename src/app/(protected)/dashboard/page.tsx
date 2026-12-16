"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BedDouble,
  CalendarPlus,
  ClipboardList,
  CreditCard,
  IndianRupee,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";

interface DashboardData {
  kpis: {
    totalPatients: number;
    todayAppointmentsCount: number;
    occupiedBeds: number;
    availableBeds: number;
    totalBeds: number;
    activeAdmissionsCount: number;
    pendingDues: number;
  };
  todayAppointments: Array<{
    id: string;
    timeSlot: string;
    department: string;
    status: string;
    reason: string;
    patient: { id: string; uhid: string; fullName: string; phone: string };
    doctor: { id: string; name: string; department: string };
  }>;
  activeAdmissions: Array<{
    id: string;
    department: string;
    reason: string;
    admissionAt: string;
    patient: { id: string; uhid: string; fullName: string };
    doctor: { id: string; name: string };
    bed: { id: string; bedNumber: string; ward: { name: string; type: string } };
    bills: Array<{ id: string; balance: number; paymentStatus: string; billNumber: string }>;
  }>;
}

function statusBadge(status: string) {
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

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) toast.error(json.error || "Failed to load dashboard");
        else setData(json as DashboardData);
      })
      .catch(() => {
        if (active) toast.error("Network error loading dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const filteredAppts = (data?.todayAppointments ?? []).filter((a) => {
    if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
    if (!q) return true;
    return `${a.patient.fullName} ${a.patient.uhid} ${a.doctor.name} ${a.department}`
      .toLowerCase()
      .includes(q);
  });

  const filteredAdmissions = (data?.activeAdmissions ?? []).filter((adm) => {
    if (!q) return true;
    return `${adm.patient.fullName} ${adm.patient.uhid} ${adm.bed.bedNumber} ${adm.bed.ward.name} ${adm.doctor.name}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Clinical Operations Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Live hospital census, today&apos;s OP schedule, bed capacity, and pending dues.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/patients"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 shadow-xs transition-colors"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Register Patient
          </Link>
          <Link
            href="/appointments"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Book Appointment
          </Link>
          <Link
            href="/admissions"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors"
          >
            <BedDouble className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Admit / Discharge
          </Link>
          <Link
            href="/billing"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 shadow-2xs transition-colors"
          >
            <CreditCard className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Billing
          </Link>
        </div>
      </div>

      {/* 5 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {loading || !data ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5"
            />
          ))
        ) : (
          <>
            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Total Patients</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <Users className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {data.kpis.totalPatients}
                </p>
                <p className="text-[11px] text-slate-500">Registered UHIDs</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Today&apos;s Appointments</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                    <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {data.kpis.todayAppointmentsCount}
                </p>
                <p className="text-[11px] text-slate-500">OPD schedule today</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Occupied / Available</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                    <BedDouble className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {data.kpis.occupiedBeds} / {data.kpis.availableBeds}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {data.kpis.totalBeds} total beds across wards
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Active Admissions</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {data.kpis.activeAdmissionsCount}
                </p>
                <p className="text-[11px] text-slate-500">Current IPD inpatients</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>Pending Dues</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                    <IndianRupee className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="text-2xl font-bold tracking-tight text-rose-700 tabular-nums">
                  {formatCurrency(data.kpis.pendingDues)}
                </p>
                <p className="text-[11px] text-slate-500">Unsettled invoice balance</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Search & Filter Strip */}
      <search className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="dash-search" className="visually-hidden">
            Filter appointments and active inpatients
          </label>
          <Input
            id="dash-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient, UHID, doctor, bed..."
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dash-status" className="text-xs font-semibold text-slate-600">
            Appt Status:
          </label>
          <select
            id="dash-status"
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
        </div>
      </search>

      {/* Two Tables: Today's Appointments & Active Inpatients */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Today&apos;s Appointments ({filteredAppts.length})</CardTitle>
            <Link
              href="/appointments"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Manage OPD →
            </Link>
          </CardHeader>
          <div
            tabIndex={0}
            role="region"
            aria-label="Today's appointments"
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[500px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Slot
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Patient
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Doctor
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppts.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5 font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                      {appt.timeSlot}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/patients/${appt.patient.id}`}
                        className="font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {appt.patient.fullName}
                      </Link>
                      <span className="block font-mono text-[10px] text-slate-500 tabular-nums">
                        {appt.patient.uhid}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-slate-800">
                        {appt.doctor.name}
                      </span>
                      <span className="block text-[10px] text-slate-500">
                        {appt.department}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">{statusBadge(appt.status)}</td>
                  </tr>
                ))}
                {!loading && filteredAppts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No appointments match your filter today.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Active IPD Inpatients ({filteredAdmissions.length})</CardTitle>
            <Link
              href="/admissions"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Manage IPD →
            </Link>
          </CardHeader>
          <div
            tabIndex={0}
            role="region"
            aria-label="Active IPD inpatients"
            className="overflow-x-auto"
          >
            <table className="w-full min-w-[500px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Bed
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Patient
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Attending
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-right">
                    Pending Due
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAdmissions.map((adm) => {
                  const due = adm.bills.reduce((acc, b) => acc + b.balance, 0);
                  return (
                    <tr key={adm.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5">
                        <Badge variant="danger" className="tabular-nums">{adm.bed.bedNumber}</Badge>
                        <span className="block mt-1 text-[10px] text-slate-500">
                          {adm.bed.ward.name}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/patients/${adm.patient.id}`}
                          className="font-semibold text-slate-900 hover:text-teal-700"
                        >
                          {adm.patient.fullName}
                        </Link>
                        <span className="block font-mono text-[10px] text-slate-500 tabular-nums">
                          {adm.patient.uhid}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-slate-800">
                          {adm.doctor.name}
                        </span>
                        <span className="block text-[10px] text-slate-500">
                          {adm.department}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {due > 0 ? (
                          <span className="text-rose-700">{formatCurrency(due)}</span>
                        ) : (
                          <span className="text-emerald-700">Settled</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!loading && filteredAdmissions.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No active IPD admissions match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
