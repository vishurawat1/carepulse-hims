"use client";

import { useCallback, useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Stethoscope } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import { doctorSchema } from "@/lib/validators";

type DoctorFormValues = z.input<typeof doctorSchema>;

interface DoctorRow {
  id: string;
  name: string;
  department: string;
  speciality: string;
  consultationFee: number;
  active: boolean;
  availability: { days?: string[]; slots?: string[] };
}

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<DoctorRow[]>([]);
  const [userRole, setUserRole] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorSchema),
    defaultValues: {
      name: "",
      department: "",
      speciality: "",
      consultationFee: 1000,
      active: true,
    },
  });

  const load = useCallback(async () => {
    try {
      const [docRes, meRes] = await Promise.all([
        fetch("/api/doctors"),
        fetch("/api/auth/me"),
      ]);
      const docJson = await docRes.json();
      const meJson = await meRes.json();
      if (docRes.ok) setDoctors(docJson.doctors || []);
      if (meRes.ok) setUserRole(meJson.user?.role || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => load());
  }, [load]);

  async function onSubmit(values: DoctorFormValues) {
    try {
      const res = await fetch("/api/doctors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to add doctor");
        return;
      }
      toast.success(`Added ${data.doctor.name}`);
      reset();
      setModalOpen(false);
      await load();
    } catch {
      toast.error("Network error adding doctor");
    }
  }

  async function toggleActive(doc: DoctorRow) {
    const res = await fetch(`/api/doctors/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !doc.active }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to update doctor");
      return;
    }
    toast.success(`${doc.name} marked ${!doc.active ? "Active" : "Inactive"}`);
    await load();
  }

  const isAdmin = userRole === "ADMIN";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Medical Staff &amp; Doctors
          </h1>
          <p className="text-sm text-slate-600">
            Departmental roster, consultation fees, and OPD slot availability.
          </p>
        </div>

        {isAdmin && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Doctor
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Doctors directory"
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Doctor
                </th>
                <th scope="col" className="px-4 py-3">
                  Department
                </th>
                <th scope="col" className="px-4 py-3">
                  Speciality
                </th>
                <th scope="col" className="px-4 py-3">
                  OPD Fee
                </th>
                <th scope="col" className="px-4 py-3">
                  Schedule
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                {isAdmin && (
                  <th scope="col" className="px-4 py-3 text-right">
                    Manage
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading doctors...
                  </td>
                </tr>
              ) : (
                doctors.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <th scope="row" className="px-4 py-3.5 font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <Stethoscope className="h-4 w-4 text-teal-700" aria-hidden="true" />
                        {d.name}
                      </span>
                    </th>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {d.department}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{d.speciality}</td>
                    <td className="px-4 py-3.5 text-xs font-semibold tabular-nums">
                      {formatCurrency(d.consultationFee)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500">
                      {(d.availability?.days || []).join(", ")} ·{" "}
                      {(d.availability?.slots || []).length} slots
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={d.active ? "success" : "muted"}>
                        {d.active ? "ACTIVE" : "INACTIVE"}
                      </Badge>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleActive(d)}
                        >
                          {d.active ? "Deactivate" : "Activate"}
                        </Button>
                      </td>
                    )}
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
        title="Add New Doctor"
        description="Creates an active doctor profile available for OPD & IPD."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="doc-name">Doctor Name</Label>
            <Input id="doc-name" placeholder="Dr. Aditi Rao" {...register("name")} />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="doc-dept">Department</Label>
              <Input id="doc-dept" placeholder="Neurology" {...register("department")} />
              {errors.department && (
                <p className="mt-1 text-xs text-rose-600">{errors.department.message}</p>
              )}
            </div>
            <div>
              <Label htmlFor="doc-fee">Consultation Fee (₹)</Label>
              <Input id="doc-fee" type="number" {...register("consultationFee")} />
              {errors.consultationFee && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.consultationFee.message}
                </p>
              )}
            </div>
          </div>
          <div>
            <Label htmlFor="doc-spec">Speciality</Label>
            <Input
              id="doc-spec"
              placeholder="Stroke & Neurocritical Care"
              {...register("speciality")}
            />
            {errors.speciality && (
              <p className="mt-1 text-xs text-rose-600">{errors.speciality.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Doctor"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
