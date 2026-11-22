ALTER TABLE public.plantas ADD COLUMN criada_por uuid;
GRANT INSERT ON public.plantas TO authenticated;
CREATE POLICY "plantas criar por autenticados" ON public.plantas FOR INSERT TO authenticated WITH CHECK (criada_por = auth.uid());