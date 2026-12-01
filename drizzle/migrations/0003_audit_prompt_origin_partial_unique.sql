CREATE TYPE public.origem_prompt AS ENUM ('RECIPE', 'CHAT');
ALTER TABLE public.registos_auditoria
  ADD COLUMN origem_prompt public.origem_prompt NOT NULL DEFAULT 'RECIPE';
CREATE UNIQUE INDEX registos_auditoria_pedido_recipe_unique
  ON public.registos_auditoria (pedido_id)
  WHERE origem_prompt = 'RECIPE'::public.origem_prompt;
ALTER TABLE public.registos_auditoria
  DROP CONSTRAINT registos_auditoria_pedido_id_key;