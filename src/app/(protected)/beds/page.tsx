"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BedDouble, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface BedItem {
  id: string;
  bedNumber: string;
  status: "AVAILABLE" | "OCCUPIED" | "CLEANING" | "MAINTENANCE";
  admissions: Array<{
    id: string;
    patient: { id: string; uhid: string; fullName: string };
    doctor: { id: string; name: string };
  }>;
}

interface WardGroup {
  id: string;
  name: string;
  type: string;
  dailyRate: number;
  beds: BedItem[];
}

function bedCardClasses(status: BedItem["status"]) {
  switch (status) {
    case "AVAILABLE":
      return "border-emerald-200/90 bg-emerald-50/50 shadow-2xs";
    case "OCCUPIED":
      return "border-rose-200/90 bg-rose-50/60 shadow-2xs ring-1 ring-rose-100";
    case "CLEANING":
      return "border-amber-200/90 bg-amber-50/50 shadow-2xs";
    case "MAINTENANCE":
      return "border-slate-300/90 bg-slate-100/80 shadow-2xs";
  }
}

function bedBadge(status: BedItem["status"]) {
  switch (status) {
    case "AVAILABLE":
      return <Badge variant="success">AVAILABLE</Badge>;
    case "OCCUPIED":
      return <Badge variant="danger">OCCUPIED</Badge>;
    case "CLEANING":
      return <Badge variant="warning">CLEANING</Badge>;
    case "MAINTENANCE":
      return <Badge variant="muted">MAINTENANCE</Badge>;
  }
}

export default function BedsPage() {
  const [wards, setWards] = useState<WardGroup[]>([]);
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const refreshWards = useCallback(async () => {
    const res = await fetch("/api/wards");
    const data = await res.json();
    if (res.ok) setWards(data.wards || []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/wards").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ])
      .then(([wData, meData]) => {
        if (!active) return;
        setWards(wData.wards || []);
        setUserRole(meData.user?.role || "");
      })
      .catch(() => {
        if (active) toast.error("Failed to load wards and beds");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function setBedStatus(bedId: string, status: BedItem["status"]) {
    setUpdatingId(bedId);
    try {
      const res = await fetch(`/api/beds/${bedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to update bed status");
        return;
      }
      toast.success(`Bed ${data.bed.bedNumber} marked ${status}`);
      await refreshWards();
    } finally {
      setUpdatingId(null);
    }
  }

  const canManageBeds = userRole === "ADMIN" || userRole === "RECEPTION";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Wards &amp; Bed Management
          </h1>
          <p className="text-sm text-slate-600">
            Real-time bed matrix grouped by ward. Only AVAILABLE beds can be allocated during IPD admission.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">AVAILABLE</Badge>
          <Badge variant="danger">OCCUPIED</Badge>
          <Badge variant="warning">CLEANING</Badge>
          <Badge variant="muted">MAINTENANCE</Badge>
          <Button variant="outline" size="sm" onClick={() => void refreshWards()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-xl bg-white border border-slate-200" />
          <div className="h-44 animate-pulse rounded-xl bg-white border border-slate-200" />
        </div>
      ) : (
        <div className="space-y-6">
          {wards.map((ward) => {
            const availCount = ward.beds.filter((b) => b.status === "AVAILABLE").length;
            return (
              <Card key={ward.id}>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BedDouble className="h-4 w-4 text-teal-700" aria-hidden="true" />
                      {ward.name}
                    </CardTitle>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      Type: {ward.type} · Daily Rate: {formatCurrency(ward.dailyRate)} / day
                    </p>
                  </div>
                  <Badge variant={availCount > 0 ? "success" : "danger"} className="tabular-nums">
                    {availCount} / {ward.beds.length} beds available
                  </Badge>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    {ward.beds.map((bed) => {
                      const occupant = bed.admissions[0];
                      return (
                        <div
                          key={bed.id}
                          className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-xs ${bedCardClasses(
                            bed.status
                          )}`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                                {bed.bedNumber}
                              </span>
                              {bedBadge(bed.status)}
                            </div>

                            {occupant ? (
                              <div className="rounded-lg border border-rose-200/70 bg-white/85 p-2.5 text-xs space-y-0.5">
                                <Link
                                  href={`/patients/${occupant.patient.id}`}
                                  className="font-semibold text-slate-900 hover:text-teal-700 block truncate"
                                >
                                  {occupant.patient.fullName}
                                </Link>
                                <span className="block font-mono text-[11px] text-teal-700 tabular-nums">
                                  {occupant.patient.uhid}
                                </span>
                                <span className="block text-[11px] text-slate-500 truncate">
                                  {occupant.doctor.name}
                                </span>
                              </div>
                            ) : (
                              <p className="text-xs text-slate-600">
                                {bed.status === "AVAILABLE"
                                  ? "Ready for immediate IPD allocation"
                                  : bed.status === "CLEANING"
                                    ? "Sanitization in progress"
                                    : "Scheduled engineering maintenance"}
                              </p>
                            )}
                          </div>

                          {canManageBeds && bed.status !== "OCCUPIED" && (
                            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-black/5">
                              {bed.status !== "AVAILABLE" && (
                                <Button
                                  size="sm"
                                  className="h-7 px-2.5 text-[11px]"
                                  disabled={updatingId === bed.id}
                                  onClick={() => setBedStatus(bed.id, "AVAILABLE")}
                                >
                                  Mark Available
                                </Button>
                              )}
                              {bed.status === "AVAILABLE" && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-[11px]"
                                    disabled={updatingId === bed.id}
                                    onClick={() => setBedStatus(bed.id, "CLEANING")}
                                  >
                                    Cleaning
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-[11px]"
                                    disabled={updatingId === bed.id}
                                    onClick={() => setBedStatus(bed.id, "MAINTENANCE")}
                                  >
                                    Maint.
                                  </Button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
