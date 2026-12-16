import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { billItemSchema } from "@/lib/validators";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["ADMIN", "BILLING"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = billItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bill item" },
        { status: 400 }
      );
    }

    const updatedBill = await prisma.$transaction(async (tx) => {
      const bill = await tx.bill.findUnique({ where: { id } });
      if (!bill) throw new Error("BILL_NOT_FOUND");

      const itemTotal = Number(
        (parsed.data.quantity * parsed.data.unitPrice).toFixed(2)
      );
      await tx.billItem.create({
        data: {
          billId: bill.id,
          category: parsed.data.category,
          description: parsed.data.description.trim(),
          quantity: parsed.data.quantity,
          unitPrice: parsed.data.unitPrice,
          total: itemTotal,
        },
      });

      const nextSubtotal = Number((bill.subtotal + itemTotal).toFixed(2));
      const nextGrandTotal = Number(
        (Math.max(0, nextSubtotal - bill.discount) + bill.tax).toFixed(2)
      );
      const nextBalance = Number(
        Math.max(0, nextGrandTotal - bill.paidAmount).toFixed(2)
      );
      const nextStatus =
        nextBalance <= 0
          ? "PAID"
          : bill.paidAmount > 0
            ? "PARTIALLY_PAID"
            : "UNPAID";

      const updated = await tx.bill.update({
        where: { id: bill.id },
        data: {
          subtotal: nextSubtotal,
          grandTotal: nextGrandTotal,
          balance: nextBalance,
          paymentStatus: nextStatus,
        },
        include: { items: true, payments: true },
      });

      await tx.auditLog.create({
        data: {
          userId: auth.user.id,
          action: "BILL_ITEM_ADDED",
          entity: "Bill",
          entityId: bill.id,
          details: { description: parsed.data.description, itemTotal },
        },
      });

      return updated;
    });

    return NextResponse.json({ bill: updatedBill });
  } catch (error) {
    if (error instanceof Error && error.message === "BILL_NOT_FOUND") {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Failed to add bill item" }, { status: 500 });
  }
}
