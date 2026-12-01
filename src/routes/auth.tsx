import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Eye, EyeOff, FlaskConical, Sprout } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSessao } from "@/greenchef/useSessao";
import { LIMITE_RECEITAS_TRIAL, traduzirErroAuth } from "@/greenchef/sessao";

type Modo = "entrar" | "registar" | "recuperar" | "nova-password";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: z.object({
    modo: z.enum(["entrar", "registar", "recuperar", "nova-password"]).optional(),
  }),
  head: () => ({
    meta: [
      { title: "Entrar · GreenChef" },
      { name: "description", content: "Entre, crie conta ou experimente o GreenChef sem conta." },
      { property: "og:title", content: "Entrar · GreenChef" },
      {
        property: "og:description",
        content: "Entre, crie conta ou experimente o GreenChef sem conta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const TITULOS: Record<Modo, string> = {
  entrar: "Entrar",
  registar: "Criar conta",
  recuperar: "Recuperar palavra-passe",
  "nova-password": "Definir nova palavra-passe",
};

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const { user, pronto, anonimo } = useSessao();
  const [modo, setModo] = useState<Modo>(search.modo ?? "entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);

  // O link do email de recuperação abre esta página com uma sessão de recuperação.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") setModo("nova-password");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Quem já tem conta não precisa desta página (exceto para definir nova palavra-passe).
  useEffect(() => {
    if (pronto && user && !anonimo && modo !== "nova-password")
      navigate({ to: "/", replace: true });
  }, [pronto, user, anonimo, modo, navigate]);

  function mudarModo(m: Modo) {
    setModo(m);
    setPassword("");
  }

  async function submeter(e: React.FormEvent) {
    e.preventDefault();
    setAEnviar(true);
    try {
      if (modo === "registar") {
        if (anonimo) {
          // Converte a sessão experimental em conta: o mesmo utilizador mantém receitas e auditoria.
          // O Supabase exige confirmar o email antes de definir a palavra-passe; o link do email
          // volta a esta página no modo "nova-password".
          const { error } = await supabase.auth.updateUser(
            { email, data: { nome } },
            { emailRedirectTo: `${window.location.origin}/auth?modo=nova-password` },
          );
          if (error) throw error;
          if (user) await supabase.from("perfis").update({ nome }).eq("id", user.id);
          toast.success(
            "Enviámos um email de confirmação. Abra o link para definir a palavra-passe — as receitas do modo experimental ficam consigo.",
          );
          navigate({ to: "/" });
        } else {
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin, data: { nome } },
          });
          if (error) throw error;
          if (data.session) {
            navigate({ to: "/" });
          } else {
            toast.success("Conta criada. Confirme o email para entrar.");
            mudarModo("entrar");
          }
        }
      } else if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/" });
      } else if (modo === "recuperar") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth?modo=nova-password`,
        });
        if (error) throw error;
        // Mesma resposta exista ou não a conta, para não revelar emails registados.
        toast.success(
          "Se existir uma conta com este email, vai receber um link para definir nova palavra-passe.",
        );
        mudarModo("entrar");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        toast.success("Palavra-passe atualizada.");
        navigate({ to: "/" });
      }
    } catch (err) {
      toast.error(traduzirErroAuth(err));
    } finally {
      setAEnviar(false);
    }
  }

  async function experimentar() {
    setAEnviar(true);
    try {
      if (!user) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
      }
      toast.success("Modo experimental ativo. Pode criar conta mais tarde sem perder nada.");
      navigate({ to: "/" });
    } catch (err) {
      toast.error(traduzirErroAuth(err));
    } finally {
      setAEnviar(false);
    }
  }

  const pedeEmail = modo !== "nova-password";
  const pedePassword = modo !== "recuperar" && !(modo === "registar" && anonimo);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4 py-8">
      <div className="w-full max-w-sm space-y-3">
        <form onSubmit={submeter} className="bg-card rounded-2xl border p-6 shadow-sm space-y-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-foreground">
            <Sprout className="w-5 h-5 text-primary" /> GreenChef
          </Link>
          <h1 className="text-xl font-semibold text-foreground">{TITULOS[modo]}</h1>

          {anonimo && modo === "registar" && (
            <p className="text-sm text-muted-foreground">
              Está em modo experimental. Ao criar conta, as receitas que já gerou passam para a sua
              conta. Depois de confirmar o email, define a palavra-passe.
            </p>
          )}
          {modo === "recuperar" && (
            <p className="text-sm text-muted-foreground">
              Indique o email da conta e enviamos um link para definir uma nova palavra-passe.
            </p>
          )}

          {modo === "registar" && (
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome</Label>
              <Input
                id="nome"
                autoComplete="name"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                maxLength={80}
              />
            </div>
          )}
          {pedeEmail && (
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value.trim())}
                required
              />
            </div>
          )}
          {pedePassword && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">
                  {modo === "nova-password" ? "Nova palavra-passe" : "Palavra-passe"}
                </Label>
                {modo === "entrar" && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground underline"
                    onClick={() => mudarModo("recuperar")}
                  >
                    Esqueceu-se?
                  </button>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={verPassword ? "text" : "password"}
                  minLength={6}
                  className="pr-10"
                  autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setVerPassword(!verPassword)}
                  aria-label={verPassword ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-muted-foreground"
                >
                  {verPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {modo !== "entrar" && (
                <p className="text-xs text-muted-foreground">Mínimo de 6 caracteres.</p>
              )}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={aEnviar}>
            {aEnviar
              ? "Aguarde…"
              : modo === "recuperar"
                ? "Enviar link"
                : modo === "nova-password"
                  ? "Guardar palavra-passe"
                  : TITULOS[modo]}
          </Button>

          {modo !== "nova-password" && (
            <button
              type="button"
              className="text-sm text-muted-foreground underline w-full"
              onClick={() => mudarModo(modo === "entrar" ? "registar" : "entrar")}
            >
              {modo === "entrar" ? "Ainda não tem conta? Criar conta" : "Já tem conta? Entrar"}
            </button>
          )}
        </form>

        {(modo === "entrar" || modo === "registar") && !anonimo && (
          <div className="bg-card rounded-2xl border p-4 space-y-2 text-center">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={aEnviar}
              onClick={experimentar}
            >
              <FlaskConical className="w-4 h-4" /> Experimentar sem conta
            </Button>
            <p className="text-xs text-muted-foreground">
              Até {LIMITE_RECEITAS_TRIAL} receitas. Para segurança e auditoria registamos um
              identificador anónimo da sessão e o IP truncado.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
