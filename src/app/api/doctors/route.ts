import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { doctorSchema } from "@/lib/validators";

const DEFAULT_AVAILABILITY = {
  days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  slots: [
    "09:00 AM",
    "09:30 AM",
    "10:00 AM",
    "10:30 AM",
    "11:00 AM",
    "02:00 PM",
    "02:30 PM",
    "03:00 PM",
  ],
};

export async function GET(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
  if (!auth.ok) return auth.response;

  const activeOnly = request.nextUrl.searchParams.get("active") === "true";
  const doctors = await prisma.doctor.findMany({
    where: activeOnly ? { active: true } : undefined,
    orderBy: [{ department: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ doctors });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = doctorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid doctor details" },
        { status: 400 }
      );
    }

    const doctor = await prisma.doctor.create({
      data: {
        name: parsed.data.name.trim(),
        department: parsed.data.department.trim(),
        speciality: parsed.data.speciality.trim(),
        consultationFee: parsed.data.consultationFee,
        active: parsed.data.active ?? true,
        availability: parsed.data.availability ?? DEFAULT_AVAILABILITY,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: "DOCTOR_CREATED",
        entity: "Doctor",
        entityId: doctor.id,
        details: { name: doctor.name, department: doctor.department },
      },
    });

    return NextResponse.json({ doctor }, { status: 201 });
  } catch (error) {
    console.error("Create doctor error:", error);
    return NextResponse.json({ error: "Failed to add doctor" }, { status: 500 });
  }
}
