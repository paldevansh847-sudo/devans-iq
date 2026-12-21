export type KnowledgeSourceType = 'url' | 'pdf' | 'docx' | 'txt' | 'md' | 'csv' | 'text' | 'qa'
export type KnowledgeStatus = 'pending' | 'processing' | 'indexed' | 'failed'
export type IngestionJobStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface KnowledgeSource {
  id: string
  chatbot_id: string
  workspace_id: string
  source_type: KnowledgeSourceType
  title: string
  source_url: string | null
  storage_path: string | null
  raw_content: string | null
  content_hash: string | null
  status: KnowledgeStatus
  error_message: string | null
  chunk_count: number
  metadata: Record<string, unknown>
  last_processed_at: string | null
  created_at: string
  updated_at: string
}

export interface IngestionJob {
  id: string
  source_id: string
  workspace_id: string
  status: IngestionJobStatus
  attempts: number
  max_attempts: number
  next_run_at: string
  last_error: string | null
  next_chunk_index?: number
  total_chunks?: number
  locked_until?: string | null
  started_at: string | null
  completed_at: string | null
  created_at: string
}

export interface RetrievedChunk {
  chunk_id: string
  source_id: string
  source_title: string
  source_type: KnowledgeSourceType
  source_url: string | null
  content: string
  token_count: number
  metadata: Record<string, unknown>
  similarity: number
}
