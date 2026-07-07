// Standalone OCR worker — runs as child process to avoid Next.js bundling issues
// with pdfjs-dist's LoopbackPort.postMessage (DataCloneError)
import { writeFileSync, rmSync, mkdtempSync } from "fs"
import { join } from "path"
import { tmpdir } from "os"

const OCR_MAX_PAGES = 10

async function run() {
  const inputPath = process.argv[2]
  if (!inputPath) {
    process.stderr.write("Usage: ocr-worker.mjs <pdf-path>\n")
    process.exit(1)
  }

  const { pdf } = await import("pdf-to-img")
  const { createWorker } = await import("tesseract.js")
  const { readFileSync } = await import("fs")

  const buf = readFileSync(inputPath)
  const doc = await pdf(new Uint8Array(buf), { scale: 2 })
  const pageCount = doc.length

  if (pageCount === 0) {
    process.stdout.write(JSON.stringify({ text: "", pages: 0 }))
    return
  }

  const pagesToProcess = Math.min(pageCount, OCR_MAX_PAGES)
  const tmpDir = mkdtempSync(join(tmpdir(), "ocr-"))
  const tmpFiles = []

  try {
    let i = 0
    for await (const pageImage of doc) {
      if (i >= pagesToProcess) break
      i++
      const p = join(tmpDir, `page-${i}.png`)
      writeFileSync(p, pageImage)
      tmpFiles.push(p)
    }

    const worker = await createWorker("eng")
    const texts = []
    try {
      for (const p of tmpFiles) {
        const { data: { text } } = await worker.recognize(p)
        if (text.trim()) texts.push(text.trim())
      }
    } finally {
      await worker.terminate()
    }

    const result = texts.join("\n\n")
    process.stdout.write(JSON.stringify({ text: result, pages: pagesToProcess }))
  } finally {
    // unlinkSync on a directory throws (EPERM/EISDIR); use recursive rmSync so
    // the temp dir and its page images are actually cleaned up instead of leaked
    // in os.tmpdir() on every OCR run.
    try { rmSync(tmpDir, { recursive: true, force: true }) } catch {}
  }
}

run().catch(e => {
  process.stderr.write(JSON.stringify({ error: e.message }))
  process.exit(1)
})
