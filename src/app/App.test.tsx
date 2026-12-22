import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("App", () => {
  it("finds bars around an accented neighbourhood and flags unknown places", async () => {
    const user = userEvent.setup();
    render(<App />);
    const address = screen.getByLabelText(/Recherche par quartier/);

    await user.type(address, "Châtelet{Enter}");
    expect(screen.getByText(/dans un rayon de 3 km/)).toBeTruthy();

    await user.clear(address);
    await user.type(address, "Marseille{Enter}");
    expect(screen.getByRole("alert").textContent).toContain("Quartier non reconnu");
    expect(screen.getByText("17 établissements trouvés")).toBeTruthy();
  });

  it("keeps favorites across visits", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(screen.getAllByLabelText("Ajouter aux favoris")[0]);
    unmount();

    render(<App />);
    expect(screen.getAllByLabelText("Retirer des favoris")).toHaveLength(1);
  });

  it("compares two bars", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByTitle("Ajouter au comparateur")[0]);
    await user.click(screen.getAllByTitle("Ajouter au comparateur")[0]);
    await user.click(screen.getByRole("button", { name: "Comparer" }));

    const dialog = screen.getByRole("dialog", { name: "Comparateur" });
    expect(within(dialog).getByText("Tara Tata")).toBeTruthy();
    expect(within(dialog).getByText("Le Biscornu")).toBeTruthy();
  });

  it("adds a review to the list", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getAllByText("Voir les avis")[0]);
    const dialog = within(screen.getByRole("dialog", { name: "Tara Tata" }));
    await user.click(dialog.getByText("Donner un avis"));
    await user.type(dialog.getByLabelText("Votre nom"), "Camille");
    await user.click(dialog.getByRole("button", { name: "4 sur 5" }));
    await user.type(dialog.getByLabelText("Votre avis"), "Très bonne soirée");
    await user.click(dialog.getByText("Publier mon avis"));

    expect(dialog.getByText("Très bonne soirée")).toBeTruthy();
    expect(dialog.getByText("(113 avis)")).toBeTruthy();
  });
});
