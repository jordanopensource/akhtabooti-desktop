<script lang="ts">
// Only one overflow menu is open at a time (Carbon behaviour).
let closeCurrent: (() => void) | null = null;
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId } from "vue";
import { useI18n } from "vue-i18n";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useCopyFeedback } from "../../composables/useCopyFeedback";
import Icon from "../icon/Icon.vue";

const props = defineProps<{ path: string }>();

const { t } = useI18n();
const { copiedKey, copy } = useCopyFeedback();
const menuId = useId();

const open = ref(false);
const flipped = ref(false);
const menuStyle = ref<Record<string, string>>({});
const trigger = ref<HTMLButtonElement>();
const menu = ref<HTMLElement>();
const revealFailed = ref(false);
const announcement = ref("");

const MENU_HEIGHT = 80; // two 40px items
const GAP = 4;

const fileName = computed(() => props.path.split(/[\\/]/).pop() || props.path);
const copied = computed(() => copiedKey.value === props.path);

// Inset 2px focus ring, as in Carbon menus. `outline-0` (not `outline-none`)
// so the focus-visible variant can still draw a solid outline.
const FOCUS_RING =
  "outline-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action-primary";

// The table scrolls horizontally, which would clip an absolutely positioned menu,
// so the panel is teleported to <body> and placed from the trigger's rect.
function place() {
  const r = trigger.value!.getBoundingClientRect();
  const roomBelow = window.innerHeight - r.bottom;
  flipped.value = roomBelow < MENU_HEIGHT + GAP + 8 && r.top > MENU_HEIGHT + GAP + 8;
  const style: Record<string, string> =
    document.documentElement.dir === "rtl"
      ? { left: `${r.left}px` }
      : { right: `${window.innerWidth - r.right}px` };
  if (flipped.value) style.bottom = `${window.innerHeight - r.top + GAP}px`;
  else style.top = `${r.bottom + GAP}px`;
  menuStyle.value = style;
}

function menuItems() {
  return Array.from(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
}

function onOutsidePointerDown(e: PointerEvent) {
  const target = e.target as Node;
  if (trigger.value?.contains(target) || menu.value?.contains(target)) return;
  close(false);
}
const onDismiss = () => close(false);

async function openMenu(focus: "first" | "last") {
  closeCurrent?.();
  place();
  open.value = true;
  closeCurrent = onDismiss;
  document.addEventListener("pointerdown", onOutsidePointerDown);
  window.addEventListener("scroll", onDismiss, true);
  window.addEventListener("resize", onDismiss);
  await nextTick();
  const items = menuItems();
  // preventScroll: a scroll event would immediately dismiss the menu.
  items[focus === "first" ? 0 : items.length - 1]?.focus({ preventScroll: true });
}

function close(restoreFocus: boolean) {
  if (!open.value) return;
  open.value = false;
  document.removeEventListener("pointerdown", onOutsidePointerDown);
  window.removeEventListener("scroll", onDismiss, true);
  window.removeEventListener("resize", onDismiss);
  if (closeCurrent === onDismiss) closeCurrent = null;
  if (restoreFocus) trigger.value?.focus({ preventScroll: true });
}

onBeforeUnmount(() => close(false));

function onTriggerKeydown(e: KeyboardEvent) {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (open.value) close(false);
    void openMenu(e.key === "ArrowDown" ? "first" : "last");
  }
}

function onMenuKeydown(e: KeyboardEvent) {
  const items = menuItems();
  const i = items.indexOf(document.activeElement as HTMLElement);
  const focusAt = (n: number) => items[(n + items.length) % items.length]?.focus({ preventScroll: true });
  switch (e.key) {
    case "ArrowDown":
      e.preventDefault();
      focusAt(i + 1);
      break;
    case "ArrowUp":
      e.preventDefault();
      focusAt(i - 1);
      break;
    case "Home":
      e.preventDefault();
      focusAt(0);
      break;
    case "End":
      e.preventDefault();
      focusAt(items.length - 1);
      break;
    case "Escape":
      e.preventDefault();
      close(true);
      break;
    case "Tab":
      close(false); // let focus move on naturally
      break;
  }
}

function announce(message: string) {
  announcement.value = message;
  setTimeout(() => (announcement.value = ""), 1500);
}

async function copyPath() {
  await copy(props.path, props.path);
  announce(t("pathActions.copiedAnnouncement"));
  close(true);
}

// Only ever reveals the file in the system file manager; never opens/executes it.
async function showInFolder() {
  try {
    await revealItemInDir(props.path);
    close(true);
  } catch {
    revealFailed.value = true;
    announce(t("pathActions.revealFailed"));
    setTimeout(() => (revealFailed.value = false), 2000);
  }
}
</script>

<template>
  <span class="flex items-center justify-center">
    <button
      ref="trigger"
      type="button"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      :aria-label="t('pathActions.menuLabel', { name: fileName })"
      :class="[
        'flex h-8 w-8 items-center justify-center transition-colors duration-100',
        FOCUS_RING,
        open
          ? 'bg-text-primary/12 text-text-primary'
          : copied
            ? 'text-success hover:bg-text-primary/8'
            : 'text-text-secondary hover:bg-text-primary/8 hover:text-text-primary group-hover:text-text-primary',
      ]"
      @click.stop="open ? close(true) : openMenu('first')"
      @keydown="onTriggerKeydown"
    >
      <Transition
        mode="out-in"
        enter-active-class="transition duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
        leave-active-class="transition duration-75 ease-out motion-reduce:transition-none"
        enter-from-class="scale-90 opacity-0"
        leave-to-class="scale-90 opacity-0"
      >
        <Icon v-if="copied" key="done" name="checkmark-outline" />
        <svg
          v-else
          key="dots"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <circle cx="8" cy="3" r="1.5" />
          <circle cx="8" cy="8" r="1.5" />
          <circle cx="8" cy="13" r="1.5" />
        </svg>
      </Transition>
    </button>
    <span role="status" class="sr-only">{{ announcement }}</span>

    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-[110ms] ease-[cubic-bezier(0,0,0.38,0.9)] motion-reduce:transition-none"
        leave-active-class="transition-opacity duration-[70ms] ease-[cubic-bezier(0.2,0,1,0.9)] motion-reduce:transition-none"
        :enter-from-class="flipped ? 'translate-y-1 opacity-0' : '-translate-y-1 opacity-0'"
        leave-to-class="opacity-0"
      >
        <div
          v-if="open"
          :id="menuId"
          ref="menu"
          role="menu"
          :aria-label="t('pathActions.menuLabel', { name: fileName })"
          class="fixed z-40 min-w-[176px] bg-surface shadow-[0_2px_6px_rgba(0,0,0,0.3)]"
          :style="menuStyle"
          @keydown="onMenuKeydown"
          @click.stop
        >
          <button
            type="button"
            role="menuitem"
            tabindex="-1"
            :class="[
              'flex h-10 w-full items-center gap-3 px-4 text-start text-[14px] leading-[18px] tracking-[0.16px] text-text-primary hover:bg-text-primary/8',
              FOCUS_RING,
            ]"
            @click="copyPath"
          >
            <Icon name="copy" class="shrink-0 text-text-secondary" />
            {{ t("pathActions.copyPath") }}
          </button>
          <button
            type="button"
            role="menuitem"
            tabindex="-1"
            :class="[
              'flex h-10 w-full items-center gap-3 px-4 text-start text-[14px] leading-[18px] tracking-[0.16px] hover:bg-text-primary/8',
              revealFailed ? 'text-error' : 'text-text-primary',
              FOCUS_RING,
            ]"
            @click="showInFolder"
          >
            <Icon
              :name="revealFailed ? 'subtract-alt' : 'folder'"
              :class="['shrink-0', revealFailed ? 'text-error' : 'text-text-secondary']"
            />
            {{ revealFailed ? t("pathActions.revealFailed") : t("pathActions.showInFolder") }}
          </button>
        </div>
      </Transition>
    </Teleport>
  </span>
</template>
