import { describe, it } from "node:test"
import assert from "node:assert/strict"
import sanitizeHtml from "sanitize-html"
import { SANITIZE_CONFIG } from "../lib/sanitize-config"

function sanitize(content: string): string {
  return sanitizeHtml(content, SANITIZE_CONFIG)
}

describe("XSS Regression Tests", () => {
  it("strips onerror event handler from img tag", () => {
    const result = sanitize('<img src=x onerror="alert(1)">')
    assert.ok(!result.includes("onerror"), `onerror should be stripped, got: ${result}`)
    assert.ok(!result.includes("alert"), `alert should be stripped, got: ${result}`)
  })

  it("drops SVG entirely (event handlers cannot be allowlisted away)", () => {
    // The deterministic renderer emits no SVG, so it is off the allowlist. sanitize-html
    // clears tags by NAME but not by attribute, so an allowed <svg> would carry onload/
    // onbegin through — dropping the tag is the only safe option.
    const result = sanitize('<svg onload="alert(1)"><circle r="50"/></svg>')
    assert.ok(!result.includes("onload"), `onload should be stripped, got: ${result}`)
    assert.ok(!result.includes("<svg"), `svg tag should be dropped, got: ${result}`)
    assert.ok(!result.includes("<circle"), `circle element should be dropped, got: ${result}`)
  })

  it("neutralizes javascript: URI in href", () => {
    const result = sanitize('<a href="javascript:alert(1)">click</a>')
    assert.ok(!result.includes("javascript:"), `javascript: scheme should be blocked, got: ${result}`)
  })

  it("strips iframe entirely", () => {
    const result = sanitize('<iframe src="https://evil.com"></iframe>')
    assert.ok(!result.includes("<iframe"), `iframe should be stripped, got: ${result}`)
    assert.ok(!result.includes("evil.com"), `iframe src should be stripped, got: ${result}`)
  })

  it("neutralizes data: URI scheme", () => {
    const result = sanitize('<a href="data:text/html,<script>alert(1)</script>">click</a>')
    assert.ok(!result.includes("data:"), `data: scheme should be blocked, got: ${result}`)
  })

  it("escapes img tags entirely (img left the allowlist with the photo feature)", () => {
    const result = sanitize('<img src="data:image/png;base64,iVBORw0KGgo=" alt="photo">')
    assert.ok(!result.includes("<img"), `img should not survive as a tag, got: ${result}`)
    assert.ok(!result.includes("data:image/png"), `img src should be dropped, got: ${result}`)
  })

  it("strips script tag and its content", () => {
    const result = sanitize('<script>alert("xss")</script><p>Hello</p>')
    assert.ok(!result.includes("<script"), `script tag should be stripped, got: ${result}`)
    assert.ok(!result.includes("</script"), `script closing tag should be stripped, got: ${result}`)
    assert.ok(result.includes("<p>Hello</p>"), `safe content should be preserved, got: ${result}`)
  })

  it("preserves valid resume HTML structure", () => {
    const validResume = `
      <html lang="en">
      <head><meta charset="UTF-8"><title>Resume - Modern Style</title></head>
      <body>
        <h1 style="color:#111827">John Doe</h1>
        <p class="summary">Experienced developer</p>
        <div id="experience">
          <h2>Work Experience</h2>
          <ul>
            <li><strong>Company A</strong> - Developer</li>
            <li><em>Company B</em> - Senior Dev</li>
          </ul>
        </div>
        <table>
          <thead><tr><th>Skill</th><th>Level</th></tr></thead>
          <tbody><tr><td>React</td><td>Expert</td></tr></tbody>
        </table>
        <a href="https://linkedin.com/in/johndoe">LinkedIn</a>
        <img src="https://example.com/photo.jpg" alt="Photo" width="100" height="100" />
        <hr />
        <br />
      </body>
      </html>
    `
    const result = sanitize(validResume)
    // All safe tags preserved
    assert.ok(result.includes("<h1"), `h1 should be preserved, got: ${result}`)
    assert.ok(result.includes("<p"), `p should be preserved, got: ${result}`)
    assert.ok(result.includes("<strong>"), `strong should be preserved, got: ${result}`)
    assert.ok(result.includes("<em>"), `em should be preserved, got: ${result}`)
    assert.ok(result.includes("<ul>"), `ul should be preserved, got: ${result}`)
    assert.ok(result.includes("<table>"), `table should be preserved, got: ${result}`)
    assert.ok(result.includes("<a "), `a should be preserved, got: ${result}`)
    assert.ok(result.includes('href="https://linkedin.com'), `safe href should be preserved, got: ${result}`)
    assert.ok(!result.includes("<img"), `img should be escaped (not allowlisted), got: ${result}`)
    assert.ok(result.includes("<hr"), `hr should be preserved, got: ${result}`)
    assert.ok(result.includes("<br"), `br should be preserved, got: ${result}`)
    // style attribute preserved
    assert.ok(result.includes('style="color:#111827"'), `style attribute should be preserved, got: ${result}`)
  })

  it("adds noopener noreferrer to links", () => {
    const result = sanitize('<a href="https://example.com">link</a>')
    assert.ok(result.includes('rel="noopener noreferrer"'), `rel should be added, got: ${result}`)
    assert.ok(result.includes('target="_blank"'), `target _blank should be added, got: ${result}`)
  })

  it("strips style tag but preserves inline styles", () => {
    const result = sanitize('<style>body{color:red}</style><p style="color:#333">text</p>')
    assert.ok(!result.includes("<style>"), `style tag should be stripped, got: ${result}`)
    assert.ok(result.includes('style="color:#333"'), `inline style should be preserved, got: ${result}`)
  })

  it("handles mutation XSS (self-closing without space)", () => {
    const result = sanitize('<img/src=x onerror="alert(1)">')
    assert.ok(!result.includes("onerror"), `onerror should be stripped, got: ${result}`)
  })

  it("strips meta http-equiv attribute (preventing redirects)", () => {
    const result = sanitize('<meta http-equiv="refresh" content="0;url=https://evil.com">')
    assert.ok(!result.includes("http-equiv"), `http-equiv should be stripped, got: ${result}`)
    // Note: content attribute survives because it's allowed for meta tags (needed for charset, name, etc.)
    // Without http-equiv, the content attribute is inert — no redirect is possible
  })

  it("handles nested comment payload in href", () => {
    const result = sanitize('<a href="java<!-- -->script:alert(1)">click</a>')
    assert.ok(!result.includes("javascript:"), `comment-obfuscated javascript: should be blocked, got: ${result}`)
  })

  it("handles base64-encoded data URI", () => {
    const result = sanitize('<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">click</a>')
    assert.ok(!result.includes("data:"), `base64 data: URI should be blocked, got: ${result}`)
  })

  it("preserves semantic HTML5 elements", () => {
    const result = sanitize('<section class="experience"><header><h2>Work</h2></header><main><article><p>Content</p></article></main><footer>End</footer><nav><a href="/">Home</a></nav><aside>Note</aside></section>')
    assert.ok(result.includes("<section"), `section should be preserved, got: ${result}`)
    assert.ok(result.includes("<header"), `header should be preserved, got: ${result}`)
    assert.ok(result.includes("<main"), `main should be preserved, got: ${result}`)
    assert.ok(result.includes("<article"), `article should be preserved, got: ${result}`)
    assert.ok(result.includes("<footer"), `footer should be preserved, got: ${result}`)
    assert.ok(result.includes("<nav"), `nav should be preserved, got: ${result}`)
    assert.ok(result.includes("<aside"), `aside should be preserved, got: ${result}`)
  })

  // --- CSS injection vectors ---

  it("strips url() with javascript: scheme in style attribute", () => {
    const result = sanitize('<div style="background:url(\'javascript:alert(1)\')">test</div>')
    assert.ok(!result.includes("url("), `url() should be stripped from style, got: ${result}`)
    assert.ok(!result.includes("javascript:"), `javascript: should be stripped, got: ${result}`)
  })

  it("strips url() with https: scheme in style attribute (exfiltration)", () => {
    const result = sanitize('<div style="background:url(\'https://evil.com/exfil\')">test</div>')
    assert.ok(!result.includes("url("), `url() should be stripped from style, got: ${result}`)
    assert.ok(!result.includes("evil.com"), `external domain should be stripped, got: ${result}`)
  })

  it("strips url() with data: scheme in style attribute", () => {
    const result = sanitize('<div style="background:url(\'data:image/svg+xml,<svg></svg>\')">test</div>')
    assert.ok(!result.includes("url("), `url() should be stripped from style, got: ${result}`)
    assert.ok(!result.includes("data:"), `data: should be stripped, got: ${result}`)
  })

  it("strips behavior:url() CSS property (IE HTC injection)", () => {
    const result = sanitize('<div style="behavior:url(evil.htc)">test</div>')
    assert.ok(!result.includes("url("), `url() should be stripped, got: ${result}`)
    // behavior: property name may survive but is inert without url() — the url() removal is the critical defense
    assert.ok(!result.includes("evil.htc"), `htc file reference should be stripped, got: ${result}`)
  })

  it("strips -moz-binding:url() CSS property (Firefox XBL)", () => {
    const result = sanitize('<div style="-moz-binding:url(\'http://evil.com/xbl#xss\')">test</div>')
    assert.ok(!result.includes("url("), `url() should be stripped, got: ${result}`)
  })

  it("strips expression() in style attribute (IE CSS expression)", () => {
    const result = sanitize('<div style="width:expression(alert(1))">test</div>')
    // expression() may or may not be stripped by sanitize-html itself, but url() in style is our focus
    // The key assertion: no url() function calls survive
    assert.ok(!result.includes("url("), `url() should not appear in result, got: ${result}`)
  })

  it("preserves legitimate inline styles (no url)", () => {
    const result = sanitize('<div style="color:#333; font-size:14px; margin:10px 20px; text-align:center; font-weight:bold">test</div>')
    assert.ok(result.includes("color:#333"), `color should be preserved, got: ${result}`)
    assert.ok(result.includes("font-size:14px"), `font-size should be preserved, got: ${result}`)
    assert.ok(result.includes("margin:10px 20px"), `margin should be preserved, got: ${result}`)
    assert.ok(result.includes("text-align:center"), `text-align should be preserved, got: ${result}`)
    assert.ok(result.includes("font-weight:bold"), `font-weight should be preserved, got: ${result}`)
  })

  it("strips url() with http scheme in style attribute", () => {
    const result = sanitize('<div style="list-style:url(\'http://evil.com/track\')">test</div>')
    assert.ok(!result.includes("url("), `url() should be stripped, got: ${result}`)
    assert.ok(!result.includes("evil.com"), `external domain should be stripped, got: ${result}`)
  })

  // --- M1 regression: CSS escape / comment bypass of url() stripping ---

  it("strips url() obfuscated with CSS unicode escape (exfiltration bypass)", () => {
    // url\28https://evil/exfil\29 — \28=( \29=)
    const result = sanitize('<div style="background:url\\28https://evil.com/exfil\\29">test</div>')
    assert.ok(!result.includes("evil.com"), `unicode-escaped url() target should be stripped, got: ${result}`)
    assert.ok(!/url\s*\(/i.test(result), `url( should not survive escaping, got: ${result}`)
  })

  it("strips url() obfuscated with CSS comments (token splitting)", () => {
    const result = sanitize('<div style="background:url/**/(https://evil.com/track)">test</div>')
    assert.ok(!result.includes("evil.com"), `comment-split url() target should be stripped, got: ${result}`)
  })

  it("strips legacy expression() in style attribute", () => {
    const result = sanitize('<div style="width:expression(alert(1))">test</div>')
    assert.ok(!result.includes("expression("), `expression() should be stripped, got: ${result}`)
  })

  // --- M3 regression: data: URIs must never survive (img is no longer allowlisted) ---

  it("drops non-image data: URI (blocks data:text/html)", () => {
    const result = sanitize('<img src="data:text/html,<script>alert(1)</script>" alt="x">')
    assert.ok(!result.includes("data:text/html"), `data:text/html should be dropped, got: ${result}`)
  })

  it("drops SVG data: URI (blocks script-bearing SVG)", () => {
    const result = sanitize('<img src="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=" alt="x">')
    assert.ok(!/data:image\/svg/i.test(result), `svg data: URI should be dropped, got: ${result}`)
  })

  it("drops even benign base64 image data: URIs (no img, no data: anywhere)", () => {
    const png = sanitize('<img src="data:image/png;base64,iVBORw0KGgo=" alt="x">')
    assert.ok(!png.includes("data:"), `png data: URI should be dropped, got: ${png}`)
    const jpeg = sanitize('<img src="data:image/jpeg;base64,/9j/4AAQ=" alt="x">')
    assert.ok(!jpeg.includes("data:"), `jpeg data: URI should be dropped, got: ${jpeg}`)
  })
})
