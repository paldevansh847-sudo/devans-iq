import type { KnowledgeSourceType } from '@/types/knowledge'

export const MAX_KNOWLEDGE_FILE_BYTES = 10 * 1024 * 1024 // 10 MB

const EXTENSION_TYPE_MAP: Record<string, { sourceType: KnowledgeSourceType; mime: string }> = {
  pdf: { sourceType: 'pdf', mime: 'application/pdf' },
  docx: {
    sourceType: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  txt: { sourceType: 'txt', mime: 'text/plain' },
  md: { sourceType: 'md', mime: 'text/markdown' },
  markdown: { sourceType: 'md', mime: 'text/markdown' },
  csv: { sourceType: 'csv', mime: 'text/csv' },
}

export function validateKnowledgeFile(
  file: File,
): { sourceType: KnowledgeSourceType; mimeType: string } | { error: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const mapped = EXTENSION_TYPE_MAP[ext]

  if (!mapped) {
    return {
      error: 'Unsupported file type. Allowed formats: PDF, DOCX, TXT, Markdown (.md), and CSV.',
    }
  }

  if (file.size === 0) {
    return { error: 'File is empty.' }
  }

  if (file.size === 0) {
    return { error: 'The selected file is empty (0 bytes) and contains no readable text.' }
  }

  if (file.size > MAX_KNOWLEDGE_FILE_BYTES) {
    return { error: 'File exceeds the 10 MB maximum upload limit.' }
  }

  // Always normalize to canonical MIME type so OS-reported types (e.g. Windows
  // application/vnd.ms-excel for .csv) satisfy Supabase Storage bucket MIME rules.
  return {
    sourceType: mapped.sourceType,
    mimeType: mapped.mime,
  }
}

export async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
