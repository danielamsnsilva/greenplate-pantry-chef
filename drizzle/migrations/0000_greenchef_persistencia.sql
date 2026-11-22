CREATE TYPE public.estado_seguranca AS ENUM ('SEGURA','SEGURA_COM_RESTRICOES','TOXICA','DESCONHECIDA');
CREATE TYPE public.dificuldade AS ENUM ('FACIL','MEDIA','DIFICIL');

CREATE TABLE public.perfis (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.perfis TO authenticated;
GRANT ALL ON public.perfis TO service_role;
ALTER TABLE public.perfis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "perfil proprio ver" ON public.perfis FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "perfil proprio editar" ON public.perfis FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.criar_perfil() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.perfis (id, nome, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)), NEW.email);
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.criar_perfil();

CREATE TABLE public.plantas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  nome_comum text NOT NULL,
  nome_cientifico text NOT NULL,
  nivel_confianca real NOT NULL DEFAULT 0,
  estado_seguranca public.estado_seguranca NOT NULL DEFAULT 'DESCONHECIDA',
  regra_termica_obrigatoria text,
  selo_toxicidade text NOT NULL DEFAULT '',
  aviso_critico text,
  requisito_preparacao text,
  caracteristicas_botanicas text[] NOT NULL DEFAULT '{}',
  imagem_url text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.plantas TO anon, authenticated;
GRANT ALL ON public.plantas TO service_role;
ALTER TABLE public.plantas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plantas publicas" ON public.plantas FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.pedidos_receita (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  utilizador_id uuid NOT NULL,
  planta_id uuid NOT NULL REFERENCES public.plantas(id),
  lista_ingredientes text[] NOT NULL DEFAULT '{}',
  responsabilidade_confirmada boolean NOT NULL DEFAULT false,
  data_hora_pedido timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.pedidos_receita TO authenticated;
GRANT ALL ON public.pedidos_receita TO service_role;
ALTER TABLE public.pedidos_receita ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pedidos proprios ver" ON public.pedidos_receita FOR SELECT TO authenticated USING (auth.uid() = utilizador_id);
CREATE POLICY "pedidos proprios criar" ON public.pedidos_receita FOR INSERT TO authenticated WITH CHECK (auth.uid() = utilizador_id);

CREATE TABLE public.receitas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  utilizador_id uuid NOT NULL,
  pedido_id uuid NOT NULL UNIQUE REFERENCES public.pedidos_receita(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  subtitulo text NOT NULL DEFAULT '',
  tempo_preparacao_min integer NOT NULL DEFAULT 0,
  dificuldade public.dificuldade NOT NULL DEFAULT 'FACIL',
  ingredientes_formatados jsonb NOT NULL DEFAULT '[]',
  passos_confeccao jsonb NOT NULL DEFAULT '[]',
  aviso_termico_destacado text,
  is_infusao_base boolean NOT NULL DEFAULT false,
  guardada_favoritos boolean NOT NULL DEFAULT false,
  imagem_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.receitas TO authenticated;
GRANT ALL ON public.receitas TO service_role;
ALTER TABLE public.receitas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "receitas proprias ver" ON public.receitas FOR SELECT TO authenticated USING (auth.uid() = utilizador_id);
CREATE POLICY "receitas proprias criar" ON public.receitas FOR INSERT TO authenticated WITH CHECK (auth.uid() = utilizador_id);
CREATE POLICY "receitas proprias editar" ON public.receitas FOR UPDATE TO authenticated USING (auth.uid() = utilizador_id) WITH CHECK (auth.uid() = utilizador_id);

CREATE TABLE public.registos_auditoria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pedido_id uuid NOT NULL UNIQUE REFERENCES public.pedidos_receita(id) ON DELETE CASCADE,
  prompt_enviado text NOT NULL,
  resposta_bruta_llm jsonb NOT NULL DEFAULT '{}',
  "timestamp" timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.registos_auditoria TO authenticated;
GRANT ALL ON public.registos_auditoria TO service_role;
ALTER TABLE public.registos_auditoria ENABLE ROW LEVEL SECURITY;
CREATE POLICY "auditoria propria ver" ON public.registos_auditoria FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.pedidos_receita p WHERE p.id = pedido_id AND p.utilizador_id = auth.uid()));
CREATE POLICY "auditoria propria criar" ON public.registos_auditoria FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.pedidos_receita p WHERE p.id = pedido_id AND p.utilizador_id = auth.uid()));

INSERT INTO public.plantas (codigo, nome_comum, nome_cientifico, nivel_confianca, estado_seguranca, regra_termica_obrigatoria, selo_toxicidade, aviso_critico, requisito_preparacao, caracteristicas_botanicas, imagem_url) VALUES
('SAFE_DANDELION','Dente-de-Leão','Taraxacum officinale',98.4,'SEGURA_COM_RESTRICOES','Ferver durante 5 minutos antes de qualquer consumo alimentar.','COMESTÍVEL · REGRA TÉRMICA OBRIGATÓRIA','Planta selvagem comestível com elevado teor de potássio, ferro e vitaminas A/C. Exige neutralização térmica de lactonas amargas e eliminação de potenciais parasitas.','Ferver obrigatoriamente durante 5 minutos em água abundante com uma pitada de sal marinho antes de integrar em receitas.',
 ARRAY['Roseta basal com folhas dentadas profundas em forma de lança','Flor amarela composta solitária sobre haste oca sem nós','Seiva leitosa (látex) inócua libertada ao cortar o pecíolo','Nenhum caule aéreo ramificado verdadeiro presente'],'/images/dente_de_leao_plant_1793310576315.jpg'),
('TOXIC_HEMLOCK','Cicuta Maior','Conium maculatum',99.2,'TOXICA',NULL,'ALTAMENTE TÓXICA · PERIGO MORTAL','PERIGO EXTREMO: Contém alcaloides neurotóxicos violentos (coniina e gama-coniceína). A ingestão de pequenas porções causa paralisia do sistema nervoso central e falência respiratória fatal.',NULL,
 ARRAY['Manchas purpúreas ou avermelhadas distintivas no caule','Caule cilíndrico, oco, liso e sem pelos','Flores brancas reunidas em umbelas compostas tipo guarda-chuva','Odor desagradável que se intensifica quando esmagada'],'/images/cicuta_toxic_plant_1793310576891.jpg');