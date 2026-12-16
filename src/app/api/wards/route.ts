import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
  if (!auth.ok) return auth.response;

  const wards = await prisma.ward.findMany({
    include: {
      beds: {
        orderBy: { bedNumber: "asc" },
        include: {
          admissions: {
            where: { status: "ADMITTED" },
            take: 1,
            include: {
              patient: { select: { id: true, uhid: true, fullName: true } },
              doctor: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
    orderBy: { dailyRate: "asc" },
  });

  return NextResponse.json({ wards });
}
