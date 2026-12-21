import {
  isSiretRequiredForCountry,
  isValidSiret,
  looksLikeSiren,
  normalizeSiret,
} from "./siret";

describe("normalizeSiret", () => {
  it("retire espaces, points et tirets", () => {
    expect(normalizeSiret(" 732 829 320.00074 ")).toBe("73282932000074");
    expect(normalizeSiret("732-829-320-00074")).toBe("73282932000074");
  });
});

describe("isValidSiret", () => {
  it("accepte un SIRET dont la clé de Luhn est correcte", () => {
    expect(isValidSiret("73282932000074")).toBe(true);
    expect(isValidSiret("12345678900012")).toBe(false);
  });

  it("refuse une clé de Luhn incorrecte", () => {
    expect(isValidSiret("73282932000075")).toBe(false);
  });

  it("refuse une longueur ou des caractères invalides", () => {
    expect(isValidSiret("")).toBe(false);
    expect(isValidSiret("0")).toBe(false);
    expect(isValidSiret("7328293200007")).toBe(false);
    expect(isValidSiret("732829320000740")).toBe(false);
    expect(isValidSiret("7328293200007A")).toBe(false);
    expect(isValidSiret("732 829 320 00074")).toBe(false);
  });

  it("applique la règle de La Poste (somme des chiffres multiple de 5)", () => {
    expect(isValidSiret("35600000000006")).toBe(true);
    expect(isValidSiret("35600000000007")).toBe(false);
  });
});

describe("looksLikeSiren", () => {
  it("repère un SIREN de 9 chiffres saisi à la place du SIRET", () => {
    expect(looksLikeSiren("732829320")).toBe(true);
    expect(looksLikeSiren("73282932000074")).toBe(false);
    expect(looksLikeSiren("73282932")).toBe(false);
    expect(looksLikeSiren("73282932A")).toBe(false);
  });
});

describe("isSiretRequiredForCountry", () => {
  it("n'exige le SIRET que pour la France ou un pays non renseigné", () => {
    expect(isSiretRequiredForCountry("FR")).toBe(true);
    expect(isSiretRequiredForCountry("fr")).toBe(true);
    expect(isSiretRequiredForCountry(null)).toBe(true);
    expect(isSiretRequiredForCountry(undefined)).toBe(true);
    expect(isSiretRequiredForCountry("BE")).toBe(false);
  });
});
