<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useStepper } from "./composables/useStepper";
import { useScan } from "./composables/useScan";
import Stepper from "./components/Stepper.vue";
import ConfigureScan from "./components/configure-scan/ConfigureScan.vue";
import ScanProgress from "./components/scan-progress/ScanProgress.vue";
import ScanResults from "./components/scan-results/ScanResults.vue";
import ErrorState from "./components/error-state/ErrorState.vue";
import Sidebar from "./components/sidebar/Sidebar.vue";
import GuideView from "./components/guide/GuideView.vue";
import AboutDialog from "./components/about/AboutDialog.vue";

const { t } = useI18n();
const stepLabels = computed(() => [
  { label: t("app.steps.configure") },
  { label: t("app.steps.scan") },
  { label: t("app.steps.results") },
]);
const stepper = useStepper([{ label: "" }, { label: "" }, { label: "" }]);
const { currentIndex } = stepper;
const {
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
} = useScan();

const view = ref<"scan" | "guide">("scan");
const aboutOpen = ref(false);

function selectView(target: "scan" | "guide" | "about") {
  if (target === "about") {
    aboutOpen.value = true;
    return;
  }
  view.value = target;
}

async function startScan(paths: string[]) {
  stepper.goTo(1);
  await scan(paths);
  // `idle` means the user reset mid-scan; `cancelled` is already on the results step.
  if (status.value !== "completed") return;
  stepper.goTo(2);
  stepper.complete(2);
}

function rescan() {
  reset();
  stepper.clearCompleted();
  stepper.goTo(0);
}

function handleCancelScan() {
  cancelScan();
  stepper.goTo(2);
}

function handleStepSelect(index: number) {
  if (index === 0) rescan();
}
</script>

<template>
  <div class="flex h-screen w-screen overflow-hidden bg-neutral-bg font-sans text-text-primary">
    <Sidebar :active="view" @select="selectView" />

    <main class="min-w-0 flex-1 overflow-y-auto">
      <GuideView v-if="view === 'guide'" @close="view = 'scan'" />

      <div v-else class="p-8">
        <Stepper
          class="mb-6 w-full max-w-[1440px]"
          :steps="stepLabels"
          :state-of="stepper.stateOf"
          :current-index="currentIndex"
          @select="handleStepSelect"
        />

        <ConfigureScan v-if="status === 'idle'" @start-scan="startScan" />
        <ScanProgress
          v-else-if="status === 'scanning'"
          :path-status="pathStatus"
          :files-processed="filesProcessed"
          :duration-ms="durationMs"
          @cancel="handleCancelScan"
        />
        <ErrorState v-else-if="allFailed" :detail="Object.values(pathErrors)[0]" @retry="rescan" />
        <ScanResults
          v-else
          :results="results"
          :path-errors="pathErrors"
          :status="status"
          :files-processed="filesProcessed"
          :duration-ms="durationMs"
          :meta="scanMeta"
          @rescan="rescan"
        />
      </div>
    </main>

    <AboutDialog v-if="aboutOpen" @close="aboutOpen = false" />
  </div>
</template>
