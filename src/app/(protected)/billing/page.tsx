"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CreditCard,
  FilePlus2,
  IndianRupee,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ModalDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import {
  billItemSchema,
  createBillSchema,
  paymentSchema,
} from "@/lib/validators";

type CreateBillValues = z.input<typeof createBillSchema>;
type AddItemValues = z.input<typeof billItemSchema>;
type PaymentValues = z.input<typeof paymentSchema>;

interface BillRow {
  id: string;
  billNumber: string;
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  paidAmount: number;
  balance: number;
  paymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  createdAt: string;
  patient: { id: string; uhid: string; fullName: string; phone: string };
  admission: {
    id: string;
    status: string;
    department: string;
    bed: { bedNumber: string };
  } | null;
  items: Array<{
    id: string;
    category: string;
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  payments: Array<{
    id: string;
    amount: number;
    mode: string;
    reference: string | null;
    paidAt: string;
  }>;
}

interface PatientOption {
  id: string;
  uhid: string;
  fullName: string;
}

interface AdmissionOption {
  id: string;
  patientId: string;
  status: string;
  department: string;
  bed: { bedNumber: string };
  patient: { fullName: string; uhid: string };
}

function payBadge(status: BillRow["paymentStatus"]) {
  switch (status) {
    case "PAID":
      return <Badge variant="success">PAID</Badge>;
    case "PARTIALLY_PAID":
      return <Badge variant="warning">PARTIALLY PAID</Badge>;
    case "UNPAID":
      return <Badge variant="danger">UNPAID</Badge>;
  }
}

export default function BillingPage() {
  const [bills, setBills] = useState<BillRow[]>([]);
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [admissions, setAdmissions] = useState<AdmissionOption[]>([]);
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [addItemBill, setAddItemBill] = useState<BillRow | null>(null);
  const [payBill, setPayBill] = useState<BillRow | null>(null);
  const [detailBill, setDetailBill] = useState<BillRow | null>(null);

  const billForm = useForm<CreateBillValues>({
    resolver: zodResolver(createBillSchema),
    defaultValues: {
      patientId: "",
      admissionId: "",
      discount: 0,
      taxPercent: 0,
      items: [
        {
          category: "CONSULTATION",
          description: "Doctor Consultation",
          quantity: 1,
          unitPrice: 1000,
        },
      ],
    },
  });

  const itemFields = useFieldArray({
    control: billForm.control,
    name: "items",
  });

  const watchedItems = useWatch({ control: billForm.control, name: "items" }) || [];
  const watchedDiscount = Number(
    useWatch({ control: billForm.control, name: "discount" }) || 0
  );
  const watchedTaxPct = Number(
    useWatch({ control: billForm.control, name: "taxPercent" }) || 0
  );
  const watchedPatientId = useWatch({
    control: billForm.control,
    name: "patientId",
  });

  const liveSubtotal = watchedItems.reduce(
    (s, it) => s + Number(it?.quantity || 0) * Number(it?.unitPrice || 0),
    0
  );
  const liveDiscount = Math.min(liveSubtotal, Math.max(0, watchedDiscount));
  const liveTax =
    (Math.max(0, liveSubtotal - liveDiscount) * Math.max(0, watchedTaxPct)) / 100;
  const liveGrandTotal = Math.max(0, liveSubtotal - liveDiscount) + liveTax;

  const addItemForm = useForm<AddItemValues>({
    resolver: zodResolver(billItemSchema),
    defaultValues: {
      category: "LAB",
      description: "",
      quantity: 1,
      unitPrice: 500,
    },
  });

  const paymentForm = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: 0, mode: "UPI", reference: "" },
  });

  const refreshBills = useCallback(async () => {
    const res = await fetch("/api/bills");
    const data = await res.json();
    if (res.ok) setBills(data.bills || []);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/bills").then((r) => r.json()),
      fetch("/api/patients").then((r) => r.json()),
      fetch("/api/admissions?status=ADMITTED").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
    ])
      .then(([bData, pData, aData, meData]) => {
        if (!active) return;
        setBills(bData.bills || []);
        setPatients(pData.patients || []);
        setAdmissions(aData.admissions || []);
        setUserRole(meData.user?.role || "");
      })
      .catch(() => {
        if (active) toast.error("Failed to load billing records");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function onCreateBill(values: CreateBillValues) {
    const res = await fetch("/api/bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...values,
        admissionId: values.admissionId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to create invoice");
      return;
    }
    toast.success(`Invoice ${data.bill.billNumber} created`);
    billForm.reset();
    setCreateOpen(false);
    await refreshBills();
  }

  async function onAddItemSubmit(values: AddItemValues) {
    if (!addItemBill) return;
    const res = await fetch(`/api/bills/${addItemBill.id}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to add charge");
      return;
    }
    toast.success(`Added charge to ${addItemBill.billNumber}`);
    addItemForm.reset();
    setAddItemBill(null);
    await refreshBills();
  }

  async function onPaymentSubmit(values: PaymentValues) {
    if (!payBill) return;
    const res = await fetch(`/api/bills/${payBill.id}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to record payment");
      return;
    }
    toast.success(
      `Payment recorded · Remaining balance: ${formatCurrency(data.bill.balance)}`
    );
    setPayBill(null);
    await refreshBills();
  }

  const canEditBilling = userRole === "ADMIN" || userRole === "BILLING";

  const totalBilled = bills.reduce((s, b) => s + b.grandTotal, 0);
  const totalCollected = bills.reduce((s, b) => s + b.paidAmount, 0);
  const totalPending = bills.reduce((s, b) => s + b.balance, 0);
  const openInvoices = bills.filter((b) => b.paymentStatus !== "PAID").length;

  const filtered = bills.filter(
    (b) => statusFilter === "ALL" || b.paymentStatus === statusFilter
  );

  const patientAdmissions = admissions.filter(
    (a) => !watchedPatientId || a.patientId === watchedPatientId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Itemized Billing &amp; Payments
          </h1>
          <p className="text-sm text-slate-600">
            Create itemized invoices, append room/lab/pharmacy charges, and record partial or full payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter invoices by payment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            <option value="ALL">All Invoices</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Paid</option>
          </select>

          {canEditBilling && (
            <Button onClick={() => setCreateOpen(true)}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              New Itemized Invoice
            </Button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500">Total Billed</span>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCurrency(totalBilled)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500">Collected</span>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-emerald-700 tabular-nums">
              {formatCurrency(totalCollected)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500">Pending Dues</span>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-rose-700 tabular-nums">
              {formatCurrency(totalPending)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <span className="text-xs font-medium text-slate-500">Unsettled Invoices</span>
            <p className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 tabular-nums">
              {openInvoices}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Invoices table"
          className="overflow-x-auto"
        >
          <table className="w-full min-w-[840px] border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Invoice #
                </th>
                <th scope="col" className="px-4 py-3">
                  Patient
                </th>
                <th scope="col" className="px-4 py-3">
                  Context
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Total
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Paid
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Balance
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {b.billNumber}
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <Link
                        href={`/patients/${b.patient.id}`}
                        className="font-semibold text-slate-900 hover:text-teal-700"
                      >
                        {b.patient.fullName}
                      </Link>
                      <span className="block font-mono text-[11px] text-slate-500 tabular-nums">
                        {b.patient.uhid}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {b.admission
                        ? `IPD · Bed ${b.admission.bed.bedNumber} (${b.admission.status})`
                        : "OPD / Direct"}
                      <span className="block text-[11px] text-slate-400 tabular-nums">
                        {b.items.length} line item(s)
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-semibold tabular-nums">
                      {formatCurrency(b.grandTotal)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-semibold text-emerald-700 tabular-nums">
                      {formatCurrency(b.paidAmount)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-bold tabular-nums">
                      <span className={b.balance > 0 ? "text-rose-700" : "text-slate-600"}>
                        {formatCurrency(b.balance)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">{payBadge(b.paymentStatus)}</td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDetailBill(b)}
                        >
                          <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Button>
                        {canEditBilling && b.paymentStatus !== "PAID" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                addItemForm.reset({
                                  category: "LAB",
                                  description: "",
                                  quantity: 1,
                                  unitPrice: 500,
                                });
                                setAddItemBill(b);
                              }}
                            >
                              + Charge
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                paymentForm.reset({
                                  amount: b.balance,
                                  mode: "UPI",
                                  reference: "",
                                });
                                setPayBill(b);
                              }}
                            >
                              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                              Pay
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Itemized Invoice Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Itemized Invoice"
        description="Totals, discounts, taxes, and outstanding balance are computed server-side."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={billForm.handleSubmit(onCreateBill)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="inv-patient">Patient</Label>
              <select
                id="inv-patient"
                {...billForm.register("patientId")}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Select patient...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.uhid} — {p.fullName}
                  </option>
                ))}
              </select>
              {billForm.formState.errors.patientId && (
                <p className="mt-1 text-xs text-rose-600">
                  {billForm.formState.errors.patientId.message}
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="inv-adm">Link Active IPD Admission (Optional)</Label>
              <select
                id="inv-adm"
                {...billForm.register("admissionId")}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">None (OPD / General Bill)</option>
                {patientAdmissions.map((a) => (
                  <option key={a.id} value={a.id}>
                    Bed {a.bed.bedNumber} — {a.patient.fullName} ({a.department})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Line Items</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  itemFields.append({
                    category: "PHARMACY",
                    description: "",
                    quantity: 1,
                    unitPrice: 0,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Item
              </Button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {itemFields.fields.map((field, idx) => (
                <div
                  key={field.id}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center rounded-lg border border-slate-200 bg-slate-50 p-2"
                >
                  <select
                    {...billForm.register(`items.${idx}.category`)}
                    className="sm:col-span-3 h-8 rounded border border-slate-300 bg-white px-2 text-xs"
                  >
                    <option value="CONSULTATION">Consultation</option>
                    <option value="ROOM_BED">Room / Bed</option>
                    <option value="PROCEDURE">Procedure</option>
                    <option value="LAB">Lab</option>
                    <option value="PHARMACY">Pharmacy</option>
                    <option value="OTHER">Other</option>
                  </select>
                  <Input
                    placeholder="Description"
                    className="sm:col-span-4 h-8 text-xs"
                    {...billForm.register(`items.${idx}.description`)}
                  />
                  <Input
                    type="number"
                    min={1}
                    placeholder="Qty"
                    className="sm:col-span-2 h-8 text-xs"
                    {...billForm.register(`items.${idx}.quantity`)}
                  />
                  <div className="sm:col-span-3 flex items-center gap-1">
                    <Input
                      type="number"
                      min={0}
                      placeholder="Rate ₹"
                      className="h-8 text-xs"
                      {...billForm.register(`items.${idx}.unitPrice`)}
                    />
                    {itemFields.fields.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove bill item"
                        onClick={() => itemFields.remove(idx)}
                        className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="inv-disc">Discount (₹)</Label>
              <Input
                id="inv-disc"
                type="number"
                min={0}
                {...billForm.register("discount")}
              />
            </div>
            <div>
              <Label htmlFor="inv-tax">Tax (%)</Label>
              <Input
                id="inv-tax"
                type="number"
                min={0}
                max={30}
                {...billForm.register("taxPercent")}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs flex flex-wrap justify-between gap-2">
            <span>Subtotal: {formatCurrency(liveSubtotal)}</span>
            <span>Discount: -{formatCurrency(liveDiscount)}</span>
            <span>Tax: +{formatCurrency(liveTax)}</span>
            <span className="font-bold text-slate-900">
              Grand Total: {formatCurrency(liveGrandTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={billForm.formState.isSubmitting}>
              {billForm.formState.isSubmitting ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Add Charge Modal */}
      <ModalDialog
        open={Boolean(addItemBill)}
        onClose={() => setAddItemBill(null)}
        title={addItemBill ? `Add Charge — ${addItemBill.billNumber}` : "Add Charge"}
      >
        <form onSubmit={addItemForm.handleSubmit(onAddItemSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="ai-cat">Category</Label>
            <select
              id="ai-cat"
              {...addItemForm.register("category")}
              className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="CONSULTATION">Consultation</option>
              <option value="ROOM_BED">Room / Bed</option>
              <option value="PROCEDURE">Procedure</option>
              <option value="LAB">Lab</option>
              <option value="PHARMACY">Pharmacy</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <Label htmlFor="ai-desc">Description</Label>
            <Input
              id="ai-desc"
              placeholder="e.g., Additional 1 Day Bed Charge"
              {...addItemForm.register("description")}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="ai-qty">Quantity</Label>
              <Input id="ai-qty" type="number" min={1} {...addItemForm.register("quantity")} />
            </div>
            <div>
              <Label htmlFor="ai-rate">Unit Price (₹)</Label>
              <Input
                id="ai-rate"
                type="number"
                min={0}
                {...addItemForm.register("unitPrice")}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddItemBill(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addItemForm.formState.isSubmitting}>
              Add Line Item
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Record Payment Modal */}
      <ModalDialog
        open={Boolean(payBill)}
        onClose={() => setPayBill(null)}
        title={payBill ? `Record Payment — ${payBill.billNumber}` : "Record Payment"}
        description={
          payBill
            ? `${payBill.patient.fullName} · Remaining Balance: ${formatCurrency(
                payBill.balance
              )}`
            : undefined
        }
      >
        <form onSubmit={paymentForm.handleSubmit(onPaymentSubmit)} className="space-y-4">
          <div>
            <Label htmlFor="pay-amt">Amount (₹)</Label>
            <Input
              id="pay-amt"
              type="number"
              step="0.01"
              {...paymentForm.register("amount")}
            />
            {paymentForm.formState.errors.amount && (
              <p className="mt-1 text-xs text-rose-600">
                {paymentForm.formState.errors.amount.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="pay-mode">Payment Mode</Label>
              <select
                id="pay-mode"
                {...paymentForm.register("mode")}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="CASH">Cash</option>
                <option value="INSURANCE">Insurance</option>
              </select>
            </div>
            <div>
              <Label htmlFor="pay-ref">Reference / Txn ID</Label>
              <Input
                id="pay-ref"
                placeholder="UPI-123456"
                {...paymentForm.register("reference")}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPayBill(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={paymentForm.formState.isSubmitting}>
              <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
              {paymentForm.formState.isSubmitting ? "Recording..." : "Confirm Payment"}
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Invoice Breakdown & Payment History Modal */}
      <ModalDialog
        open={Boolean(detailBill)}
        onClose={() => setDetailBill(null)}
        title={detailBill ? `Invoice ${detailBill.billNumber}` : "Invoice Details"}
        description={
          detailBill
            ? `${detailBill.patient.fullName} (${detailBill.patient.uhid})`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {detailBill && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 tabular-nums">
              <div>
                <span className="block text-[10px] font-medium text-slate-500">Grand Total</span>
                <span className="font-bold text-slate-900">{formatCurrency(detailBill.grandTotal)}</span>
              </div>
              <div>
                <span className="block text-[10px] font-medium text-slate-500">Paid Amount</span>
                <span className="font-bold text-emerald-700">{formatCurrency(detailBill.paidAmount)}</span>
              </div>
              <div className="text-right">
                <span className="block text-[10px] font-medium text-slate-500">Live Balance</span>
                <span className={detailBill.balance > 0 ? "font-bold text-rose-700" : "font-bold text-emerald-700"}>
                  {formatCurrency(detailBill.balance)}
                </span>
              </div>
            </div>
            <div>
              <h2 className="font-bold text-slate-800 mb-2">Itemized Charges</h2>
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                {detailBill.items.map((it) => (
                  <div key={it.id} className="p-2.5 flex justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900">{it.description}</span>
                      <span className="block text-[11px] text-slate-500">
                        {it.category} · {it.quantity} × {formatCurrency(it.unitPrice)}
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(it.total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-bold text-slate-800 mb-2">Payment History</h2>
              {detailBill.payments.length === 0 ? (
                <p className="text-slate-500">No payments recorded yet.</p>
              ) : (
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {detailBill.payments.map((p) => (
                    <div key={p.id} className="p-2.5 flex justify-between gap-2">
                      <div>
                        <span className="font-semibold text-emerald-700">
                          {p.mode} {p.reference ? `(${p.reference})` : ""}
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          {formatDateTime(p.paidAt)}
                        </span>
                      </div>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        +{formatCurrency(p.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
