// License home view — the license document renders through the upstream
// markdown renderer (HkMarkdownRenderer) with hikari icon buttons for the
// copy/print actions. The print-first typography (serif document, centered
// title, document rules) is kept via .license-doc scoping in HomeView.scss.
// The language switcher is the shared component (also used by FAQ/Compare).
import { computed, onUnmounted, ref } from "vue";
import { defineComponent } from "vue";
import { HkIconButton, HkMarkdownRenderer } from "@celestia-island/hikari";
import { useLangStore, useUI } from "@/composables/useLangStore";
import LanguageSwitcher from "@/components/LanguageSwitcher";

import enText from "../../../LICENSE.txt?raw";
import zhsText from "../../../i18n/zhs/LICENSE.txt?raw";
import zhtText from "../../../i18n/zht/LICENSE.txt?raw";
import jaText from "../../../i18n/ja/LICENSE.txt?raw";
import koText from "../../../i18n/ko/LICENSE.txt?raw";
import frText from "../../../i18n/fr/LICENSE.txt?raw";
import esText from "../../../i18n/es/LICENSE.txt?raw";
import ruText from "../../../i18n/ru/LICENSE.txt?raw";
import deText from "../../../i18n/de/LICENSE.txt?raw";
import ptText from "../../../i18n/pt/LICENSE.txt?raw";
import arText from "../../../i18n/ar/LICENSE.txt?raw";
import "./HomeView.scss";

interface LangEntry {
  code: string;
  label: string;
  text: string;
  rtl?: boolean;
}

const languages: LangEntry[] = [
  { code: "en", label: "English", text: enText },
  { code: "zhs", label: "简体中文", text: zhsText },
  { code: "zht", label: "繁體中文", text: zhtText },
  { code: "ja", label: "日本語", text: jaText },
  { code: "ko", label: "한국어", text: koText },
  { code: "fr", label: "Français", text: frText },
  { code: "es", label: "Español", text: esText },
  { code: "ru", label: "Русский", text: ruText },
  { code: "de", label: "Deutsch", text: deText },
  { code: "pt", label: "Português", text: ptText },
  { code: "ar", label: "العربية", text: arText, rtl: true },
];

export default defineComponent({
  name: "HomeView",
  setup() {
    const langStore = useLangStore();
    const { t } = useUI();

    const activeCode = ref(langStore.state.code);
    const activeLang = computed(() => languages.find((l) => l.code === activeCode.value)!);
    const copied = ref(false);
    let copiedTimer = 0;

    function selectLang(code: string) {
      activeCode.value = code;
      langStore.setLang(code);
    }

    async function copyText() {
      try {
        await navigator.clipboard.writeText(activeLang.value.text);
      } catch {
        // Fallback for older browsers
        const ta = document.createElement("textarea");
        ta.value = activeLang.value.text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      copied.value = true;
      if (copiedTimer) clearTimeout(copiedTimer);
      copiedTimer = window.setTimeout(() => (copied.value = false), 2000);
    }

    function printText() {
      window.print();
    }

    onUnmounted(() => {
      if (copiedTimer) clearTimeout(copiedTimer);
    });

    // Print-style indentation in the license sources is layout, not
    // markdown: 4+ leading spaces would parse as code blocks. Strip it so
    // every line renders as headings / rules / prose.
    const licenseText = computed(() =>
      activeLang.value.text
        .split("\n")
        .map((line) => line.replace(/^\s+/, ""))
        .join("\n")
    );

    return () => (
      <div class="license-page">
        <div class="license-meta no-print">
          <span class="license-meta__version">Version 1.0</span>
          <div class="license-meta__actions">
            <HkIconButton size={28} variant="ghost" aria-label={copied.value ? t('copied') : t('copy')} {...{ title: copied.value ? t('copied') : t('copy') }} onClick={copyText}>
              {copied.value ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
              )}
            </HkIconButton>

            <HkIconButton size={28} variant="ghost" aria-label={t('print')} {...{ title: t('print') }} onClick={printText}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="6 9 6 2 18 2 18 9"/>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                <rect x="6" y="14" width="12" height="8"/>
              </svg>
            </HkIconButton>

            <LanguageSwitcher languages={languages} modelValue={activeCode.value} onUpdate:modelValue={selectLang} />
          </div>
        </div>

        {activeLang.value.code !== "en" ? (
          <p class="license-notice no-print" role="note">
            {t("translationNotice")}
          </p>
        ) : null}

        <div class="license-center print-area">
          <div
            class={`license-doc${activeLang.value.rtl ? " license-doc--rtl" : ""}`}
            dir={activeLang.value.rtl ? "rtl" : "ltr"}
            lang={activeLang.value.code}
          >
            <HkMarkdownRenderer content={licenseText.value} />
          </div>
        </div>
      </div>
    )
  },
})
