-- Run with the database read-query tool; every result must be true.
SELECT
  (SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)
   FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
   JOIN pg_namespace n ON n.oid = t.typnamespace
   WHERE n.nspname = 'public' AND t.typname = 'origem_prompt')
    = ARRAY['RECIPE', 'CHAT'] AS enum_recipe_chat,
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registos_auditoria'
      AND column_name = 'origem_prompt' AND udt_name = 'origem_prompt'
      AND is_nullable = 'NO' AND column_default = '''RECIPE''::origem_prompt')
    AS origem_obrigatoria_default_recipe,
  EXISTS (SELECT 1 FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    WHERE i.indrelid = 'public.registos_auditoria'::regclass
      AND c.relname = 'registos_auditoria_pedido_recipe_unique'
      AND i.indisunique AND i.indisvalid
      AND pg_get_expr(i.indpred, i.indrelid) = '(origem_prompt = ''RECIPE''::origem_prompt)'
      AND pg_get_indexdef(i.indexrelid, 1, true) = 'pedido_id'
      AND i.indnkeyatts = 1) AS recipe_unico_por_pedido,
  NOT EXISTS (SELECT 1 FROM pg_index i
    WHERE i.indrelid = 'public.registos_auditoria'::regclass
      AND i.indisunique AND i.indpred IS NULL AND i.indnkeyatts = 1
      AND pg_get_indexdef(i.indexrelid, 1, true) = 'pedido_id')
    AS chat_permite_varios_por_pedido,
  (SELECT relrowsecurity FROM pg_class
    WHERE oid = 'public.registos_auditoria'::regclass) AS rls_ativa,
  (SELECT count(*) = 2 AND bool_and(
      roles = ARRAY['authenticated']::name[] AND permissive = 'PERMISSIVE'
      AND ((policyname = 'auditoria propria ver' AND cmd = 'SELECT'
        AND qual = '(EXISTS ( SELECT 1
   FROM pedidos_receita p
  WHERE ((p.id = registos_auditoria.pedido_id) AND (p.utilizador_id = auth.uid()))))'
        AND with_check IS NULL)
      OR (policyname = 'auditoria propria criar' AND cmd = 'INSERT'
        AND qual IS NULL AND with_check = '(EXISTS ( SELECT 1
   FROM pedidos_receita p
  WHERE ((p.id = registos_auditoria.pedido_id) AND (p.utilizador_id = auth.uid()))))')))
    FROM pg_policies WHERE schemaname = 'public' AND tablename = 'registos_auditoria')
    AS politicas_inalteradas_sem_update_delete;