import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SAFE_DANDELION } from "../data/mockData";
import { ERRO_REDE_CHAT } from "../rede";
import type { RecipeData } from "../types";
import { RecipeChatScreen } from "./RecipeChatScreen";

const receita = {
  title: "Omelete",
  subtitle: "",
  imageUrl: "/x.jpg",
  cookingTime: "10 min",
  difficulty: "Fácil",
  servings: "2",
  ingredients: [],
  steps: [],
} as unknown as RecipeData;

const perguntarComErro = (erro: Error) => {
  render(
    <RecipeChatScreen
      recipe={receita}
      plant={SAFE_DANDELION}
      onUpdateRecipe={() => {}}
      onResetAll={() => {}}
      onPerguntar={() => Promise.reject(erro)}
      outdoorMode={false}
    />,
  );
  fireEvent.change(screen.getByLabelText(/Mensagem para o Chef/), {
    target: { value: "Posso trocar os ovos?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Enviar mensagem" }));
};

describe("RecipeChatScreen", () => {
  it("mostra uma mensagem específica quando há falha de rede", async () => {
    perguntarComErro(new TypeError("Failed to fetch"));
    expect(await screen.findByText(ERRO_REDE_CHAT)).toBeInTheDocument();
    expect(screen.queryByText("Failed to fetch")).not.toBeInTheDocument();
  });

  it("mantém a mensagem do servidor nos outros erros", async () => {
    perguntarComErro(new Error("Receita não encontrada."));
    expect(await screen.findByText("Receita não encontrada.")).toBeInTheDocument();
  });
});
