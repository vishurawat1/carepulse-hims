import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateAge } from "@/lib/utils";
import { patientSchema } from "@/lib/validators";

async function generateNextUhid(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `HIMS-${year}-`;
  const latest = await prisma.patient.findFirst({
    where: { uhid: { startsWith: prefix } },
    orderBy: { uhid: "desc" },
    select: { uhid: true },
  });
  const lastSeq = latest ? Number(latest.uhid.replace(prefix, "")) || 0 : 0;
  return `${prefix}${String(lastSeq + 1).padStart(4, "0")}`;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
  if (!auth.ok) return auth.response;

  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const patients = await prisma.patient.findMany({
    where: q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { uhid: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { appointments: true, admissions: true, bills: true },
      },
    },
  });

  return NextResponse.json({ patients });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (!auth.ok) return auth.response;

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
    if (Number.isNaN(dobDate.getTime())) {
      return NextResponse.json(
        { error: "Invalid date of birth" },
        { status: 400 }
      );
    }

    const age = calculateAge(dobDate);

    // Retry-safe UHID generation inside transaction
    const patient = await prisma.$transaction(async (tx) => {
      const year = new Date().getFullYear();
      const prefix = `HIMS-${year}-`;
      const latest = await tx.patient.findFirst({
        where: { uhid: { startsWith: prefix } },
        orderBy: { uhid: "desc" },
        select: { uhid: true },
      });
      const nextNum = latest ? (Number(latest.uhid.replace(prefix, "")) || 0) + 1 : 1;
      const uhid = `${prefix}${String(nextNum).padStart(4, "0")}`;

      const created = await tx.patient.create({
        data: {
          uhid,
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

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "PATIENT_REGISTERED",
          entity: "Patient",
          entityId: created.id,
          details: { uhid: created.uhid, fullName: created.fullName },
        },
      });

      return created;
    });

    return NextResponse.json({ patient }, { status: 201 });
  } catch (error) {
    console.error("Create patient error:", error);
    return NextResponse.json(
      { error: "Failed to register patient" },
      { status: 500 }
    );
  }
}

export { generateNextUhid };
