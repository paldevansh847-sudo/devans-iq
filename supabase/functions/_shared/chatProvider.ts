// Provider-independent ChatProvider interface (decoupled from EmbeddingProvider)

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatUsage {
  promptTokens: number
  completionTokens: number
}

export interface ChatStreamEvent {
  type: 'delta' | 'usage'
  text?: string
  usage?: ChatUsage
}

export interface ChatCompletionOptions {
  model: string
  messages: ChatMessage[]
  temperature?: number
  maxTokens?: number
}

export interface ChatProvider {
  readonly providerName: string
  readonly defaultModel: string
  streamChat(options: ChatCompletionOptions): AsyncGenerator<ChatStreamEvent, void, unknown>
}

export class ChatProviderConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ChatProviderConfigError'
  }
}

export const ALLOWED_GROQ_MODELS = [
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
] as const

export type GroqModelId = (typeof ALLOWED_GROQ_MODELS)[number]

export function resolveGroqModel(requested?: string | null): GroqModelId {
  if (requested && (ALLOWED_GROQ_MODELS as readonly string[]).includes(requested)) {
    return requested as GroqModelId
  }
  return 'openai/gpt-oss-20b'
}

export class GroqChatProvider implements ChatProvider {
  readonly providerName = 'groq'
  readonly defaultModel: GroqModelId = 'openai/gpt-oss-20b'
  private readonly apiKey: string | undefined

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? (typeof Deno !== 'undefined' ? Deno.env.get('GROQ_API_KEY') : undefined)
  }

  async *streamChat(
    options: ChatCompletionOptions,
  ): AsyncGenerator<ChatStreamEvent, void, unknown> {
    if (!this.apiKey) {
      throw new ChatProviderConfigError('GROQ_API_KEY is not configured in server secrets.')
    }

    const model = resolveGroqModel(options.model)
    const temperature = Math.min(Math.max(options.temperature ?? 0.4, 0), 1.5)
    const maxTokens = Math.min(Math.max(options.maxTokens ?? 700, 64), 4096)

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: options.messages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
        stream_options: { include_usage: true },
      }),
      signal: AbortSignal.timeout(30_000),
    })

    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      throw new Error(`Groq API error (${response.status}): ${errBody.slice(0, 300)}`)
    }

    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('Groq response stream unavailable.')
    }

    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line || !line.startsWith('data:')) continue
        const dataStr = line.slice(5).trim()
        if (dataStr === '[DONE]') return

        try {
          const parsed = JSON.parse(dataStr) as {
            choices?: Array<{ delta?: { content?: string } }>
            usage?: { prompt_tokens?: number; completion_tokens?: number }
            x_groq?: { usage?: { prompt_tokens?: number; completion_tokens?: number } }
          }

          const deltaText = parsed.choices?.[0]?.delta?.content
          if (typeof deltaText === 'string' && deltaText.length > 0) {
            yield { type: 'delta', text: deltaText }
          }

          const u = parsed.usage ?? parsed.x_groq?.usage
          if (u && (typeof u.prompt_tokens === 'number' || typeof u.completion_tokens === 'number')) {
            yield {
              type: 'usage',
              usage: {
                promptTokens: u.prompt_tokens ?? 0,
                completionTokens: u.completion_tokens ?? 0,
              },
            }
          }
        } catch {
          // Ignore malformed keepalive chunks
        }
      }
    }
  }
}

export function createChatProvider(): ChatProvider {
  return new GroqChatProvider()
}
