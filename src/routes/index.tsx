import { createFileRoute } from "@tanstack/react-router";
import GreenChefApp from "@/greenchef/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GreenChef - Da Natureza para o Prato" },
      { name: "description", content: "Botânico e chef de bolso para identificar plantas silvestres, validar toxicidade e gerar receitas seguras." },
      { property: "og:title", content: "GreenChef - Da Natureza para o Prato" },
      { property: "og:description", content: "Botânico e chef de bolso para identificar plantas silvestres, validar toxicidade e gerar receitas seguras." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GreenChefApp,
});
