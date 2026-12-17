import { SelectItem } from "@/components/ui/select";

export function PaymentTypeItems() {
  return (
    <>
      <SelectItem value="CASH">เงินสด</SelectItem>
      <SelectItem value="CREDIT">บัตรเครดิต</SelectItem>
      <SelectItem value="TRANSFER">โอนเงิน</SelectItem>
      <SelectItem value="OUTSTANDING">ค้างชำระ (ลูกหนี้)</SelectItem>
      <SelectItem value="FREE">ฟรี</SelectItem>
      <SelectItem value="EXECUTIVE_CREDIT">เครดิตผู้บริหาร</SelectItem>
    </>
  );
}
