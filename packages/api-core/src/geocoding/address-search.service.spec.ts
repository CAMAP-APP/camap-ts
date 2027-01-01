import { Logger } from '@nestjs/common';
import axios from 'axios';
import { AddressSearchService } from './address-search.service';
import { ADDRESS_SEARCHES_PER_MINUTE } from './geocoding.constants';
import { IgnProvider } from './ign.provider';
import { PhotonProvider } from './photon.provider';

type Properties = Record<string, string | number>;
type Feature = { geometry: { coordinates: number[] }; properties: Properties };
type Answer = Feature[] | Error;
interface Answers {
  ign?: Answer;
  ignTowns?: Answer;
  photonFrance?: Answer;
  photonAbroad?: Answer;
}

const feature = (properties: Properties, coordinates = [2, 48]): Feature => ({
  geometry: { coordinates },
  properties,
});
const ignTown = (city: string, postcode: string, coordinates?: number[]) =>
  feature({ label: city, city, postcode, type: 'municipality', score: 0.95 }, coordinates);
const ignStreet = (label: string, city = 'Ailleurs', score = 0.95) =>
  feature({ label, city, type: 'street', score });
const belgian = (properties: Properties) =>
  feature({ countrycode: 'BE', country: 'Belgique', ...properties });

describe('AddressSearchService', () => {
  let service: AddressSearchService;
  const get = jest.spyOn(axios, 'get');
  const warn = jest.spyOn(Logger.prototype, 'warn');

  const answer = (answers: Answers) =>
    get.mockImplementation(async (url, config) => {
      const params = config?.params as { type?: string; countrycode?: string[] };
      const isIgn = url.includes('geopf');
      const ignAnswer = params.type ? answers.ignTowns : answers.ign;
      const photonAnswer = params.countrycode?.includes('FR')
        ? answers.photonFrance
        : answers.photonAbroad;
      const features = (isIgn ? ignAnswer : photonAnswer) ?? [];
      if (features instanceof Error) throw features;
      return { data: { features } };
    });
  const searchLabels = async (text: string) =>
    (await service.search(text)).map(({ label }) => label);

  beforeEach(() => {
    service = new AddressSearchService(new IgnProvider(), new PhotonProvider());
    get.mockReset();
    warn.mockReset();
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => jest.restoreAllMocks());

  it.each([
    ['cayenne', 'Cayenne', '97300', -52.31, 4.92],
    ['97400', 'Saint-Denis', '97400', 55.44, -20.9],
  ])('puts the town before the streets for « %s »', async (text, city, zipCode, lng, lat) => {
    answer({
      ign: [ignStreet('Cayenne 97118 Saint-François')],
      ignTowns: [ignTown(city, zipCode, [lng, lat])],
    });
    const [first, second] = await service.search(text);
    expect(first).toMatchObject({ label: `${city} (${zipCode})`, lat, lng });
    expect(second.label).toBe('Cayenne 97118 Saint-François');
  });

  it('puts the exact town before the ones that start with the same letters', async () => {
    answer({ ignTowns: [ignTown('Nanterre', '92000'), ignTown('Nant', '12230')] });
    expect(await searchLabels('nant')).toEqual(['Nant (12230)', 'Nanterre (92000)']);
  });

  it('distinguishes the towns of the same name, and removes the duplicates', async () => {
    const towns = [ignTown('Saint-Denis', '97400'), ignTown('Saint-Denis', '93200')];
    answer({ ign: towns, ignTowns: towns });
    expect(await searchLabels('st denis')).toEqual(['Saint-Denis (97400)', 'Saint-Denis (93200)']);
  });

  it('keeps the order of the IGN for a whole address', async () => {
    answer({
      ign: [ignStreet('4 Rue de la Paix 44000 Nantes', 'Nantes')],
      ignTowns: [ignTown('Nantes', '44000')],
    });
    expect((await searchLabels('4 rue de la paix nantes'))[0]).toBe('4 Rue de la Paix 44000 Nantes');
  });

  it('ignores the answers of the IGN with a low score', async () => {
    answer({ ign: [ignStreet('4 Parvis de la Gare', 'Ailleurs', 0.36)] });
    expect(await searchLabels('4 rue de la pai')).toEqual([]);
  });

  it('suggests the addresses of the other countries, a searched town first', async () => {
    answer({
      ign: [ignStreet('Rue de Namur 87000 Limoges')],
      photonAbroad: [
        belgian({ type: 'house', osm_key: 'railway', name: 'Gare de Namur', city: 'Namur' }),
        belgian({ type: 'city', name: 'Namur' }),
        belgian({ type: 'street', name: 'Rue de Namur', postcode: '1000', city: 'Bruxelles' }),
        belgian({ type: 'house', housenumber: '2', street: 'Rue de Namur', postcode: '1000', city: 'Bruxelles' }),
      ],
    });
    expect(await searchLabels('namur')).toEqual([
      'Namur, Belgique',
      'Rue de Namur 87000 Limoges',
      'Rue de Namur, 1000 Bruxelles, Belgique',
      '2 Rue de Namur, 1000 Bruxelles, Belgique',
    ]);
  });

  it('finds a foreign zip code', async () => {
    answer({ photonAbroad: [belgian({ type: 'other', osm_key: 'place', name: '5000', city: 'Namur' })] });
    expect(await searchLabels('5000')).toEqual(['5000 Namur, Belgique']);
  });

  it('asks Photon about France when the IGN does not answer', async () => {
    answer({
      ign: new Error('timeout'),
      ignTowns: new Error('timeout'),
      photonFrance: [
        feature({ type: 'city', name: 'Cayenne', postcode: '97300', countrycode: 'FR', country: 'France' }),
      ],
    });
    expect(await searchLabels('cayenne')).toEqual(['Cayenne (97300)']);
  });

  it('still answers when only Photon fails, and asks again the next time', async () => {
    answer({ ignTowns: [ignTown('Nantes', '44000')], photonAbroad: new Error('503') });
    expect(await searchLabels('nantes')).toEqual(['Nantes (44000)']);
    const calls = get.mock.calls.length;
    await service.search('nantes');
    expect(get).toHaveBeenCalledTimes(calls * 2);
  });

  it('tells that no provider answers, without logging the search', async () => {
    const error = new Error('timeout');
    answer({ ign: error, ignTowns: error, photonFrance: error, photonAbroad: error });
    await expect(service.search('rue secrète')).rejects.toThrow('addressSearchUnavailable');
    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secrète');
  });

  it.each([
    ['st denis', 'saint denis'],
    ['4 rue Ste-Anne', '4 rue sainte-Anne'],
    ['brest nord', 'brest nord'],
  ])('sends « %s » as « %s »', async (text, sent) => {
    answer({});
    await service.search(text);
    const queries = get.mock.calls.map(([, config]) => (config?.params as { q: string }).q);
    expect(new Set(queries)).toEqual(new Set([sent]));
  });

  it.each(['', '  a ', '-- 44', '44 '])('does not search « %s »', async (text) => {
    expect(await service.search(text)).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });

  it('remembers a search for one day, whatever its case and spaces', async () => {
    jest.useFakeTimers();
    answer({ ignTowns: [ignTown('Le Mans', '72000')] });
    await service.search('le mans');
    const calls = get.mock.calls.length;
    expect(await searchLabels(' Le  Mans ')).toEqual(['Le Mans (72000)']);
    expect(get).toHaveBeenCalledTimes(calls);

    jest.advanceTimersByTime(24 * 60 * 60 * 1000 + 1);
    await service.search('le mans');
    expect(get).toHaveBeenCalledTimes(calls * 2);
  });

  it('limits the searches per minute, except the remembered ones', async () => {
    jest.useFakeTimers();
    answer({});
    for (let i = 0; i < ADDRESS_SEARCHES_PER_MINUTE; i += 1) await service.search(`rue ${i}`);
    await expect(service.search('rue de trop')).rejects.toThrow('tooManyAddressSearches');
    await expect(service.search('rue 1')).resolves.toEqual([]);

    jest.advanceTimersByTime(60 * 1000);
    await expect(service.search('rue de trop')).resolves.toEqual([]);
  });
});
