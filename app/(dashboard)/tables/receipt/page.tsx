"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { getPromotionById, getTableSessionById, getSetting } from "@/lib/snook-api";
import { apiErrorMessage } from "@/lib/api-error";
import { readAppliedPromotion } from "@/lib/applied-promotion";
import { Button } from "@/components/ui/button";
import { billOf, type Bill } from "@/lib/bill";
import { localDateTime } from "@/lib/local-time";
import type { TableSessionDetail, Setting } from "@/types/snook";
import { fmt } from "@/lib/utils";

function ReceiptContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  const [loaded, setLoaded] = useState<{ session: TableSessionDetail; bill: Bill } | null>(null);
  const [error, setError] = useState("");
  const [setting, setSetting] = useState<Setting>({ companyName: "", companyAddress: "", companyPhone: "", companyTaxId: "", receiptFooter: "", promptPayId: "" });

  useEffect(() => {
    if (!sessionId) return;
    const read = async () => {
      const [session, hall] = await Promise.all([getTableSessionById(sessionId), getSetting()]);
      const promotion = session.status === "CLOSED" ? null : await readAppliedPromotion(getPromotionById, session.promotionId);
      if (hall) setSetting(hall);
      setLoaded({ session, bill: billOf(session, promotion, Date.now()) });
    };
    read().catch((err: unknown) => setError(apiErrorMessage(err, "โหลดใบเสร็จไม่สำเร็จ")));
  }, [sessionId]);

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => window.print(), 500);
    return () => clearTimeout(timer);
  }, [loaded]);

  if (!sessionId) return <div className="p-8 text-center">ไม่ได้เลือกบิล</div>;
  if (error) return <div role="alert" className="space-y-3 p-8 text-center"><p>{error}</p><Button onClick={() => window.location.reload()}>ลองใหม่</Button></div>;
  if (!loaded) return <div className="p-8 text-center">กำลังโหลด...</div>;

  const { session, bill } = loaded;
  const isOpen = session.status !== "CLOSED";
  const orders = session.orders || [];
  const payments = session.payments || [];

  return (
    <div className="mx-auto max-w-[80mm] p-4 font-mono text-xs print:p-0">
      <style>{`
        @media print {
          @page { margin: 2mm; size: 80mm auto; }
          body { -webkit-print-color-adjust: exact; }
        }
      `}</style>

      <div className="text-center">
        <p className="text-sm font-bold">{setting.companyName || "Snooker Club"}</p>
        {setting.companyAddress && <p>{setting.companyAddress}</p>}
        {setting.companyPhone && <p>โทร: {setting.companyPhone}</p>}
        {setting.companyTaxId && <p>เลขประจำตัวผู้เสียภาษี: {setting.companyTaxId}</p>}
        {isOpen && <p className="mt-1 font-bold">ใบแจ้งยอด (ยังไม่ปิดโต๊ะ)</p>}
      </div>

      <div className="my-2 border-t border-dashed border-black" />

      <div className="space-y-0.5">
        <div className="flex justify-between"><span>โต๊ะ:</span><span className="font-bold">{session.tableName}</span></div>
        <div className="flex justify-between"><span>ประเภท:</span><span>{session.tableType}</span></div>
        <div className="flex justify-between"><span>เริ่ม:</span><span>{localDateTime(session.startTime)}</span></div>
        {session.endTime && <div className="flex justify-between"><span>สิ้นสุด:</span><span>{localDateTime(session.endTime)}</span></div>}
        <div className="flex justify-between"><span>ระยะเวลา:</span><span>{Math.round(bill.playedMins)} นาที</span></div>
        <div className="flex justify-between"><span>อัตรา:</span><span>{session.ratePerHour}/ชม.</span></div>
      </div>

      <div className="my-2 border-t border-dashed border-black" />

      <div className="flex justify-between font-bold">
        <span>ค่าโต๊ะ</span>
        <span>{fmt(bill.tableCharge)}</span>
      </div>

      {orders.length > 0 && (
        <>
          <div className="my-1 border-t border-dotted border-gray-400" />
          <p className="font-bold">รายการ</p>
          {orders.map((o) => (
            <div key={o.id} className="flex justify-between">
              <span>{o.name} x{o.quantity}{o.discount > 0 ? ` (-${o.discount})` : ""}</span>
              <span>{fmt(o.total)}</span>
            </div>
          ))}
          <div className="flex justify-between font-bold">
            <span>ยอดอาหาร</span>
            <span>{fmt(bill.foodTotal)}</span>
          </div>
        </>
      )}

      <div className="my-2 border-t border-dashed border-black" />

      <div className="space-y-0.5">
        <div className="flex justify-between"><span>รวมย่อย</span><span>{fmt(bill.tableCharge + bill.foodTotal)}</span></div>
        {bill.promotionDiscount > 0 && <div className="flex justify-between"><span>โปรโมชั่น ({session.promotionName})</span><span>-{fmt(bill.promotionDiscount)}</span></div>}
        {bill.discount > 0 && <div className="flex justify-between"><span>ส่วนลด</span><span>-{fmt(bill.discount)}</span></div>}
        <div className="flex justify-between text-sm font-bold">
          <span>ยอดรวม</span>
          <span>{fmt(bill.grandTotal)}</span>
        </div>
      </div>

      {payments.length > 0 && (
        <>
          <div className="my-2 border-t border-dashed border-black" />
          <p className="font-bold">การชำระ</p>
          {payments.map((p) => (
            <div key={p.id} className="flex justify-between">
              <span>{p.type}{p.note ? ` (${p.note})` : ""}</span>
              <span>{fmt(p.amount)}</span>
            </div>
          ))}
          {bill.remaining > 0 && <div className="flex justify-between font-bold"><span>คงเหลือ</span><span>{fmt(bill.remaining)}</span></div>}
        </>
      )}

      <div className="my-2 border-t border-dashed border-black" />

      {setting.promptPayId && <div className="text-center"><p>PromptPay: {setting.promptPayId}</p></div>}
      {setting.receiptFooter && <div className="mt-2 text-center"><p>{setting.receiptFooter}</p></div>}
      <div className="mt-2 text-center text-[10px] text-gray-400"><p>{new Date().toLocaleString()}</p></div>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">กำลังโหลด...</div>}>
      <ReceiptContent />
    </Suspense>
  );
}
