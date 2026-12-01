import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ScannerScreen } from "./ScannerScreen";

// jsdom não descodifica imagens nem desenha em canvas: simulamos o mínimo para preparar a foto.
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

const foto = () => new File(["x"], "planta.jpg", { type: "image/jpeg" });

describe("ScannerScreen", () => {
  it("Fotografar abre a câmara e nunca analisa a imagem de exemplo", () => {
    const onIdentificar = vi.fn();
    const { container } = render(
      <ScannerScreen onSelectPlant={() => {}} onIdentificar={onIdentificar} outdoorMode={false} />,
    );
    const camara = container.querySelector<HTMLInputElement>('input[capture="environment"]')!;
    const clique = vi.spyOn(camara, "click");
    fireEvent.click(screen.getByRole("button", { name: "Fotografar" }));
    expect(clique).toHaveBeenCalled();
    expect(onIdentificar).not.toHaveBeenCalled();
  });

  it("com confiança insuficiente oferece tirar outra foto ou escolher da galeria", async () => {
    const onIdentificar = vi.fn().mockResolvedValue({ erro: "Confiança de 80% (mínimo 98%).", caixas: [], confianca: 80 });
    const { container } = render(
      <ScannerScreen onSelectPlant={() => {}} onIdentificar={onIdentificar} outdoorMode={false} />,
    );
    const camaraPrincipal = container.querySelector<HTMLInputElement>('input[capture="environment"]')!;
    fireEvent.change(camaraPrincipal, { target: { files: [foto()] } });

    const tirar = await screen.findByRole("button", { name: /Tirar foto/ });
    const galeria = screen.getByRole("button", { name: /Galeria/ });

    const camaraExtra = screen.getByLabelText<HTMLInputElement>("Foto adicional da câmara");
    const galeriaExtra = screen.getByLabelText<HTMLInputElement>("Foto adicional da galeria");
    expect(camaraExtra).toHaveAttribute("capture", "environment");
    expect(galeriaExtra).not.toHaveAttribute("capture");
    const cliqueCamara = vi.spyOn(camaraExtra, "click");
    const cliqueGaleria = vi.spyOn(galeriaExtra, "click");

    fireEvent.click(tirar);
    expect(cliqueCamara).toHaveBeenCalled();
    fireEvent.click(galeria);
    expect(cliqueGaleria).toHaveBeenCalled();

    // A foto adicional é enviada junto com a principal.
    fireEvent.change(camaraExtra, { target: { files: [foto()] } });
    await waitFor(() => expect(onIdentificar).toHaveBeenCalledTimes(2));
    expect(onIdentificar.mock.calls[1]![0]).toHaveLength(2);
  });
});
