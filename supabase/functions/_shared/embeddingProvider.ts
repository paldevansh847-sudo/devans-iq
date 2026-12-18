// Independent EmbeddingProvider interface (strictly decoupled from ChatProvider / Groq)
// Default runtime provider: Supabase Edge Runtime native `gte-small` (384 dims, zero external API keys)

export interface EmbeddingProvider {
  readonly providerName: string
  readonly model: string
  readonly dimensions: number
  embedText(input: string): Promise<number[]>
  embedBatch(inputs: string[]): Promise<number[][]>
}

export class EmbeddingConfigurationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EmbeddingConfigurationError'
  }
}

interface SupabaseAiSession {
  run(
    input: string,
    options?: { mean_pool?: boolean; normalize?: boolean },
  ): Promise<number[]>
}

declare const Supabase:
  | {
      ai: {
        Session: new (model: string) => SupabaseAiSession
      }
    }
  | undefined

let sharedGteSession: SupabaseAiSession | null = null

export class SupabaseGteEmbeddingProvider implements EmbeddingProvider {
  readonly providerName = 'supabase-edge-ai'
  readonly model = 'Supabase/gte-small'
  readonly dimensions = 384

  private getSession(): SupabaseAiSession {
    if (typeof Supabase === 'undefined' || !Supabase?.ai?.Session) {
      throw new EmbeddingConfigurationError(
        'Supabase.ai.Session is only available inside Supabase Edge Runtime.',
      )
    }
    if (!sharedGteSession) {
      sharedGteSession = new Supabase.ai.Session('gte-small')
    }
    return sharedGteSession
  }

  async embedText(input: string): Promise<number[]> {
    const cleaned = input.trim()
    if (!cleaned) {
      throw new Error('Cannot generate embedding for empty input.')
    }
    const session = this.getSession()
    const vector = await session.run(cleaned, { mean_pool: true, normalize: true })
    if (!Array.isArray(vector) || vector.length !== this.dimensions) {
      throw new Error(
        `Unexpected gte-small embedding dimension: expected ${this.dimensions}, got ${vector?.length}`,
      )
    }
    return vector
  }

  async embedBatch(inputs: string[]): Promise<number[][]> {
    const vectors: number[][] = []
    for (const item of inputs) {
      vectors.push(await this.embedText(item))
    }
    return vectors
  }
}

export function createDefaultEmbeddingProvider(): EmbeddingProvider {
  return new SupabaseGteEmbeddingProvider()
}
