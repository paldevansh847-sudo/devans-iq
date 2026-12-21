import type { RetrievedContextChunk } from './promptBuilder.ts'

export const DEFAULT_RAG_CANDIDATE_COUNT = 8
export const DEFAULT_RAG_CANDIDATE_THRESHOLD = 0.72
export const DEFAULT_RAG_MIN_SIMILARITY = 0.78
export const DEFAULT_RAG_LEXICAL_FLOOR = 0.74
export const DEFAULT_RAG_FINAL_COUNT = 4

const STOP_WORDS = new Set([
  'about',
  'after',
  'all',
  'also',
  'and',
  'any',
  'are',
  'been',
  'but',
  'can',
  'could',
  'did',
  'does',
  'for',
  'from',
  'get',
  'had',
  'has',
  'have',
  'help',
  'here',
  'how',
  'into',
  'its',
  'just',
  'know',
  'like',
  'many',
  'may',
  'more',
  'much',
  'not',
  'now',
  'our',
  'out',
  'please',
  'some',
  'tell',
  'than',
  'that',
  'the',
  'their',
  'them',
  'then',
  'there',
  'these',
  'they',
  'this',
  'those',
  'use',
  'using',
  'want',
  'was',
  'were',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'will',
  'with',
  'would',
  'you',
  'your',
])

export function extractQueryTerms(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))

  return Array.from(new Set(tokens))
}

function countKeywordHits(terms: string[], haystack: string): number {
  if (terms.length === 0) return 0
  const normalized = haystack.toLowerCase()
  let hits = 0
  for (const term of terms) {
    if (normalized.includes(term)) {
      hits++
      continue
    }
    // Simple plural/suffix stem check for English terms >= 5 chars
    if (term.length >= 5 && normalized.includes(term.slice(0, -1))) {
      hits++
    }
  }
  return hits
}

export function selectRelevantChunks(
  query: string,
  candidates: RetrievedContextChunk[],
  maxChunks = DEFAULT_RAG_FINAL_COUNT,
  options?: {
    minSimilarity?: number
    lexicalFloor?: number
    bypassCalibration?: boolean
  },
): RetrievedContextChunk[] {
  if (!Array.isArray(candidates) || candidates.length === 0) return []

  const minSimilarity = options?.minSimilarity ?? DEFAULT_RAG_MIN_SIMILARITY
  const lexicalFloor = options?.lexicalFloor ?? DEFAULT_RAG_LEXICAL_FLOOR
  const terms = extractQueryTerms(query)
  const seenContent = new Set<string>()
  const scored: Array<{ chunk: RetrievedContextChunk; score: number }> = []

  for (const chunk of candidates) {
    const contentKey = `${chunk.source_title}::${chunk.content.slice(0, 160)}`
    if (seenContent.has(contentKey)) continue
    seenContent.add(contentKey)

    const hits = countKeywordHits(terms, `${chunk.source_title} ${chunk.content}`)

    if (!options?.bypassCalibration) {
      const passesSemantic = chunk.similarity >= minSimilarity
      const passesLexicalSemantic = chunk.similarity >= lexicalFloor && hits >= 1
      if (!passesSemantic && !passesLexicalSemantic) {
        continue
      }
    }

    const boost = Math.min(hits, 4) * 0.012
    scored.push({
      chunk,
      score: chunk.similarity + boost,
    })
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, Math.max(1, maxChunks)).map((entry) => entry.chunk)
}

export async function retrieveRelevantKnowledge(params: {
  rpcClient: {
    rpc: (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string } | null }>
  }
  chatbotId: string
  queryVector: number[]
  queryText: string
  matchCount?: number
}): Promise<RetrievedContextChunk[]> {
  const { rpcClient, chatbotId, queryVector, queryText, matchCount = DEFAULT_RAG_FINAL_COUNT } = params
  const { data, error } = await rpcClient.rpc('match_knowledge_chunks', {
    p_chatbot_id: chatbotId,
    p_query_embedding: `[${queryVector.join(',')}]`,
    p_match_count: DEFAULT_RAG_CANDIDATE_COUNT,
    p_match_threshold: DEFAULT_RAG_CANDIDATE_THRESHOLD,
  })

  if (error) {
    throw new Error(error.message)
  }

  const candidates = Array.isArray(data) ? (data as RetrievedContextChunk[]) : []
  return selectRelevantChunks(queryText, candidates, matchCount)
}
