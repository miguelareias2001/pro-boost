import { extractText as extractPdfText } from "unpdf"
import mammoth from "mammoth"

export async function extractTextFromFile(file: File): Promise<string> {
  const fileName = file.name.toLowerCase()
  const arrayBuffer = await file.arrayBuffer()

  if (fileName.endsWith(".pdf")) {
    const uint8 = new Uint8Array(arrayBuffer)
    const result = await extractPdfText(uint8)
    const text = Array.isArray(result.text) ? result.text.join("\n\n") : result.text
    return text.trim()
  }

  if (fileName.endsWith(".docx")) {
    const buffer = Buffer.from(arrayBuffer)
    const result = await mammoth.extractRawText({ buffer })
    return result.value.trim()
  }

  throw new Error(`Unsupported file type: ${fileName}`)
}
