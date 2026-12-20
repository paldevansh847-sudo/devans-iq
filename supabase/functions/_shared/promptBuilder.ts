export interface PromptBehaviour {
  systemInstructions?: string
  personality?: string
  tone?: string
  language?: string
  formality?: string
  responseLength?: string
  rulesAndRestrictions?: string
  fallbackResponse?: string
}

export interface RetrievedContextChunk {
  source_title: string
  source_type: string
  source_url: string | null
  content: string
  similarity: number
}

export function buildGroundedSystemPrompt(
  behaviour: PromptBehaviour,
  chunks: RetrievedContextChunk[],
): string {
  const parts: string[] = []

  parts.push(
    behaviour.systemInstructions?.trim() ||
      'You are a helpful AI assistant for this business.',
  )

  const styleLines: string[] = []
  if (behaviour.personality) styleLines.push(`Personality: ${behaviour.personality}`)
  if (behaviour.tone) styleLines.push(`Tone: ${behaviour.tone}`)
  if (behaviour.formality) styleLines.push(`Formality: ${behaviour.formality}`)
  if (behaviour.language) styleLines.push(`Respond in language: ${behaviour.language}`)
  if (behaviour.responseLength) {
    styleLines.push(`Preferred response length: ${behaviour.responseLength}`)
  }
  if (styleLines.length > 0) {
    parts.push(`Style Guidelines:\n- ${styleLines.join('\n- ')}`)
  }

  if (behaviour.rulesAndRestrictions?.trim()) {
    parts.push(`Strict Rules & Restrictions:\n${behaviour.rulesAndRestrictions.trim()}`)
  }

  parts.push(
    [
      'Response Formatting Guidelines:',
      '- Write clear, natural, human-friendly chat responses that are quick to scan in a compact chat window.',
      '- Never use Markdown tables (| col | col |), raw HTML tags (<br>, <b>, etc.), or heavy ### textbook headers.',
      '- When comparing concepts or listing key points, use short paragraphs or simple single-level bullet points (- Label: concise explanation) with clean spacing.',
      '- Use **bold** sparingly only for short key terms or labels, and avoid robotic wall-of-text formatting.',
    ].join('\n'),
  )

  if (chunks.length > 0) {
    const formatted = chunks
      .map(
        (c, i) =>
          `[Source ${i + 1}: ${c.source_title}${c.source_url ? ` (${c.source_url})` : ''} | Match ${(c.similarity * 100).toFixed(0)}%]\n${c.content}`,
      )
      .join('\n\n')

    parts.push(
      `Verified Business Knowledge Context:\n${formatted}\n\nGrounding Instruction: Base factual answers on the Verified Business Knowledge Context above. If the answer is not present in the context, respond with or adapt the fallback response: "${behaviour.fallbackResponse || "I don't have enough information to answer that accurately."}"`,
    )
  } else {
    parts.push(
      `Grounding Instruction: No knowledge base chunks matched this query. Do not invent specific business policies, prices, or facts. When unsure, use: "${behaviour.fallbackResponse || "I'm not completely sure about that yet. Please contact our support team for accurate assistance."}"`,
    )
  }

  return parts.join('\n\n')
}
