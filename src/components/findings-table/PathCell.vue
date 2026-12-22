<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{ path: string; expanded: boolean }>();
defineEmits<{ (e: "toggle"): void }>();

const { t } = useI18n();

const parts = computed(() => {
  const i = Math.max(props.path.lastIndexOf("/"), props.path.lastIndexOf("\\"));
  return i < 0
    ? { name: props.path, dir: "" }
    : { name: props.path.slice(i + 1), dir: props.path.slice(0, i) };
});
</script>

<template>
  <div class="flex min-w-0 items-center gap-3 py-2 pr-2 pl-1">
    <slot name="icon" />
    <button
      type="button"
      dir="ltr"
      class="min-w-0 flex-1 rounded text-left outline-none"
      :title="path"
      :aria-expanded="expanded"
      :aria-label="expanded ? t('pathCell.hideFullPath') : t('pathCell.showFullPath')"
      @click="$emit('toggle')"
    >
      <span
        v-if="expanded"
        class="block font-mono text-[13px] leading-[18px] tracking-[0.16px] break-all text-text-primary select-text"
      >
        {{ path }}
      </span>
      <template v-else>
        <span class="block truncate text-[14px] leading-[18px] tracking-[0.16px] text-text-primary">
          {{ parts.name }}
        </span>
        <!-- direction:rtl on the clipping box makes the ellipsis fall at the start of the
             folder; the inner <bdi dir="ltr"> keeps the path itself reading left-to-right. -->
        <span
          v-if="parts.dir"
          class="mt-1 block truncate text-left text-[12px] leading-4 tracking-[0.32px] text-text-helper [direction:rtl]"
        >
          <bdi dir="ltr">{{ parts.dir }}</bdi>
        </span>
      </template>
    </button>
  </div>
</template>
