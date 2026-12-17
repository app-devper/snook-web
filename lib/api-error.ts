type Refusal = { response?: { status?: number; data?: unknown }; isAxiosError?: boolean };

const UNREACHABLE = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่";

/** The reason a call was refused: the Snook API gives it in `error`, UM in `message`. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const { response, isAxiosError } = (error ?? {}) as Refusal;
  if (!response) return isAxiosError ? UNREACHABLE : fallback;
  if (response.status === 403) return "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้";
  const body = response.data as { error?: unknown; message?: unknown } | null | undefined;
  const reason = [body?.error, body?.message].find((r) => typeof r === "string" && r !== "");
  return (reason as string | undefined) ?? fallback;
}

/** What to tell someone whose sign-in failed. */
export function signInFailure(error: unknown): string {
  const status = (error as Refusal | undefined)?.response?.status;
  if (status === 400 || status === 401) return "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีนี้ใช้ระบบ Snook ไม่ได้";
  if (status === 403) return "บัญชีนี้ไม่มีสิทธิ์ใช้ระบบ Snook";
  if (status === 429) return "ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่";
  return "ขณะนี้เข้าสู่ระบบไม่ได้ เพราะระบบขัดข้องหรือเชื่อมต่อไม่ได้ กรุณาลองใหม่อีกครั้ง";
}
