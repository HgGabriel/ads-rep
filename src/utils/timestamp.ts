/**
 * Timestamp — substituto leve do `Timestamp` do Firestore.
 *
 * A demo estática não usa o SDK do Firebase, mas o app inteiro tipa
 * `createdAt`/`updatedAt` como `Timestamp` e chama `.toDate()`, `.toMillis()`,
 * `.seconds`, `Timestamp.now()`, `Timestamp.fromDate()`, `Timestamp.fromMillis()`.
 * Esta classe reproduz exatamente essa superfície, serializa em JSON como
 * `{ seconds, nanoseconds }` (igual ao Firestore) e é reidratada por
 * `reviveTimestamps` na leitura do localStorage.
 *
 * `valueOf()` devolve os milissegundos para que comparações diretas
 * (`a < b`, `a >= Timestamp.now()`) continuem funcionando.
 */
export class Timestamp {
  readonly seconds: number;
  readonly nanoseconds: number;

  constructor(seconds: number, nanoseconds = 0) {
    this.seconds = seconds;
    this.nanoseconds = nanoseconds;
  }

  static now(): Timestamp {
    return Timestamp.fromMillis(Date.now());
  }

  static fromDate(date: Date): Timestamp {
    return Timestamp.fromMillis(date.getTime());
  }

  static fromMillis(millis: number): Timestamp {
    const seconds = Math.floor(millis / 1000);
    const nanoseconds = (millis - seconds * 1000) * 1_000_000;
    return new Timestamp(seconds, nanoseconds);
  }

  toDate(): Date {
    return new Date(this.toMillis());
  }

  toMillis(): number {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1_000_000);
  }

  /** Permite comparações numéricas (`<`, `>=`) e ordenação por `createdAt`. */
  valueOf(): number {
    return this.toMillis();
  }

  /** Serializa igual ao Firestore, para round-trip via localStorage. */
  toJSON(): { seconds: number; nanoseconds: number } {
    return { seconds: this.seconds, nanoseconds: this.nanoseconds };
  }
}

/** Detecta o formato achatado de um Timestamp serializado em JSON. */
const isSerializedTimestamp = (
  value: object
): value is { seconds: number; nanoseconds: number } => {
  const v = value as { seconds?: unknown; nanoseconds?: unknown };
  return (
    Object.keys(value).length === 2 &&
    typeof v.seconds === "number" &&
    typeof v.nanoseconds === "number"
  );
};

/**
 * Reconstrói recursivamente instâncias de `Timestamp` a partir de objetos
 * `{ seconds, nanoseconds }` produzidos por `JSON.parse`. Sem isto, tudo que
 * volta do localStorage teria `createdAt` como objeto cru e `.toDate()` estouraria.
 */
export const reviveTimestamps = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(reviveTimestamps) as T;

  if (value && typeof value === "object") {
    if (isSerializedTimestamp(value)) {
      return new Timestamp(value.seconds, value.nanoseconds) as T;
    }
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, reviveTimestamps(v)])
    ) as T;
  }

  return value;
};
