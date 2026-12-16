import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { paymentSchema } from "@/lib/validators";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN", "BILLING"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment payload" },
        { status: 400 }
      );
    }

    const updatedBill = await prisma.$transaction(async (tx) => {
      const bill = await tx.bill.findUnique({ where: { id } });
      if (!bill) throw new Error("BILL_NOT_FOUND");
      if (bill.balance <= 0) throw new Error("BILL_ALREADY_PAID");
      if (parsed.data.amount > bill.balance + 0.01) {
        throw new Error("OVERPAYMENT");
      }

      const amt = Number(parsed.data.amount.toFixed(2));
      await tx.payment.create({
        data: {
          billId: bill.id,
          amount: amt,
          mode: parsed.data.mode,
          reference: parsed.data.reference?.trim() || null,
        },
      });

      const nextPaid = Number((bill.paidAmount + amt).toFixed(2));
      const nextBalance = Number(Math.max(0, bill.grandTotal - nextPaid).toFixed(2));
      const nextStatus =
        nextBalance <= 0
          ? "PAID"
          : nextPaid > 0
            ? "PARTIALLY_PAID"
            : "UNPAID";

      const updated = await tx.bill.update({
        where: { id: bill.id },
        data: {
          paidAmount: nextPaid,
          balance: nextBalance,
          paymentStatus: nextStatus,
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          items: true,
          payments: { orderBy: { paidAt: "desc" } },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "PAYMENT_RECORDED",
          entity: "Bill",
          entityId: bill.id,
          details: {
            billNumber: bill.billNumber,
            amount: amt,
            mode: parsed.data.mode,
            remainingBalance: nextBalance,
          },
        },
      });

      return updated;
    });

    return NextResponse.json({ bill: updatedBill }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "BILL_NOT_FOUND") {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (error instanceof Error && error.message === "BILL_ALREADY_PAID") {
      return NextResponse.json(
        { error: "This invoice is already fully paid." },
        { status: 400 }
      );
    }
    if (error instanceof Error && error.message === "OVERPAYMENT") {
      return NextResponse.json(
        { error: "Payment amount cannot exceed outstanding balance." },
        { status: 400 }
      );
    }
    console.error("Record payment error:", error);
    return NextResponse.json(
      { error: "Failed to record payment" },
      { status: 500 }
    );
  }
}
