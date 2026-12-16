import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAge } from "@/lib/utils";
import { patientSchema } from "@/lib/validators";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      appointments: {
        include: {
          doctor: { select: { id: true, name: true, department: true } },
          consultation: true,
        },
        orderBy: [{ dateTime: "desc" }, { createdAt: "desc" }],
      },
      consultations: {
        include: {
          doctor: { select: { id: true, name: true, department: true } },
          appointment: { select: { dateTime: true, timeSlot: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      admissions: {
        include: {
          doctor: { select: { id: true, name: true } },
          bed: { include: { ward: true } },
          discharge: {
            include: {
              overrideByUser: { select: { id: true, name: true, role: true } },
            },
          },
          bills: {
            include: { items: true, payments: true },
          },
        },
        orderBy: { admissionAt: "desc" },
      },
      bills: {
        include: {
          items: true,
          payments: { orderBy: { paidAt: "desc" } },
          admission: { select: { id: true, status: true, department: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!patient) {
    return NextResponse.json({ error: "Patient not found" }, { status: 404 });
  }

  return NextResponse.json({ patient });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = patientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid patient details" },
        { status: 400 }
      );
    }

    const dobDate = new Date(parsed.data.dob);
    const age = calculateAge(dobDate);

    const updated = await prisma.patient.update({
      where: { id },
      data: {
        fullName: parsed.data.fullName.trim(),
        dob: dobDate,
        age,
        gender: parsed.data.gender,
        phone: parsed.data.phone.trim(),
        address: parsed.data.address.trim(),
        emergencyContactName: parsed.data.emergencyContactName.trim(),
        emergencyContactPhone: parsed.data.emergencyContactPhone.trim(),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: "PATIENT_UPDATED",
        entity: "Patient",
        entityId: updated.id,
        details: { uhid: updated.uhid },
      },
    });

    return NextResponse.json({ patient: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update patient" }, { status: 400 });
  }
}
