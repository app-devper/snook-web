"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { billOf, type Bill } from "@/lib/bill";
import type { CloseForm } from "@/lib/close-session";
import { closeProblem } from "@/lib/form-problems";
import { fmt } from "@/lib/utils";
import type { Promotion, TableSessionDetail } from "@/types/snook";
import { toast } from "sonner";
import { PaymentTypeItems } from "./payment-types";

type Props = {
  session: TableSessionDetail;
  promotion: Promotion | null;
  now: number;
  busy: boolean;
  onCancel: () => void;
  onClose: (bill: Bill, form: CloseForm) => void;
};

/** The Bill as it stands, and how the rest is paid. Mounted only while open, so it starts from the Session's own values. */
export function CloseDialog({ session, promotion, now, busy, onCancel, onClose }: Props) {
  const [form, setForm] = useState<CloseForm>({ discount: session.discount, note: session.note, payType: "CASH", payNote: "" });
  const bill = billOf(session, promotion, now, form.discount);
  const orders = session.orders || [];
  const payments = session.payments || [];

  const handleSubmit = () => {
    const problem = closeProblem(form, bill.remaining);
    if (problem) { toast.error(problem); return; }
    onClose(bill, form);
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>ปิดโต๊ะ — สรุปบิล</DialogTitle></DialogHeader>
        <div className="space-y-4 max-h-[70vh] overflow-y-auto">
          <div className="rounded-md bg-muted p-3 text-sm space-y-1">
            <div className="flex justify-between"><span>ค่าโต๊ะ ({bill.hours}ชม. × {fmt(session.ratePerHour)}/ชม.)</span><span>{fmt(bill.tableCharge)}</span></div>
            {orders.map((o) => (
              <div key={o.id} className="flex justify-between text-muted-foreground"><span className="pl-2">• {o.name} x{o.quantity}</span><span>{fmt(o.total)}</span></div>
            ))}
            <div className="flex justify-between"><span>ยอดอาหาร</span><span>{fmt(bill.foodTotal)}</span></div>
            {session.promotionName && <div className="flex justify-between text-green-600"><span>โปรโมชั่น ({session.promotionName})</span><span>-{fmt(bill.promotionDiscount)}</span></div>}
            <Separator />
            <div className="flex justify-between font-bold"><span>รวมย่อย</span><span>{fmt(Math.max(0, bill.tableCharge + bill.foodTotal - bill.promotionDiscount))}</span></div>
          </div>

          <div className="space-y-1"><Label htmlFor="close-discount">ส่วนลดเพิ่มเติม</Label><Input id="close-discount" type="number" min={0} value={form.discount || ""} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} /></div>
          <div className="space-y-1"><Label htmlFor="close-note">หมายเหตุ</Label><Input id="close-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>

          <div className="rounded-md bg-primary/5 p-3 text-center">
            <p className="text-xs text-muted-foreground">ยอดรวม</p>
            <p className="text-2xl font-bold">{fmt(bill.grandTotal)}</p>
          </div>

          {payments.length > 0 && (
            <div className="rounded-md border p-2 text-sm space-y-1">
              <p className="font-medium text-xs text-muted-foreground">การชำระก่อนหน้า</p>
              {payments.map((p) => (
                <div key={p.id} className="flex justify-between"><span>{p.type}{p.note ? ` (${p.note})` : ""}</span><span>{fmt(p.amount)}</span></div>
              ))}
              <Separator />
              <div className="flex justify-between font-medium"><span>ชำระแล้ว</span><span>{fmt(bill.paid)}</span></div>
            </div>
          )}

          {bill.remaining > 0 && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 space-y-2">
              <div className="flex justify-between text-sm font-bold text-red-700"><span>คงเหลือ</span><span>{fmt(bill.remaining)}</span></div>
              <Separator />
              <div className="space-y-1">
                <Label className="text-xs">วิธีชำระ</Label>
                <Select value={form.payType} onValueChange={(v) => setForm({ ...form, payType: v })}>
                  <SelectTrigger aria-label="วิธีชำระ"><SelectValue /></SelectTrigger>
                  <SelectContent><PaymentTypeItems /></SelectContent>
                </Select>
              </div>
              {form.payType === "OUTSTANDING" && (
                <div className="space-y-1"><Label htmlFor="close-customer" className="text-xs">ชื่อลูกค้า</Label><Input id="close-customer" value={form.payNote} onChange={(e) => setForm({ ...form, payNote: e.target.value })} placeholder="ชื่อลูกค้า" /></div>
              )}
            </div>
          )}
          {bill.remaining === 0 && bill.overpaid === 0 && (
            <div className="rounded-md bg-green-50 p-2 text-center text-sm text-green-700 font-medium">ชำระครบแล้ว</div>
          )}
          {bill.overpaid > 0 && (
            <div className="rounded-md bg-yellow-50 p-2 text-center text-sm text-yellow-800 font-medium">ชำระเกิน ต้องคืนลูกค้า {fmt(bill.overpaid)}</div>
          )}

          <Button className="w-full" variant="destructive" onClick={handleSubmit} disabled={busy}>
            {bill.remaining > 0 ? "ชำระและปิดโต๊ะ" : "ปิดโต๊ะ"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
