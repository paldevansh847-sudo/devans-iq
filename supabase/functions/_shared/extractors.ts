// Document & Webpage Content Extractors

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
])

const SKIPPED_LINK_EXTENSIONS =
  /\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|tiff?|heic|heif|mp4|webm|mov|avi|mkv|mp3|wav|ogg|m4a|woff2?|ttf|eot|otf|css|m?js|cjs|map|pdf|zip|gz|tar|rar|7z|exe|dmg|apk|json|xml|rss|atom|webmanifest)$/i

const SKIPPED_LINK_PATH_PREFIXES = ['/cdn-cgi/', '/_next/static/', '/_nuxt/', '/static/js/', '/static/css/']

export function stripInlineImages(raw: string): string {
  // Ignore embedded raster/vector image tags, Markdown image embeds, and image data URIs in files & text.
  return raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/!\[[^\]]*\]\[[^\]]*\]/g, ' ')
    .replace(/<picture\b[^>]*>[\s\S]*?<\/picture>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<img\b[^>]*\/?>/gi, ' ')
    .replace(/data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=\s]+/gi, ' ')
}

export function cleanText(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replaceAll('\0', '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function assertNotBinaryText(bytes: Uint8Array, label: string): void {
  if (bytes.length === 0) {
    throw new Error(`No readable text found: ${label} is empty (0 bytes).`)
  }
  const sampleLen = Math.min(bytes.length, 4096)
  let nulCount = 0
  let ctrlCount = 0
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i]
    if (b === 0) {
      nulCount++
    } else if (b < 32 && b !== 9 && b !== 10 && b !== 13) {
      ctrlCount++
    }
  }
  if (nulCount > 0 || ctrlCount / sampleLen > 0.05) {
    throw new Error(`${label} appears to be binary or corrupted rather than plain text.`)
  }
}

export function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&rsquo;': "'",
    '&lsquo;': "'",
    '&rdquo;': '"',
    '&ldquo;': '"',
    '&mdash;': '—',
    '&ndash;': '–',
    '&hellip;': '...',
    '&bull;': '•',
    '&copy;': '©',
    '&reg;': '®',
    '&trade;': '™',
  }

  let out = input.replace(
    /&(?:nbsp|amp|lt|gt|quot|apos|rsquo|lsquo|rdquo|ldquo|mdash|ndash|hellip|bull|copy|reg|trade);/gi,
    (entity) => named[entity.toLowerCase()] ?? entity,
  )

  out = out.replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number(dec)
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : ''
  })

  out = out.replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
    const code = Number.parseInt(hex, 16)
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : ''
  })

  return out
}

export function extractTxtOrMd(bytes: Uint8Array): string {
  assertNotBinaryText(bytes, 'Text/Markdown file')
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  const cleaned = cleanText(stripInlineImages(decoded))
  if (!cleaned) {
    throw new Error('No readable text could be extracted from this text file.')
  }
  return cleaned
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
  assertNotBinaryText(bytes, 'CSV file')
  const raw = new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/^\uFEFF/, '')
  const rows = parseCsvRows(raw)
  if (rows.length === 0) {
    throw new Error('No readable rows found in CSV file.')
  }
  if (rows.length === 1) return cleanText(rows[0].join(' | '))

  const headers = rows[0]
  const lines: string[] = []
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r]
    const pairs = cells
      .map((val, idx) => {
        const cleanVal = cleanText(stripInlineImages(val))
        return cleanVal ? `${headers[idx] || `Column ${idx + 1}`}: ${cleanVal}` : ''
      })
      .filter(Boolean)
    if (pairs.length > 0) lines.push(pairs.join('; '))
  }
  const result = cleanText(lines.join('\n'))
  if (!result) {
    return cleanText(headers.join(' | '))
  }
  return result
}

export async function extractDocx(bytes: Uint8Array): Promise<string> {
  if (bytes.length === 0) {
    throw new Error('Invalid DOCX archive: file is empty (0 bytes).')
  }
  const { default: JSZip } = await import('npm:jszip@3.10.1')
  let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>
  try {
    zip = await JSZip.loadAsync(bytes)
  } catch (err) {
    throw new Error(
      `Invalid DOCX archive: ${err instanceof Error ? err.message : 'corrupted ZIP container'}`,
    )
  }

  const docFile = zip.file('word/document.xml')
  if (!docFile) {
    throw new Error('Invalid DOCX archive: missing word/document.xml')
  }

  const xml = await docFile.async('text')
  // Explicitly ignore embedded pictures/drawings/media metadata inside DOCX files; extract text only.
  const withoutImages = xml
    .replace(/<pic:pic\b[^>]*>[\s\S]*?<\/pic:pic>/gi, ' ')
    .replace(/<v:imagedata\b[^>]*\/?>/gi, ' ')
    .replace(/<wp:docPr\b[^>]*\/?>/gi, ' ')
  const withParagraphs = withoutImages
    .replace(/<\/w:p>/g, '\n\n')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<\/w:tc>/g, ' ')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<w:tab\s*\/>/g, ' ')
    .replace(/<[^>]+>/g, '')

  const cleaned = cleanText(stripInlineImages(decodeHtmlEntities(withParagraphs)))
  if (!cleaned) {
    throw new Error('No readable text could be extracted from this DOCX file.')
  }
  return cleaned
}

export async function extractPdf(bytes: Uint8Array): Promise<string> {
  if (bytes.length === 0) {
    throw new Error('No readable text found in PDF: file is empty (0 bytes).')
  }
  const { extractText } = await import('npm:unpdf@0.12.1')
  let rawText = ''
  try {
    const result = await extractText(bytes, { mergePages: true })
    rawText = Array.isArray(result.text) ? result.text.join('\n') : String(result.text ?? '')
  } catch (err) {
    throw new Error(
      `Invalid, encrypted, or corrupted PDF document: ${err instanceof Error ? err.message : 'extraction failed'}`,
    )
  }

  const cleaned = cleanText(stripInlineImages(rawText))
  if (!cleaned) {
    throw new Error('No readable text found in PDF (document may be scanned or image-only).')
  }
  return cleaned
}

function stripHtmlBlockTags(input: string, removeLayoutBoilerplate: boolean): string {
  // Always strip scripts, styles, templates, SVGs, media/image containers, and HTML comments.
  // Website images and visual assets are deliberately ignored and never downloaded or OCR'd.
  let out = input
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<canvas\b[^>]*>[\s\S]*?<\/canvas>/gi, ' ')
    .replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, ' ')
    .replace(/<audio\b[^>]*>[\s\S]*?<\/audio>/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, ' ')
    .replace(/<embed\b[^>]*\/?>/gi, ' ')
    .replace(/<picture\b[^>]*>[\s\S]*?<\/picture>/gi, ' ')
    .replace(/<img\b[^>]*\/?>/gi, ' ')

  if (removeLayoutBoilerplate) {
    out = out
      .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ')
      .replace(
        /<(?:div|section|aside)\b[^>]*(?:id|class)=["'][^"']*(?:cookie[-_]?(?:banner|consent|notice)|gdpr[-_]?banner|onetrust|cookiebot)[^"']*["'][^>]*>[\s\S]*?<\/(?:div|section|aside)>/gi,
        ' ',
      )
  }

  out = out
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|section|article|blockquote|dt|dd|th)>/gi, '\n')
    .replace(/<\/td>/gi, ' | ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')

  return cleanText(decodeHtmlEntities(out))
}

function extractMetaDescription(html: string): string {
  const direct =
    html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([\s\S]*?)["'][^>]*>/i) ??
    html.match(/<meta\b[^>]*content=["']([\s\S]*?)["'][^>]*name=["']description["'][^>]*>/i)
  return cleanText(decodeHtmlEntities((direct?.[1] ?? '').replace(/<[^>]+>/g, '')))
}

export function normalizeCrawlUrl(rawHref: string, baseUrl: string): string | null {
  const trimmed = rawHref.trim()
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    /^(?:javascript|mailto|tel|data|blob):/i.test(trimmed)
  ) {
    return null
  }
  try {
    const base = new URL(baseUrl)
    const resolved = new URL(trimmed, base)
    if (resolved.origin !== base.origin) return null
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null
    if (SKIPPED_LINK_EXTENSIONS.test(resolved.pathname)) return null
    const lowerPath = resolved.pathname.toLowerCase()
    if (SKIPPED_LINK_PATH_PREFIXES.some((prefix) => lowerPath.startsWith(prefix))) {
      return null
    }

    resolved.hash = ''
    for (const key of Array.from(resolved.searchParams.keys())) {
      if (TRACKING_QUERY_PARAMS.has(key.toLowerCase())) {
        resolved.searchParams.delete(key)
      }
    }
    return resolved.toString()
  } catch {
    return null
  }
}

export function extractHtmlPage(
  html: string,
  baseUrl: string,
): { title: string; text: string; links: string[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = cleanText(decodeHtmlEntities((titleMatch?.[1] ?? '').replace(/<[^>]+>/g, '')))
  const metaDescription = extractMetaDescription(html)

  // Only extract navigation links from <a> tags (never <link rel="modulepreload|stylesheet|icon"> or <base>).
  const links: string[] = []
  const seenLinks = new Set<string>()
  const anchorRegex = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi
  let match: RegExpExecArray | null
  while ((match = anchorRegex.exec(html)) !== null) {
    const rawHref = match[1] ?? match[2] ?? ''
    const normalized = normalizeCrawlUrl(rawHref, baseUrl)
    if (normalized && !seenLinks.has(normalized)) {
      seenLinks.add(normalized)
      links.push(normalized)
    }
  }

  let bodyText = stripHtmlBlockTags(html, true)
  if (bodyText.length < 120) {
    const fallbackText = stripHtmlBlockTags(html, false)
    if (fallbackText.length > bodyText.length) {
      bodyText = fallbackText
    }
  }

  const headerParts: string[] = []
  if (title && !bodyText.toLowerCase().startsWith(title.toLowerCase())) {
    headerParts.push(title)
  }
  if (metaDescription && !bodyText.toLowerCase().includes(metaDescription.toLowerCase())) {
    headerParts.push(metaDescription)
  }

  const combined =
    headerParts.length > 0 && bodyText
      ? cleanText(`${headerParts.join('\n')}\n\n${bodyText}`)
      : cleanText(bodyText || headerParts.join('\n'))

  return {
    title,
    text: combined,
    links,
  }
}
