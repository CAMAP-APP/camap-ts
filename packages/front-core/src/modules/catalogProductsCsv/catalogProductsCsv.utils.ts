import Papa from 'papaparse';

export const CSV_DELIMITER = ';';
const UTF8_BOM = String.fromCharCode(0xfeff);
const DEFAULT_VAT = 5.5;
const MAX_NAME_LENGTH = 128;
const MAX_REF_LENGTH = 32;

export type ProductCsvColumn =
  | 'name'
  | 'price'
  | 'ref'
  | 'desc'
  | 'vat'
  | 'qt'
  | 'unitType'
  | 'organic'
  | 'bulk'
  | 'variablePrice'
  | 'active'
  | 'image';

/** Columns in the order of the CSV file */
export const PRODUCT_CSV_COLUMNS: ProductCsvColumn[] = [
  'name',
  'price',
  'ref',
  'desc',
  'vat',
  'qt',
  'unitType',
  'organic',
  'bulk',
  'variablePrice',
  'active',
  'image',
];

/** Header names accepted on import besides the column key and its label (old Haxe exports) */
const COLUMN_ALIASES: Record<ProductCsvColumn, string[]> = {
  name: ['productName', 'nom', 'produit'],
  price: ['prix'],
  ref: ['reference'],
  desc: ['description'],
  vat: ['tva'],
  qt: ['quantity', 'quantite'],
  unitType: ['unit', 'unite'],
  organic: ['bio'],
  bulk: ['vrac'],
  variablePrice: ['prixVariable'],
  active: ['actif'],
  image: ['imageUrl', 'photo'],
};

/** Unit enum (camap-common Unit) : index = unitType */
const UNIT_CSV_VALUES = ['pièce', 'kg', 'g', 'L', 'cl', 'ml'];
const UNIT_ALIASES: string[][] = [
  ['piece', 'pieces', 'pc', 'u', 'unite'],
  ['kilogram', 'kilogramme', 'kilo'],
  ['gram', 'gramme'],
  ['litre', 'l'],
  ['centilitre'],
  ['millilitre'],
];

const TRUE_VALUES = ['oui', 'true', '1', 'yes', 'x', 'vrai'];
const FALSE_VALUES = ['non', 'false', '0', 'no', 'faux'];

export interface ExportableProduct {
  name: string;
  price: number;
  ref?: string | null;
  desc?: string | null;
  vat: number;
  qt?: number | null;
  unitType?: number | null;
  organic: boolean;
  bulk: boolean;
  variablePrice: boolean;
  active: boolean;
  imagePath?: string | null;
}

export interface ImportedProduct {
  name: string;
  price: number;
  ref: string | null;
  desc: string | null;
  vat: number;
  qt: number | null;
  unitType: number;
  organic: boolean;
  bulk: boolean;
  variablePrice: boolean;
  active: boolean;
  imageUrl: string | null;
}

export type ProductCsvErrorCode =
  | 'missingName'
  | 'nameTooLong'
  | 'refTooLong'
  | 'invalidPrice'
  | 'invalidVat'
  | 'invalidQuantity'
  | 'invalidUnit'
  | 'invalidBoolean';

export interface ProductCsvError {
  /** Line number in the CSV file (header is line 1) */
  line: number;
  code: ProductCsvErrorCode;
  column: ProductCsvColumn;
  value: string;
}

export type ProductCsvFileErrorCode = 'emptyFile' | 'missingNameColumn' | 'unreadableFile';

export interface ProductCsvParseResult {
  products: ImportedProduct[];
  /** CSV line number of each product */
  lines: number[];
  errors: ProductCsvError[];
  fileError: ProductCsvFileErrorCode | null;
  /** Columns found in the file */
  columns: ProductCsvColumn[];
}

/**
 * lowercase, without accents, spaces, dashes or underscores
 */
const normalizeHeader = (header: string): string =>
  header
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[\s_\-'.]/g, '')
    .toLowerCase();

const formatNumber = (value: number): string => String(value).replace('.', ',');

const formatBoolean = (value: boolean): string => (value ? 'oui' : 'non');

export const formatCsvUnit = (unitType?: number | null): string =>
  UNIT_CSV_VALUES[unitType ?? 0] ?? UNIT_CSV_VALUES[0];

/**
 * Build the CSV content of a products export.
 * Fields are quoted when needed, quotes are doubled and line breaks are kept inside cells.
 * A UTF-8 BOM is added so that Excel reads accents correctly.
 */
export const buildProductsCsv = (
  products: ExportableProduct[],
  columnLabels: Record<ProductCsvColumn, string>,
  origin: string,
): string => {
  const rows = products.map((product) => [
    product.name,
    formatNumber(product.price),
    product.ref ?? '',
    product.desc ?? '',
    formatNumber(product.vat),
    product.qt == null ? '' : formatNumber(product.qt),
    formatCsvUnit(product.unitType),
    formatBoolean(product.organic),
    formatBoolean(product.bulk),
    formatBoolean(product.variablePrice),
    formatBoolean(product.active),
    product.imagePath ? `${origin}${product.imagePath}` : '',
  ]);

  const csv = Papa.unparse(
    {
      fields: PRODUCT_CSV_COLUMNS.map((column) => columnLabels[column]),
      data: rows,
    },
    { delimiter: CSV_DELIMITER, newline: '\r\n', quotes: true },
  );
  return `${UTF8_BOM}${csv}`;
};

/**
 * Map each column of the file to a known product column, using its header
 */
const mapHeaders = (
  headers: string[],
  columnLabels: Record<ProductCsvColumn, string>,
): (ProductCsvColumn | null)[] => {
  const knownHeaders = new Map<string, ProductCsvColumn>();
  PRODUCT_CSV_COLUMNS.forEach((column) => {
    [column, columnLabels[column], ...COLUMN_ALIASES[column]].forEach((header) => {
      knownHeaders.set(normalizeHeader(header), column);
    });
  });

  const usedColumns = new Set<ProductCsvColumn>();
  return headers.map((header) => {
    const column = knownHeaders.get(normalizeHeader(header));
    if (!column || usedColumns.has(column)) return null;
    usedColumns.add(column);
    return column;
  });
};

/**
 * Parse a number written with a dot or a comma, spaces allowed (1 234,5)
 */
export const parseCsvNumber = (value: string): number | null => {
  const cleanedValue = value.replace(/[\s€%]/g, '').replace(',', '.');
  if (cleanedValue === '' || !/^-?\d*\.?\d+$/.test(cleanedValue)) return null;
  return parseFloat(cleanedValue);
};

export const parseCsvBoolean = (value: string): boolean | null => {
  const normalizedValue = normalizeHeader(value);
  if (TRUE_VALUES.includes(normalizedValue)) return true;
  if (FALSE_VALUES.includes(normalizedValue)) return false;
  return null;
};

export const parseCsvUnit = (value: string): number | null => {
  const normalizedValue = normalizeHeader(value);
  const index = UNIT_CSV_VALUES.findIndex(
    (unit, unitIndex) =>
      normalizeHeader(unit) === normalizedValue || UNIT_ALIASES[unitIndex].includes(normalizedValue),
  );
  return index === -1 ? null : index;
};

type CellReader = (column: ProductCsvColumn) => string;

/**
 * Convert one CSV row to a product, collecting errors
 */
const readProductRow = (
  readCell: CellReader,
  line: number,
  errors: ProductCsvError[],
): ImportedProduct => {
  const addError = (code: ProductCsvErrorCode, column: ProductCsvColumn) =>
    errors.push({ line, code, column, value: readCell(column) });

  const readBoolean = (column: ProductCsvColumn, defaultValue: boolean): boolean => {
    if (readCell(column) === '') return defaultValue;
    const value = parseCsvBoolean(readCell(column));
    if (value === null) addError('invalidBoolean', column);
    return value ?? defaultValue;
  };

  const name = readCell('name');
  if (name === '') addError('missingName', 'name');
  if (name.length > MAX_NAME_LENGTH) addError('nameTooLong', 'name');

  const ref = readCell('ref');
  if (ref.length > MAX_REF_LENGTH) addError('refTooLong', 'ref');

  const price = parseCsvNumber(readCell('price'));
  if (price === null || price < 0) addError('invalidPrice', 'price');

  const vat = readCell('vat') === '' ? DEFAULT_VAT : parseCsvNumber(readCell('vat'));
  if (vat === null || vat < 0 || vat > 100) addError('invalidVat', 'vat');

  const qt = readCell('qt') === '' ? null : parseCsvNumber(readCell('qt'));
  if (readCell('qt') !== '' && (qt === null || qt < 0)) addError('invalidQuantity', 'qt');

  const unitType = readCell('unitType') === '' ? 0 : parseCsvUnit(readCell('unitType'));
  if (unitType === null) addError('invalidUnit', 'unitType');

  return {
    name,
    price: price ?? 0,
    ref: ref || null,
    desc: readCell('desc') || null,
    vat: vat ?? DEFAULT_VAT,
    qt,
    unitType: unitType ?? 0,
    organic: readBoolean('organic', false),
    bulk: readBoolean('bulk', false),
    variablePrice: readBoolean('variablePrice', false),
    active: readBoolean('active', true),
    imageUrl: readCell('image') || null,
  };
};

/**
 * The delimiter is the most frequent of ";", "," and tab in the header line.
 * Papaparse guessing is not reliable on short files or files with empty lines.
 */
export const detectDelimiter = (content: string): string => {
  const headerLine = content.split(/\r?\n/)[0];
  const countOccurrences = (delimiter: string) => headerLine.split(delimiter).length - 1;
  return [CSV_DELIMITER, ',', '\t'].reduce((best, delimiter) =>
    countOccurrences(delimiter) > countOccurrences(best) ? delimiter : best,
  );
};

const isEmptyRow = (row: string[]): boolean => row.every((cell) => cell.trim() === '');

/**
 * Parse the content of a products CSV file (separator ";" or ",", quoted fields with line breaks).
 * Columns are found by their header, whatever their order.
 */
export const parseProductsCsv = (
  content: string,
  columnLabels: Record<ProductCsvColumn, string>,
): ProductCsvParseResult => {
  const emptyResult: ProductCsvParseResult = {
    products: [],
    lines: [],
    errors: [],
    fileError: null,
    columns: [],
  };

  const csvContent = content.startsWith(UTF8_BOM) ? content.slice(UTF8_BOM.length) : content;
  const parsed = Papa.parse<string[]>(csvContent, {
    delimiter: detectDelimiter(csvContent),
    skipEmptyLines: false,
  });
  // an unclosed quote swallows the rest of the file : better refuse it than import wrong data
  if (parsed.errors.some((error) => error.code === 'MissingQuotes')) {
    return { ...emptyResult, fileError: 'unreadableFile' };
  }
  const rows = parsed.data;
  if (!rows.length || isEmptyRow(rows[0])) return { ...emptyResult, fileError: 'emptyFile' };

  const headerColumns = mapHeaders(rows[0], columnLabels);
  if (!headerColumns.includes('name')) {
    return { ...emptyResult, fileError: 'missingNameColumn' };
  }

  const result: ProductCsvParseResult = {
    ...emptyResult,
    columns: headerColumns.filter((column): column is ProductCsvColumn => column !== null),
  };

  // Papaparse row index does not match the file line when cells contain line breaks
  let line = 1 + (rows[0].join('').match(/\n/g)?.length ?? 0);
  rows.slice(1).forEach((row) => {
    line += 1;
    const rowLine = line;
    line += row.join('').match(/\n/g)?.length ?? 0;
    if (isEmptyRow(row)) return;

    const readCell: CellReader = (column) => {
      const index = headerColumns.indexOf(column);
      if (index === -1) return '';
      const cell = row[index] ?? '';
      return column === 'desc' ? cell.replace(/\r\n/g, '\n').trim() : cell.trim();
    };

    result.products.push(readProductRow(readCell, rowLine, result.errors));
    result.lines.push(rowLine);
  });

  if (!result.products.length) return { ...result, fileError: 'emptyFile' };
  return result;
};
