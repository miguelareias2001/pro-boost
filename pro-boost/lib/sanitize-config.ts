import sanitizeHtml from "sanitize-html"

/**
 * Shared HTML sanitization configuration for AI-generated content.
 * Used by both the API route and regression tests to prevent config drift.
 *
 * Blocks all XSS vectors: event handlers, javascript: URIs, SVG payloads,
 * iframes, data: URIs, script tags, and CSS url() exfiltration via strict
 * allowlist approach with post-processing of style attributes.
 *
 * SVG and IMG are not on the allowlist. The deterministic renderer emits neither (the
 * profile photo was removed for the ATS floor), so allowing them only kept live XSS
 * surface open — SVG because sanitize-html admits `<svg onload=...>` through a tag
 * allowlist, IMG because a data: scheme exception existed solely for the photo. With
 * nothing legitimate to admit, the tags are dropped entirely.
 */

/**
 * Strips all `url()` function calls from a CSS style attribute value.
 *
 * Prevents exfiltration via `background-image: url(https://evil.com/track)`,
 * `list-style-image: url(...)`, and similar CSS-based data theft vectors.
 * Legitimate inline styles (colors, fonts, spacing) are preserved.
 */
function stripCssUrlFunctions(style: string): string {
  if (!style) return style

  const cleaned = style
    // 1. Strip CSS comments — they can split tokens to evade the url() regex
    //    (e.g. `url/**/(/**/https://evil/track)`).
    .replace(/\/\*[\s\S]*?\*\//g, "")
    // 2. Decode CSS unicode escapes so `url\28https://evil\29` normalizes to `url(https://evil)`.
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex) => {
      const cp = parseInt(hex, 16)
      return cp > 0 ? String.fromCodePoint(cp) : ""
    })
    // 3. Decode remaining backslash escapes: `\(` → `(`, `\)` → `)`.
    .replace(/\\(.)/g, "$1")
    // 4. Neutralize url(...) (exfiltration) and legacy IE expression() (RCE) after normalization.
    .replace(/url\s*\(\s*(['"]?)[^)]*\1\s*\)/gi, "")
    .replace(/expression\s*\(\s*[^)]*\)/gi, "")
    .replace(/\s*;\s*;/g, ";")
    .replace(/^\s*;\s*/, "")
    .replace(/\s*;\s*$/, "")
    .trim()

  return cleaned || ""
}

export const SANITIZE_CONFIG: sanitizeHtml.IOptions = {
  allowedTags: [
    // Document structure
    "html", "head", "body", "meta", "title",
    // Semantic HTML5 (prompt instructs "Use semantic HTML where appropriate")
    "header", "footer", "main", "section", "article", "nav", "aside",
    // Headings
    "h1", "h2", "h3", "h4", "h5", "h6",
    // Block text
    "p", "br", "hr", "blockquote", "pre",
    // Lists
    "ul", "ol", "li",
    // Inline formatting
    "strong", "em", "b", "i", "u", "small", "sub", "sup", "mark", "del",
    // Links and containers
    "a", "span", "div",
    // Tables
    "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption",
  ],
  allowedAttributes: {
    "*": ["class", "id", "style"],
    "a": ["href", "target", "rel"],
    "meta": ["charset", "name", "content"],
    "html": ["lang"],
  },
  transformTags: {
    "*": (tagName: string, attribs: sanitizeHtml.Attributes) => {
      if (attribs.style) {
        attribs.style = stripCssUrlFunctions(attribs.style)
      }
      return { tagName, attribs }
    },
    "a": sanitizeHtml.simpleTransform("a", {
      target: "_blank",
      rel: "noopener noreferrer",
    }),
  },
  allowedSchemes: ["http", "https", "mailto"],
  disallowedTagsMode: "recursiveEscape",
}
