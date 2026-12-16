import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { bedStatusSchema } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = bedStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bed status" },
        { status: 400 }
      );
    }

    const bed = await prisma.bed.findUnique({
      where: { id },
      include: {
        admissions: { where: { status: "ADMITTED" }, take: 1 },
      },
    });
    if (!bed) {
      return NextResponse.json({ error: "Bed not found" }, { status: 404 });
    }

    if (bed.admissions.length > 0 && parsed.data.status !== "OCCUPIED") {
      return NextResponse.json(
        {
          error:
            "Cannot change bed status while an admitted patient occupies this bed. Discharge the patient first.",
        },
        { status: 409 }
      );
    }

    if (parsed.data.status === "OCCUPIED" && bed.admissions.length === 0) {
      return NextResponse.json(
        { error: "Cannot manually mark a bed OCCUPIED without an IPD admission." },
        { status: 400 }
      );
    }

    const updated = await prisma.bed.update({
      where: { id },
      data: { status: parsed.data.status },
    });

    await prisma.auditLog.create({
      data: {
        userId: auth.user.id,
        action: "BED_STATUS_CHANGED",
        entity: "Bed",
        entityId: updated.id,
        details: {
          bedNumber: updated.bedNumber,
          from: bed.status,
          to: updated.status,
        },
      },
    });

    return NextResponse.json({ bed: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update bed" }, { status: 400 });
  }
}
