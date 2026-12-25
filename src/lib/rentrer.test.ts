import { describe, expect, it } from "vitest";
import { dernieresHeures, nuitDeFete, rentrer, type Transports } from "./rentrer";

const t: Transports = {
  releve: "2026-12-24",
  valable: { du: "2026-12-24", au: "2027-01-22" },
  verifier: "https://www.ratp.fr/horaires",
  stations: [
    { nom: "Loin", lat: 48.9, lng: 2.3, metro: [] },
    { nom: "Temple", lat: 48.8667, lng: 2.3615, metro: [{ ligne: "3", vers: "Gallieni (Parc de Bagnolet)", semaine: "01:02", samedi: "02:02" }, { ligne: "7", vers: "Villejuif", semaine: "00:40" }] },
  ],
  noctilien: [{ nom: "A", lat: 48.867, lng: 2.362, lignes: ["N12", "N02"] }, { nom: "B", lat: 48.8672, lng: 2.362, lignes: ["N12"] }, { nom: "C", lat: 48.9, lng: 2.3, lignes: ["N99"] }],
};
const ici = { lat: 48.8665, lng: 2.361 };

describe("getting home", () => {
  it("takes the hour of that night, and leaves out a direction that is not served", () => {
    expect(rentrer(t, ici, "2027-01-02")).toMatchObject({ station: "Temple", metros: [{ ligne: "3", vers: "Gallieni", heure: "02:02" }], noctilien: [{ nom: "A", lignes: ["N02", "N12"] }] });
    // Sunday night runs on the week's timetable.
    expect(rentrer(t, ici, "2027-01-03")?.metros).toHaveLength(2);
  });
  it("knows the nights whose timetable is not the ordinary one", () => {
    expect(["2026-12-25", "2026-12-31", "2027-05-05", "2027-01-15"].map(nuitDeFete)).toEqual([true, true, true, false]);
  });
  it("tells between which hours the stations close", () => {
    expect(dernieresHeures(t, "semaine")).toEqual([1502, 1502]);
  });
  it("says nothing once the timetable is out of date", () => {
    expect(rentrer(t, ici, "2027-01-23")).toBeNull();
  });
});
