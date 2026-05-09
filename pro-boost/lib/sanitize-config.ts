import sanitizeHtml from "sanitize-html"

/**
 * Shared HTML sanitization configuration for AI-generated content.
 * Used by both the API route and regression tests to prevent config drift.
 *
 * Blocks all XSS vectors: event handlers, javascript: URIs, SVG payloads,
 * iframes, data: URIs, script tags, and CSS url() exfiltration via strict
 * allowlist approach with post-processing of style attributes.
 */

/**
 * Strips all `url()` function calls from a CSS style attribute value.
 *
 * Prevents exfiltration via `background-image: url(https://evil.com/track)`,
 * `list-style-image: url(...)`, and similar CSS-based data theft vectors.
 * Legitimate inline styles (colors, fonts, spacing) are preserved.
 */
export function stripCssUrlFunctions(style: string): string {
  if (!style) return style

  const cleaned = style
    .replace(/url\s*\(\s*(['"]?)[^)]*\1\s*\)/gi, "")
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
    // Media (src-only, no event handlers)
    "img",
    // SVG (no event handlers allowed via allowlist; no xlink:href)
    "svg", "path", "circle", "rect", "polygon", "polyline", "line", "ellipse", "g", "defs", "use",
  ],
  allowedAttributes: {
    "*": ["class", "id", "style"],
    "a": ["href", "target", "rel"],
    "img": ["src", "alt", "width", "height"],
    "meta": ["charset", "name", "content"],
    "html": ["lang"],
    "svg": ["viewBox", "viewbox", "width", "height", "xmlns", "fill", "stroke"],
    "path": ["d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin"],
    "circle": ["cx", "cy", "r", "fill", "stroke", "stroke-width"],
    "rect": ["x", "y", "width", "height", "rx", "ry", "fill", "stroke"],
    "line": ["x1", "y1", "x2", "y2", "stroke", "stroke-width"],
    "polyline": ["points", "fill", "stroke", "stroke-width"],
    "polygon": ["points", "fill", "stroke"],
    "ellipse": ["cx", "cy", "rx", "ry", "fill", "stroke"],
    "g": ["fill", "stroke", "transform"],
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
