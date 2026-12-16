import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
  if (!auth.ok) return auth.response;

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

  const [
    totalPatients,
    todayAppointments,
    totalBeds,
    occupiedBeds,
    activeAdmissions,
    pendingBillsAgg,
  ] = await Promise.all([
    prisma.patient.count(),
    prisma.appointment.findMany({
      where: {
        dateTime: { gte: startOfDay, lt: endOfDay },
      },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, department: true } },
      },
      orderBy: [{ timeSlot: "asc" }, { createdAt: "desc" }],
    }),
    prisma.bed.count(),
    prisma.bed.count({ where: { status: "OCCUPIED" } }),
    prisma.admission.findMany({
      where: { status: "ADMITTED" },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        doctor: { select: { id: true, name: true } },
        bed: { include: { ward: true } },
        bills: {
          select: { id: true, balance: true, paymentStatus: true, billNumber: true },
        },
      },
      orderBy: { admissionAt: "desc" },
    }),
    prisma.bill.aggregate({
      where: { balance: { gt: 0 } },
      _sum: { balance: true },
    }),
  ]);

  return NextResponse.json({
    kpis: {
      totalPatients,
      todayAppointmentsCount: todayAppointments.length,
      occupiedBeds,
      availableBeds: Math.max(0, totalBeds - occupiedBeds),
      totalBeds,
      activeAdmissionsCount: activeAdmissions.length,
      pendingDues: Number(pendingBillsAgg._sum.balance ?? 0),
    },
    todayAppointments,
    activeAdmissions,
  });
}
