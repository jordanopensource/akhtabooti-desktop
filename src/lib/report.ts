import type { FilePIIs } from "../composables/useScan";

export type ReportFormat = "pdf" | "csv" | "json";
export type FindingType = "email" | "phone" | "other";
export interface ReportRow {
  file: string;
  type: FindingType;
  value: string;
}

export interface ScanMeta {
  status: "completed" | "cancelled";
  startedAt: string;
  durationMs: number;
  filesProcessed: number;
}

/** `m:ss`, or `h:mm:ss` from one hour up. */
export function formatDuration(ms: number) {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function maskValue(value: string) {
  if (value.length <= 4) return "•".repeat(value.length);
  return `${value.slice(0, 2)}${"•".repeat(Math.max(value.length - 4, 3))}${value.slice(-2)}`;
}

export function findingCount(file: FilePIIs) {
  return file.email_accounts.length + file.phone_numbers.length + file.other_piis.length;
}

/** One row per file × finding. Categories (`other`) are labels, not values, so they are never masked. */
export function toRows(files: FilePIIs[], reveal: boolean): ReportRow[] {
  const show = (v: string) => (reveal ? v : maskValue(v));
  return files.flatMap((f) => [
    ...f.email_accounts.map((v) => ({ file: f.filename, type: "email" as const, value: show(v) })),
    ...f.phone_numbers.map((v) => ({ file: f.filename, type: "phone" as const, value: show(v) })),
    ...f.other_piis.map((v) => ({ file: f.filename, type: "other" as const, value: v })),
  ]);
}

export function summarize(files: FilePIIs[]) {
  return {
    withFindings: files.filter((f) => findingCount(f) > 0).length,
    emails: files.reduce((n, f) => n + f.email_accounts.length, 0),
    phones: files.reduce((n, f) => n + f.phone_numbers.length, 0),
  };
}

// A leading = + - @ makes Excel treat the cell as a formula; a leading apostrophe keeps it text.
function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** UTF-8 with BOM so Excel opens Arabic correctly. */
export function toCsv(
  rows: ReportRow[],
  meta: ScanMeta,
  labels: {
    headers: [string, string, string];
    types: Record<FindingType, string>;
    meta: { status: string; started: string; duration: string; filesProcessed: string };
    statuses: Record<ScanMeta["status"], string>;
  },
) {
  const metaLines = [
    [labels.meta.status, labels.statuses[meta.status]],
    [labels.meta.started, meta.startedAt],
    [labels.meta.duration, formatDuration(meta.durationMs)],
    [labels.meta.filesProcessed, String(meta.filesProcessed)],
  ];
  const lines = [
    ...metaLines,
    [],
    labels.headers,
    ...rows.map((r) => [r.file, labels.types[r.type], r.value]),
  ];
  // An empty line must stay empty, not become `""`.
  const encode = (line: string[]) => (line.length ? line.map(csvCell).join(",") : "");
  return "\uFEFF" + lines.map(encode).join("\r\n") + "\r\n";
}

export function toJson(files: FilePIIs[], reveal: boolean, meta: ScanMeta) {
  const show = (v: string) => (reveal ? v : maskValue(v));
  const masked = files.map((f) => ({
    ...f,
    email_accounts: f.email_accounts.map(show),
    phone_numbers: f.phone_numbers.map(show),
  }));
  return JSON.stringify({ scan: meta, files: masked }, null, 2);
}
