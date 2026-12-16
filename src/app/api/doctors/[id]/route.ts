import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { doctorSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = doctorSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload" },
        { status: 400 }
      );
    }

    const updated = await prisma.doctor.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined && { name: parsed.data.name.trim() }),
        ...(parsed.data.department !== undefined && {
          department: parsed.data.department.trim(),
        }),
        ...(parsed.data.speciality !== undefined && {
          speciality: parsed.data.speciality.trim(),
        }),
        ...(parsed.data.consultationFee !== undefined && {
          consultationFee: parsed.data.consultationFee,
        }),
        ...(parsed.data.active !== undefined && { active: parsed.data.active }),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: "DOCTOR_UPDATED",
        entity: "Doctor",
        entityId: updated.id,
        details: { active: updated.active, fee: updated.consultationFee },
      },
    });

    return NextResponse.json({ doctor: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update doctor" }, { status: 400 });
  }
}
