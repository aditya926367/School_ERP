// Read-only helper: builds ONE parameterized SQL expression that returns what
// a Prisma findMany / findFirst with nested select/include would return, as
// JSON, and turns that JSON back into the same JavaScript values Prisma gives
// (Decimal, Date, numbers, booleans, nested objects and lists).
//
// Why: with the default relation loading, Prisma sends one SQL statement per
// relation level, one after another. Against a remote database (about 226 ms
// per round trip) a page with five relations waits five extra round trips.
// Building the nested result in the database needs one round trip.
//
// Safety:
// - Table and column names come only from Prisma's own model metadata and are
//   always quoted; every value is a bound parameter (Prisma.sql). Unknown
//   models, fields or operators throw instead of being guessed.
// - Only the subset of Prisma arguments used by the Parent read endpoints is
//   supported: where (equality, in/notIn, lt/lte/gt/gte, not, contains with
//   mode, AND/OR/NOT, to-one relation filters and some/none/every),
//   select / include (nested), orderBy, skip and take.
// - A where value may be a Prisma.Sql expression (for example a column of a
//   CTE in the same statement); it is still parameterized by Prisma.
import { readFileSync } from "node:fs";
import { Prisma } from "@prisma/client";

type Field = {
  name: string;
  kind: string;
  type: string;
  isList: boolean;
  relationName?: string | null;
  relationFromFields?: readonly string[];
  relationToFields?: readonly string[];
};

type Model = { name: string; fields: readonly Field[] };

const SCHEMA = "school_erp";

// The runtime model metadata of this Prisma version has no relation keys and
// no list flags, so they are read from the schema the client was generated
// from (node_modules/.prisma/client/schema.prisma, always written by
// "prisma generate"). If it cannot be read, isJsonQueryReady() is false and
// callers use the original Prisma queries.
type RelationMeta = { isList: boolean; from: string[]; to: string[] };
function readRelationMeta(): Map<string, RelationMeta> | null {
  try {
    const text = readFileSync(require.resolve(".prisma/client/schema.prisma"), "utf8");
    const meta = new Map<string, RelationMeta>();
    const modelRe = /^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm;
    let mm: RegExpExecArray | null;
    while ((mm = modelRe.exec(text))) {
      for (const raw of mm[2].split(/\r?\n/)) {
        const line = raw.replace(/\/\/.*$/, "").trim();
        const fm = /^(\w+)\s+(\w+)(\[\])?(\?)?(.*)$/.exec(line);
        if (!fm) continue;
        const rel = /@relation\(([^)]*)\)/.exec(fm[5]);
        const list = (key: string) => {
          const m = rel ? new RegExp(`${key}\\s*:\\s*\\[([^\\]]*)\\]`).exec(rel[1]) : null;
          return m ? m[1].split(",").map((x) => x.trim()).filter(Boolean) : [];
        };
        meta.set(`${mm[1]}.${fm[1]}`, { isList: Boolean(fm[3]), from: list("fields"), to: list("references") });
      }
    }
    return meta.size ? meta : null;
  } catch {
    return null;
  }
}
const relationMeta = readRelationMeta();

const models = new Map<string, Model>(
  (Prisma.dmmf.datamodel.models as unknown as Model[]).map((m) => [
    m.name,
    {
      name: m.name,
      fields: m.fields.map((f) => {
        const r = relationMeta?.get(`${m.name}.${f.name}`);
        return f.kind === "object" && r
          ? { ...f, isList: r.isList, relationFromFields: r.from, relationToFields: r.to }
          : { ...f, isList: Boolean(f.isList) };
      }),
    },
  ])
);

export function isJsonQueryReady(): boolean {
  return relationMeta !== null;
}

function model(name: string): Model {
  const m = models.get(name);
  if (!m) throw new Error(`prisma-json-query: unknown model ${name}`);
  return m;
}

function field(m: Model, name: string): Field {
  const f = m.fields.find((x) => x.name === name);
  if (!f) throw new Error(`prisma-json-query: unknown field ${m.name}.${name}`);
  return f;
}

const ident = (name: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`prisma-json-query: bad identifier ${name}`);
  return Prisma.raw(`"${name}"`);
};
const table = (m: Model) => Prisma.raw(`"${SCHEMA}"."${m.name}"`);
const col = (alias: string, name: string) => Prisma.sql`${Prisma.raw(alias)}.${ident(name)}`;

export type QueryArgs = {
  where?: Record<string, unknown>;
  select?: Record<string, unknown>;
  include?: Record<string, unknown>;
  orderBy?: unknown;
  skip?: number;
  take?: number;
};

// Prisma.Sql is only a type at runtime in this Prisma version: detect fragments
// by the constructor of a known fragment
const SqlClass = (Prisma.empty as object).constructor;
const isSql = (v: unknown): v is Prisma.Sql => v instanceof (SqlClass as new () => unknown);

let aliasCounter = 0;
const nextAlias = () => `pj${(aliasCounter = (aliasCounter + 1) % 1_000_000)}`;

// Join condition between a parent row (alias pa, model pm) and a related row
// (alias ra) through relation field f of pm.
function joinCondition(pm: Model, f: Field, pa: string, ra: string): Prisma.Sql {
  const rm = model(f.type);
  let from: readonly string[];
  let to: readonly string[];
  let parentHoldsKey: boolean;
  if (f.relationFromFields && f.relationFromFields.length > 0) {
    from = f.relationFromFields;
    to = f.relationToFields ?? [];
    parentHoldsKey = true;
  } else {
    const back = rm.fields.find(
      (x) => x.kind === "object" && x.relationName === f.relationName && x.type === pm.name && x !== f &&
        (x.relationFromFields?.length ?? 0) > 0
    );
    if (!back) throw new Error(`prisma-json-query: cannot resolve relation ${pm.name}.${f.name}`);
    from = back.relationFromFields ?? [];
    to = back.relationToFields ?? [];
    parentHoldsKey = false;
  }
  if (from.length === 0 || from.length !== to.length) throw new Error(`prisma-json-query: bad relation keys ${pm.name}.${f.name}`);
  const parts = from.map((fk, i) =>
    parentHoldsKey
      ? Prisma.sql`${col(ra, to[i])} = ${col(pa, fk)}`
      : Prisma.sql`${col(ra, fk)} = ${col(pa, to[i])}`
  );
  return Prisma.join(parts, " AND ");
}

function param(value: unknown): Prisma.Sql {
  if (isSql(value)) return value;
  if (value instanceof Date) return Prisma.sql`${value.toISOString()}`;
  if (value instanceof Prisma.Decimal) return Prisma.sql`${value.toString()}`;
  return Prisma.sql`${value}`;
}

function likeEscape(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function scalarFilter(c: Prisma.Sql, value: unknown, f: Field): Prisma.Sql[] {
  if (value === undefined) return [];
  if (value === null) return [Prisma.sql`${c} IS NULL`];
  if (typeof value !== "object" || value instanceof Date || isSql(value) || value instanceof Prisma.Decimal) {
    return [Prisma.sql`${c} = ${param(value)}`];
  }
  const ops = value as Record<string, unknown>;
  const out: Prisma.Sql[] = [];
  const insensitive = ops.mode === "insensitive";
  for (const [op, v] of Object.entries(ops)) {
    if (v === undefined || op === "mode") continue;
    switch (op) {
      case "equals":
        out.push(v === null ? Prisma.sql`${c} IS NULL` : Prisma.sql`${c} = ${param(v)}`);
        break;
      case "not":
        if (v === null) out.push(Prisma.sql`${c} IS NOT NULL`);
        else if (typeof v === "object" && !(v instanceof Date) && !(isSql(v))) {
          const inner = scalarFilter(c, v, f);
          if (inner.length) out.push(Prisma.sql`NOT (${Prisma.join(inner, " AND ")})`);
        } else out.push(Prisma.sql`(${c} <> ${param(v)} OR ${c} IS NULL)`);
        break;
      case "in":
      case "notIn": {
        const list = v as unknown[];
        if (list.length === 0) out.push(op === "in" ? Prisma.sql`FALSE` : Prisma.sql`TRUE`);
        else {
          const items = Prisma.join(list.map(param));
          out.push(op === "in" ? Prisma.sql`${c} IN (${items})` : Prisma.sql`${c} NOT IN (${items})`);
        }
        break;
      }
      case "lt": out.push(Prisma.sql`${c} < ${param(v)}`); break;
      case "lte": out.push(Prisma.sql`${c} <= ${param(v)}`); break;
      case "gt": out.push(Prisma.sql`${c} > ${param(v)}`); break;
      case "gte": out.push(Prisma.sql`${c} >= ${param(v)}`); break;
      case "contains":
      case "startsWith":
      case "endsWith": {
        const s = likeEscape(String(v));
        const pattern = op === "contains" ? `%${s}%` : op === "startsWith" ? `${s}%` : `%${s}`;
        out.push(insensitive ? Prisma.sql`${c}::text ILIKE ${pattern}` : Prisma.sql`${c}::text LIKE ${pattern}`);
        break;
      }
      default:
        throw new Error(`prisma-json-query: unsupported operator ${op} on ${f.name}`);
    }
  }
  return out;
}

function whereSql(m: Model, alias: string, where: Record<string, unknown> | undefined): Prisma.Sql {
  const parts = whereParts(m, alias, where);
  return parts.length ? Prisma.join(parts, " AND ") : Prisma.sql`TRUE`;
}

function whereParts(m: Model, alias: string, where: Record<string, unknown> | undefined): Prisma.Sql[] {
  if (!where) return [];
  const out: Prisma.Sql[] = [];
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;
    if (key === "AND" || key === "OR" || key === "NOT") {
      const list = (Array.isArray(value) ? value : [value]) as Record<string, unknown>[];
      const items = list.map((w) => Prisma.sql`(${whereSql(m, alias, w)})`);
      if (key === "AND") out.push(...items);
      else if (key === "OR") out.push(items.length ? Prisma.sql`(${Prisma.join(items, " OR ")})` : Prisma.sql`FALSE`);
      else for (const it of items) out.push(Prisma.sql`NOT ${it}`);
      continue;
    }
    const f = field(m, key);
    if (f.kind === "scalar" || f.kind === "enum") {
      out.push(...scalarFilter(col(alias, key), value, f));
      continue;
    }
    // relation filter
    const rm = model(f.type);
    const ra = nextAlias();
    const exists = (w: Record<string, unknown> | undefined, negate = false) => {
      const body = Prisma.sql`SELECT 1 FROM ${table(rm)} ${Prisma.raw(ra)} WHERE ${joinCondition(m, f, alias, ra)} AND ${whereSql(rm, ra, w)}`;
      return negate ? Prisma.sql`NOT EXISTS (${body})` : Prisma.sql`EXISTS (${body})`;
    };
    if (value === null) {
      out.push(exists(undefined, true));
      continue;
    }
    const v = value as Record<string, unknown>;
    if (f.isList) {
      if (v.some !== undefined) out.push(exists(v.some as Record<string, unknown>));
      if (v.none !== undefined) out.push(exists(v.none as Record<string, unknown>, true));
      if (v.every !== undefined) out.push(Prisma.sql`NOT EXISTS (SELECT 1 FROM ${table(rm)} ${Prisma.raw(ra)} WHERE ${joinCondition(m, f, alias, ra)} AND NOT (${whereSql(rm, ra, v.every as Record<string, unknown>)}))`);
    } else if ("is" in v || "isNot" in v) {
      if (v.is !== undefined) out.push(v.is === null ? exists(undefined, true) : exists(v.is as Record<string, unknown>));
      if (v.isNot !== undefined) out.push(v.isNot === null ? exists(undefined) : exists(v.isNot as Record<string, unknown>, true));
    } else {
      out.push(exists(v));
    }
  }
  return out;
}

function orderSql(m: Model, alias: string, orderBy: unknown): Prisma.Sql | null {
  if (!orderBy) return null;
  const list = (Array.isArray(orderBy) ? orderBy : [orderBy]) as Record<string, unknown>[];
  const parts: Prisma.Sql[] = [];
  for (const o of list) {
    for (const [key, dir] of Object.entries(o)) {
      const f = field(m, key);
      if (f.kind !== "scalar") throw new Error(`prisma-json-query: unsupported orderBy ${key}`);
      let sort = dir;
      let nulls: string | undefined;
      if (dir && typeof dir === "object") {
        sort = (dir as { sort: string }).sort;
        nulls = (dir as { nulls?: string }).nulls;
      }
      if (sort !== "asc" && sort !== "desc") throw new Error(`prisma-json-query: bad sort ${String(sort)}`);
      parts.push(
        Prisma.sql`${col(alias, key)} ${Prisma.raw(sort === "asc" ? "ASC" : "DESC")}${nulls === "first" ? Prisma.raw(" NULLS FIRST") : nulls === "last" ? Prisma.raw(" NULLS LAST") : Prisma.empty}`
      );
    }
  }
  return parts.length ? Prisma.join(parts, ", ") : null;
}

// Scalars of a selection: include -> all scalars; select -> listed scalars
function selection(m: Model, args: QueryArgs) {
  const scalars: Field[] = [];
  const relations: { f: Field; args: QueryArgs }[] = [];
  const pick = (name: string, spec: unknown) => {
    if (!spec) return;
    if (name === "_count") throw new Error("prisma-json-query: _count is not supported");
    const f = field(m, name);
    if (f.kind === "object") relations.push({ f, args: spec === true ? {} : (spec as QueryArgs) });
    else scalars.push(f);
  };
  if (args.select) {
    // Prisma returns selected fields in model order
    const names = new Set(Object.keys(args.select).filter((k) => args.select![k]));
    for (const f of m.fields) if (names.has(f.name)) pick(f.name, args.select[f.name]);
    for (const k of names) if (k === "_count") pick(k, true);
  } else {
    for (const f of m.fields) if (f.kind !== "object") scalars.push(f);
    for (const [k, v] of Object.entries(args.include ?? {})) pick(k, v);
  }
  return { scalars, relations };
}

function scalarExpr(alias: string, f: Field): Prisma.Sql {
  const c = col(alias, f.name);
  switch (f.type) {
    case "Decimal":
    case "BigInt":
      return Prisma.sql`${c}::text`;
    case "DateTime":
      // epoch milliseconds (date, time and timestamp columns alike)
      return Prisma.sql`floor(extract(epoch from ${c}) * 1000)::float8`;
    case "Bytes":
      throw new Error(`prisma-json-query: Bytes field ${f.name} is not supported`);
    default:
      return c;
  }
}

// JSON object for one row of model m at alias
function objectSql(m: Model, alias: string, args: QueryArgs): Prisma.Sql {
  const { scalars, relations } = selection(m, args);
  const pairs: Prisma.Sql[] = [];
  for (const f of scalars) pairs.push(Prisma.sql`${f.name}::text, ${scalarExpr(alias, f)}`);
  for (const r of relations) pairs.push(Prisma.sql`${r.f.name}::text, ${relationSql(m, alias, r.f, r.args)}`);
  // json_build_object takes at most 100 arguments: build in chunks
  const chunks: Prisma.Sql[] = [];
  for (let i = 0; i < pairs.length; i += 40) chunks.push(Prisma.sql`jsonb_build_object(${Prisma.join(pairs.slice(i, i + 40))})`);
  if (chunks.length === 0) return Prisma.sql`'{}'::jsonb`;
  return Prisma.join(chunks, " || ");
}

function relationSql(pm: Model, pa: string, f: Field, args: QueryArgs): Prisma.Sql {
  const rm = model(f.type);
  const ra = nextAlias();
  const cond = Prisma.sql`${joinCondition(pm, f, pa, ra)} AND ${whereSql(rm, ra, args.where)}`;
  if (!f.isList) {
    return Prisma.sql`(SELECT ${objectSql(rm, ra, args)} FROM ${table(rm)} ${Prisma.raw(ra)} WHERE ${cond} LIMIT 1)`;
  }
  return listSql(rm, ra, args, cond);
}

function listSql(m: Model, alias: string, args: QueryArgs, cond: Prisma.Sql): Prisma.Sql {
  const order = orderSql(m, alias, args.orderBy);
  const inner = Prisma.sql`SELECT ${objectSql(m, alias, args)} AS obj FROM ${table(m)} ${Prisma.raw(alias)} WHERE ${cond}${order ? Prisma.sql` ORDER BY ${order}` : Prisma.empty}${args.take !== undefined ? Prisma.sql` LIMIT ${args.take}` : Prisma.empty}${args.skip ? Prisma.sql` OFFSET ${args.skip}` : Prisma.empty}`;
  const ra = nextAlias();
  return Prisma.sql`(SELECT COALESCE(jsonb_agg(${Prisma.raw(ra)}.obj ORDER BY ${Prisma.raw(ra)}.ord), '[]'::jsonb) FROM (SELECT q.obj, row_number() OVER () AS ord FROM (${inner}) q) ${Prisma.raw(ra)})`;
}

// ---------- public builders (SQL expressions; put several in one SELECT) ----------

export function findManySql(modelName: string, args: QueryArgs): Prisma.Sql {
  const m = model(modelName);
  const alias = nextAlias();
  return listSql(m, alias, args, whereSql(m, alias, args.where));
}

export function findFirstSql(modelName: string, args: QueryArgs): Prisma.Sql {
  const m = model(modelName);
  const alias = nextAlias();
  const order = orderSql(m, alias, args.orderBy);
  return Prisma.sql`(SELECT ${objectSql(m, alias, args)} FROM ${table(m)} ${Prisma.raw(alias)} WHERE ${whereSql(m, alias, args.where)}${order ? Prisma.sql` ORDER BY ${order}` : Prisma.empty} LIMIT 1${args.skip ? Prisma.sql` OFFSET ${args.skip}` : Prisma.empty})`;
}

export function countSql(modelName: string, where: Record<string, unknown> | undefined): Prisma.Sql {
  const m = model(modelName);
  const alias = nextAlias();
  return Prisma.sql`(SELECT COUNT(*)::integer FROM ${table(m)} ${Prisma.raw(alias)} WHERE ${whereSql(m, alias, where)})`;
}

// SUM(field)::text and COUNT(*) of the rows matching where, as jsonb {sum, count}
export function sumCountSql(modelName: string, where: Record<string, unknown> | undefined, sumField: string): Prisma.Sql {
  const m = model(modelName);
  const f = field(m, sumField);
  if (f.kind !== "scalar") throw new Error(`prisma-json-query: cannot sum ${sumField}`);
  const alias = nextAlias();
  return Prisma.sql`(SELECT jsonb_build_object('sum', SUM(${col(alias, sumField)})::text, 'count', COUNT(*)::integer) FROM ${table(m)} ${Prisma.raw(alias)} WHERE ${whereSql(m, alias, where)})`;
}

// ---------- JSON -> Prisma-shaped values ----------

function hydrateScalar(f: Field, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  switch (f.type) {
    case "Decimal": return new Prisma.Decimal(v as string);
    case "BigInt": return BigInt(v as string);
    case "DateTime": return new Date(v as number);
    default: return v;
  }
}

function hydrateObject(m: Model, args: QueryArgs, row: Record<string, unknown>): Record<string, unknown> {
  const { scalars, relations } = selection(m, args);
  const out: Record<string, unknown> = {};
  for (const f of scalars) out[f.name] = hydrateScalar(f, row[f.name]);
  for (const r of relations) {
    const rm = model(r.f.type);
    const v = row[r.f.name];
    out[r.f.name] = r.f.isList
      ? ((v as Record<string, unknown>[] | null) ?? []).map((x) => hydrateObject(rm, r.args, x))
      : v === null || v === undefined ? null : hydrateObject(rm, r.args, v as Record<string, unknown>);
  }
  return out;
}

export function hydrateMany<T = Record<string, unknown>>(modelName: string, args: QueryArgs, rows: unknown): T[] {
  const m = model(modelName);
  return ((rows as Record<string, unknown>[] | null) ?? []).map((r) => hydrateObject(m, args, r) as T);
}

export function hydrateFirst<T = Record<string, unknown>>(modelName: string, args: QueryArgs, row: unknown): T | null {
  if (row === null || row === undefined) return null;
  return hydrateObject(model(modelName), args, row as Record<string, unknown>) as T;
}
