/** Hodnota z Promise.allSettled, nebo undefined, když se dotaz nepovedl. */
export function valueOf<T>(r: PromiseSettledResult<T>): T | undefined {
  return r.status === "fulfilled" ? r.value : undefined;
}

/** Chyba z Promise.allSettled, nebo undefined, když se dotaz povedl. */
export function errorOf<T>(r: PromiseSettledResult<T>): unknown {
  return r.status === "rejected" ? r.reason : undefined;
}

export function isNum(v: number | undefined): v is number {
  return v !== undefined && Number.isFinite(v);
}
