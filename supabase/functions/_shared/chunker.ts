export interface TextChunk {
  chunkIndex: number
  content: string
  tokenCount: number
}

export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}

function splitParagraphIntoSegments(paragraph: string, maxChars: number): string[] {
  if (paragraph.length <= maxChars) return [paragraph]

  const sentences = paragraph.split(/(?<=[.!?])\s+/)
  const segments: string[] = []
  let current = ''

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current) {
        segments.push(current.trim())
        current = ''
      }
      for (let i = 0; i < sentence.length; i += maxChars) {
        segments.push(sentence.slice(i, i + maxChars).trim())
      }
      continue
    }

    if ((current + ' ' + sentence).trim().length <= maxChars) {
      current = current ? `${current} ${sentence}` : sentence
    } else {
      if (current) segments.push(current.trim())
      current = sentence
    }
  }

  if (current.trim()) segments.push(current.trim())
  return segments
}

export function chunkText(
  rawText: string,
  options?: { maxChars?: number; overlapChars?: number },
): TextChunk[] {
  const maxChars = options?.maxChars ?? 900
  const overlapChars = options?.overlapChars ?? 150
  const text = rawText.trim()
  if (!text) return []

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  const segments: string[] = []
  for (const para of paragraphs) {
    segments.push(...splitParagraphIntoSegments(para, maxChars))
  }

  const chunks: TextChunk[] = []
  let buffer = ''

  for (const seg of segments) {
    const candidate = buffer ? `${buffer}\n\n${seg}` : seg
    if (candidate.length <= maxChars) {
      buffer = candidate
    } else {
      if (buffer.trim()) {
        const content = buffer.trim()
        chunks.push({
          chunkIndex: chunks.length,
          content,
          tokenCount: estimateTokenCount(content),
        })
      }
      const overlap =
        overlapChars > 0 && buffer.length > overlapChars
          ? buffer.slice(buffer.length - overlapChars).trim()
          : ''
      buffer = overlap ? `${overlap}\n\n${seg}` : seg
      if (buffer.length > maxChars) {
        buffer = seg
      }
    }
  }

  if (buffer.trim()) {
    const content = buffer.trim()
    chunks.push({
      chunkIndex: chunks.length,
      content,
      tokenCount: estimateTokenCount(content),
    })
  }

  return chunks
}
