import { computed, onScopeDispose, reactive, ref } from "vue";
import { Channel, invoke } from "@tauri-apps/api/core";
import type { ScanMeta } from "../lib/report";

export interface FilePIIs {
  filename: string;
  email_accounts: string[];
  phone_numbers: string[];
  other_piis: string[];
}

export type PathStatus = "pending" | "done" | "error";
export type ScanStatus = "idle" | "scanning" | "completed" | "cancelled";

type ScanEvent = { kind: "file"; pii: FilePIIs } | { kind: "skipped" };

export function useScan() {
  const results = ref<FilePIIs[]>([]);
  const pathStatus = reactive<Record<string, PathStatus>>({});
  const pathErrors = reactive<Record<string, string>>({});
  const status = ref<ScanStatus>("idle");
  const filesProcessed = ref(0);
  const startedAt = ref<Date | null>(null);
  const durationMs = ref(0);

  let scanGeneration = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  const allFailed = computed(() => {
    const paths = Object.keys(pathStatus);
    return paths.length > 0 && paths.every((path) => pathStatus[path] === "error");
  });

  const scanMeta = computed<ScanMeta>(() => ({
    status: status.value === "cancelled" ? "cancelled" : "completed",
    startedAt: startedAt.value?.toISOString() ?? "",
    durationMs: durationMs.value,
    filesProcessed: filesProcessed.value,
  }));

  function clearState() {
    results.value = [];
    filesProcessed.value = 0;
    durationMs.value = 0;
    startedAt.value = null;
    for (const key of Object.keys(pathStatus)) delete pathStatus[key];
    for (const key of Object.keys(pathErrors)) delete pathErrors[key];
  }

  function startClock() {
    const start = Date.now();
    startedAt.value = new Date(start);
    timer = setInterval(() => (durationMs.value = Date.now() - start), 1000);
    return start;
  }

  /** Freezes the duration at its final value. */
  function stopClock(start: number) {
    clearInterval(timer);
    durationMs.value = Date.now() - start;
  }

  async function scan(paths: string[]) {
    if (paths.length === 0) return;

    const generation = ++scanGeneration;
    clearInterval(timer);
    clearState();
    status.value = "scanning";
    for (const path of paths) pathStatus[path] = "pending";
    const start = startClock();

    await Promise.allSettled(
      paths.map((path) => {
        const onEvent = new Channel<ScanEvent>();
        onEvent.onmessage = (event) => {
          if (generation !== scanGeneration) return;
          filesProcessed.value++;
          if (event.kind === "file") results.value.push(event.pii);
        };
        return invoke("scan_path", { path, onEvent })
          .then(() => {
            if (generation === scanGeneration) pathStatus[path] = "done";
          })
          .catch((e) => {
            if (generation !== scanGeneration) return;
            pathStatus[path] = "error";
            pathErrors[path] = String(e);
          });
      }),
    );

    if (generation !== scanGeneration) return;
    stopClock(start);
    status.value = "completed";
  }

  /** Keeps what was found so far; the UI shows it as a partial result. */
  function cancelScan() {
    if (status.value !== "scanning") return;
    scanGeneration++;
    stopClock(startedAt.value?.getTime() ?? Date.now());
    status.value = "cancelled";
    void invoke("cancel_scan");
  }

  function reset() {
    scanGeneration++;
    clearInterval(timer);
    clearState();
    status.value = "idle";
  }

  onScopeDispose(() => clearInterval(timer));

  function hasFindings(file: FilePIIs) {
    return (
      file.email_accounts.length > 0 || file.phone_numbers.length > 0 || file.other_piis.length > 0
    );
  }

  return {
    results,
    pathStatus,
    pathErrors,
    status,
    filesProcessed,
    durationMs,
    scanMeta,
    allFailed,
    scan,
    cancelScan,
    reset,
    hasFindings,
  };
}
