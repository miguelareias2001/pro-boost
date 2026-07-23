/**
 * HTML-escape a string before it enters the rendered document.
 *
 * Every piece of text the renderer interpolates — summaries, bullets, company names, the
 * candidate's own contact details — originates either from an LLM or from user-editable
 * localStorage, and the finished resume is displayed in an iframe srcDoc that executes
 * scripts. This function is the primary XSS boundary; the `sanitize-html` pass downstream is
 * the second layer, not the first.
 *
 * `&` must be replaced first, otherwise it would re-escape the ampersands introduced by the
 * later replacements and turn `<` into `&amp;lt;`.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}
