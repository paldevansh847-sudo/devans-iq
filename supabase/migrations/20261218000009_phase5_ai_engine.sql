-- ============================================================================
-- DEVANS IQ — Phase 5 AI Engine Migration (Conversations, Messages, Usage)
-- ============================================================================

-- 1. Enums
DO $$ BEGIN
  CREATE TYPE public.conversation_source AS ENUM ('studio_preview', 'widget');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.message_role AS ENUM ('user', 'assistant', 'system');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Conversations Table
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chatbot_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  visitor_id text,
  source public.conversation_source NOT NULL DEFAULT 'studio_preview',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_conversations_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE,
  UNIQUE (id, workspace_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_bot_updated
  ON public.conversations(chatbot_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_conversations_ws_created
  ON public.conversations(workspace_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON public.conversations;
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Messages Table
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  workspace_id uuid NOT NULL,
  role public.message_role NOT NULL,
  content text NOT NULL,
  tokens_in int NOT NULL DEFAULT 0,
  tokens_out int NOT NULL DEFAULT 0,
  model text,
  citations jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_messages_conv_ws
    FOREIGN KEY (conversation_id, workspace_id)
    REFERENCES public.conversations(id, workspace_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_conv_created
  ON public.messages(conversation_id, created_at ASC);

-- 4. Chatbot Monthly Usage Table
CREATE TABLE IF NOT EXISTS public.chatbot_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  chatbot_id uuid NOT NULL,
  period_start date NOT NULL,
  messages_count int NOT NULL DEFAULT 0,
  tokens_used bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_chatbot_usage_bot_ws
    FOREIGN KEY (chatbot_id, workspace_id)
    REFERENCES public.chatbots(id, workspace_id)
    ON DELETE CASCADE,
  UNIQUE (chatbot_id, period_start)
);

CREATE INDEX IF NOT EXISTS idx_chatbot_usage_ws_period
  ON public.chatbot_usage(workspace_id, period_start DESC);

DROP TRIGGER IF EXISTS trg_chatbot_usage_updated_at ON public.chatbot_usage;
CREATE TRIGGER trg_chatbot_usage_updated_at
  BEFORE UPDATE ON public.chatbot_usage
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Enable RLS (Members can read; writes strictly via service_role server pipeline)
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chatbot_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conversations_select_member" ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "messages_select_member" ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

CREATE POLICY "chatbot_usage_select_member" ON public.chatbot_usage
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

-- 6. Server-Only RPC to atomically persist chat turn + usage
CREATE OR REPLACE FUNCTION public.record_chat_turn(
  p_chatbot_id uuid,
  p_conversation_id uuid DEFAULT NULL,
  p_source public.conversation_source DEFAULT 'studio_preview',
  p_visitor_id text DEFAULT NULL,
  p_user_message text DEFAULT '',
  p_assistant_message text DEFAULT '',
  p_model text DEFAULT 'openai/gpt-oss-20b',
  p_tokens_in int DEFAULT 0,
  p_tokens_out int DEFAULT 0,
  p_citations jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_ws_id uuid;
  v_conv_id uuid;
  v_period date := date_trunc('month', now())::date;
BEGIN
  IF current_user <> 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT workspace_id INTO v_ws_id
  FROM public.chatbots
  WHERE id = p_chatbot_id;

  IF v_ws_id IS NULL THEN
    RAISE EXCEPTION 'Chatbot not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_conversation_id IS NOT NULL THEN
    SELECT id INTO v_conv_id
    FROM public.conversations
    WHERE id = p_conversation_id
      AND chatbot_id = p_chatbot_id
      AND workspace_id = v_ws_id;
  END IF;

  IF v_conv_id IS NULL THEN
    INSERT INTO public.conversations (chatbot_id, workspace_id, visitor_id, source)
    VALUES (p_chatbot_id, v_ws_id, p_visitor_id, p_source)
    RETURNING id INTO v_conv_id;
  ELSE
    UPDATE public.conversations SET updated_at = now() WHERE id = v_conv_id;
  END IF;

  INSERT INTO public.messages (conversation_id, workspace_id, role, content, model)
  VALUES (v_conv_id, v_ws_id, 'user', p_user_message, p_model);

  INSERT INTO public.messages (
    conversation_id,
    workspace_id,
    role,
    content,
    tokens_in,
    tokens_out,
    model,
    citations
  )
  VALUES (
    v_conv_id,
    v_ws_id,
    'assistant',
    p_assistant_message,
    GREATEST(p_tokens_in, 0),
    GREATEST(p_tokens_out, 0),
    p_model,
    COALESCE(p_citations, '[]'::jsonb)
  );

  INSERT INTO public.chatbot_usage (workspace_id, chatbot_id, period_start, messages_count, tokens_used)
  VALUES (
    v_ws_id,
    p_chatbot_id,
    v_period,
    1,
    GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0)
  )
  ON CONFLICT (chatbot_id, period_start) DO UPDATE
    SET messages_count = public.chatbot_usage.messages_count + 1,
        tokens_used = public.chatbot_usage.tokens_used + GREATEST(p_tokens_in, 0) + GREATEST(p_tokens_out, 0),
        updated_at = now();

  RETURN v_conv_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_chat_turn(uuid, uuid, public.conversation_source, text, text, text, text, int, int, jsonb) TO service_role;
