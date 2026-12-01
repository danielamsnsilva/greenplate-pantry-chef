-- Run with the database read-query tool; every result must be true.
SELECT
  (SELECT array_agg(e.enumlabel::text ORDER BY e.enumsortorder)
   FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
   JOIN pg_namespace n ON n.oid = t.typnamespace
   WHERE n.nspname = 'public' AND t.typname = 'origem_prompt')
    = ARRAY['RECIPE', 'CHAT', 'BLOQUEIO_TOXICA', 'BLOQUEIO_DESCONHECIDA', 'INPUT_REJEITADO'] AS enum_origens,
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registos_auditoria'
      AND column_name = 'origem_prompt' AND udt_name = 'origem_prompt'
      AND is_nullable = 'NO' AND column_default = '''RECIPE''::origem_prompt')
    AS origem_obrigatoria_default_recipe,
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registos_auditoria'
      AND column_name = 'utilizador_id' AND is_nullable = 'NO') AS auditoria_tem_utilizador,
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'registos_auditoria'
      AND column_name = 'pedido_id' AND is_nullable = 'YES') AS pedido_opcional_nos_bloqueios,
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.registos_auditoria'::regclass
      AND conname = 'registos_auditoria_pedido_obrigatorio' AND contype = 'c') AS recipe_chat_exigem_pedido,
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
    WHERE oid = 'public.registos_auditoria'::regclass) AS rls_auditoria_ativa,
  (SELECT count(*) = 2 AND bool_and(roles = ARRAY['authenticated']::name[] AND cmd IN ('SELECT', 'INSERT'))
    FROM pg_policies WHERE schemaname = 'public' AND tablename = 'registos_auditoria')
    AS auditoria_sem_update_delete,
  (SELECT relrowsecurity FROM pg_class
    WHERE oid = 'public.mensagens_chat'::regclass) AS rls_mensagens_ativa,
  (SELECT count(*) = 2 AND bool_and(roles = ARRAY['authenticated']::name[] AND cmd IN ('SELECT', 'INSERT'))
    FROM pg_policies WHERE schemaname = 'public' AND tablename = 'mensagens_chat')
    AS mensagens_imutaveis,
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.mensagens_chat'::regclass
      AND conname = 'mensagens_chat_utilizador_max_250' AND contype = 'c') AS mensagem_utilizador_max_250,
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.mensagens_chat'::regclass AND contype = 'f'
      AND confrelid = 'public.receitas'::regclass AND confdeltype = 'c') AS mensagens_apagadas_com_receita;
