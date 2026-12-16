"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
  user: { id: string; name: string; email: string; role: string };
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/audit-logs")
      .then((res) =>
        res.json().then((data) => ({ status: res.status, ok: res.ok, data }))
      )
      .then(({ status, ok, data }) => {
        if (!active) return;
        if (status === 403) {
          setForbidden(true);
        } else if (!ok) {
          toast.error(data.error || "Failed to load audit logs");
        } else {
          setLogs(data.logs || []);
        }
      })
      .catch(() => {
        if (active) toast.error("Network error loading audit logs");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (forbidden) {
    return (
      <Card className="p-8 text-center space-y-2">
        <ShieldAlert className="mx-auto h-8 w-8 text-rose-600" aria-hidden="true" />
        <h1 className="text-lg font-bold text-slate-900">Admin Access Required</h1>
        <p className="text-sm text-slate-600">
          Audit logs and governance overrides are restricted to ADMIN users.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Clinical Governance &amp; Audit Logs
        </h1>
        <p className="text-sm text-slate-600">
          Immutable log of logins, registrations, bookings, consultations, bed allocations, payments, and Admin Discharge Overrides.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Audit logs" className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Timestamp
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Actor
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Action
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Entity
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading audit logs...
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="font-semibold text-slate-900 block">
                        {log.user.name}
                      </span>
                      <Badge variant="muted" className="mt-0.5">{log.user.role}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          log.action.includes("OVERRIDE") ? "warning" : "info"
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {log.entity} ({log.entityId.slice(0, 8)}…)
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 max-w-md break-all">
                      {JSON.stringify(log.details)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
