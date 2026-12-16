import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dischargeSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = dischargeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid discharge details" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const admission = await tx.admission.findUnique({
        where: { id: parsed.data.admissionId },
        include: {
          bed: true,
          bills: true,
          discharge: true,
        },
      });

      if (!admission) throw new Error("ADMISSION_NOT_FOUND");
      if (admission.status === "DISCHARGED" || admission.discharge) {
        throw new Error("ALREADY_DISCHARGED");
      }

      const pendingBalance = Number(
        admission.bills.reduce((sum, b) => sum + b.balance, 0).toFixed(2)
      );

      if (pendingBalance > 0) {
        if (!parsed.data.adminOverride) {
          throw new Error(`PENDING_DUES:${pendingBalance}`);
        }
        if (auth.user.role !== "ADMIN") {
          throw new Error("OVERRIDE_ADMIN_ONLY");
        }
        if (!parsed.data.overrideReason || parsed.data.overrideReason.trim().length < 5) {
          throw new Error("OVERRIDE_REASON_REQUIRED");
        }
      }

      const usedOverride = pendingBalance > 0 && Boolean(parsed.data.adminOverride);

      const discharge = await tx.discharge.create({
        data: {
          admissionId: admission.id,
          finalDiagnosis: parsed.data.finalDiagnosis.trim(),
          summary: parsed.data.summary.trim(),
          advice: parsed.data.advice.trim(),
          followUpDate: parsed.data.followUpDate
            ? new Date(parsed.data.followUpDate)
            : null,
          adminOverride: usedOverride,
          overrideReason: usedOverride ? parsed.data.overrideReason.trim() : null,
          overrideByUserId: usedOverride ? auth.user.id : null,
        },
      });

      await tx.admission.update({
        where: { id: admission.id },
        data: {
          status: "DISCHARGED",
          dischargedAt: new Date(),
        },
      });

      // Step 8: Atomically release the bed back to AVAILABLE
      await tx.bed.update({
        where: { id: admission.bedId },
        data: { status: "AVAILABLE" },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: usedOverride
            ? "DISCHARGE_ADMIN_OVERRIDE"
            : "PATIENT_DISCHARGED",
          entity: "Admission",
          entityId: admission.id,
          details: {
            patientId: admission.patientId,
            bedId: admission.bedId,
            bedNumber: admission.bed.bedNumber,
            pendingBalanceAtDischarge: pendingBalance,
            adminOverride: usedOverride,
            overrideReason: usedOverride ? parsed.data.overrideReason.trim() : null,
          },
        },
      });

      return discharge;
    });

    return NextResponse.json({ discharge: result }, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "ADMISSION_NOT_FOUND") {
        return NextResponse.json({ error: "Admission not found" }, { status: 404 });
      }
      if (error.message === "ALREADY_DISCHARGED") {
        return NextResponse.json(
          { error: "This admission has already been discharged." },
          { status: 409 }
        );
      }
      if (error.message.startsWith("PENDING_DUES:")) {
        const due = error.message.split(":")[1];
        return NextResponse.json(
          {
            error: `Discharge blocked: pending balance of ₹${due} must be paid before discharge (or use Admin Override).`,
          },
          { status: 409 }
        );
      }
      if (error.message === "OVERRIDE_ADMIN_ONLY") {
        return NextResponse.json(
          { error: "Forbidden: only ADMIN users may override pending-dues discharge blocks." },
          { status: 403 }
        );
      }
      if (error.message === "OVERRIDE_REASON_REQUIRED") {
        return NextResponse.json(
          { error: "A mandatory override reason (5+ characters) is required." },
          { status: 400 }
        );
      }
    }
    console.error("Discharge error:", error);
    return NextResponse.json(
      { error: "Failed to finalize discharge" },
      { status: 500 }
    );
  }
}
