<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- GreenChef UI lives in src/greenchef, mounted at / ; persistence follows the user's class diagram (plantas, pedidos_receita, receitas, registos_auditoria, perfis) via server functions in src/lib/greenchef.functions.ts, with pure business rules in src/greenchef/regras.ts so they stay testable.
- AI calls (plant ID, recipe generation, chef chat) go through @lovable.dev/ai-gateway in src/lib/ia.server.ts with one shared model constant; AI output is always re-validated server-side (zod + regras.ts safety rules) because the model's JSON is untrusted. Plant ID is Gemini-only (Pl@ntNet was tried and removed): up to 3 photos of the same plant (main + up to 2 more, any part or angle; no organ labels) are sent together, and the model's self-reported confidence must reach ≥98% via normalizarEstado. An accepted identification of a species already in the catalogue raises its stored nivel_confianca (never lowers it) via the service-role client in src/lib/plantas.server.ts, because users have no UPDATE permission on plantas.
- Use the versioned species-matched culinary reference catalogue in src/greenchef/data/receitasPorPlanta.ts for recipe prompts and pantry defaults, recording its source in the generation audit; unmatched species use explicitly unsourced AI generation, never a generic dish fallback.
- Keep photo selection geometry in src/greenchef/caixas.ts as normalized percentages; a changed selection must be reidentified from its crop before continuing, because the previous identity and confidence apply only to the previous image.
- Keep harvested quantity units and singular/plural formatting in src/greenchef/quantidades.ts so the pantry and recipe request use the same quantity.
- Audit inserts must specify their prompt origin and the user; recipe audits use RECIPE and are unique per request through a partial index, so CHAT audits can coexist without granting mutation access. Safety blocks and inputs rejected before the AI (BLOQUEIO_TOXICA, BLOQUEIO_DESCONHECIDA, INPUT_REJEITADO) are audited without a request via registarBloqueio, which never throws so a toxic-plant warning always reaches the user; never store photos in audits.
- Chat messages are persisted in mensagens_chat (insert-only) and the chef prompt is built from the stored conversation, not from history sent by the browser; the client sends only the new message.
- Multi-row Supabase inserts must give every row the same columns: PostgREST sends omitted columns as NULL instead of using the column DEFAULT.
