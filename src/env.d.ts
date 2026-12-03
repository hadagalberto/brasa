declare namespace App {
  interface Locals {
    /**
     * Locales this page has NO translation for, mapped to where the locale
     * switcher should send readers instead (usually that locale's section
     * index). SEO omits their hreflang links. Set by pages whose content can
     * exist in one locale only: blog posts and docs pages.
     */
    missingTranslations?: Partial<Record<import('./i18n').Locale, string>>;
  }
}
