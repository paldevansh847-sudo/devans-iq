import { useState, type ChangeEvent } from 'react'
import { MessageSquare, Upload } from 'lucide-react'
import { AvatarIcon } from '@/components/studio/ChatbotPreviewWidget'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  PRESET_AVATARS,
  STUDIO_THEMES,
  validateAvatarFile,
  type ThemePreset,
} from '@/lib/studioDefaults'
import { supabase } from '@/lib/supabase'
import type {
  BorderRadiusStyle,
  ChatbotAppearanceConfig,
  LauncherStyle,
  StudioFontFamily,
  WidgetPosition,
  WidgetSize,
} from '@/types/studio'

interface StudioAppearanceTabProps {
  workspaceId: string
  chatbotId: string
  appearance: ChatbotAppearanceConfig
  onChange: (next: ChatbotAppearanceConfig) => void
}

export function StudioAppearanceTab({
  workspaceId,
  chatbotId,
  appearance,
  onChange,
}: StudioAppearanceTabProps) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const update = <K extends keyof ChatbotAppearanceConfig>(
    key: K,
    value: ChatbotAppearanceConfig[K],
  ) => {
    onChange({ ...appearance, [key]: value })
  }

  const applyTheme = (theme: ThemePreset) => {
    onChange({
      ...appearance,
      themePreset: theme.id,
      primaryColor: theme.primaryColor,
      secondaryColor: theme.secondaryColor,
      surfaceColor: theme.surfaceColor,
      textColor: theme.textColor,
    })
  }

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !supabase) return

    const validationError = validateAvatarFile(file)
    if (validationError) {
      setUploadError(validationError)
      return
    }

    setUploadError(null)
    setUploading(true)
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png'
    const filePath = `${workspaceId}/${chatbotId}/avatar-${Date.now()}.${ext}`

    const { error: uploadErr } = await supabase.storage
      .from('chatbot-avatars')
      .upload(filePath, file, { contentType: file.type, upsert: true })

    if (uploadErr) {
      setUploadError(uploadErr.message)
      setUploading(false)
      return
    }

    const { data: urlData } = supabase.storage.from('chatbot-avatars').getPublicUrl(filePath)
    onChange({
      ...appearance,
      avatarType: 'custom',
      customAvatarUrl: urlData.publicUrl,
    })
    setUploading(false)
  }

  return (
    <div className="space-y-6">
      {/* Themes & Colors */}
      <Card>
        <CardHeader>
          <CardTitle>Theme & Colors</CardTitle>
          <CardDescription>
            Choose a predefined theme or customize individual colors. Changes appear immediately in
            Live Preview.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {STUDIO_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => applyTheme(theme)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  appearance.themePreset === theme.id
                    ? 'border-[#7C5CFC] bg-[#7C5CFC]/15 text-[#F8FAFC]'
                    : 'border-white/10 bg-[#080D18] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-white/20"
                  style={{ backgroundColor: theme.primaryColor }}
                />
                {theme.name}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { key: 'primaryColor' as const, label: 'Primary Color' },
              { key: 'secondaryColor' as const, label: 'Secondary Color' },
              { key: 'surfaceColor' as const, label: 'Surface Background' },
              { key: 'textColor' as const, label: 'Text Color' },
            ].map((item) => (
              <div key={item.key} className="space-y-1.5">
                <Label htmlFor={`color-${item.key}`}>{item.label}</Label>
                <div className="flex items-center gap-2">
                  <input
                    id={`color-${item.key}`}
                    type="color"
                    value={appearance[item.key]}
                    onChange={(e) =>
                      onChange({
                        ...appearance,
                        themePreset: 'custom',
                        [item.key]: e.target.value,
                      })
                    }
                    className="h-10 w-12 cursor-pointer rounded-md border border-white/10 bg-transparent p-0.5"
                  />
                  <Input
                    value={appearance[item.key]}
                    onChange={(e) =>
                      onChange({
                        ...appearance,
                        themePreset: 'custom',
                        [item.key]: e.target.value,
                      })
                    }
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Avatar */}
      <Card>
        <CardHeader>
          <CardTitle>Chatbot Avatar</CardTitle>
          <CardDescription>
            Select a built-in icon avatar or upload a custom PNG/JPEG/WebP image (max 2 MB).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {PRESET_AVATARS.map((preset) => {
              const selected =
                appearance.avatarType === 'preset' && appearance.avatarId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      ...appearance,
                      avatarType: 'preset',
                      avatarId: preset.id,
                    })
                  }
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#7C5CFC] bg-[#7C5CFC]/15 text-[#F8FAFC]'
                      : 'border-white/10 bg-[#080D18] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <AvatarIcon
                    avatarType="preset"
                    avatarId={preset.id}
                    customAvatarUrl={null}
                    primaryColor={appearance.primaryColor}
                    size="sm"
                  />
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-white/[0.06] pt-4">
            <AvatarIcon
              avatarType={appearance.avatarType}
              avatarId={appearance.avatarId}
              customAvatarUrl={appearance.customAvatarUrl}
              primaryColor={appearance.primaryColor}
              size="md"
            />
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#182235] px-3 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#1E2B42]">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? 'Uploading...' : 'Upload Custom Avatar'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleAvatarUpload}
                  disabled={uploading}
                />
              </label>
              {appearance.customAvatarUrl && appearance.avatarType === 'custom' && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-2 text-xs"
                  onClick={() => update('avatarType', 'preset')}
                >
                  Use preset instead
                </Button>
              )}
            </div>
          </div>
          {uploadError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
              {uploadError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Text, Layout & Typography */}
      <Card>
        <CardHeader>
          <CardTitle>Header, Launcher & Layout</CardTitle>
          <CardDescription>Control widget text, placement, typography, and sizing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="app-header">Chat Header Title</Label>
              <Input
                id="app-header"
                maxLength={60}
                value={appearance.headerTitle}
                onChange={(e) => update('headerTitle', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="app-placeholder">Chat Input Placeholder</Label>
              <Input
                id="app-placeholder"
                maxLength={100}
                value={appearance.inputPlaceholder}
                onChange={(e) => update('inputPlaceholder', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="app-welcome">Widget Welcome Message</Label>
            <Input
              id="app-welcome"
              maxLength={400}
              value={appearance.welcomeMessage}
              onChange={(e) => update('welcomeMessage', e.target.value)}
            />
          </div>

          {/* Launcher Button Text & Live Preview */}
          <div className="rounded-xl border border-white/[0.08] bg-[#080D18] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-[220px] flex-1 space-y-2">
                <Label htmlFor="app-launcher-label">
                  Floating Launcher Text{' '}
                  <span className="text-xs font-normal text-[#94A3B8]">
                    (replaces &ldquo;Chat with us&rdquo;)
                  </span>
                </Label>
                <Input
                  id="app-launcher-label"
                  maxLength={30}
                  placeholder="e.g. Need help?"
                  value={appearance.launcherLabel}
                  onChange={(e) =>
                    onChange({
                      ...appearance,
                      launcherStyle: 'pill',
                      launcherLabel: e.target.value,
                    })
                  }
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-[#94A3B8]">Quick presets:</span>
                  {['Chat with us', 'Need help?', 'Ask AI', 'Live Support'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...appearance,
                          launcherStyle: 'pill',
                          launcherLabel: preset,
                        })
                      }
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
                        appearance.launcherLabel === preset && appearance.launcherStyle === 'pill'
                          ? 'border-[#7C5CFC] bg-[#7C5CFC]/20 text-[#F8FAFC]'
                          : 'border-white/10 text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <span className="text-[11px] text-[#94A3B8]">Button Preview</span>
                <div
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
                  style={{
                    background: `linear-gradient(135deg, ${appearance.primaryColor}, ${appearance.secondaryColor})`,
                  }}
                >
                  <MessageSquare className="h-4 w-4" />
                  {appearance.launcherStyle === 'pill' && (
                    <span>{appearance.launcherLabel || 'Chat with us'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="app-pos">Widget Position</Label>
              <select
                id="app-pos"
                value={appearance.position}
                onChange={(e) => update('position', e.target.value as WidgetPosition)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="right">Bottom Right</option>
                <option value="left">Bottom Left</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="app-launcher">Launcher Style</Label>
              <select
                id="app-launcher"
                value={appearance.launcherStyle}
                onChange={(e) => update('launcherStyle', e.target.value as LauncherStyle)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="pill">Pill with Label</option>
                <option value="icon">Compact Icon</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="app-font">Typography</Label>
              <select
                id="app-font"
                value={appearance.fontFamily}
                onChange={(e) => update('fontFamily', e.target.value as StudioFontFamily)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="Inter">Inter</option>
                <option value="System UI">System UI</option>
                <option value="Georgia">Georgia</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="app-size">Widget Size</Label>
              <select
                id="app-size"
                value={appearance.widgetSize}
                onChange={(e) => update('widgetSize', e.target.value as WidgetSize)}
                className="flex h-10 w-full rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="large">Large</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="app-radius">Corner Style</Label>
            <select
              id="app-radius"
              value={appearance.borderRadius}
              onChange={(e) => update('borderRadius', e.target.value as BorderRadiusStyle)}
              className="flex h-10 w-full max-w-xs rounded-lg border border-white/10 bg-[#080D18] px-3 text-sm text-[#F8FAFC]"
            >
              <option value="sharp">Sharp</option>
              <option value="rounded">Rounded</option>
              <option value="pill">Soft Pill</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 pt-2 text-sm text-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={appearance.showSuggestedQuestions}
              onChange={(e) => update('showSuggestedQuestions', e.target.checked)}
              className="h-4 w-4 rounded border-white/20 accent-[#7C5CFC]"
            />
            Show suggested questions in chat widget
          </label>

          <label className="flex items-start gap-2.5 pt-1 text-sm text-[#F8FAFC] cursor-pointer">
            <input
              type="checkbox"
              checked={appearance.showBranding !== false}
              onChange={(e) => update('showBranding', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-white/20 accent-[#7C5CFC]"
            />
            <span>
              Show &ldquo;Powered by DEVANS IQ&rdquo; widget badge
              <span className="block text-xs text-[#94A3B8]">
                Removing branding requires a Pro or Business plan (enforced server-side on the public widget).
              </span>
            </span>
          </label>
        </CardContent>
      </Card>
    </div>
  )
}
