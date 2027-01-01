import { isSameHamlet, isSameStreet } from './geocoding.utils';

const isSame = (line: string, ...names: string[]): boolean =>
  isSameStreet(
    { address1: line, zipCode: '44000', city: 'Nantes' },
    { lat: 47, lng: -1, precision: 'street', names },
  );

describe('isSameStreet', () => {
  it.each([
    ['2 rue de la cure', '2 Rue de la Cure'],
    ['1 r. de Strasbourg', '1 Rue de Strasbourg'],
    ['10 rue Jean Jaures', '10 Rue Jean Jaurès'],
    ['12 av du Gal de Gaulle', '12 Avenue du Général de Gaulle'],
    ['1 av. du Gal Leclerc', 'Avenue du Général Leclerc'],
    ['1 rue J. Moulin', 'Rue Jean Moulin'],
    ['1 avenue du Général de Gaulle', '1 Avenue du Général Charles de Gaulle'],
    ['1 rue Leclerc', 'Rue du Général Leclerc'],
    ['Salle polyvalente rue Leclerc', 'Rue du Général Leclerc'],
    ['3 rue du 8 mai 45', '3 Rue du 8 Mai 1945'],
    ['15 rue St Jacques', '15 Rue Saint-Jacques'],
    ["Salle des fêtes, place de l'église", "Place de l'Église"],
    ['rue du moulins', 'Rue du Moulin'],
    ['4 grande rue', '4 Grande-Rue'],
    ['1 rue du passage', 'Rue du Passage'],
    ['rue du Sacré Cœur', 'Rue du Sacré-Coeur'],
  ])('accepts « %s » for « %s »', (line, name) => {
    expect(isSame(line, name)).toBe(true);
  });

  it.each([
    ['2 rue de Cuba', '2 Rue de la Cure'],
    ['2 rue de Cuba', 'Grande Rue'],
    ['2 rue de Cuba', 'Place'],
    ['La Petite Lande', 'La Grand Lande'],
    ['1 rue Jean Moulin', 'Rue Jean Jaurès'],
    ['1 rue Jean Moulin', 'Rue Jean XXIII'],
    ['rue du 8 mai', 'Rue du 11 Novembre'],
    ['', 'Rue de la Cure'],
  ])('refuses « %s » for « %s »', (line, name) => {
    expect(isSame(line, name)).toBe(false);
  });

  it('accepts the name of a place, or its street', () => {
    expect(isSame('Salle Paul Fort', 'Rue Basse', 'Salle Paul Fort')).toBe(true);
    expect(isSame('Salle Paul Fort')).toBe(false);
  });
});

describe('isSameHamlet', () => {
  const isSameName = (address1: string, name: string, address2?: string): boolean =>
    isSameHamlet({ address1, address2, zipCode: '44000', city: 'Nantes' }, { names: [name] });

  it.each([
    ['Saint Jean du Tertre', 'Saint-Jean-du-Tertre'],
    ['ST JEAN DU TERTRE', 'Saint-Jean-du-Tertre'],
    ['41 les croix', 'Les Croix'],
    ['4 bis les Ridelières', 'Les Ridelières'],
    ['Lieu-dit la Chevalerie', 'La Chevalerie'],
    ['LD LA CHEVALERIE', 'La Chevalerie'],
    ['Ferme de Bel Air, route de Nantes', 'Bel-Air'],
  ])('accepts « %s » for « %s »', (line, name) => {
    expect(isSameName(line, name)).toBe(true);
  });

  it.each([
    ['La Petite Lande', 'La Grand Lande'],
    ['La Petite Lande', 'La Lande'],
    ['La Lande Basse', 'La Lande'],
    ['La Lande', 'La Petite Lande'],
    ['12 rue de la Lande', 'La Lande'],
    ['Saint Jean du Tertre', 'Le Gué de la Haie'],
    ['', 'La Lande'],
  ])('refuses « %s » for « %s »', (line, name) => {
    expect(isSameName(line, name)).toBe(false);
  });

  it('reads each line apart', () => {
    expect(isSameName('GAEC Dupont', 'La Lande', 'La Lande')).toBe(true);
  });
});
