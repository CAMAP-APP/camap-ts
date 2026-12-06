export const CSV_DELIMITER = ';';
export const UTF8_BOM = String.fromCharCode(0xfeff);

/**
 * Remove the UTF-8 BOM added by spreadsheets (and by our exports)
 */
export const stripBom = (content: string): string =>
  content.startsWith(UTF8_BOM) ? content.slice(UTF8_BOM.length) : content;

/**
 * lowercase, without accents, spaces, dashes or underscores
 */
export const normalizeHeader = (header: string): string =>
  header
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[\s_\-'.]/g, '')
    .toLowerCase();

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

export const isEmptyCsvRow = (row: string[]): boolean => row.every((cell) => cell.trim() === '');

/**
 * Number of line breaks inside the cells of a row, to compute file line numbers
 * (Papaparse row index does not match the file line when cells contain line breaks)
 */
export const countLineBreaks = (row: string[]): number => row.join('').match(/\n/g)?.length ?? 0;

/**
 * Spreadsheets save CSV files in UTF-8 or in Windows-1252 (Excel "CSV (séparateur : point-virgule)")
 */
export const decodeCsvFile = async (file: File): Promise<string> => {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return new TextDecoder('windows-1252').decode(buffer);
  }
};
