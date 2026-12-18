-- ============================================================================
-- DEVANS IQ — Phase 3 Chatbot Studio Migration (Forward-Only)
-- Adds: chatbot_settings (with optimistic version concurrency),
-- chatbot_suggested_questions (normalized & ordered), auto-provisioning trigger,
-- strict composite FKs, RLS policies, and validated avatar storage bucket.
-- ============================================================================

-- 1. Normalized Chatbot Settings Table
CREATE TABLE IF NOT EXISTS public.chatbot_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL UNIQUE,
  workspace_id uuid NOT NULL,
  draft_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_config jsonb,
  version int NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_chatbot_settings_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_chatbot_settings_ws
  ON public.chatbot_settings(workspace_id);

DROP TRIGGER IF EXISTS trg_chatbot_settings_updated_at ON public.chatbot_settings;
CREATE TRIGGER trg_chatbot_settings_updated_at
  BEFORE UPDATE ON public.chatbot_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Optimistic concurrency: automatically bump version on update when caller matches current version
CREATE OR REPLACE FUNCTION public.bump_chatbot_settings_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.version IS DISTINCT FROM OLD.version THEN
    RAISE EXCEPTION 'Version mismatch: settings were modified elsewhere. Reload to get the latest version.'
      USING ERRCODE = '40001';
  END IF;
  NEW.version := OLD.version + 1;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chatbot_settings_version ON public.chatbot_settings;
CREATE TRIGGER trg_chatbot_settings_version
  BEFORE UPDATE ON public.chatbot_settings
  FOR EACH ROW EXECUTE FUNCTION public.bump_chatbot_settings_version();

-- 2. Normalized Suggested Questions Table
CREATE TABLE IF NOT EXISTS public.chatbot_suggested_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  question text NOT NULL CHECK (char_length(trim(question)) >= 1 AND char_length(question) <= 200),
  sort_order int NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_suggested_questions_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_suggested_questions_bot_order
  ON public.chatbot_suggested_questions(chatbot_id, sort_order ASC);

DROP TRIGGER IF EXISTS trg_suggested_questions_updated_at ON public.chatbot_suggested_questions;
CREATE TRIGGER trg_suggested_questions_updated_at
  BEFORE UPDATE ON public.chatbot_suggested_questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Auto-provision default chatbot_settings on chatbot creation
CREATE OR REPLACE FUNCTION public.handle_new_chatbot_settings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.chatbot_settings (chatbot_id, workspace_id, draft_config)
  VALUES (
    NEW.id,
    NEW.workspace_id,
    jsonb_build_object(
      'behaviour', jsonb_build_object(
        'systemInstructions', 'You are a helpful, accurate customer assistant for our business. Answer clearly using only verified business information.',
        'personality', 'Helpful, clear, and solution-oriented',
        'tone', 'friendly',
        'language', 'English',
        'formality', 'balanced',
        'responseLength', 'medium',
        'rulesAndRestrictions', 'Never invent pricing, policies, or guarantees that are not provided.',
        'welcomeMessage', 'Hi there! How can I help you today?',
        'fallbackResponse', 'I''m not completely sure about that yet. Please contact our support team for accurate assistance.'
      ),
      'appearance', jsonb_build_object(
        'themePreset', 'midnight-violet',
        'primaryColor', '#7C5CFC',
        'secondaryColor', '#22D3EE',
        'surfaceColor', '#111827',
        'textColor', '#F8FAFC',
        'headerTitle', NEW.name,
        'welcomeMessage', 'Hi there! How can I help you today?',
        'inputPlaceholder', 'Type your message...',
        'position', 'right',
        'launcherStyle', 'pill',
        'launcherLabel', 'Chat with us',
        'fontFamily', 'Inter',
        'avatarType', 'preset',
        'avatarId', 'spark',
        'customAvatarUrl', null,
        'showSuggestedQuestions', true,
        'widgetSize', 'standard',
        'borderRadius', 'rounded'
      )
    )
  )
  ON CONFLICT (chatbot_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chatbots_default_settings ON public.chatbots;
CREATE TRIGGER trg_chatbots_default_settings
  AFTER INSERT ON public.chatbots
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_chatbot_settings();

-- Backfill existing chatbots created in Phases 1-2
INSERT INTO public.chatbot_settings (chatbot_id, workspace_id, draft_config)
SELECT
  c.id,
  c.workspace_id,
  jsonb_build_object(
    'behaviour', jsonb_build_object(
      'systemInstructions', 'You are a helpful, accurate customer assistant for our business. Answer clearly using only verified business information.',
      'personality', 'Helpful, clear, and solution-oriented',
      'tone', 'friendly',
      'language', 'English',
      'formality', 'balanced',
      'responseLength', 'medium',
      'rulesAndRestrictions', 'Never invent pricing, policies, or guarantees that are not provided.',
      'welcomeMessage', 'Hi there! How can I help you today?',
      'fallbackResponse', 'I''m not completely sure about that yet. Please contact our support team for accurate assistance.'
    ),
    'appearance', jsonb_build_object(
      'themePreset', 'midnight-violet',
      'primaryColor', '#7C5CFC',
      'secondaryColor', '#22D3EE',
      'surfaceColor', '#111827',
      'textColor', '#F8FAFC',
      'headerTitle', c.name,
      'welcomeMessage', 'Hi there! How can I help you today?',
      'inputPlaceholder', 'Type your message...',
      'position', 'right',
      'launcherStyle', 'pill',
      'launcherLabel', 'Chat with us',
      'fontFamily', 'Inter',
      'avatarType', 'preset',
      'avatarId', 'spark',
      'customAvatarUrl', null,
      'showSuggestedQuestions', true,
      'widgetSize', 'standard',
      'borderRadius', 'rounded'
    )
  )
FROM public.chatbots c
WHERE NOT EXISTS (
  SELECT 1 FROM public.chatbot_settings cs WHERE cs.chatbot_id = c.id
);

-- 4. Enable RLS and Explicit Per-Operation Policies
ALTER TABLE public.chatbot_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chatbot_suggested_questions ENABLE ROW LEVEL SECURITY;

-- chatbot_settings
CREATE POLICY "chatbot_settings_select_member" ON public.chatbot_settings
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "chatbot_settings_insert_member" ON public.chatbot_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "chatbot_settings_update_member" ON public.chatbot_settings
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "chatbot_settings_delete_member" ON public.chatbot_settings
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- chatbot_suggested_questions
CREATE POLICY "suggested_questions_select_member" ON public.chatbot_suggested_questions
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "suggested_questions_insert_member" ON public.chatbot_suggested_questions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "suggested_questions_update_member" ON public.chatbot_suggested_questions
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

CREATE POLICY "suggested_questions_delete_member" ON public.chatbot_suggested_questions
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- 5. Storage Bucket & RLS for Custom Chatbot Avatars (2MB max, PNG/JPEG/WEBP)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'chatbot-avatars',
  'chatbot-avatars',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

-- Path format enforced: <workspace_id>/<chatbot_id>/<filename>
DROP POLICY IF EXISTS "avatar_insert_workspace_member" ON storage.objects;
CREATE POLICY "avatar_insert_workspace_member" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chatbot-avatars'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "avatar_update_workspace_member" ON storage.objects;
CREATE POLICY "avatar_update_workspace_member" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'chatbot-avatars'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "avatar_delete_workspace_member" ON storage.objects;
CREATE POLICY "avatar_delete_workspace_member" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'chatbot-avatars'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
  );
