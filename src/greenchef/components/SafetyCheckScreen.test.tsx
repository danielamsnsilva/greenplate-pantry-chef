import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SafetyCheckScreen } from "./SafetyCheckScreen";
import { SAFE_DANDELION, TOXIC_HEMLOCK } from "../data/mockData";

const ecra = (plant: typeof TOXIC_HEMLOCK) =>
  render(
    <SafetyCheckScreen
      plant={plant}
      onProceedToPantry={() => {}}
      onScanAgain={() => {}}
      onSwitchSimulation={() => {}}
      outdoorMode={false}
    />,
  );

describe("SafetyCheckScreen", () => {
  it("planta tóxica mostra o CIAV e o 112 como ligações telefónicas", () => {
    ecra(TOXIC_HEMLOCK);
    expect(screen.getByRole("link", { name: /CIAV.*800 250 250/ })).toHaveAttribute("href", "tel:800250250");
    expect(screen.getByRole("link", { name: /112/ })).toHaveAttribute("href", "tel:112");
    expect(screen.getByText(/identificação é feita por IA/)).toBeInTheDocument();
  });

  it("planta segura não mostra os contactos de emergência", () => {
    ecra(SAFE_DANDELION);
    expect(screen.queryByRole("link", { name: /CIAV/ })).not.toBeInTheDocument();
  });
});
