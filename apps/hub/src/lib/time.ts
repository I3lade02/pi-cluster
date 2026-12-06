import { connection } from "next/server";

/**
 * Čas aktuálního požadavku (ms od epochy).
 *
 * Komponenta by neměla volat Date.now() přímo při vykreslování: pravidla Reactu chtějí,
 * aby vykreslení bylo "čisté" (stejný vstup = stejný výstup). Čas proto bereme jako
 * data, stejně jako dotaz do Promethea. connection() navíc zajistí, že se spočítá
 * až za běhu, ne jednou při buildu.
 */
export async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}
