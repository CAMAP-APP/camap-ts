import { Logger } from '@nestjs/common';
import axios from 'axios';
import { PostalAddress } from './geocoding.interfaces';
import { GeocodingService } from './geocoding.service';
import { IgnProvider } from './ign.provider';
import { PhotonProvider } from './photon.provider';

type Properties = Record<string, string | number>;
type Point = [lng: number, lat: number];

const feature = (coordinates: Point, properties: Properties) => ({
  geometry: { coordinates },
  properties,
});
const ign = (coordinates: Point, postcode: string, city: string, properties: Properties = {}) =>
  feature(coordinates, { score: 0.95, type: 'housenumber', name: '1 Rue de la Paix', postcode, city, ...properties });
const photon = (coordinates: Point, properties: Properties) =>
  feature(coordinates, { type: 'house', street: 'Rue de la Paix', ...properties });

const PARIS: PostalAddress = {
  address1: '1 rue de la Paix',
  zipCode: '75002',
  city: 'Paris',
  country: 'FR',
};
const SCHAERBEEK: PostalAddress = {
  address1: 'Place Colignon',
  zipCode: '1030',
  city: 'Schaerbeek',
  country: 'BE',
};

describe('GeocodingService', () => {
  const service = new GeocodingService(new IgnProvider(), new PhotonProvider());
  const get = jest.spyOn(axios, 'get');
  const warn = jest.spyOn(Logger.prototype, 'warn');

  type Answer = ReturnType<typeof feature>[] | Error;
  const answer = (answers: { ign?: Answer; photon?: Answer }) =>
    get.mockImplementation(async (url) => {
      const features = (url.includes('geopf') ? answers.ign : answers.photon) ?? [];
      if (features instanceof Error) throw features;
      return { data: { features } };
    });
  const getCalls = () =>
    get.mock.calls.map(([url, config]) => ({
      provider: url.includes('geopf') ? 'ign' : 'photon',
      ...(config?.params as { q: string; countrycode?: string }),
    }));

  beforeEach(() => {
    get.mockReset();
    warn.mockReset();
  });
  afterAll(() => jest.restoreAllMocks());

  it('locates a French address with the IGN only', async () => {
    answer({ ign: [ign([2.33, 48.86], '75002', 'Paris')] });
    expect(await service.geocode(PARIS)).toEqual({ status: 'found', lat: 48.86, lng: 2.33 });
    expect(getCalls()).toEqual([
      expect.objectContaining({ provider: 'ign', q: '1 rue de la Paix 75002 Paris' }),
    ]);
  });

  it.each([
    ['La Réunion', { zipCode: '97400', city: 'Saint-Denis' }, [55.45, -20.88] as Point, 0.9],
    ['French Guiana, with a low score', { zipCode: '97300', city: 'Cayenne' }, [-52.31, 4.92] as Point, 0.59],
  ])('locates an address of %s', async (_, town, [lng, lat], score) => {
    answer({ ign: [ign([lng, lat], town.zipCode, town.city, { score })] });
    expect(await service.geocode({ ...PARIS, ...town })).toEqual({ status: 'found', lat, lng });
  });

  it('asks the IGN for an overseas territory entered with its own code', async () => {
    answer({ ign: [ign([-52.33, 4.94], '97300', 'Cayenne')] });
    const address = { ...PARIS, zipCode: '97300', city: 'Cayenne', country: 'GF' };
    expect((await service.geocode(address)).status).toBe('found');
    expect(getCalls()).toEqual([expect.objectContaining({ provider: 'ign' })]);
  });

  it.each([
    ['CH', '1204', 'Genève'],
    ['AD', 'AD500', 'Andorra la Vella'],
    ['LU', '1648', 'Luxembourg'],
  ])('locates an address in %s with Photon', async (country, zipCode, city) => {
    answer({ photon: [photon([6.1, 46.2], { postcode: zipCode, city, countrycode: country })] });
    expect((await service.geocode({ ...PARIS, zipCode, city, country })).status).toBe('found');
    expect(getCalls()).toEqual([
      expect.objectContaining({ provider: 'photon', countrycode: country }),
    ]);
  });

  it('refuses the same town in another department', async () => {
    answer({ ign: [ign([2.36, 48.93], '93200', 'Saint-Denis')] });
    expect(await service.geocode({ ...PARIS, zipCode: '97400', city: 'Saint-Denis' })).toEqual({
      status: 'notFound',
    });
  });

  it.each([
    ['another town', ign([2.3, 49.9], '80000', 'Amiens')],
    ['a low score', ign([2.33, 48.86], '75002', 'Paris', { score: 0.3 })],
  ])('refuses %s from the IGN, then asks Photon', async (_, result) => {
    answer({
      ign: [result],
      photon: [photon([2.34, 48.87], { postcode: '75002', city: 'Paris', countrycode: 'FR' })],
    });
    expect(await service.geocode(PARIS)).toEqual({ status: 'found', lat: 48.87, lng: 2.34 });
  });

  it.each([
    ['ST DENIS CEDEX', '97400', 'Saint-Denis', '97490'],
    ['Ste-Suzanne', '97441', 'SAINTE SUZANNE', '97440'],
    ['Évry', '91000', 'EVRY', '91025'],
  ])('accepts the town %s written in another way', async (city, zipCode, foundCity, foundZipCode) => {
    answer({ ign: [ign([1, 2], foundZipCode, foundCity)] });
    expect((await service.geocode({ ...PARIS, city, zipCode })).status).toBe('found');
  });

  it('locates a Belgian address with Photon only, within Belgium', async () => {
    answer({ photon: [photon([4.37, 50.86], { type: 'street', street: 'Place Colignon', postcode: '1030', countrycode: 'BE' })] });
    expect(await service.geocode(SCHAERBEEK)).toEqual({ status: 'found', lat: 50.86, lng: 4.37 });
    expect(getCalls()).toEqual([expect.objectContaining({ provider: 'photon', countrycode: 'BE' })]);
  });

  it('refuses an address of another country', async () => {
    answer({ photon: [photon([1, 2], { postcode: '1030', city: 'Schaerbeek', countrycode: 'NL' })] });
    expect(await service.geocode(SCHAERBEEK)).toEqual({ status: 'notFound' });
  });

  it('accepts the own code of an overseas territory for France', async () => {
    answer({ photon: [photon([166.44, -22.27], { postcode: '98800', countrycode: 'NC' })] });
    const address = { ...PARIS, zipCode: '98800', city: 'Nouméa' };
    expect((await service.geocode(address)).status).toBe('found');
    expect(getCalls().pop()).toMatchObject({ provider: 'photon', countrycode: undefined });
  });

  it('tries each line of the address alone, as one may be the name of a hall', async () => {
    get.mockImplementation(async (_, config) => ({
      data: {
        features:
          (config?.params as { q: string }).q === '1 rue de la Paix 75002 Paris'
            ? [ign([2.33, 48.86], '75002', 'Paris')]
            : [ign([2.35, 48.85], '75002', 'Paris', { type: 'municipality' })],
      },
    }));
    const address = { ...PARIS, address1: 'Salle des fêtes', address2: '1 rue de la Paix' };
    expect(await service.geocode(address)).toEqual({ status: 'found', lat: 48.86, lng: 2.33 });
  });

  it('says when only the town is found', async () => {
    answer({ ign: [ign([2.35, 48.85], '75002', 'Paris', { type: 'municipality' })] });
    expect(await service.geocode(PARIS)).toEqual({ status: 'approximate', lat: 48.85, lng: 2.35 });
  });

  it('falls back on the town when the providers only know other streets', async () => {
    const properties = { postcode: '44140', city: 'Montbert', countrycode: 'FR', street: 'Rue de la Gare' };
    get.mockImplementation(async (url, config) => {
      const { q } = config?.params as { q: string };
      if (!url.includes('geopf')) return { data: { features: [photon([-1.49, 47.06], properties)] } };
      const features =
        q === '44140 Montbert'
          ? [ign([-1.48, 47.05], '44140', 'Montbert', { type: 'municipality', name: 'Montbert' })]
          : [ign([-1.49, 47.06], '44140', 'Montbert', { score: 0.68, name: '2 Rue de la Cure' })];
      return { data: { features } };
    });
    const address = { address1: '2 rue de Cuba', zipCode: '44140', city: 'Montbert', country: 'FR' };
    expect(await service.geocode(address)).toEqual({ status: 'notFound' });
    expect(await service.geocodeOrTown(address)).toEqual({ status: 'approximate', lat: 47.05, lng: -1.48 });
  });

  it('falls back on the town of a vendor whose hamlet is unknown', async () => {
    get.mockImplementation(async (url, config) => {
      const { q } = config?.params as { q: string };
      const isTown = url.includes('geopf') && q === '44140 Montbert';
      return {
        data: {
          features: isTown ? [ign([-1.48, 47.05], '44140', 'Montbert', { type: 'municipality' })] : [],
        },
      };
    });
    const address = { address1: 'La Petite Lande', zipCode: '44140', city: 'Montbert' };
    expect(await service.geocode(address)).toEqual({ status: 'notFound' });
    expect(await service.geocodeOrTown(address)).toEqual({
      status: 'approximate',
      lat: 47.05,
      lng: -1.48,
    });
  });

  it('locates a foreign town with its zip code', async () => {
    const properties = { type: 'other', osm_key: 'place', osm_value: 'postcode', name: '1204', city: 'Genève', countrycode: 'CH' };
    answer({ photon: [feature([6.14, 46.2], properties)] });
    expect(await service.geocode({ zipCode: '1204', city: 'Genève', country: 'CH' })).toEqual({
      status: 'approximate',
      lat: 46.2,
      lng: 6.14,
    });
  });

  describe('with a hamlet unknown to the IGN', () => {
    const VIGNEUX = { postcode: '44360', city: 'Vigneux-de-Bretagne' };
    const place = (point: Point, name: string, properties: Properties = {}) =>
      feature(point, { type: 'district', osm_key: 'place', osm_value: 'hamlet', name, countrycode: 'FR', ...VIGNEUX, ...properties });
    const hamlets = [
      place([-1.767, 47.346], 'Saint-Jean-du-Tertre'),
      place([-1.768, 47.341], 'Le Gué de la Haie', { type: 'locality', osm_value: 'locality' }),
      place([-1.77, 47.33], 'Ruisseau du Gué', { type: 'other', osm_key: 'waterway', osm_value: 'stream' }),
    ];
    const locate = (address1: string) =>
      service.geocodeOrTown({ address1, address2: '', zipCode: '44360', city: 'VIGNEUX-DE-BRETAGNE', country: 'FR' });

    beforeEach(() =>
      get.mockImplementation(async (url, config) => {
        const { q } = config?.params as { q: string };
        if (!url.includes('geopf')) return { data: { features: hamlets } };
        const isTown = q === '44360 VIGNEUX-DE-BRETAGNE';
        const properties = isTown
          ? { type: 'municipality', name: VIGNEUX.city }
          : { type: 'street', name: 'le Pré Saint Martin', score: 0.55 };
        const point: Point = isTown ? [-1.718, 47.317] : [-1.739, 47.325];
        return { data: { features: [ign(point, VIGNEUX.postcode, VIGNEUX.city, properties)] } };
      }),
    );

    it('finds it with Photon', async () => {
      expect(await locate('Saint Jean du Tertre')).toEqual({ status: 'found', lat: 47.346, lng: -1.767 });
    });

    it('chooses the town rather than another hamlet or a river', async () => {
      expect(await locate('La Petite Lande')).toEqual({ status: 'approximate', lat: 47.317, lng: -1.718 });
    });
  });

  it('asks Photon when the IGN does not answer', async () => {
    answer({
      ign: new Error('timeout'),
      photon: [photon([2.34, 48.87], { postcode: '75002', city: 'Paris', countrycode: 'FR' })],
    });
    expect((await service.geocode(PARIS)).status).toBe('found');
    expect(getCalls().filter(({ provider }) => provider === 'ign')).toHaveLength(1);
  });

  it('tells no answer from no result, and does not log the address', async () => {
    answer({ ign: new Error('timeout'), photon: new Error('timeout') });
    expect(await service.geocode(PARIS)).toEqual({ status: 'unavailable' });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('Paix');

    answer({ ign: new Error('timeout') });
    expect(await service.geocode(PARIS)).toEqual({ status: 'notFound' });
  });
});
