import type {
  ChatbotAiConfig,
  ChatbotAppearanceConfig,
  ChatbotBehaviourConfig,
  ChatbotDraftConfig,
  PresetAvatarId,
} from '@/types/studio'

export interface ThemePreset {
  id: string
  name: string
  primaryColor: string
  secondaryColor: string
  surfaceColor: string
  textColor: string
}

export const STUDIO_THEMES: ThemePreset[] = [
  {
    id: 'midnight-violet',
    name: 'Midnight Violet',
    primaryColor: '#7C5CFC',
    secondaryColor: '#22D3EE',
    surfaceColor: '#111827',
    textColor: '#F8FAFC',
  },
  {
    id: 'cyan-slate',
    name: 'Cyan Slate',
    primaryColor: '#0EA5E9',
    secondaryColor: '#22D3EE',
    surfaceColor: '#0F172A',
    textColor: '#F8FAFC',
  },
  {
    id: 'emerald-obsidian',
    name: 'Emerald Obsidian',
    primaryColor: '#10B981',
    secondaryColor: '#34D399',
    surfaceColor: '#111827',
    textColor: '#F8FAFC',
  },
  {
    id: 'amber-charcoal',
    name: 'Amber Charcoal',
    primaryColor: '#F59E0B',
    secondaryColor: '#FBBF24',
    surfaceColor: '#18181B',
    textColor: '#FAFAFA',
  },
  {
    id: 'clean-light',
    name: 'Clean Light',
    primaryColor: '#6D28D9',
    secondaryColor: '#0891B2',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
  },
]

export const PRESET_AVATARS: Array<{ id: PresetAvatarId; label: string }> = [
  { id: 'spark', label: 'Spark' },
  { id: 'bot', label: 'Assistant' },
  { id: 'shield', label: 'Guardian' },
  { id: 'compass', label: 'Guide' },
  { id: 'headphones', label: 'Support' },
  { id: 'zap', label: 'Instant' },
]

export const DEFAULT_BEHAVIOUR: ChatbotBehaviourConfig = {
  systemInstructions:
    'You are a helpful, accurate customer assistant for our business. Answer clearly using only verified business information.',
  personality: 'Helpful, clear, and solution-oriented',
  tone: 'friendly',
  language: 'English',
  formality: 'balanced',
  responseLength: 'medium',
  rulesAndRestrictions: 'Never invent pricing, policies, or guarantees that are not provided.',
  welcomeMessage: 'Hi there! How can I help you today?',
  fallbackResponse:
    "I'm not completely sure about that yet. Please contact our support team for accurate assistance.",
}

export function createDefaultAppearance(chatbotName: string): ChatbotAppearanceConfig {
  return {
    themePreset: 'midnight-violet',
    primaryColor: '#7C5CFC',
    secondaryColor: '#22D3EE',
    surfaceColor: '#111827',
    textColor: '#F8FAFC',
    headerTitle: chatbotName || 'AI Assistant',
    welcomeMessage: 'Hi there! How can I help you today?',
    inputPlaceholder: 'Type your message...',
    position: 'right',
    launcherStyle: 'pill',
    launcherLabel: 'Chat with us',
    fontFamily: 'Inter',
    avatarType: 'preset',
    avatarId: 'spark',
    customAvatarUrl: null,
    showSuggestedQuestions: true,
    widgetSize: 'standard',
    borderRadius: 'rounded',
  }
}

export const DEFAULT_AI_CONFIG: ChatbotAiConfig = {
  provider: 'groq',
  model: 'openai/gpt-oss-20b',
  temperature: 0.4,
  maxTokens: 700,
  useRag: true,
}

export function mergeDraftConfig(
  raw: Partial<ChatbotDraftConfig> | null | undefined,
  chatbotName: string,
): ChatbotDraftConfig {
  return {
    behaviour: {
      ...DEFAULT_BEHAVIOUR,
      ...(raw?.behaviour ?? {}),
    },
    appearance: {
      ...createDefaultAppearance(chatbotName),
      ...(raw?.appearance ?? {}),
    },
    ai: {
      ...DEFAULT_AI_CONFIG,
      ...(raw?.ai ?? {}),
    },
  }
}

export const ALLOWED_AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024 // 2 MB

export function validateAvatarFile(file: File): string | null {
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.type as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
    return 'Unsupported file type. Please upload a PNG, JPEG, or WebP image.'
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return 'File is too large. Maximum allowed avatar size is 2 MB.'
  }
  return null
}
