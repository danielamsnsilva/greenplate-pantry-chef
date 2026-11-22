import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Sprout } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar · GreenChef" },
      { name: "description", content: "Entre ou crie conta no GreenChef para guardar as suas receitas." },
      { property: "og:title", content: "Entrar · GreenChef" },
      { property: "og:description", content: "Entre ou crie conta no GreenChef para guardar as suas receitas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [modo, setModo] = useState<"entrar" | "registar">("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  async function submeter(e: React.FormEvent) {
    e.preventDefault();
    setAEnviar(true);
    try {
      if (modo === "registar") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin, data: { nome } },
        });
        if (error) throw error;
        toast.success("Conta criada. Confirme o email para entrar.");
        setModo("entrar");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao autenticar.");
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted px-4">
      <form onSubmit={submeter} className="w-full max-w-sm bg-card rounded-2xl border p-6 shadow-sm space-y-4">
        <Link to="/" className="flex items-center gap-2 font-bold text-foreground">
          <Sprout className="w-5 h-5 text-primary" /> GreenChef
        </Link>
        <h1 className="text-xl font-semibold text-foreground">{modo === "entrar" ? "Entrar" : "Criar conta"}</h1>
        {modo === "registar" && (
          <div className="space-y-1.5"><Label htmlFor="nome">Nome</Label>
            <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={80} /></div>
        )}
        <div className="space-y-1.5"><Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="space-y-1.5"><Label htmlFor="password">Palavra-passe</Label>
          <Input id="password" type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        <Button type="submit" className="w-full" disabled={aEnviar}>{modo === "entrar" ? "Entrar" : "Criar conta"}</Button>
        <button type="button" className="text-sm text-muted-foreground underline w-full"
          onClick={() => setModo(modo === "entrar" ? "registar" : "entrar")}>
          {modo === "entrar" ? "Ainda não tem conta? Criar conta" : "Já tem conta? Entrar"}
        </button>
      </form>
    </div>
  );
}
