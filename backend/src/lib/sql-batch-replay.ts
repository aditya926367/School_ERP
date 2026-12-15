// Runs code written as a sequence of `tx.$queryRaw(...)` calls with far fewer
// database round trips, without changing that code or its results.
//
// How: the code is run several times against a stand-in transaction client.
// Each run, every query whose parameters are already known is collected
// instead of executed; values not known yet are placeholders. All collected
// queries are then executed together in ONE statement on the real
// transaction client, and the code runs again with those real results. A query
// that depends on another query's result (for example the student's section)
// is collected in a later run. The last run gets only real results, so it
// returns exactly what the original code returns. Queries run one statement at
// a time on the real client (never concurrently).
//
// Typing: every collected query is matched (by its exact SQL text) to the
// column types recorded for it in the given table. Its rows are sent back as
// JSON with each column encoded so the value can be rebuilt exactly as
// $queryRaw returns it (Decimal, BigInt, Date, numbers, text, booleans, JSON).
// A query that is not in the table (for example after its SQL text changed)
// is simply executed on its own with tx.$queryRaw, so results stay correct.
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";

export type ColumnTypes = Record<string, readonly (readonly [string, string])[]>;

type RawClient = { $queryRaw: (query: Prisma.Sql) => Promise<unknown> };

const TAINT = Symbol("sql-batch-replay.placeholder");
const TAINT_TEXT = "\u0000placeholder\u0000";

// A value standing for a result that is not known yet. Any property of it is
// also a placeholder; it is never a thenable and turns into a marker string.
function placeholder(): unknown {
  const target = function () {
    /* placeholder */
  };
  return new Proxy(target, {
    get(_t, key) {
      if (key === TAINT) return true;
      if (key === "then") return undefined;
      if (key === Symbol.toPrimitive || key === "toString" || key === "valueOf") return () => TAINT_TEXT;
      if (key === "toJSON") return () => TAINT_TEXT;
      if (key === Symbol.iterator) return function* () { /* empty */ };
      if (key === "length") return 0;
      return placeholder();
    },
    apply() {
      return placeholder();
    },
  });
}

function isPlaceholder(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.includes(TAINT_TEXT);
  if (typeof value === "object" || typeof value === "function") {
    try {
      if ((value as Record<symbol, unknown>)[TAINT] === true) return true;
    } catch {
      return true;
    }
    if (Array.isArray(value)) return value.some(isPlaceholder);
  }
  return false;
}

const SqlClass = (Prisma.empty as object).constructor;

function toSql(args: unknown[]): Prisma.Sql {
  const first = args[0];
  if (first instanceof (SqlClass as new () => unknown)) return first as Prisma.Sql;
  if (Array.isArray(first) && "raw" in (first as object)) {
    return Prisma.sql(first as unknown as TemplateStringsArray, ...args.slice(1));
  }
  throw new Error("sql-batch-replay: only $queryRaw with Prisma.sql is supported");
}

export function sqlFingerprint(text: string): string {
  return createHash("sha256").update(text.replace(/\s+/g, " ").trim()).digest("hex");
}

function keyOf(sql: Prisma.Sql): string {
  return `${sql.text}\u0001${JSON.stringify(sql.values, (_k, v) => (typeof v === "bigint" ? `${v}n` : v))}`;
}

function quoteIdent(name: string) {
  return `"${name.replace(/"/g, '""')}"`;
}

const PASS = new Set(["int2", "int4", "float4", "float8", "bool", "text", "varchar", "bpchar", "uuid", "name", "json", "jsonb"]);
const AS_TEXT = new Set(["numeric", "int8"]);
const AS_EPOCH = new Set(["date", "timestamp", "timestamptz", "time"]);

function encodeColumn(name: string, type: string): Prisma.Sql | null {
  const c = Prisma.raw(`t.${quoteIdent(name)}`);
  if (PASS.has(type)) return Prisma.sql`${name}::text, ${c}`;
  if (AS_TEXT.has(type)) return Prisma.sql`${name}::text, ${c}::text`;
  if (AS_EPOCH.has(type)) return Prisma.sql`${name}::text, floor(extract(epoch from ${c}) * 1000)::float8`;
  return null;
}

function decodeValue(type: string, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (type === "numeric") return new Prisma.Decimal(v as string);
  if (type === "int8") return BigInt(v as string);
  if (AS_EPOCH.has(type)) return new Date(v as number);
  return v;
}

function wrapTyped(sql: Prisma.Sql, columns: readonly (readonly [string, string])[]): Prisma.Sql | null {
  const names = new Set<string>();
  const pairs: Prisma.Sql[] = [];
  for (const [name, type] of columns) {
    if (names.has(name)) return null;
    names.add(name);
    const enc = encodeColumn(name, type);
    if (!enc) return null;
    pairs.push(enc);
  }
  const chunks: Prisma.Sql[] = [];
  for (let i = 0; i < pairs.length; i += 40) chunks.push(Prisma.sql`jsonb_build_object(${Prisma.join(pairs.slice(i, i + 40))})`);
  const obj = chunks.length ? Prisma.join(chunks, " || ") : Prisma.sql`'{}'::jsonb`;
  return Prisma.sql`(SELECT COALESCE(jsonb_agg(${obj} ORDER BY t.batch_ord__), '[]'::jsonb) FROM (SELECT q.*, row_number() OVER () AS batch_ord__ FROM (${sql}) q) t)`;
}

// Rows are copied for every read so a run cannot change what a later run sees
function cloneValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(cloneValue);
  if (v instanceof Date) return new Date(v.getTime());
  if (v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = cloneValue(x);
    return out;
  }
  return v; // primitives, Decimal (immutable)
}

export type ReplayStats = { rounds: number; batched: number; single: number };

export async function runBatched<T>(
  tx: RawClient,
  columnTypes: ColumnTypes,
  run: (client: RawClient) => Promise<T>,
  stats?: ReplayStats,
  maxRounds = 8
): Promise<T> {
  const cache = new Map<string, unknown[]>();
  for (let round = 1; round <= maxRounds; round++) {
    const pending = new Map<string, Prisma.Sql>();
    const client: RawClient = {
      $queryRaw: (...args: unknown[]) => {
        const sql = toSql(args);
        if (sql.values.some(isPlaceholder)) return Promise.resolve([placeholder()]);
        const key = keyOf(sql);
        const hit = cache.get(key);
        if (hit) return Promise.resolve(cloneValue(hit));
        pending.set(key, sql);
        return Promise.resolve([placeholder()]);
      },
    } as RawClient;

    let result: T | undefined;
    let error: unknown;
    let failed = false;
    try {
      result = await run(client);
    } catch (e) {
      error = e;
      failed = true;
    }

    if (pending.size === 0) {
      if (stats) stats.rounds = round;
      if (failed) throw error;
      return result as T;
    }

    // Execute everything collected this round: typed queries in one statement,
    // others one by one (exact $queryRaw results)
    const typed: { key: string; columns: readonly (readonly [string, string])[]; wrapped: Prisma.Sql }[] = [];
    for (const [key, sql] of pending) {
      const columns = columnTypes[sqlFingerprint(sql.text)];
      const wrapped = columns ? wrapTyped(sql, columns) : null;
      if (columns && wrapped) typed.push({ key, columns, wrapped });
      else {
        cache.set(key, (await tx.$queryRaw(sql)) as unknown[]);
        if (stats) stats.single++;
      }
    }
    if (typed.length) {
      const rows = (await tx.$queryRaw(
        Prisma.sql`SELECT ${Prisma.join(typed.map((t, i) => Prisma.sql`${t.wrapped} AS ${Prisma.raw(`r${i}`)}`))}`
      )) as Record<string, unknown>[];
      const row = rows[0] ?? {};
      typed.forEach((t, i) => {
        const list = (row[`r${i}`] as Record<string, unknown>[] | null) ?? [];
        cache.set(
          t.key,
          list.map((r) => {
            const out: Record<string, unknown> = {};
            for (const [name, type] of t.columns) out[name] = decodeValue(type, r[name]);
            return out;
          })
        );
      });
      if (stats) stats.batched += typed.length;
    }
  }
  throw new Error("sql-batch-replay: too many dependent query rounds");
}
