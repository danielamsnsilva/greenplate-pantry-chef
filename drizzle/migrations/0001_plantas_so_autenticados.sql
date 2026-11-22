DROP POLICY "plantas publicas" ON public.plantas;
REVOKE SELECT ON public.plantas FROM anon;
CREATE POLICY "plantas para utilizadores autenticados" ON public.plantas FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);