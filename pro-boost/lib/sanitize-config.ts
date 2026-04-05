import sanitizeHtml from "sanitize-html"

/**
 * Shared HTML sanitization configuration for AI-generated content.
 * Used by both the API route and regression tests to prevent config drift.
 *
 * Blocks all XSS vectors: event handlers, javascript: URIs, SVG payloads,
 * iframes, data: URIs, and script tags via strict allowlist approach.
 */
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
  ],
  allowedAttributes: {
    "*": ["class", "id", "style"],
    "a": ["href", "target", "rel"],
    "img": ["src", "alt", "width", "height"],
    "meta": ["charset", "name", "content"],
    "html": ["lang"],
  },
  transformTags: {
    "a": sanitizeHtml.simpleTransform("a", {
      target: "_blank",
      rel: "noopener noreferrer",
    }),
  },
  allowedSchemes: ["http", "https", "mailto"],
  disallowedTagsMode: "recursiveEscape",
}
