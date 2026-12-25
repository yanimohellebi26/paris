import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

// jsdom draws nothing: the posters stay blank, the text next to them is what we test.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
});
beforeEach(() => localStorage.clear());
afterEach(cleanup);

const ouvrir = (nom: string) => screen.getByRole("button", { name: new RegExp(`^${nom}`) });

describe("App", () => {
  it("finds bars around an accented neighbourhood and flags unknown places", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Filtres" }));
    const lieu = screen.getByLabelText("Autour d'un quartier");

    await user.type(lieu, "Châtelet{Enter}");
    expect(screen.getByRole("status").textContent).toContain("à moins de 3 km");

    await user.clear(lieu);
    await user.type(lieu, "Marseille{Enter}");
    expect(screen.getByRole("alert").textContent).toContain("Quartier non reconnu");
    expect(screen.getByRole("status").textContent).toContain("17 bars");
  });

  it("brings the map into view when it opens", async () => {
    const vue = vi.fn();
    Element.prototype.scrollIntoView = vue;
    const user = userEvent.setup();
    render(<App />);
    expect(vue).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Carte" }));
    expect(vue).toHaveBeenCalledTimes(1);
    expect((vue.mock.contexts[0] as Element).className).toBe("carte-cadre");
    expect(await screen.findByRole("region", { name: "Carte des bars" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Carte" }));
    expect(vue).toHaveBeenCalledTimes(1);
  });

  it("keeps favorites across visits", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(screen.getByRole("button", { name: "Garder Tara Tata en favori" }));
    unmount();

    render(<App />);
    await user.click(screen.getByRole("button", { name: "Favoris (1)" }));
    expect(screen.getByRole("status").textContent).toContain("1 bar");
    expect(ouvrir("Tara Tata")).toBeTruthy();
  });

  it("compares two bars and marks the cheapest pint", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Comparer Tara Tata" }));
    await user.click(screen.getByRole("button", { name: "Comparer Le Biscornu" }));
    await user.click(screen.getByRole("button", { name: "Comparer" }));

    const dialog = within(screen.getByRole("dialog", { name: "Comparateur" }));
    expect(dialog.getByText("Tara Tata")).toBeTruthy();
    expect(dialog.getByText("Le moins cher").closest("td")?.textContent).toContain("4,50");
  });

  it("shows the survey date on a bar and no rating before the visitor writes one", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(ouvrir("La Bellevilloise"));
    const dialog = screen.getByRole("dialog", { name: "La Bellevilloise" });
    expect(dialog.textContent).toContain("Relevé de début 2026");
    expect(dialog.textContent).not.toMatch(/\d sur 5|\d avis/);
  });

  it("keeps the visitor's own note in the browser until it is deleted", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(ouvrir("Tara Tata"));
    await user.click(screen.getByRole("radio", { name: "4" }));
    await user.type(screen.getByLabelText("Ce que vous voulez retenir"), "Très bonne soirée");
    await user.click(screen.getByRole("button", { name: "Garder cette note" }));
    unmount();

    render(<App />);
    await user.click(ouvrir("Tara Tata"));
    expect(screen.getByText("Très bonne soirée")).toBeTruthy();
    expect(screen.getByText("4 sur 5")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Supprimer cette note" }));
    expect(screen.queryByText("Très bonne soirée")).toBeNull();
  });

  it("closes a bar with Escape and gives the focus back", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(ouvrir("Café Chérie"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(ouvrir("Café Chérie"));
  });
});
