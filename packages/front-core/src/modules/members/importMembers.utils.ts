import { addressSchema, formatFirstName, formatLastName, phoneSchema, userSchema } from 'camap-common';
import Papa from 'papaparse';
import { ValidationError } from 'yup';
import {
  countLineBreaks,
  CSV_DELIMITER,
  detectDelimiter,
  isEmptyCsvRow,
  normalizeHeader,
  stripBom,
  UTF8_BOM,
} from '../../utils/csv';

export type MemberCsvColumn =
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'firstName2'
  | 'lastName2'
  | 'email2'
  | 'phone2'
  | 'address1'
  | 'address2'
  | 'zipCode'
  | 'city';

/** Columns in the order of the import template (adherents.xls) and of the export */
export const MEMBER_CSV_COLUMNS: MemberCsvColumn[] = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'firstName2',
  'lastName2',
  'email2',
  'phone2',
  'address1',
  'address2',
  'zipCode',
  'city',
];

/** Header names accepted on import besides the column key and its label (adherents.xls template) */
const COLUMN_ALIASES: Record<MemberCsvColumn, string[]> = {
  firstName: ['prénom'],
  lastName: ['nom'],
  email: ['e-mail', 'mail', 'courriel'],
  phone: ['téléphone', 'téléphone portable', 'tel', 'portable', 'mobile'],
  firstName2: ['prénom conjoint', 'prénom 2'],
  lastName2: ['nom conjoint', 'nom 2'],
  email2: ['e-mail conjoint', 'email conjoint', 'e-mail 2', 'email 2'],
  phone2: ['téléphone portable conjoint', 'téléphone conjoint', 'téléphone 2', 'tel 2'],
  address1: ['adresse', 'adresse 1'],
  address2: ['adresse 2'],
  zipCode: ['code postal', 'cp'],
  city: ['ville', 'commune'],
};

const REQUIRED_COLUMNS: MemberCsvColumn[] = ['firstName', 'lastName', 'email'];

export type MemberCsvErrorCode =
  | 'missingNames'
  | 'missingEmail'
  | 'email'
  | 'phone'
  | 'phone2'
  | 'address1'
  | 'zipCode'
  | 'city'
  | 'invalidValue';

export interface MemberCsvError {
  /** Line number in the CSV file (header is line 1) */
  line: number;
  /** Index of the member in MemberCsvParseResult.members */
  memberIndex: number;
  code: MemberCsvErrorCode;
  firstName: string;
  lastName: string;
  email: string;
}

export type MemberCsvFileErrorCode = 'emptyFile' | 'missingColumns' | 'unreadableFile';

export interface MemberCsvParseResult {
  /** One row per member, cells in the MEMBER_CSV_COLUMNS order */
  members: string[][];
  /** CSV line number of each member */
  lines: number[];
  errors: MemberCsvError[];
  fileError: MemberCsvFileErrorCode | null;
  /** Required columns not found in the header, when fileError is missingColumns */
  missingColumns: MemberCsvColumn[];
}

export type ExportableMember = Partial<Record<MemberCsvColumn, string | null>>;

export interface ExistingAccount {
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  email2?: string | null;
}

export interface ExistingAccountMatch<Account extends ExistingAccount> {
  account: Account;
  /** Email of the file that matched the account */
  matchedEmail: string;
  /** Whether the account has the name of the member or of the partner */
  sameName: boolean;
}

const KNOWN_ERROR_CODES: MemberCsvErrorCode[] = ['email', 'phone', 'phone2', 'address1', 'zipCode', 'city'];

/**
 * Build the CSV content of a members export, with the columns of the import template
 * so that an exported file can be imported again.
 */
export const buildMembersCsv = (
  members: ExportableMember[],
  columnLabels: Record<MemberCsvColumn, string>,
): string => {
  const csv = Papa.unparse(
    {
      fields: MEMBER_CSV_COLUMNS.map((column) => columnLabels[column]),
      data: members.map((member) => MEMBER_CSV_COLUMNS.map((column) => member[column] ?? '')),
    },
    { delimiter: CSV_DELIMITER, newline: '\r\n', quotes: true },
  );
  return `${UTF8_BOM}${csv}`;
};

const normalizeEmail = (email?: string | null): string => (email ?? '').trim().toLowerCase();

const normalizeName = (firstName?: string | null, lastName?: string | null): string =>
  normalizeHeader(`${firstName ?? ''}${lastName ?? ''}`);

/**
 * Find the account matching a member of the file (by its email or its partner email,
 * in the email or email2 of the account).
 * Emails are compared case-insensitively : imported emails are lowercased,
 * whereas some accounts were saved with uppercase letters.
 * The account may belong to someone else than the member of the file
 * (e.g. the email of the file is the second email of another account) : see sameName.
 */
export const findExistingAccount = <Account extends ExistingAccount>(
  member: string[],
  accounts: Account[],
): ExistingAccountMatch<Account> | null => {
  const cell = (column: MemberCsvColumn) => member[MEMBER_CSV_COLUMNS.indexOf(column)];
  const memberEmails = [cell('email'), cell('email2')].map(normalizeEmail).filter((email) => email !== '');

  for (const account of accounts) {
    const accountEmails = [account.email, account.email2].map(normalizeEmail);
    const matchedEmail = memberEmails.find((email) => accountEmails.includes(email));
    if (!matchedEmail) continue;

    const accountName = normalizeName(account.firstName, account.lastName);
    const memberNames = [
      normalizeName(cell('firstName'), cell('lastName')),
      normalizeName(cell('firstName2'), cell('lastName2')),
    ];
    return { account, matchedEmail, sameName: accountName === '' || memberNames.includes(accountName) };
  }
  return null;
};

export const isExistingAccount = (member: string[], accounts: ExistingAccount[]): boolean =>
  findExistingAccount(member, accounts) !== null;

/**
 * Map each column of the file to a known member column, using its header
 */
const mapHeaders = (
  headers: string[],
  columnLabels: Record<MemberCsvColumn, string>,
): (MemberCsvColumn | null)[] => {
  const knownHeaders = new Map<string, MemberCsvColumn>();
  MEMBER_CSV_COLUMNS.forEach((column) => {
    [column, columnLabels[column], ...COLUMN_ALIASES[column]].forEach((header) => {
      knownHeaders.set(normalizeHeader(header), column);
    });
  });

  const usedColumns = new Set<MemberCsvColumn>();
  return headers.map((header) => {
    const column = knownHeaders.get(normalizeHeader(header));
    if (!column || usedColumns.has(column)) return null;
    usedColumns.add(column);
    return column;
  });
};

const looksLikeData = (row: string[]): boolean => row.some((cell) => /\S+@\S+\.\S+/.test(cell));

/**
 * Clean the cells of a member : names case, lowercase emails, phones without spaces
 */
const normalizeMember = (member: Record<MemberCsvColumn, string>): Record<MemberCsvColumn, string> => {
  const normalizePhone = (phone: string) => {
    const phoneWithoutSpaces = phone.replace(/\s/g, '');
    // spreadsheets often remove the leading 0 of phone numbers
    return phoneWithoutSpaces.length === 9 ? `0${phoneWithoutSpaces}` : phoneWithoutSpaces;
  };
  return {
    ...member,
    firstName: member.firstName && formatFirstName(member.firstName),
    lastName: member.lastName && formatLastName(member.lastName),
    firstName2: member.firstName2 && formatFirstName(member.firstName2),
    lastName2: member.lastName2 && formatLastName(member.lastName2),
    email: member.email.toLowerCase(),
    email2: member.email2.toLowerCase(),
    phone: normalizePhone(member.phone),
    phone2: normalizePhone(member.phone2),
  };
};

const toErrorCode = (path: string | undefined): MemberCsvErrorCode =>
  KNOWN_ERROR_CODES.find((code) => code === path) ?? 'invalidValue';

/**
 * Validate a member with the registration schemas, collecting every error of the line
 */
const validateMember = (member: Record<MemberCsvColumn, string>): MemberCsvErrorCode[] => {
  if (!member.firstName || !member.lastName) return ['missingNames'];
  if (!member.email) return ['missingEmail'];

  let validationSchema = userSchema;
  if (member.phone) validationSchema = validationSchema.concat(phoneSchema);
  if (member.address1 || member.zipCode || member.city) {
    validationSchema = validationSchema.concat(addressSchema);
  }
  try {
    validationSchema.validateSync(member, { abortEarly: false });
    return [];
  } catch (error) {
    // camap-common has its own copy of yup : instanceof is not reliable
    if (!ValidationError.isError(error)) throw error;
    const paths = error.inner.length ? error.inner.map((inner) => inner.path) : [error.path];
    return Array.from(new Set(paths.map(toErrorCode)));
  }
};

/**
 * Parse the content of a members CSV file (separator ";", "," or tab, quoted fields with line breaks).
 * Columns are found by their header, whatever their order.
 * Without any known header, columns are read in the order of the template.
 */
export const parseMembersCsv = (
  content: string,
  columnLabels: Record<MemberCsvColumn, string>,
): MemberCsvParseResult => {
  const emptyResult: MemberCsvParseResult = {
    members: [],
    lines: [],
    errors: [],
    fileError: null,
    missingColumns: [],
  };

  const csvContent = stripBom(content);
  const parsed = Papa.parse<string[]>(csvContent, {
    delimiter: detectDelimiter(csvContent),
    skipEmptyLines: false,
  });
  // an unclosed quote swallows the rest of the file : better refuse it than import wrong data
  if (parsed.errors.some((error) => error.code === 'MissingQuotes')) {
    return { ...emptyResult, fileError: 'unreadableFile' };
  }
  const rows = parsed.data;
  if (!rows.length) return { ...emptyResult, fileError: 'emptyFile' };

  const headerColumns = mapHeaders(rows[0], columnLabels);
  const hasKnownHeader = REQUIRED_COLUMNS.some((column) => headerColumns.includes(column));
  const missingColumns = REQUIRED_COLUMNS.filter((column) => !headerColumns.includes(column));
  if (hasKnownHeader && missingColumns.length) {
    return { ...emptyResult, fileError: 'missingColumns', missingColumns };
  }
  // old files without a known header : the first line is the header unless it holds a member
  const columns = hasKnownHeader ? headerColumns : MEMBER_CSV_COLUMNS;
  const firstDataRow = hasKnownHeader || !looksLikeData(rows[0]) ? 1 : 0;

  const result: MemberCsvParseResult = { ...emptyResult };
  let line = 0;
  rows.forEach((row, rowIndex) => {
    line += 1;
    const rowLine = line;
    line += countLineBreaks(row);
    if (rowIndex < firstDataRow || isEmptyCsvRow(row)) return;

    const readCell = (column: MemberCsvColumn): string => {
      const index = columns.indexOf(column);
      return index === -1 ? '' : (row[index] ?? '').trim();
    };
    const member = normalizeMember(
      MEMBER_CSV_COLUMNS.reduce(
        (cells, column) => ({ ...cells, [column]: readCell(column) }),
        {} as Record<MemberCsvColumn, string>,
      ),
    );

    validateMember(member).forEach((code) =>
      result.errors.push({
        line: rowLine,
        memberIndex: result.members.length,
        code,
        firstName: member.firstName,
        lastName: member.lastName,
        email: member.email,
      }),
    );
    result.members.push(MEMBER_CSV_COLUMNS.map((column) => member[column]));
    result.lines.push(rowLine);
  });

  if (!result.members.length) return { ...result, fileError: 'emptyFile' };
  return result;
};
