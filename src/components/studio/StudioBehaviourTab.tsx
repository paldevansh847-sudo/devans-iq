import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type {
  ChatbotAiConfig,
  ChatbotBehaviourConfig,
  FormalityOption,
  GroqModelOption,
  ResponseLengthOption,
  ToneOption,
} from '@/types/studio'

interface StudioBehaviourTabProps {
  behaviour: ChatbotBehaviourConfig
  ai: ChatbotAiConfig
  onChange: (next: ChatbotBehaviourConfig) => void
  onChangeAi: (next: ChatbotAiConfig) => void
}

export function StudioBehaviourTab({
  behaviour,
  ai,
  onChange,
  onChangeAi,
}: StudioBehaviourTabProps) {
  const update = <K extends keyof ChatbotBehaviourConfig>(
    key: K,
    value: ChatbotBehaviourConfig[K],
  ) => {
    onChange({ ...behaviour, [key]: value })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>System Instructions & Personality</CardTitle>
          <CardDescription>
            Define how your chatbot thinks, speaks, and handles boundaries. Instructions are saved
            verbatim for Phase 5 AI inference.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="sys-instructions">System Instructions</Label>
            <Textarea
              id="sys-instructions"
              rows={5}
              maxLength={4000}
              value={behaviour.systemInstructions}
              onChange={(e) => update('systemInstructions', e.target.value)}
              placeholder="You are a helpful customer support assistant..."
            />
            <div className="text-right text-[11px] text-[#94A3B8]">
              {behaviour.systemInstructions.length}/4000
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="personality">Chatbot Personality</Label>
              <Input
                id="personality"
                maxLength={200}
                value={behaviour.personality}
                onChange={(e) => update('personality', e.target.value)}
                placeholder="e.g. Warm, knowledgeable product specialist"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="language">Response Language</Label>
              <Input
                id="language"
                maxLength={60}
                value={behaviour.language}
                onChange={(e) => update('language', e.target.value)}
                placeholder="English"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="tone">Communication Tone</Label>
              <select
                id="tone"
                value={behaviour.tone}
                onChange={(e) => update('tone', e.target.value as ToneOption)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="friendly">Friendly</option>
                <option value="professional">Professional</option>
                <option value="concise">Concise</option>
                <option value="enthusiastic">Enthusiastic</option>
                <option value="empathetic">Empathetic</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="formality">Formality Level</Label>
              <select
                id="formality"
                value={behaviour.formality}
                onChange={(e) => update('formality', e.target.value as FormalityOption)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="casual">Casual</option>
                <option value="balanced">Balanced</option>
                <option value="formal">Formal</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="resp-length">Response Length</Label>
              <select
                id="resp-length"
                value={behaviour.responseLength}
                onChange={(e) => update('responseLength', e.target.value as ResponseLengthOption)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="detailed">Detailed</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="rules">Rules & Restrictions</Label>
            <Textarea
              id="rules"
              rows={3}
              maxLength={2000}
              value={behaviour.rulesAndRestrictions}
              onChange={(e) => update('rulesAndRestrictions', e.target.value)}
              placeholder="List topics to avoid or policies the assistant must follow..."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Greeting & Fallback Behaviour</CardTitle>
          <CardDescription>
            Configure the default greeting and what the chatbot says when information is
            unavailable.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="beh-welcome">Default Welcome Message</Label>
            <Input
              id="beh-welcome"
              maxLength={400}
              value={behaviour.welcomeMessage}
              onChange={(e) => update('welcomeMessage', e.target.value)}
              placeholder="Hi there! How can I help you today?"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="fallback-resp">Fallback Response</Label>
            <Textarea
              id="fallback-resp"
              rows={3}
              maxLength={600}
              value={behaviour.fallbackResponse}
              onChange={(e) => update('fallbackResponse', e.target.value)}
              placeholder="I'm sorry, I don't have enough information to answer that accurately."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI Inference Model (Groq)</CardTitle>
          <CardDescription>
            Configure server-side Groq LLM parameters and Knowledge Base RAG grounding.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ai-model">Groq Model</Label>
              <select
                id="ai-model"
                value={ai.model}
                onChange={(e) => onChangeAi({ ...ai, model: e.target.value as GroqModelOption })}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="openai/gpt-oss-20b">GPT-OSS 20B (Groq Fast)</option>
                <option value="openai/gpt-oss-120b">GPT-OSS 120B (Groq Flagship)</option>
                <option value="qwen/qwen3.8-27b">Qwen 3.8 27B (Groq)</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-temp">Temperature ({ai.temperature.toFixed(1)})</Label>
              <Input
                id="ai-temp"
                type="number"
                step="0.1"
                min={0}
                max={1.2}
                value={ai.temperature}
                onChange={(e) =>
                  onChangeAi({ ...ai, temperature: Math.min(Math.max(Number(e.target.value), 0), 1.2) })
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ai-max-tokens">Max Response Tokens</Label>
              <Input
                id="ai-max-tokens"
                type="number"
                step={50}
                min={128}
                max={2048}
                value={ai.maxTokens}
                onChange={(e) =>
                  onChangeAi({ ...ai, maxTokens: Math.min(Math.max(Number(e.target.value), 128), 2048) })
                }
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-sm text-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={ai.useRag}
              onChange={(e) => onChangeAi({ ...ai, useRag: e.target.checked })}
              className="h-4 w-4 accent-[#7C5CFC]"
            />
            Ground responses with indexed Knowledge Base chunks (RAG)
          </label>
        </CardContent>
      </Card>
    </div>
  )
}
