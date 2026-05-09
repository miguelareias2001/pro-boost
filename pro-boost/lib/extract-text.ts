import { extractText as extractPdfText } from "unpdf"
import mammoth from "mammoth"
import { logInfo, logError } from "./logger"

export async function extractTextFromFile(file: File): Promise<string> {
  const fileName = file.name.toLowerCase()
  const fileType = fileName.endsWith(".pdf") ? "pdf" : fileName.endsWith(".docx") ? "docx" : "unknown"

  logInfo("[extract-text]", "Extracting text from file", { fileName, fileType })

  const arrayBuffer = await file.arrayBuffer()

  if (fileName.endsWith(".pdf")) {
    const uint8 = new Uint8Array(arrayBuffer)
    const result = await extractPdfText(uint8)
    const text = Array.isArray(result.text) ? result.text.join("\n\n") : result.text
    logInfo("[extract-text]", "Text extracted", { fileType: "pdf", length: text.trim().length })
    return text.trim()
  }

  if (fileName.endsWith(".docx")) {
    const buffer = Buffer.from(arrayBuffer)
    const result = await mammoth.extractRawText({ buffer })
    logInfo("[extract-text]", "Text extracted", { fileType: "docx", length: result.value.trim().length })
    return result.value.trim()
  }

  logError("[extract-text]", "Unsupported file type", { fileName })
  throw new Error(`Unsupported file type: ${fileName}`)
}
