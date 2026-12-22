<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: "primary" | "secondary" | "outline";
    size?: "small" | "medium" | "large" | "xlarge";
    disabled?: boolean;
  }>(),
  { variant: "primary", size: "large", disabled: false },
);
</script>

<template>
  <button
    :disabled="disabled"
    class="relative flex items-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus whitespace-nowrap outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-40"
    :class="[
      size === 'small'
        ? ['gap-1', 'px-2.5 py-1 text-[12px] leading-[16px]']
        : [
            'ps-4',
            $slots.icon ? 'pe-16' : 'pe-4',
            'text-[14px] leading-[18px] tracking-[0.16px]',
            size === 'medium' ? 'py-[11px]' : size === 'xlarge' ? 'h-16 items-start pt-[15px]' : 'py-[15px]',
          ],
      variant === 'primary'
        ? 'bg-action-primary text-text-inverse hover:bg-action-primary-hover active:bg-action-primary-hover'
        : variant === 'secondary'
          ? 'bg-[#393939] text-white hover:bg-[#4c4c4c] active:bg-[#6f6f6f]'
          : 'border border-action-primary text-action-primary hover:bg-text-primary/8 active:bg-text-primary/12',
    ]"
  >
    <slot v-if="$slots.icon && size === 'small'" name="icon" />
    <slot />
    <span v-if="$slots.icon && size !== 'small'" class="absolute top-1/2 end-4 -translate-y-1/2">
      <slot name="icon" />
    </span>
  </button>
</template>
