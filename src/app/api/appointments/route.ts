import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { appointmentSchema } from "@/lib/validators";

function normalizeDateUtc(dateStr: string): Date | null {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR"]);
  if (!auth.ok) return auth.response;

  const status = request.nextUrl.searchParams.get("status");
  const doctorId = request.nextUrl.searchParams.get("doctorId");
  const dateParam = request.nextUrl.searchParams.get("date");

  let dateFilter: { gte: Date; lt: Date } | undefined;
  if (dateParam) {
    const start = normalizeDateUtc(dateParam);
    if (start) {
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);
      dateFilter = { gte: start, lt: end };
    }
  }

  const appointments = await prisma.appointment.findMany({
    where: {
      ...(status && status !== "ALL"
        ? {
            status: status as
              | "BOOKED"
              | "CONFIRMED"
              | "CHECKED_IN"
              | "COMPLETED"
              | "CANCELLED",
          }
        : {}),
      ...(doctorId ? { doctorId } : {}),
      ...(dateFilter ? { dateTime: dateFilter } : {}),
    },
    include: {
      patient: { select: { id: true, uhid: true, fullName: true, phone: true, age: true, gender: true } },
      doctor: { select: { id: true, name: true, department: true, consultationFee: true } },
      consultation: true,
    },
    orderBy: [{ dateTime: "desc" }, { timeSlot: "asc" }],
  });

  return NextResponse.json({ appointments });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = appointmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid appointment details" },
        { status: 400 }
      );
    }

    const normalizedDate = normalizeDateUtc(parsed.data.date);
    if (!normalizedDate) {
      return NextResponse.json({ error: "Invalid appointment date" }, { status: 400 });
    }
    const dateKey = normalizedDate.toISOString().slice(0, 10);
    const activeSlotKey = `${parsed.data.doctorId}|${dateKey}|${parsed.data.timeSlot}`;

    const appointment = await prisma.$transaction(async (tx) => {
      const doctor = await tx.doctor.findUnique({
        where: { id: parsed.data.doctorId },
      });
      if (!doctor || !doctor.active) {
        throw new Error("DOCTOR_UNAVAILABLE");
      }

      const existingConflict = await tx.appointment.findFirst({
        where: {
          doctorId: parsed.data.doctorId,
          dateTime: normalizedDate,
          timeSlot: parsed.data.timeSlot,
          status: { not: "CANCELLED" },
        },
      });
      if (existingConflict) {
        throw new Error("SLOT_CONFLICT");
      }

      const created = await tx.appointment.create({
        data: {
          patientId: parsed.data.patientId,
          doctorId: parsed.data.doctorId,
          department: parsed.data.department,
          dateTime: normalizedDate,
          timeSlot: parsed.data.timeSlot,
          status: "BOOKED",
          reason: parsed.data.reason.trim(),
          activeSlotKey,
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          doctor: { select: { id: true, name: true, department: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "APPOINTMENT_BOOKED",
          entity: "Appointment",
          entityId: created.id,
          details: {
            patientId: created.patientId,
            doctorId: created.doctorId,
            date: dateKey,
            timeSlot: created.timeSlot,
          },
        },
      });

      return created;
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    if (
      (error instanceof Error && error.message === "SLOT_CONFLICT") ||
      (error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002")
    ) {
      return NextResponse.json(
        {
          error:
            "Double booking blocked: this doctor already has an active appointment at that date and time slot.",
        },
        { status: 409 }
      );
    }
    if (error instanceof Error && error.message === "DOCTOR_UNAVAILABLE") {
      return NextResponse.json(
        { error: "Selected doctor is inactive or does not exist." },
        { status: 400 }
      );
    }
    console.error("Create appointment error:", error);
    return NextResponse.json(
      { error: "Failed to book appointment" },
      { status: 500 }
    );
  }
}
