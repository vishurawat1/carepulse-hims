import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { consultationSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "DOCTOR", "RECEPTION"]);
  if (!auth.ok) return auth.response;

  const patientId = request.nextUrl.searchParams.get("patientId");
  const consultations = await prisma.consultation.findMany({
    where: patientId ? { patientId } : undefined,
    include: {
      patient: { select: { id: true, uhid: true, fullName: true } },
      doctor: { select: { id: true, name: true, department: true } },
      appointment: { select: { id: true, dateTime: true, timeSlot: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ consultations });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "DOCTOR"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = consultationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid consultation data" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUnique({
        where: { id: parsed.data.appointmentId },
        include: { consultation: true },
      });

      if (!appointment) {
        throw new Error("APPOINTMENT_NOT_FOUND");
      }
      if (appointment.status === "CANCELLED") {
        throw new Error("APPOINTMENT_CANCELLED");
      }

      const consultation = appointment.consultation
        ? await tx.consultation.update({
            where: { appointmentId: appointment.id },
            data: {
              symptoms: parsed.data.symptoms.trim(),
              diagnosis: parsed.data.diagnosis.trim(),
              notes: parsed.data.notes.trim(),
              advice: parsed.data.advice.trim(),
              prescription: parsed.data.prescription,
            },
          })
        : await tx.consultation.create({
            data: {
              appointmentId: appointment.id,
              patientId: appointment.patientId,
              doctorId: appointment.doctorId,
              symptoms: parsed.data.symptoms.trim(),
              diagnosis: parsed.data.diagnosis.trim(),
              notes: parsed.data.notes.trim(),
              advice: parsed.data.advice.trim(),
              prescription: parsed.data.prescription,
            },
          });

      await tx.appointment.update({
        where: { id: appointment.id },
        data: { status: "COMPLETED" },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "CONSULTATION_RECORDED",
          entity: "Consultation",
          entityId: consultation.id,
          details: {
            appointmentId: appointment.id,
            patientId: appointment.patientId,
            diagnosis: consultation.diagnosis,
          },
        },
      });

      return consultation;
    });

    return NextResponse.json({ consultation: result }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "APPOINTMENT_NOT_FOUND") {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }
    if (error instanceof Error && error.message === "APPOINTMENT_CANCELLED") {
      return NextResponse.json(
        { error: "Cannot record consultation for a cancelled appointment" },
        { status: 400 }
      );
    }
    console.error("Consultation save error:", error);
    return NextResponse.json(
      { error: "Failed to save consultation" },
      { status: 500 }
    );
  }
}
