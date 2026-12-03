import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";
import GreenChefApp from "./App";
import { ERRO_REDE_IDENTIFICACAO } from "./rede";

vi.mock("./useSessao", () => ({
  useSessao: () => ({ user: { id: "u1", email: "teste@exemplo.pt" }, anonimo: false }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/greenchef.functions", () => ({
  listarPlantas: {},
  submeterPedido: {},
  alternarFavorita: {},
}));
vi.mock("@/lib/ia.functions", () => ({ identificarPlanta: {}, conversarChef: {} }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: undefined }) }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null, useNavigate: () => () => {} }));
// Todos os pedidos ao servidor falham como o fetch do browser sem ligação.
vi.mock("@tanstack/react-start", () => ({
  useServerFn: () => () => Promise.reject(new TypeError("Failed to fetch")),
}));

// jsdom não descodifica imagens nem desenha em canvas.
beforeAll(() => {
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  HTMLCanvasElement.prototype.getContext = (() => ({ drawImage: () => {} })) as never;
  HTMLCanvasElement.prototype.toDataURL = () => "data:image/jpeg;base64,AAAA";
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

it("mostra uma mensagem específica quando a identificação falha por rede", async () => {
  const { container } = render(<GreenChefApp />);
  fireEvent.change(container.querySelector('input[capture="environment"]')!, {
    target: { files: [new File(["x"], "planta.jpg", { type: "image/jpeg" })] },
  });
  expect(await screen.findByText(ERRO_REDE_IDENTIFICACAO)).toBeInTheDocument();
});
