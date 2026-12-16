"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search, UserPlus, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/utils";
import { patientSchema } from "@/lib/validators";

type PatientFormValues = z.infer<typeof patientSchema>;

interface PatientRow {
  id: string;
  uhid: string;
  fullName: string;
  age: number;
  gender: string;
  phone: string;
  createdAt: string;
  _count: { appointments: number; admissions: number; bills: number };
}

export default function PatientsPage() {
  const [patients, setPatients] = useState<PatientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      fullName: "",
      dob: "",
      gender: "MALE",
      phone: "",
      address: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
    },
  });

  const loadPatients = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/patients${q ? `?q=${encodeURIComponent(q)}` : ""}`
      );
      const data = await res.json();
      if (res.ok) setPatients(data.patients || []);
    } catch {
      toast.error("Failed to fetch patients");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPatients(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, loadPatients]);

  async function onSubmit(values: PatientFormValues) {
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not register patient");
        return;
      }
      toast.success(`Registered ${data.patient.fullName} (${data.patient.uhid})`);
      reset();
      setModalOpen(false);
      await loadPatients(search);
    } catch {
      toast.error("Network error registering patient");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Patient Registry
          </h1>
          <p className="text-sm text-slate-600">
            Register patients with auto-generated UHID and view longitudinal medical records.
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Register Patient
        </Button>
      </div>

      <search className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="patient-search" className="visually-hidden">
            Search patients by name, UHID, or phone
          </label>
          <Input
            id="patient-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by UHID (HIMS-2026-...), name, or phone..."
            className="pl-9"
          />
        </div>
      </search>

      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Patients table"
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  UHID
                </th>
                <th scope="col" className="px-4 py-3">
                  Patient Name
                </th>
                <th scope="col" className="px-4 py-3">
                  Age / Gender
                </th>
                <th scope="col" className="px-4 py-3">
                  Phone
                </th>
                <th scope="col" className="px-4 py-3">
                  Visits / IPD / Bills
                </th>
                <th scope="col" className="px-4 py-3">
                  Registered
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Profile
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading patient registry...
                  </td>
                </tr>
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <Users className="mx-auto h-8 w-8 text-slate-300 mb-2" aria-hidden="true" />
                    No patients found. Click <strong>Register Patient</strong> to create one.
                  </td>
                </tr>
              ) : (
                patients.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-teal-700 tabular-nums">
                      {p.uhid}
                    </td>
                    <th scope="row" className="px-5 py-3.5 font-semibold text-slate-900">
                      <Link href={`/patients/${p.id}`} className="hover:text-teal-700">
                        {p.fullName}
                      </Link>
                    </th>
                    <td className="px-5 py-3.5 text-xs text-slate-600 tabular-nums">
                      {p.age} yrs · {p.gender}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-mono text-slate-700 tabular-nums">
                      {p.phone}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-1.5 tabular-nums">
                        <Badge variant="muted" dot={false}>{p._count.appointments} OP</Badge>
                        <Badge variant="info" dot={false}>{p._count.admissions} IPD</Badge>
                        <Badge variant="warning" dot={false}>{p._count.bills} Bills</Badge>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                      {formatDate(p.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/patients/${p.id}`}
                        className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-2xs transition-colors"
                      >
                        Open Record
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register New Patient"
        description="Auto-generates a unique UHID (HIMS-YYYY-NNNN) on save."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="p-name">Full Name</Label>
              <Input
                id="p-name"
                placeholder="e.g., Rohan Deshpande"
                {...register("fullName")}
              />
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="p-dob">Date of Birth</Label>
              <Input id="p-dob" type="date" {...register("dob")} />
              {errors.dob && (
                <p className="mt-1 text-xs text-rose-600">{errors.dob.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="p-gender">Gender</Label>
              <select
                id="p-gender"
                {...register("gender")}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="p-phone">Phone Number</Label>
              <Input
                id="p-phone"
                placeholder="+91 98765 43210"
                {...register("phone")}
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="p-address">Residential Address</Label>
              <Input
                id="p-address"
                placeholder="House No, Street, City"
                {...register("address")}
              />
              {errors.address && (
                <p className="mt-1 text-xs text-rose-600">{errors.address.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="p-ename">Emergency Contact Name</Label>
              <Input
                id="p-ename"
                placeholder="Relative / Guardian"
                {...register("emergencyContactName")}
              />
              {errors.emergencyContactName && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.emergencyContactName.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="p-ephone">Emergency Contact Phone</Label>
              <Input
                id="p-ephone"
                placeholder="+91 98765 00000"
                {...register("emergencyContactPhone")}
              />
              {errors.emergencyContactPhone && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.emergencyContactPhone.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Registering..." : "Create Patient"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
