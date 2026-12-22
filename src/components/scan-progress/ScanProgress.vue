<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { PathStatus } from "../../composables/useScan";
import { formatDuration } from "../../lib/report";
import List from "../list/List.vue";
import ListItem from "../list/ListItem.vue";
import Icon from "../icon/Icon.vue";
import Spinner from "../spinner/Spinner.vue";
import Button from "../button/Button.vue";

const props = defineProps<{
  pathStatus: Record<string, PathStatus>;
  filesProcessed: number;
  durationMs: number;
}>();
const emit = defineEmits<{ cancel: [] }>();

const { t, n } = useI18n();
const paths = computed(() => Object.keys(props.pathStatus));
</script>

<template>
  <section class="w-full">
    <div class="mb-6 flex items-center justify-between">
      <h2 class="text-[28px] font-semibold text-text-primary">{{ t("scanProgress.title") }}</h2>
      <div class="flex items-center gap-4">
        <p class="text-[14px] leading-[18px] tracking-[0.16px] text-text-secondary tabular-nums">
          {{ t("scanProgress.filesProcessed", { count: n(filesProcessed) }, filesProcessed) }} ·
          {{ t("scanProgress.elapsed", { time: formatDuration(durationMs) }) }}
        </p>
        <Button variant="secondary" size="medium" @click="emit('cancel')">{{
          t("scanProgress.cancelScan")
        }}</Button>
      </div>
    </div>

    <List :title="t('scanProgress.pathsTitle')">
      <ListItem v-for="path in paths" :key="path">
        <template #icon><Icon name="folder" /></template>
        <span dir="ltr" class="break-all">{{ path }}</span>
        <template #actions>
          <Spinner v-if="pathStatus[path] === 'pending'" />
          <Icon v-else-if="pathStatus[path] === 'error'" name="subtract-alt" class="text-error" />
          <Icon v-else name="checkmark-outline" class="text-success" />
        </template>
      </ListItem>
    </List>
  </section>
</template>
