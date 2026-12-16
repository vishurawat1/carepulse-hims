import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appointmentStatusSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = appointmentStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status" },
        { status: 400 }
      );
    }

    const existing = await prisma.appointment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }

    const nextStatus = parsed.data.status;
    const dateKey = existing.dateTime.toISOString().slice(0, 10);
    const activeSlotKey =
      nextStatus === "CANCELLED"
        ? null
        : `${existing.doctorId}|${dateKey}|${existing.timeSlot}`;

    const updated = await prisma.appointment.update({
      where: { id },
      data: {
        status: nextStatus,
        activeSlotKey,
      },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        doctor: { select: { id: true, name: true, department: true } },
        consultation: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: "APPOINTMENT_STATUS_UPDATED",
        entity: "Appointment",
        entityId: updated.id,
        details: { from: existing.status, to: nextStatus },
      },
    });

    return NextResponse.json({ appointment: updated });
  } catch {
    return NextResponse.json(
      { error: "Failed to update appointment status" },
      { status: 400 }
    );
  }
}
