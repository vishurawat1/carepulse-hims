"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Activity,
  CreditCard,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema } from "@/lib/validators";

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN",
    label: "Admin",
    subtitle: "Full access + Discharge Override",
    email: "admin@carepulse.in",
    password: "Admin@123",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200/80",
    icon: <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />,
  },
  {
    role: "RECEPTION",
    label: "Reception",
    subtitle: "Patients, Bookings & IPD",
    email: "reception@carepulse.in",
    password: "Reception@123",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200/80",
    icon: <UserCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />,
  },
  {
    role: "DOCTOR",
    label: "Doctor",
    subtitle: "Consultations & Prescriptions",
    email: "doctor@carepulse.in",
    password: "Doctor@123",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    icon: <Stethoscope className="h-4 w-4 text-emerald-700" aria-hidden="true" />,
  },
  {
    role: "BILLING",
    label: "Billing",
    subtitle: "Invoices, Payments & Dues",
    email: "billing@carepulse.in",
    password: "Billing@123",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
    icon: <CreditCard className="h-4 w-4 text-amber-700" aria-hidden="true" />,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [submittingRole, setSubmittingRole] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function submitCredentials(values: LoginFormValues, roleLabel?: string) {
    setSubmittingRole(roleLabel ?? "manual");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign in failed");
        return;
      }
      toast.success(`Signed in as ${data.user.name} (${data.user.role})`);
      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.error("Network error while signing in");
    } finally {
      setSubmittingRole(null);
    }
  }

  function handleDemoLogin(account: (typeof DEMO_ACCOUNTS)[number]) {
    setValue("email", account.email, { shouldValidate: true });
    setValue("password", account.password, { shouldValidate: true });
    void submitCredentials(
      { email: account.email, password: account.password },
      account.role
    );
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen flex items-center justify-center px-4 py-12 bg-gradient-to-br from-slate-50 via-teal-50/40 to-sky-50/50"
    >
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm ring-4 ring-teal-600/10">
            <Activity className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            CarePulse HIMS
          </h1>
          <p className="text-sm text-slate-600">
            Hospital Information Management System · Staff Clinical Portal
          </p>
        </div>

        <Card className="shadow-md border-slate-200/80">
          <CardHeader>
            <CardTitle className="tracking-tight">Sign in to Clinical Workspace</CardTitle>
            <p className="text-xs text-slate-500">
              Authenticate with staff credentials or launch any role below in one click.
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <form
              onSubmit={handleSubmit((vals) => submitCredentials(vals))}
              className="space-y-4"
              noValidate
            >
              <div>
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="staff@carepulse.in"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
                {errors.email && (
                  <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
                {errors.password && (
                  <p className="mt-1 text-xs font-medium text-rose-600" role="alert">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || Boolean(submittingRole)}
              >
                {submittingRole === "manual" ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <div className="relative flex items-center justify-center">
              <span className="h-px w-full bg-slate-200" />
              <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">
                Quick Reviewer Access
              </span>
              <span className="h-px w-full bg-slate-200" />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.role}
                  type="button"
                  disabled={Boolean(submittingRole)}
                  onClick={() => handleDemoLogin(acct)}
                  className="group flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-left shadow-2xs transition-all hover:border-teal-400 hover:bg-teal-50/50 hover:shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${acct.badgeClass}`}
                  >
                    {acct.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold tracking-tight text-slate-900">
                        {submittingRole === acct.role ? "Signing in..." : acct.label}
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-teal-700 opacity-80 group-hover:opacity-100">
                        {acct.role}
                      </span>
                    </div>
                    <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                      {acct.subtitle}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
