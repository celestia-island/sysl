// Comparison view (converted from CompareView.vue → TSX + CompareView.scss).
import { computed, nextTick, ref, watch } from "vue";
import { defineComponent } from "vue";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { renderMarkdown } from "@/composables/useMarkdown";
import { useLangStore } from "@/composables/useLangStore";
import { useTableWheelPan } from "@/composables/useTableWheelPan";

import en from "../../../COMPARISON.md?raw";
import zhs from "../../../i18n/zhs/COMPARISON.md?raw";
import zht from "../../../i18n/zht/COMPARISON.md?raw";
import ja from "../../../i18n/ja/COMPARISON.md?raw";
import ko from "../../../i18n/ko/COMPARISON.md?raw";
import fr from "../../../i18n/fr/COMPARISON.md?raw";
import es from "../../../i18n/es/COMPARISON.md?raw";
import ru from "../../../i18n/ru/COMPARISON.md?raw";
import de from "../../../i18n/de/COMPARISON.md?raw";
import pt from "../../../i18n/pt/COMPARISON.md?raw";
import ar from "../../../i18n/ar/COMPARISON.md?raw";
import "./CompareView.scss";

interface CompareLang {
  code: string;
  label: string;
  md: string;
  rtl?: boolean;
}

const langs: CompareLang[] = [
  { code: "en", label: "English", md: en },
  { code: "zhs", label: "简体中文", md: zhs },
  { code: "zht", label: "繁體中文", md: zht },
  { code: "ja", label: "日本語", md: ja },
  { code: "ko", label: "한국어", md: ko },
  { code: "fr", label: "Français", md: fr },
  { code: "es", label: "Español", md: es },
  { code: "ru", label: "Русский", md: ru },
  { code: "de", label: "Deutsch", md: de },
  { code: "pt", label: "Português", md: pt },
  { code: "ar", label: "العربية", md: ar, rtl: true },
];

export default defineComponent({
  name: "CompareView",
  setup() {
    const active = ref(useLangStore().state.code);
    const activeLang = computed(() => langs.find((l) => l.code === active.value)!);
    const proseEl = ref<HTMLElement | null>(null);
    // Wheel over an overflowing table pans it sideways (delegated on the
    // prose container, which persists across language switches).
    useTableWheelPan(() => proseEl.value);

    // Render markdown; each real <table> is then wrapped in a scroll
    // container at the DOM level (wrapTables below). String-level wrapping
    // cannot distinguish tables from raw inline HTML — a bare "<table>" in
    // prose passes through marked unescaped and the regex emitted
    // unbalanced markup for it — while DOM wrapping is always balanced.
    const html = computed(() => renderMarkdown(activeLang.value.md));

    // The wrapper carries tabindex="0" so keyboard users can pan it with
    // arrow keys (WebAIM scrollable-region pattern); the styles keep the
    // focus visible. Raw inline HTML: an open <table> in prose parses into
    // a real table element and is wrapped exactly like markdown tables; a
    // stray "</table>" with no matching open element is dropped by the HTML
    // parser (never becomes a node), so the DOM cannot end up mis-nested.
    function wrapTables() {
      const host = proseEl.value;
      if (!host) return;
      host.querySelectorAll("table").forEach((table) => {
        if (table.closest(".table-scroll")) return;
        const wrap = document.createElement("div");
        wrap.className = "table-scroll";
        wrap.tabIndex = 0;
        table.replaceWith(wrap);
        wrap.appendChild(table);
      });
    }

    // The content reaches the DOM via innerHTML, so the wrapping has to
    // run after each patch that carries it — including the first mount.
    // nextTick here is load-bearing, not cosmetic: a pre-flush callback
    // would run before the patch exists (proseEl still null on the first
    // mount) and every wrap it made would be discarded by the wholesale
    // innerHTML rewrite — mutation-verified (removing it breaks all wraps).
    watch(html, () => nextTick(wrapTables), { immediate: true });

    return () => (
      <>
        <div class="compare-topbar no-print">
          <LanguageSwitcher languages={langs} modelValue={active.value} onUpdate:modelValue={(v: string) => (active.value = v)} />
        </div>
        <div class="compare-center">
          <div
            ref={(el) => {
              proseEl.value = el as HTMLElement | null;
            }}
            class="prose compare-prose"
            role="article"
            dir={activeLang.value.rtl ? "rtl" : "ltr"}
            lang={activeLang.value.code}
            innerHTML={html.value}
          ></div>
        </div>
      </>
    )
  },
})
