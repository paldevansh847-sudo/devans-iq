-- ============================================================================
-- DEVANS IQ — Phase 3 Fix: Avatar Storage SELECT + split_part() RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "avatar_select_public" ON storage.objects;
CREATE POLICY "avatar_select_public" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'chatbot-avatars');

DROP POLICY IF EXISTS "avatar_insert_workspace_member" ON storage.objects;
CREATE POLICY "avatar_insert_workspace_member" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chatbot-avatars'
    AND split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_workspace_member((split_part(name, '/', 1))::uuid)
  );

DROP POLICY IF EXISTS "avatar_update_workspace_member" ON storage.objects;
CREATE POLICY "avatar_update_workspace_member" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'chatbot-avatars'
    AND split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_workspace_member((split_part(name, '/', 1))::uuid)
  );

DROP POLICY IF EXISTS "avatar_delete_workspace_member" ON storage.objects;
CREATE POLICY "avatar_delete_workspace_member" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'chatbot-avatars'
    AND split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_workspace_member((split_part(name, '/', 1))::uuid)
  );
