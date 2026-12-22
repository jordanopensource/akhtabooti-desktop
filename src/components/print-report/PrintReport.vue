<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { FilePIIs } from "../../composables/useScan";
import { findingCount, formatDuration, summarize, toRows, type ScanMeta } from "../../lib/report";

const props = defineProps<{ files: FilePIIs[]; reveal: boolean; meta: ScanMeta }>();

const { t, n, locale } = useI18n();

const summary = computed(() => summarize(props.files));
const withFindings = computed(() => props.files.filter((f) => findingCount(f) > 0));
const date = computed(() => new Date().toLocaleDateString(locale.value, { dateStyle: "long" }));

function valueRows(file: FilePIIs) {
  return toRows([file], props.reveal).filter((r) => r.type !== "other");
}
</script>

<template>
  <Teleport to="body">
    <article class="print-report text-[14px] leading-[18px]">
      <header class="mb-6">
        <h1 class="text-[28px] leading-[36px]">{{ t("report.title") }}</h1>
        <p class="mt-1 text-[#525252]">{{ t("report.generated", { date }) }}</p>
        <p class="mt-1 font-semibold">{{ reveal ? t("report.real") : t("report.masked") }}</p>
        <p class="mt-1" :class="{ 'font-semibold': meta.status === 'cancelled' }">
          <template v-if="meta.status === 'cancelled'">
            {{ t("report.cancelledPartial", { time: formatDuration(meta.durationMs) }) }}
          </template>
          <template v-else>
            {{ t("scanResults.completedIn", { time: formatDuration(meta.durationMs) }) }}
          </template>
          ·
          {{
            t("scanProgress.filesProcessed", { count: n(meta.filesProcessed) }, meta.filesProcessed)
          }}
        </p>
      </header>

      <section class="mb-8">
        <h2 class="mb-3 text-[20px] leading-[28px]">{{ t("report.summary") }}</h2>
        <dl class="grid grid-cols-4 gap-4">
          <div class="border border-[#e0e0e0] p-3">
            <dd class="text-[28px] leading-[36px]">{{ n(meta.filesProcessed) }}</dd>
            <dt class="text-[12px] text-[#525252]">{{ t("scanResults.statFilesProcessed") }}</dt>
          </div>
          <div class="border border-[#e0e0e0] p-3">
            <dd class="text-[28px] leading-[36px]">{{ summary.withFindings }}</dd>
            <dt class="text-[12px] text-[#525252]">{{ t("report.filesWithFindings") }}</dt>
          </div>
          <div class="border border-[#e0e0e0] p-3">
            <dd class="text-[28px] leading-[36px]">{{ summary.emails }}</dd>
            <dt class="text-[12px] text-[#525252]">{{ t("scanResults.statEmailsFound") }}</dt>
          </div>
          <div class="border border-[#e0e0e0] p-3">
            <dd class="text-[28px] leading-[36px]">{{ summary.phones }}</dd>
            <dt class="text-[12px] text-[#525252]">{{ t("scanResults.statPhoneNumbersFound") }}</dt>
          </div>
        </dl>
      </section>

      <section v-for="file in withFindings" :key="file.filename" class="mb-6 break-inside-avoid">
        <h3 dir="ltr" class="mb-2 text-start text-[14px] font-semibold break-all">
          {{ file.filename }}
        </h3>
        <table v-if="valueRows(file).length" class="w-full border-collapse text-start">
          <thead class="table-header-group">
            <tr class="bg-[#e0e0e0] text-start">
              <th class="h-8 px-3 text-start font-semibold">{{ t("report.type") }}</th>
              <th class="h-8 px-3 text-start font-semibold">{{ t("report.value") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in valueRows(file)" :key="i" class="border-b border-[#e0e0e0]">
              <td class="h-8 px-3">{{ t(`report.${row.type}`) }}</td>
              <td dir="ltr" class="h-8 px-3 text-start font-mono">{{ row.value }}</td>
            </tr>
          </tbody>
        </table>
        <ul v-if="file.other_piis.length" class="mt-2 flex flex-wrap gap-2">
          <li
            v-for="tag in file.other_piis"
            :key="tag"
            class="rounded-full bg-[#e0e0e0] px-2 text-[12px] leading-6"
          >
            {{ tag }}
          </li>
        </ul>
      </section>

      <footer class="mt-8 text-[#525252]">
        {{ t("report.filesWithoutFindings", { count: files.length - withFindings.length }) }}
      </footer>
    </article>
  </Teleport>
</template>
