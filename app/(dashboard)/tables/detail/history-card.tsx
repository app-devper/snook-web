"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { clock } from "@/lib/bill";
import { localDateTime } from "@/lib/local-time";
import { fmt } from "@/lib/utils";
import type { TableSession } from "@/types/snook";
import { History, Printer, Search } from "lucide-react";

type Props = {
  history: TableSession[];
  start: string;
  end: string;
  isLoading: boolean;
  onStart: (day: string) => void;
  onEnd: (day: string) => void;
  onSearch: () => void;
  onPrint: (sessionId: string) => void;
};

const sum = (history: TableSession[], pick: (s: TableSession) => number): string => fmt(history.reduce((total, s) => total + pick(s), 0));

/** The Table's closed Sessions between two days. */
export function HistoryCard({ history, start, end, isLoading, onStart, onEnd, onSearch, onPrint }: Props) {
  const totals = [
    { label: "เซสชัน", value: String(history.length) },
    { label: "ค่าโต๊ะ", value: sum(history, (s) => s.tableCharge) },
    { label: "ยอดอาหาร", value: sum(history, (s) => s.foodTotal) },
    { label: "รายได้รวม", value: sum(history, (s) => s.grandTotal), className: "text-green-600" },
  ];
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base flex items-center gap-2"><History className="h-4 w-4" />ประวัติรายได้</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input type="date" aria-label="ตั้งแต่วันที่" value={start} onChange={(e) => onStart(e.target.value)} className="w-auto" />
          <Input type="date" aria-label="ถึงวันที่" value={end} onChange={(e) => onEnd(e.target.value)} className="w-auto" />
          <Button size="sm" onClick={onSearch} disabled={isLoading}><Search className="mr-1 h-3 w-3" />{isLoading ? "กำลังโหลด..." : "ค้นหา"}</Button>
        </div>
        {history.length > 0 && (
          <div className="grid gap-3 md:grid-cols-4 mb-4">
            {totals.map((t) => (
              <div key={t.label} className="rounded-md bg-muted p-3 text-center">
                <p className="text-xs text-muted-foreground">{t.label}</p>
                <p className={`text-lg font-bold ${t.className ?? ""}`}>{t.value}</p>
              </div>
            ))}
          </div>
        )}
        <div className="rounded-md border max-h-64 overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>วันที่</TableHead>
                <TableHead>ระยะเวลา</TableHead>
                <TableHead className="text-right">ค่าโต๊ะ</TableHead>
                <TableHead className="text-right">อาหาร</TableHead>
                <TableHead className="text-right">ส่วนลด</TableHead>
                <TableHead className="text-right">รวม</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="text-sm">{localDateTime(h.startTime)}</TableCell>
                  <TableCell>{clock(h.durationMins)}</TableCell>
                  <TableCell className="text-right">{fmt(h.tableCharge)}</TableCell>
                  <TableCell className="text-right">{fmt(h.foodTotal)}</TableCell>
                  <TableCell className="text-right">{fmt(h.discount + h.promotionDiscount)}</TableCell>
                  <TableCell className="text-right font-medium">{fmt(h.grandTotal)}</TableCell>
                  <TableCell><Button size="sm" variant="ghost" aria-label="พิมพ์ใบเสร็จ" onClick={() => onPrint(h.id)}><Printer className="h-3 w-3" /></Button></TableCell>
                </TableRow>
              ))}
              {history.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">ไม่พบข้อมูล — กดค้นหา</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
