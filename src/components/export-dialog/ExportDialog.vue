<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { invoke } from "@tauri-apps/api/core";
import type { FilePIIs } from "../../composables/useScan";
import {
  findingCount,
  toCsv,
  toJson,
  toRows,
  type ReportFormat,
  type ScanMeta,
} from "../../lib/report";
import Button from "../button/Button.vue";
import Checkbox from "../checkbox/Checkbox.vue";
import Icon from "../icon/Icon.vue";
import Spinner from "../spinner/Spinner.vue";

const props = defineProps<{ files: FilePIIs[]; meta: ScanMeta }>();
const emit = defineEmits<{
  (e: "close"): void;
  (e: "print", options: { reveal: boolean }): void;
}>();

const FORMAT_KEY = "exportFormat";
const FORMATS: ReportFormat[] = ["pdf", "csv", "json"];

const { t } = useI18n();
const dialog = useTemplateRef<HTMLDialogElement>("dialog");

const stored = localStorage.getItem(FORMAT_KEY) as ReportFormat | null;
const format = ref<ReportFormat>(stored && FORMATS.includes(stored) ? stored : "pdf");
// Never remembered: every export starts masked.
const reveal = ref(false);
const busy = ref(false);
const error = ref("");

const findings = computed(() => props.files.reduce((n, f) => n + findingCount(f), 0));

onMounted(() => dialog.value?.showModal());

function close() {
  if (busy.value) return;
  dialog.value?.close();
}

async function save(contents: string) {
  const date = new Date().toISOString().slice(0, 10);
  return invoke<boolean>("export_report", {
    contents,
    format: format.value,
    fileName: `akhtabooti-report-${date}`,
  });
}

async function onExport() {
  localStorage.setItem(FORMAT_KEY, format.value);
  error.value = "";

  if (format.value === "pdf") {
    emit("print", { reveal: reveal.value });
    dialog.value?.close();
    return;
  }

  busy.value = true;
  try {
    const contents =
      format.value === "json"
        ? toJson(props.files, reveal.value, props.meta)
        : toCsv(toRows(props.files, reveal.value), props.meta, {
            headers: [t("report.file"), t("report.type"), t("report.value")],
            types: {
              email: t("report.email"),
              phone: t("report.phone"),
              other: t("report.other"),
            },
            meta: {
              status: t("report.status"),
              started: t("report.started"),
              duration: t("report.duration"),
              filesProcessed: t("report.filesProcessed"),
            },
            statuses: { completed: t("report.completed"), cancelled: t("report.cancelled") },
          });
    // `false` means the user cancelled the save sheet: keep the dialog open.
    if (await save(contents)) dialog.value?.close();
  } catch (e) {
    error.value = String(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <dialog
    ref="dialog"
    class="modal m-auto w-full max-w-[480px] bg-surface p-0 text-text-primary backdrop:bg-transparent"
    aria-labelledby="export-title"
    @close="emit('close')"
    @cancel="busy && $event.preventDefault()"
    @click.self="close"
  >
    <div class="relative px-4 pt-4 pe-12">
      <p class="text-[12px] leading-[16px] tracking-[0.32px] text-text-secondary">
        {{ t("exportDialog.files", { count: files.length }) }} ·
        {{ t("findingsTable.findingsCount", { count: findings }) }}
        <template v-if="meta.status === 'cancelled'"> · {{ t("exportDialog.partial") }}</template>
      </p>
      <h2 id="export-title" class="mt-1 text-[20px] leading-[28px]">
        {{ t("exportDialog.title") }}
      </h2>
      <button
        type="button"
        class="absolute end-0 top-0 flex h-12 w-12 items-center justify-center text-text-primary outline-none hover:bg-text-primary/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        :aria-label="t('exportDialog.close')"
        :disabled="busy"
        @click="close"
      >
        <Icon name="close" :size="16" />
      </button>
    </div>

    <div class="px-4 pt-6 pb-8">
      <fieldset class="m-0 border-0 p-0">
        <legend class="mb-2 text-[12px] leading-[16px] tracking-[0.32px] text-text-secondary">
          {{ t("exportDialog.format") }}
        </legend>
        <div class="flex flex-col gap-2">
          <label
            v-for="f in FORMATS"
            :key="f"
            class="relative block border p-4 pe-10 transition-colors duration-[70ms] hover:bg-text-primary/8 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus"
            :class="format === f ? 'border-text-primary' : 'border-text-primary/12'"
          >
            <input v-model="format" type="radio" name="format" :value="f" class="sr-only" />
            <span class="block text-[14px] leading-[18px] font-semibold tracking-[0.16px]">{{
              f.toUpperCase()
            }}</span>
            <span
              class="mt-1 block text-[14px] leading-[18px] tracking-[0.16px] text-text-secondary"
            >
              {{ t(`exportDialog.${f}Description`) }}
            </span>
            <Icon
              v-if="format === f"
              name="checkmark-filled"
              class="absolute end-4 top-4 text-text-primary"
            />
          </label>
        </div>
      </fieldset>

      <div class="mt-6">
        <Checkbox v-model="reveal" :label="t('exportDialog.includeValues')" />
      </div>

      <div
        class="reveal-row grid transition-[grid-template-rows] duration-150 ease-[cubic-bezier(0.2,0,0.38,0.9)]"
        :class="reveal ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
      >
        <div class="overflow-hidden">
          <div
            class="mt-3 flex gap-3 border-s-[3px] border-warning bg-warning-bg p-3"
            role="note"
            :hidden="!reveal"
          >
            <Icon name="warning-filled" :size="20" class="mt-px shrink-0 text-warning" />
            <div class="text-[14px] leading-[18px] tracking-[0.16px]">
              <p class="font-semibold">{{ t("exportDialog.warningTitle") }}</p>
              <p class="mt-1">{{ t("exportDialog.warningBody") }}</p>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="error"
        class="mt-3 flex gap-3 border-s-[3px] border-error bg-error-bg p-3"
        role="alert"
      >
        <Icon name="error-filled" :size="20" class="mt-px shrink-0 text-error" />
        <div class="min-w-0 text-[14px] leading-[18px] tracking-[0.16px]">
          <p class="font-semibold">{{ t("exportDialog.errorTitle") }}</p>
          <p dir="ltr" class="mt-1 break-all">{{ error }}</p>
        </div>
      </div>
    </div>

    <div class="flex">
      <Button variant="secondary" size="xlarge" class="w-1/2" :disabled="busy" @click="close">
        {{ t("exportDialog.cancel") }}
      </Button>
      <Button size="xlarge" class="w-1/2 gap-2" :disabled="busy" @click="onExport">
        <template v-if="busy">
          {{ t("exportDialog.exporting") }}
          <Spinner :size="14" />
        </template>
        <template v-else>{{
          t("exportDialog.exportAs", { format: format.toUpperCase() })
        }}</template>
      </Button>
    </div>
  </dialog>
</template>
