"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getTables, getActiveSession, getTableSessionById,
  getMenuItems, createTableOrder, deleteTableOrder,
  createPayment, closeTable, pauseTable, resumeTable, transferTable,
  getPromotions, getPromotionById, applyPromotion, getRevenueByTable,
} from "@/lib/snook-api";
import type { Table as TableType, TableSessionDetail, TableSession, MenuItem, Promotion } from "@/types/snook";
import {
  ArrowLeft, Play, Pause, Square, Timer, Plus, Trash2,
  CreditCard, DollarSign, ArrowRightLeft, Tag, Printer,
} from "lucide-react";
import { format } from "date-fns";
import { apiErrorMessage } from "@/lib/api-error";
import { readAppliedPromotion } from "@/lib/applied-promotion";
import { billOf, clock, type Bill } from "@/lib/bill";
import { closeSession, type CloseForm } from "@/lib/close-session";
import { orderProblem, paymentProblem } from "@/lib/form-problems";
import { localDate, localTime } from "@/lib/local-time";
import { offeredPromotions } from "@/lib/promotions";
import { useBusy } from "@/lib/use-busy";
import { fmt } from "@/lib/utils";
import { toast } from "sonner";
import { CloseDialog } from "./close-dialog";
import { HistoryCard } from "./history-card";
import { PaymentTypeItems } from "./payment-types";

const today = (): string => format(new Date(), "yyyy-MM-dd");

function TableDetailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tableId = searchParams.get("id") || "";

  const [table, setTable] = useState<TableType | null>(null);
  const [session, setSession] = useState<TableSessionDetail | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<TableType[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [appliedPromotion, setAppliedPromotion] = useState<Promotion | null>(null);
  const [closed, setClosed] = useState<{ session: TableSession; quoted: number } | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [busy, run] = useBusy();

  const [orderDialog, setOrderDialog] = useState(false);
  const [payDialog, setPayDialog] = useState(false);
  const [transferDialog, setTransferDialog] = useState(false);
  const [promoDialog, setPromoDialog] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);

  const [orderForm, setOrderForm] = useState({ menuItemId: "", quantity: 1, discount: 0 });
  const [payForm, setPayForm] = useState({ type: "CASH", amount: 0, note: "" });
  const [transferTargetId, setTransferTargetId] = useState("");
  const [selectedPromoId, setSelectedPromoId] = useState("");
  const [menuFilter, setMenuFilter] = useState("");

  // History
  const [history, setHistory] = useState<TableSession[]>([]);
  const [histStart, setHistStart] = useState(today);
  const [histEnd, setHistEnd] = useState(today);
  const [histLoading, setHistLoading] = useState(false);

  const loadHistory = async () => {
    if (!tableId) return;
    setHistLoading(true);
    try {
      const s = await getRevenueByTable(tableId, histStart, histEnd);
      setHistory((s || []).filter((x) => x.status === "CLOSED"));
    } catch (err: unknown) { toast.error(apiErrorMessage(err, "โหลดประวัติไม่สำเร็จ")); }
    setHistLoading(false);
  };

  /** Reads the Table and its Session again; true when there is a fresh Session to act on. */
  const load = useCallback(async (): Promise<boolean> => {
    if (!tableId) return false;
    const noSession = () => {
      setSession(null);
      setCloseDialog(false);
    };
    try {
      const allTables = await getTables();
      const t = (allTables || []).find((tb: TableType) => tb.id === tableId);
      if (!t) { toast.error("ไม่พบโต๊ะ"); router.push("/tables"); return false; }
      setTable(t);
      setTables(allTables || []);

      setLoadFailed(false);

      const activeSession = t.status === "IN_USE" ? await getActiveSession(tableId) : null;
      if (!activeSession) { noSession(); return false; }
      const detail = await getTableSessionById(activeSession.id);
      const promotion = await readAppliedPromotion(getPromotionById, detail.promotionId);
      setAppliedPromotion(promotion);
      setNow(Date.now());
      setSession(detail);
      return true;
    } catch (err: unknown) {
      setLoadFailed(true);
      toast.error(apiErrorMessage(err, "โหลดข้อมูลไม่สำเร็จ"));
      return false;
    }
  }, [tableId, router]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (tableId) loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId]);

  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [session]);

  /** Runs one action on the Session; says why when it is refused. */
  const act = (work: () => Promise<void>, failed: string) =>
    run(async () => {
      try { await work(); } catch (err: unknown) { toast.error(apiErrorMessage(err, failed)); }
    });

  // Stock and Orders change on other devices too, so each dialog starts from fresh ones.
  const openOrder = () => act(async () => {
    setMenuItems(await getMenuItems() || []);
    setOrderDialog(true);
  }, "โหลดเมนูไม่สำเร็จ");

  const openPromotions = () => act(async () => {
    if (!session) return;
    const all = await getPromotions();
    setPromotions(offeredPromotions(all || [], session.tableType, [today(), localDate(session.startTime)]));
    setPromoDialog(true);
  }, "โหลดโปรโมชั่นไม่สำเร็จ");

  const openClose = () => run(async () => {
    if (await load()) setCloseDialog(true);
  });

  const handlePause = () => act(async () => {
    if (!session) return;
    await pauseTable(session.id);
    toast.success("พักแล้ว");
    await load();
  }, "พักไม่สำเร็จ");

  const handleResume = () => act(async () => {
    if (!session) return;
    await resumeTable(session.id);
    toast.success("เล่นต่อแล้ว");
    await load();
  }, "เล่นต่อไม่สำเร็จ");

  const handleAddOrder = () => act(async () => {
    if (!session) return;
    const problem = orderProblem(orderForm, menuItems.find((m) => m.id === orderForm.menuItemId));
    if (problem) { toast.error(problem); return; }
    await createTableOrder({ sessionId: session.id, ...orderForm });
    toast.success("เพิ่มรายการแล้ว");
    setOrderDialog(false);
    setOrderForm({ menuItemId: "", quantity: 1, discount: 0 });
    await load();
  }, "เพิ่มรายการไม่สำเร็จ");

  const handleDeleteOrder = (orderId: string) => act(async () => {
    if (!confirm("ลบรายการนี้?")) return;
    await deleteTableOrder(orderId);
    toast.success("ลบแล้ว");
    await load();
  }, "ลบไม่สำเร็จ");

  const handleAddPayment = () => act(async () => {
    if (!session) return;
    const problem = paymentProblem(payForm);
    if (problem) { toast.error(problem); return; }
    await createPayment({ sessionId: session.id, ...payForm, note: payForm.note.trim() });
    toast.success("เพิ่มการชำระแล้ว");
    setPayDialog(false);
    setPayForm({ type: "CASH", amount: 0, note: "" });
    await load();
  }, "เพิ่มการชำระไม่สำเร็จ");

  const handleTransfer = () => act(async () => {
    if (!session || !transferTargetId) return;
    await transferTable(session.id, transferTargetId);
    toast.success("ย้ายโต๊ะแล้ว");
    setTransferDialog(false);
    router.push("/tables");
  }, "ย้ายโต๊ะไม่สำเร็จ");

  const handleApplyPromotion = () => act(async () => {
    if (!session || !selectedPromoId) return;
    await applyPromotion(session.id, selectedPromoId);
    toast.success("ใช้โปรโมชั่นแล้ว");
    setPromoDialog(false);
    setSelectedPromoId("");
    await load();
  }, "ใช้โปรโมชั่นไม่สำเร็จ");

  const handleClose = (quoted: Bill, form: CloseForm) => run(async () => {
    if (!session) return;
    try {
      const result = await closeSession({ createPayment, closeTable }, session.id, quoted, form);
      setClosed({ session: result, quoted: quoted.grandTotal });
      toast.success("ปิดโต๊ะแล้ว");
      setCloseDialog(false);
      setSession(null);
      loadHistory();
      await load();
    } catch (err: unknown) {
      toast.error(apiErrorMessage(err, "ปิดโต๊ะไม่สำเร็จ"));
      // The unpaid part may already be recorded. Without a fresh Session the
      // dialog would record it again, so it stays open only when there is one.
      if (!(await load())) setCloseDialog(false);
    }
  });

  const handlePrint = (sessionId: string) => {
    window.open(`/tables/receipt?sessionId=${sessionId}`, "_blank");
  };

  if (!tableId) return <div className="p-6">ไม่ได้เลือกโต๊ะ</div>;
  if (!table || (loadFailed && !session && !closed)) {
    return loadFailed
      ? <div className="p-6 space-y-3"><p>โหลดข้อมูลไม่สำเร็จ</p><Button onClick={load}>ลองใหม่</Button></div>
      : <div className="p-6">กำลังโหลด...</div>;
  }

  const orders = session?.orders || [];
  const payments = session?.payments || [];
  const bill = session ? billOf(session, appliedPromotion, now) : null;
  const availableTables = tables.filter((t) => t.status === "AVAILABLE" && t.id !== tableId);
  const filteredMenuItems = menuFilter ? menuItems.filter((m) => m.category === menuFilter) : menuItems;
  const activeMenuItems = filteredMenuItems.filter((m) => m.status === "ACTIVE");
  const menuCategories = [...new Set(menuItems.map((m) => m.category))];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/tables")}>
          <ArrowLeft className="mr-1 h-4 w-4" />กลับ
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{table.name}</h1>
          <p className="text-sm text-muted-foreground">{table.type} &bull; {table.ratePerHour}/ชม.</p>
        </div>
        <Badge className={table.status === "IN_USE" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}>
          {table.status}
        </Badge>
      </div>

      {!session || !bill ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12">
            {closed ? (
              <>
                <p className="font-medium">ปิดโต๊ะแล้ว ยอดรวม {fmt(closed.session.grandTotal)}</p>
                {Math.abs(closed.session.grandTotal - closed.quoted) >= 0.01 && (
                  <p role="alert" className="text-sm text-destructive">
                    ระบบบันทึกยอดต่างจากที่แสดงก่อนปิด ({fmt(closed.quoted)}) กรุณาตรวจสอบเงินที่รับและยอดลูกหนี้
                  </p>
                )}
                <Button onClick={() => handlePrint(closed.session.id)}><Printer className="mr-2 h-4 w-4" />พิมพ์ใบเสร็จ</Button>
              </>
            ) : (
              <p className="text-muted-foreground">ไม่มีเซสชันที่ใช้งานอยู่</p>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Session Info Bar */}
          <div className="grid gap-4 md:grid-cols-5">
            <Card><CardContent className="pt-4 text-center"><Timer className="mx-auto mb-1 h-5 w-5 text-blue-600" /><p className="text-xs text-muted-foreground">เวลา</p><p className="text-lg font-bold">{clock(bill.playedMins)}{session.status === "PAUSED" ? " (พัก)" : ""}</p></CardContent></Card>
            <Card><CardContent className="pt-4 text-center"><DollarSign className="mx-auto mb-1 h-5 w-5 text-purple-600" /><p className="text-xs text-muted-foreground">ค่าโต๊ะ</p><p className="text-lg font-bold">{fmt(bill.tableCharge)}</p><p className="text-xs text-muted-foreground">{bill.hours}ชม. × {fmt(session.ratePerHour)}/ชม.</p></CardContent></Card>
            <Card><CardContent className="pt-4 text-center"><DollarSign className="mx-auto mb-1 h-5 w-5 text-orange-600" /><p className="text-xs text-muted-foreground">ยอดอาหาร</p><p className="text-lg font-bold">{fmt(bill.foodTotal)}</p></CardContent></Card>
            <Card><CardContent className="pt-4 text-center"><Tag className="mx-auto mb-1 h-5 w-5 text-green-600" /><p className="text-xs text-muted-foreground">ส่วนลด</p><p className="text-lg font-bold">{fmt(bill.discount + bill.promotionDiscount)}</p></CardContent></Card>
            <Card><CardContent className="pt-4 text-center"><CreditCard className="mx-auto mb-1 h-5 w-5 text-green-600" /><p className="text-xs text-muted-foreground">ชำระแล้ว</p><p className="text-lg font-bold">{fmt(bill.paid)}</p></CardContent></Card>
          </div>

          {session.promotionName && (
            <div className="rounded-md bg-green-50 px-4 py-2 text-sm text-green-800">
              โปรโมชั่น: <strong>{session.promotionName}</strong> — ส่วนลดตอนนี้: {fmt(bill.promotionDiscount)}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2">
            {session.status === "ACTIVE" && (
              <Button variant="outline" size="sm" onClick={handlePause} disabled={busy}><Pause className="mr-1 h-3 w-3" />พัก</Button>
            )}
            {session.status === "PAUSED" && (
              <Button variant="outline" size="sm" onClick={handleResume} disabled={busy}><Play className="mr-1 h-3 w-3" />เล่นต่อ</Button>
            )}
            <Button variant="outline" size="sm" onClick={openOrder} disabled={busy}><Plus className="mr-1 h-3 w-3" />เพิ่มรายการ</Button>
            <Button variant="outline" size="sm" onClick={() => { setPayForm({ type: "CASH", amount: 0, note: "" }); setPayDialog(true); }}><CreditCard className="mr-1 h-3 w-3" />เพิ่มการชำระ</Button>
            <Button variant="outline" size="sm" onClick={() => setTransferDialog(true)}><ArrowRightLeft className="mr-1 h-3 w-3" />ย้ายโต๊ะ</Button>
            <Button variant="outline" size="sm" onClick={openPromotions} disabled={busy}><Tag className="mr-1 h-3 w-3" />โปรโมชั่น</Button>
            <Button variant="outline" size="sm" onClick={() => handlePrint(session.id)}><Printer className="mr-1 h-3 w-3" />พิมพ์</Button>
            <div className="flex-1" />
            <Button variant="destructive" size="sm" onClick={openClose} disabled={busy}><Square className="mr-1 h-3 w-3" />ปิดโต๊ะ</Button>
          </div>

          {/* Orders & Payments Tabs */}
          <Tabs defaultValue="orders">
            <TabsList>
              <TabsTrigger value="orders">รายการ ({orders.length})</TabsTrigger>
              <TabsTrigger value="payments">การชำระ ({payments.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="orders" className="mt-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader><TableRow><TableHead>รายการ</TableHead><TableHead className="text-right">ราคา</TableHead><TableHead className="text-right">จำนวน</TableHead><TableHead className="text-right">ส่วนลด</TableHead><TableHead className="text-right">รวม</TableHead><TableHead /></TableRow></TableHeader>
                  <TableBody>
                    {orders.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell className="font-medium">{o.name}</TableCell>
                        <TableCell className="text-right">{fmt(o.price)}</TableCell>
                        <TableCell className="text-right">{o.quantity}</TableCell>
                        <TableCell className="text-right">{o.discount > 0 ? fmt(o.discount) : "-"}</TableCell>
                        <TableCell className="text-right font-medium">{fmt(o.total)}</TableCell>
                        <TableCell>{session.status !== "CLOSED" && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDeleteOrder(o.id)}><Trash2 className="h-3 w-3" /></Button>}</TableCell>
                      </TableRow>
                    ))}
                    {orders.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">ยังไม่มีรายการ</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
            <TabsContent value="payments" className="mt-4">
              <div className="rounded-md border">
                <Table>
                  <TableHeader><TableRow><TableHead>ประเภท</TableHead><TableHead className="text-right">จำนวน</TableHead><TableHead>หมายเหตุ</TableHead><TableHead>เวลา</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell><Badge variant={p.type === "CASH" ? "default" : p.type === "OUTSTANDING" ? "destructive" : "secondary"}>{p.type}</Badge></TableCell>
                        <TableCell className="text-right font-medium">{fmt(p.amount)}</TableCell>
                        <TableCell className="text-muted-foreground">{p.note || "-"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{localTime(p.createdDate)}</TableCell>
                      </TableRow>
                    ))}
                    {payments.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">ยังไม่มีการชำระ</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>

          {/* Add Order Dialog */}
          <Dialog open={orderDialog} onOpenChange={setOrderDialog}>
            <DialogContent className="max-w-lg">
              <DialogHeader><DialogTitle>เพิ่มรายการ</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>หมวดหมู่</Label>
                  <Select value={menuFilter || "ALL"} onValueChange={(v) => setMenuFilter(v === "ALL" ? "" : v)}>
                    <SelectTrigger><SelectValue placeholder="All" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">ทั้งหมด</SelectItem>
                      {menuCategories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>เมนู</Label>
                  <Select value={orderForm.menuItemId} onValueChange={(v) => setOrderForm({ ...orderForm, menuItemId: v })}>
                    <SelectTrigger><SelectValue placeholder="เลือกรายการ" /></SelectTrigger>
                    <SelectContent>
                      {activeMenuItems.map((m) => (
                        <SelectItem key={m.id} value={m.id} disabled={m.quantity < 1}>{m.name} — {fmt(m.price)} (คงเหลือ: {m.quantity})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>จำนวน</Label><Input type="number" min={1} value={orderForm.quantity} onChange={(e) => setOrderForm({ ...orderForm, quantity: Number(e.target.value) })} /></div>
                  <div className="space-y-1"><Label>ส่วนลด</Label><Input type="number" min={0} value={orderForm.discount || ""} onChange={(e) => setOrderForm({ ...orderForm, discount: Number(e.target.value) })} /></div>
                </div>
                <Button className="w-full" onClick={handleAddOrder} disabled={busy}>เพิ่มรายการ</Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Add Payment Dialog */}
          <Dialog open={payDialog} onOpenChange={setPayDialog}>
            <DialogContent>
              <DialogHeader><DialogTitle>เพิ่มการชำระ</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>ประเภท</Label>
                  <Select value={payForm.type} onValueChange={(v) => setPayForm({ ...payForm, type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <PaymentTypeItems />
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>จำนวนเงิน</Label><Input type="number" min={0} value={payForm.amount || ""} onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })} /></div>
                <div className="space-y-1"><Label>หมายเหตุ {payForm.type === "OUTSTANDING" && "(ชื่อลูกค้า)"}</Label><Input value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} /></div>
                <Button className="w-full" onClick={handleAddPayment} disabled={busy}>บันทึกการชำระ</Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Transfer Dialog */}
          <Dialog open={transferDialog} onOpenChange={setTransferDialog}>
            <DialogContent>
              <DialogHeader><DialogTitle>ย้ายโต๊ะ</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>ย้ายไปที่</Label>
                  <Select value={transferTargetId} onValueChange={setTransferTargetId}>
                    <SelectTrigger><SelectValue placeholder="เลือกโต๊ะ" /></SelectTrigger>
                    <SelectContent>
                      {availableTables.map((t) => <SelectItem key={t.id} value={t.id}>{t.name} ({t.type})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {availableTables.length === 0 && <p className="text-sm text-muted-foreground">ไม่มีโต๊ะว่าง</p>}
                <Button className="w-full" onClick={handleTransfer} disabled={busy || !transferTargetId}>ย้าย</Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Promotion Dialog */}
          <Dialog open={promoDialog} onOpenChange={setPromoDialog}>
            <DialogContent>
              <DialogHeader><DialogTitle>ใช้โปรโมชั่น</DialogTitle></DialogHeader>
              <div className="space-y-3">
                {promotions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">ไม่มีโปรโมชั่นสำหรับโต๊ะประเภทนี้</p>
                ) : (
                  <div className="space-y-2">
                    {promotions.map((p) => (
                      <div key={p.id} className={`cursor-pointer rounded-md border p-3 text-sm transition-colors ${selectedPromoId === p.id ? "border-primary bg-primary/5" : "hover:bg-muted"}`} onClick={() => setSelectedPromoId(p.id)}>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-muted-foreground">
                          {p.type === "FREE_HOURS" && `เล่น ${p.playHours} ชม. → ฟรี ${p.freeHours} ชม.`}
                          {p.type === "DISCOUNT_PCT" && `ลด ${p.discountPct}% ค่าโต๊ะ`}
                          {p.type === "DISCOUNT_AMT" && `ลด ${fmt(p.discountAmt)} บาท`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <Button className="w-full" onClick={handleApplyPromotion} disabled={busy || !selectedPromoId}>ใช้โปรโมชั่น</Button>
              </div>
            </DialogContent>
          </Dialog>

          {closeDialog && (
            <CloseDialog session={session} promotion={appliedPromotion} now={now} busy={busy} onCancel={() => setCloseDialog(false)} onClose={handleClose} />
          )}
        </>
      )}

      <HistoryCard
        history={history}
        start={histStart}
        end={histEnd}
        isLoading={histLoading}
        onStart={setHistStart}
        onEnd={setHistEnd}
        onSearch={loadHistory}
        onPrint={handlePrint}
      />
    </div>
  );
}

export default function TableDetailPage() {
  return (
    <Suspense fallback={<div className="p-6">กำลังโหลด...</div>}>
      <TableDetailContent />
    </Suspense>
  );
}
