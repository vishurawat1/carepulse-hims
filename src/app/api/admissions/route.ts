import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { admissionSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
  if (!auth.ok) return auth.response;

  const status = request.nextUrl.searchParams.get("status");
  const admissions = await prisma.admission.findMany({
    where:
      status && status !== "ALL"
        ? { status: status as "ADMITTED" | "DISCHARGED" }
        : undefined,
    include: {
      patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
      doctor: { select: { id: true, name: true, department: true } },
      bed: { include: { ward: true } },
      bills: {
        include: { items: true, payments: true },
        orderBy: { createdAt: "desc" },
      },
      discharge: {
        include: {
          overrideByUser: { select: { id: true, name: true, role: true } },
        },
      },
    },
    orderBy: { admissionAt: "desc" },
  });

  return NextResponse.json({ admissions });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = admissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid admission details" },
        { status: 400 }
      );
    }

    const admission = await prisma.$transaction(async (tx) => {
      // Prevent admitting a patient who already has an active ADMITTED stay
      const existingActive = await tx.admission.findFirst({
        where: { patientId: parsed.data.patientId, status: "ADMITTED" },
      });
      if (existingActive) {
        throw new Error("PATIENT_ALREADY_ADMITTED");
      }

      // Atomic conditional bed lock: strictly only AVAILABLE -> OCCUPIED
      const bedUpdate = await tx.bed.updateMany({
        where: { id: parsed.data.bedId, status: "AVAILABLE" },
        data: { status: "OCCUPIED" },
      });
      if (bedUpdate.count === 0) {
        throw new Error("BED_NOT_AVAILABLE");
      }

      const created = await tx.admission.create({
        data: {
          patientId: parsed.data.patientId,
          doctorId: parsed.data.doctorId,
          bedId: parsed.data.bedId,
          department: parsed.data.department.trim(),
          reason: parsed.data.reason.trim(),
          status: "ADMITTED",
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          doctor: { select: { id: true, name: true } },
          bed: { include: { ward: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "IPD_ADMISSION_CREATED",
          entity: "Admission",
          entityId: created.id,
          details: {
            patientId: created.patientId,
            bedId: created.bedId,
            bedNumber: created.bed.bedNumber,
          },
        },
      });

      return created;
    });

    return NextResponse.json({ admission }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "BED_NOT_AVAILABLE") {
      return NextResponse.json(
        {
          error:
            "Bed allocation blocked: selected bed is OCCUPIED, CLEANING, or MAINTENANCE.",
        },
        { status: 409 }
      );
    }
    if (error instanceof Error && error.message === "PATIENT_ALREADY_ADMITTED") {
      return NextResponse.json(
        { error: "This patient already has an active IPD admission." },
        { status: 409 }
      );
    }
    console.error("Admission error:", error);
    return NextResponse.json(
      { error: "Failed to admit patient" },
      { status: 500 }
    );
  }
}
