import {
  buildProductsCsv,
  ExportableProduct,
  parseCsvBoolean,
  parseCsvNumber,
  parseCsvUnit,
  parseProductsCsv,
  ProductCsvColumn,
} from './catalogProductsCsv.utils';

const LABELS: Record<ProductCsvColumn, string> = {
  name: 'Nom',
  price: 'Prix',
  ref: 'Référence',
  desc: 'Description',
  vat: 'TVA',
  qt: 'Quantité',
  unitType: 'Unité',
  organic: 'Bio',
  bulk: 'Vrac',
  variablePrice: 'Prix variable',
  active: 'Actif',
  image: 'Image',
};

const ORIGIN = 'https://camap.example.org';

const baseProduct: ExportableProduct = {
  name: 'Pommes',
  price: 2.5,
  ref: 'P1',
  desc: null,
  vat: 5.5,
  qt: 1,
  unitType: 1,
  organic: true,
  bulk: false,
  variablePrice: false,
  active: true,
  imagePath: '/file/12_0123456789abcdef0123456789abcdef',
};

describe('catalogProductsCsv utils', () => {
  describe('export then import', () => {
    it('keeps line breaks and quotes of the description in the same cell (mantis-361)', () => {
      const desc = 'Ligne 1\nVariété "Golden"\n\n"Citation" ; avec point-virgule';
      const csv = buildProductsCsv(
        [{ ...baseProduct, desc }, { ...baseProduct, name: 'Poires', ref: 'P2' }],
        LABELS,
        ORIGIN,
      );

      const result = parseProductsCsv(csv, LABELS);

      expect(result.fileError).toBeNull();
      expect(result.errors).toEqual([]);
      expect(result.products).toHaveLength(2);
      expect(result.products[0].desc).toBe(desc);
      expect(result.products[1].name).toBe('Poires');
      // line breaks of the first product shift the line of the second one
      expect(result.lines).toEqual([2, 6]);
    });

    it('restores every field', () => {
      const csv = buildProductsCsv([baseProduct], LABELS, ORIGIN);

      const [product] = parseProductsCsv(csv, LABELS).products;

      expect(product).toEqual({
        name: 'Pommes',
        price: 2.5,
        ref: 'P1',
        desc: null,
        vat: 5.5,
        qt: 1,
        unitType: 1,
        organic: true,
        bulk: false,
        variablePrice: false,
        active: true,
        imageUrl: `${ORIGIN}/file/12_0123456789abcdef0123456789abcdef`,
      });
    });

    it('starts with a UTF-8 BOM and uses ";" and decimal commas', () => {
      const csv = buildProductsCsv([baseProduct], LABELS, ORIGIN);

      expect(csv.charCodeAt(0)).toBe(0xfeff);
      expect(csv.slice(1).startsWith('"Nom";"Prix";')).toBe(true);
      expect(csv).toContain('"2,5"');
    });

    it('writes no image URL for a product without image', () => {
      const csv = buildProductsCsv([{ ...baseProduct, imagePath: null }], LABELS, ORIGIN);

      expect(parseProductsCsv(csv, LABELS).products[0].imageUrl).toBeNull();
    });
  });

  describe('parseProductsCsv', () => {
    it('imports a file exported by the former Haxe version', () => {
      const csv =
        'name;price;ref;desc;vat;quantity;unit;organic;bulk;variablePrice\n' +
        '"Carottes";"1.8";"";"Bio et locales";"5.5";"1";"Kilogram";"true";"false";"false"\n';

      const result = parseProductsCsv(csv, LABELS);

      expect(result.errors).toEqual([]);
      expect(result.products[0]).toMatchObject({
        name: 'Carottes',
        price: 1.8,
        ref: null,
        unitType: 1,
        organic: true,
        active: true,
        imageUrl: null,
      });
    });

    it('finds columns whatever their order and ignores unknown columns', () => {
      const csv = 'Commentaire,prix,NOM\nà ignorer,"3,2",Oeufs\n';

      const result = parseProductsCsv(csv, LABELS);

      expect(result.columns).toEqual(['price', 'name']);
      expect(result.products[0]).toMatchObject({ name: 'Oeufs', price: 3.2, vat: 5.5, unitType: 0 });
    });

    it('reports invalid values with their line', () => {
      const csv = 'Nom;Prix;Unité;Bio\n;abc;boisseau;peut-être\n';

      const { errors } = parseProductsCsv(csv, LABELS);

      expect(errors.map((error) => [error.line, error.code])).toEqual([
        [2, 'missingName'],
        [2, 'invalidPrice'],
        [2, 'invalidUnit'],
        [2, 'invalidBoolean'],
      ]);
    });

    it('skips empty lines', () => {
      const csv = 'Nom;Prix\n\nPain;3\n;\n';

      const result = parseProductsCsv(csv, LABELS);

      expect(result.products).toHaveLength(1);
      expect(result.lines).toEqual([3]);
    });

    it('refuses a file without name column, an empty file or an unclosed quote', () => {
      expect(parseProductsCsv('Prix;TVA\n1;2\n', LABELS).fileError).toBe('missingNameColumn');
      expect(parseProductsCsv('', LABELS).fileError).toBe('emptyFile');
      expect(parseProductsCsv('Nom;Prix\n', LABELS).fileError).toBe('emptyFile');
      expect(parseProductsCsv('Nom;Prix\n"Pain;3\n', LABELS).fileError).toBe('unreadableFile');
    });
  });

  describe('value parsers', () => {
    it('parses numbers', () => {
      expect(parseCsvNumber('2,5')).toBe(2.5);
      expect(parseCsvNumber('2.5')).toBe(2.5);
      expect(parseCsvNumber('1 234,50 €')).toBe(1234.5);
      expect(parseCsvNumber('')).toBeNull();
      expect(parseCsvNumber('12a')).toBeNull();
    });

    it('parses booleans', () => {
      expect(parseCsvBoolean('Oui')).toBe(true);
      expect(parseCsvBoolean('TRUE')).toBe(true);
      expect(parseCsvBoolean('0')).toBe(false);
      expect(parseCsvBoolean('peut-être')).toBeNull();
    });

    it('parses units', () => {
      expect(parseCsvUnit('pièce')).toBe(0);
      expect(parseCsvUnit('Kilogram')).toBe(1);
      expect(parseCsvUnit('g')).toBe(2);
      expect(parseCsvUnit('L')).toBe(3);
      expect(parseCsvUnit('cl')).toBe(4);
      expect(parseCsvUnit('Millilitre')).toBe(5);
      expect(parseCsvUnit('boisseau')).toBeNull();
    });
  });
});
