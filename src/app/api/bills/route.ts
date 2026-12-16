import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createBillSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "BILLING"]);
  if (!auth.ok) return auth.response;

  const status = request.nextUrl.searchParams.get("status");
  const bills = await prisma.bill.findMany({
    where:
      status && status !== "ALL"
        ? {
            paymentStatus: status as "UNPAID" | "PARTIALLY_PAID" | "PAID",
          }
        : undefined,
    include: {
      patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
      admission: {
        select: {
          id: true,
          status: true,
          department: true,
          bed: { select: { bedNumber: true } },
        },
      },
      items: true,
      payments: { orderBy: { paidAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ bills });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(["ADMIN", "BILLING"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = createBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invoice payload" },
        { status: 400 }
      );
    }

    const computedItems = parsed.data.items.map((item) => {
      const lineTotal = Number((item.quantity * item.unitPrice).toFixed(2));
      return {
        category: item.category,
        description: item.description.trim(),
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: lineTotal,
      };
    });

    const subtotal = Number(
      computedItems.reduce((sum, i) => sum + i.total, 0).toFixed(2)
    );
    const discount = Math.min(subtotal, Number(parsed.data.discount.toFixed(2)));
    const taxable = Math.max(0, subtotal - discount);
    const tax = Number(((taxable * parsed.data.taxPercent) / 100).toFixed(2));
    const grandTotal = Number((taxable + tax).toFixed(2));
    const paymentStatus = grandTotal <= 0 ? "PAID" : "UNPAID";

    const bill = await prisma.$transaction(async (tx) => {
      const year = new Date().getFullYear();
      const prefix = `INV-${year}-`;
      const latest = await tx.bill.findFirst({
        where: { billNumber: { startsWith: prefix } },
        orderBy: { billNumber: "desc" },
        select: { billNumber: true },
      });
      const nextNum = latest ? (Number(latest.billNumber.replace(prefix, "")) || 0) + 1 : 1;
      const billNumber = `${prefix}${String(nextNum).padStart(4, "0")}`;

      const created = await tx.bill.create({
        data: {
          patientId: parsed.data.patientId,
          admissionId: parsed.data.admissionId || null,
          billNumber,
          subtotal,
          discount,
          tax,
          grandTotal,
          paidAmount: 0,
          balance: grandTotal,
          paymentStatus,
          items: { create: computedItems },
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          items: true,
          payments: true,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "BILL_CREATED",
          entity: "Bill",
          entityId: created.id,
          details: {
            billNumber: created.billNumber,
            grandTotal: created.grandTotal,
            itemCount: created.items.length,
          },
        },
      });

      return created;
    });

    return NextResponse.json({ bill }, { status: 201 });
  } catch (error) {
    console.error("Create bill error:", error);
    return NextResponse.json({ error: "Failed to create bill" }, { status: 500 });
  }
}
