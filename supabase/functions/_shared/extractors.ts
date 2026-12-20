// Document & Webpage Content Extractors

export function cleanText(raw: string): string {
  return raw
    .replaceAll('\0', '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function extractTxtOrMd(bytes: Uint8Array): string {
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  return cleanText(decoded)
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i]
    const next = csvText[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field.trim())
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++
      row.push(field.trim())
      if (row.some((c) => c.length > 0)) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim())
    if (row.some((c) => c.length > 0)) rows.push(row)
  }

  return rows
}

export function extractCsv(bytes: Uint8Array): string {
  const raw = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  const rows = parseCsvRows(raw)
  if (rows.length === 0) return ''
  if (rows.length === 1) return cleanText(rows[0].join(' | '))

  const headers = rows[0]
  const lines: string[] = []
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r]
    const pairs = cells.map((val, idx) => `${headers[idx] || `Column ${idx + 1}`}: ${val}`)
    lines.push(pairs.join('; '))
  }
  return cleanText(lines.join('\n'))
}

export async function extractDocx(bytes: Uint8Array): Promise<string> {
  const { default: JSZip } = await import('npm:jszip@3.10.1')
  const zip = await JSZip.loadAsync(bytes)
  const docFile = zip.file('word/document.xml')
  if (!docFile) {
    throw new Error('Invalid DOCX archive: missing word/document.xml')
  }
  const xml = await docFile.async('text')
  const withParagraphs = xml
    .replace(/<\/w:p>/g, '\n\n')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<\/w:tc>/g, ' ')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<w:tab\s*\/>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")

  return cleanText(withParagraphs)
}

export async function extractPdf(bytes: Uint8Array): Promise<string> {
  const { extractText } = await import('npm:unpdf@0.12.1')
  const result = await extractText(bytes, { mergePages: true })
  const text = Array.isArray(result.text) ? result.text.join('\n') : String(result.text ?? '')
  return cleanText(text)
}

export function extractHtmlPage(
  html: string,
  baseUrl: string,
): { title: string; text: string; links: string[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = cleanText((titleMatch?.[1] ?? '').replace(/<[^>]+>/g, ''))

  const links: string[] = []
  const baseOrigin = new URL(baseUrl).origin
  const hrefRegex = /href=["']([^"'#]+)["']/gi
  let match: RegExpExecArray | null
  while ((match = hrefRegex.exec(html)) !== null) {
    try {
      const resolved = new URL(match[1], baseUrl)
      if (
        resolved.origin === baseOrigin &&
        (resolved.protocol === 'http:' || resolved.protocol === 'https:') &&
        !resolved.pathname.match(/\.(png|jpg|jpeg|gif|webp|svg|css|js|pdf|zip)$/i)
      ) {
        resolved.hash = ''
        links.push(resolved.toString())
      }
    } catch {
      // Ignore malformed hrefs
    }
  }

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')

  return {
    title,
    text: cleanText(stripped),
    links: Array.from(new Set(links)),
  }
}
