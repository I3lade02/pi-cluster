import { fmtTime } from "@/lib/format";
import { requestTime } from "@/lib/time";

/** Čas, kdy server naposledy vykreslil data. Mění se při každém obnovení. */
export async function UpdatedAt() {
  const now = await requestTime();
  return <span title="čas posledního načtení dat">data z {fmtTime(new Date(now))}</span>;
}
