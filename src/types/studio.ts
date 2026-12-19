export type ToneOption = 'friendly' | 'professional' | 'concise' | 'enthusiastic' | 'empathetic'
export type FormalityOption = 'casual' | 'balanced' | 'formal'
export type ResponseLengthOption = 'short' | 'medium' | 'detailed'
export type WidgetPosition = 'left' | 'right'
export type LauncherStyle = 'icon' | 'pill'
export type WidgetSize = 'compact' | 'standard' | 'large'
export type BorderRadiusStyle = 'sharp' | 'rounded' | 'pill'
export type PresetAvatarId = 'spark' | 'bot' | 'shield' | 'compass' | 'headphones' | 'zap'
export type StudioFontFamily = 'Inter' | 'System UI' | 'Georgia' | 'JetBrains Mono'

export interface ChatbotBehaviourConfig {
  systemInstructions: string
  personality: string
  tone: ToneOption
  language: string
  formality: FormalityOption
  responseLength: ResponseLengthOption
  rulesAndRestrictions: string
  welcomeMessage: string
  fallbackResponse: string
}

export interface ChatbotAppearanceConfig {
  themePreset: string
  primaryColor: string
  secondaryColor: string
  surfaceColor: string
  textColor: string
  headerTitle: string
  welcomeMessage: string
  inputPlaceholder: string
  position: WidgetPosition
  launcherStyle: LauncherStyle
  launcherLabel: string
  fontFamily: StudioFontFamily
  avatarType: 'preset' | 'custom'
  avatarId: PresetAvatarId
  customAvatarUrl: string | null
  showSuggestedQuestions: boolean
  showBranding?: boolean
  widgetSize: WidgetSize
  borderRadius: BorderRadiusStyle
}

export type GroqModelOption =
  | 'openai/gpt-oss-20b'
  | 'openai/gpt-oss-120b'
  | 'qwen/qwen3.8-27b'

export interface ChatbotAiConfig {
  provider: 'groq'
  model: GroqModelOption
  temperature: number
  maxTokens: number
  useRag: boolean
}

export interface ChatbotDraftConfig {
  behaviour: ChatbotBehaviourConfig
  appearance: ChatbotAppearanceConfig
  ai: ChatbotAiConfig
}

export interface ChatbotSettingsRow {
  id: string
  chatbot_id: string
  workspace_id: string
  draft_config: ChatbotDraftConfig
  published_config: ChatbotDraftConfig | null
  version: number
  updated_at: string
}

export interface SuggestedQuestion {
  id: string
  chatbot_id: string
  workspace_id: string
  question: string
  sort_order: number
  enabled: boolean
  created_at: string
  updated_at: string
}
