import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { AlertTriangle, ArrowLeft, Heart, MessageSquare } from "lucide-react";
import { consultarHistorico, alternarFavorita, listarMensagens } from "@/lib/greenchef.functions";
import { Button } from "@/components/ui/button";

/** Conversa guardada com o Chef (MensagemChat), carregada só quando o utilizador a abre. */
function ConversaGuardada({ receitaId }: { receitaId: string }) {
  const fetchMensagens = useServerFn(listarMensagens);
  const { data, isLoading, error } = useQuery({
    queryKey: ["mensagens", receitaId],
    queryFn: () => fetchMensagens({ data: { receitaId } }),
  });
  if (isLoading) return <p className="text-xs text-muted-foreground mt-2">A carregar a conversa…</p>;
  if (error) return <p className="text-xs text-destructive mt-2">{error.message}</p>;
  if (!data?.length) return <p className="text-xs text-muted-foreground mt-2">Ainda não conversou com o Chef sobre esta receita.</p>;
  return (
    <ul className="mt-2 space-y-1.5">
      {data.map((m) => (
        <li key={m.id} className={`text-xs rounded-lg px-2.5 py-1.5 ${m.sender === "user" ? "bg-muted" : m.isSafetyAlert ? "bg-destructive/10 text-destructive" : "bg-primary/10"}`}>
          <span className="font-semibold">{m.sender === "user" ? "Eu" : "Chef"}</span>
          {m.isSafetyAlert && <AlertTriangle className="inline w-3 h-3 mx-1" aria-label="Safety Override" />}
          <span className="text-muted-foreground"> · {m.timestamp}</span>
          <p className="mt-0.5 whitespace-pre-wrap">{m.text}</p>
        </li>
      ))}
    </ul>
  );
}

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => ({
    meta: [
      { title: "Histórico de receitas · GreenChef" },
      { name: "description", content: "As suas receitas geradas e favoritas no GreenChef." },
      { property: "og:title", content: "Histórico de receitas · GreenChef" },
      { property: "og:description", content: "As suas receitas geradas e favoritas no GreenChef." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Historico,
});

function Historico() {
  const fetchHist = useServerFn(consultarHistorico);
  const fav = useServerFn(alternarFavorita);
  const qc = useQueryClient();
  const [soFav, setSoFav] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: ["historico"], queryFn: () => fetchHist() });
  const m = useMutation({
    mutationFn: (v: { id: string; favorita: boolean }) => fav({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["historico"] }),
  });
  const lista = (data ?? []).filter((r) => !soFav || r.favorita);

  return (
    <div className="min-h-screen bg-muted px-4 py-6">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground"><ArrowLeft className="w-4 h-4" /> Voltar</Link>
          <Button variant={soFav ? "default" : "outline"} size="sm" onClick={() => setSoFav(!soFav)}>
            <Heart className="w-4 h-4" /> Só favoritas
          </Button>
        </div>
        <h1 className="text-2xl font-bold text-foreground">Histórico de receitas</h1>
        {isLoading && <p className="text-muted-foreground">A carregar…</p>}
        {error && <p className="text-destructive">{error.message}</p>}
        {data && lista.length === 0 && <p className="text-muted-foreground">Ainda não há receitas aqui.</p>}
        {lista.map((r) => (
          <div key={r.id} className="bg-card border rounded-xl p-4 flex gap-4">
            <img src={r.imageUrl} alt="" className="w-20 h-20 rounded-lg object-cover" />
            <div className="flex-1 min-w-0">
              <h2 className="font-semibold text-foreground">{r.title}</h2>
              <p className="text-xs text-muted-foreground">{new Date(r.criadaEm).toLocaleString("pt-PT")} · {r.cookingTime} · {r.difficulty}</p>
              {r.avisoTermico && <p className="text-xs mt-1 text-destructive">{r.avisoTermico}</p>}
              <p className="text-xs text-muted-foreground mt-1">{r.ingredients.map((i) => i.name).join(", ")}</p>
              <button type="button" onClick={() => setAberta(aberta === r.id ? null : r.id)} aria-expanded={aberta === r.id}
                className="mt-2 flex items-center gap-1 text-xs font-medium text-primary">
                <MessageSquare className="w-3.5 h-3.5" /> {aberta === r.id ? "Esconder conversa" : "Ver conversa com o Chef"}
              </button>
              {aberta === r.id && <ConversaGuardada receitaId={r.id} />}
            </div>
            <Button variant="ghost" size="icon" aria-label={r.favorita ? "Desmarcar favorita" : "Marcar favorita"}
              onClick={() => m.mutate({ id: r.id, favorita: !r.favorita })}>
              <Heart className={`w-5 h-5 ${r.favorita ? "fill-primary text-primary" : "text-muted-foreground"}`} />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
