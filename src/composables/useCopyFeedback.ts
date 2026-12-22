import { ref } from "vue";

// Copies text to the clipboard and exposes which key was copied last, so the
// matching button can show a checkmark until `ms` has passed.
export function useCopyFeedback(ms = 1500) {
  const copiedKey = ref<string | null>(null);

  async function copy(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    copiedKey.value = key;
    setTimeout(() => {
      if (copiedKey.value === key) copiedKey.value = null;
    }, ms);
  }

  return { copiedKey, copy };
}
