import {
  buildMembersCsv,
  findExistingAccount,
  isExistingAccount,
  MEMBER_CSV_COLUMNS,
  MemberCsvColumn,
  parseMembersCsv,
} from './importMembers.utils';

const LABELS: Record<MemberCsvColumn, string> = {
  firstName: 'Prénom',
  lastName: 'Nom',
  email: 'Email',
  phone: 'Téléphone',
  firstName2: 'Prénom partenaire',
  lastName2: 'Nom partenaire',
  email2: 'Email partenaire',
  phone2: 'Téléphone partenaire',
  address1: 'Adresse 1',
  address2: 'Adresse 2',
  zipCode: 'Code postal',
  city: 'Ville',
};

const BOM = String.fromCharCode(0xfeff);
const CRLF = String.fromCharCode(13, 10);
const LF = String.fromCharCode(10);
const TAB = String.fromCharCode(9);

const TEMPLATE_HEADER =
  'prénom;nom;E-mail;téléphone portable;prénom conjoint;nom conjoint;E-mail conjoint;' +
  'téléphone portable conjoint;adresse1;adresse2;code postal;ville';

const csv = (...lines: string[]) => lines.join(CRLF);

const column = (member: string[], name: MemberCsvColumn) =>
  member[MEMBER_CSV_COLUMNS.indexOf(name)];

describe('parseMembersCsv', () => {
  it('keeps a member whose address spans two lines (cell with a line break)', () => {
    const content = csv(
      TEMPLATE_HEADER,
      'Michel;Galabru;poussin@gmail.com;0612345684;;;;;4 avenue des gendarmes;;83990;Saint Tropez',
      `Louis;De Funès;louis@caramail.com;;;;;;"Appt 32${LF}Bâtiment B";4 rue X;75001;Paris`,
      'Jean;Lefebvre;jeannot@yahoo.fr;0699999999;;;;;;;;',
    );

    const result = parseMembersCsv(content, LABELS);

    expect(result.fileError).toBeNull();
    expect(result.errors).toEqual([]);
    expect(result.members).toHaveLength(3);
    expect(column(result.members[1], 'address1')).toBe(`Appt 32${LF}Bâtiment B`);
    expect(column(result.members[1], 'city')).toBe('Paris');
    // the third member starts on line 5 because of the line break
    expect(result.lines).toEqual([2, 3, 5]);
  });

  it('unescapes doubled quotes and strips the BOM', () => {
    const content =
      BOM + csv(TEMPLATE_HEADER, '"Jean ""Jeannot""";Dupont;jean@test.fr;;;;;;;;;');

    const result = parseMembersCsv(content, LABELS);

    expect(result.errors).toEqual([]);
    expect(column(result.members[0], 'firstName')).toBe('Jean "Jeannot"');
  });

  it('reads comma and tab separated files', () => {
    const header = 'Prénom,Nom,Email';
    const commaResult = parseMembersCsv(csv(header, 'Anne,Martin,anne@test.fr'), LABELS);
    const tabResult = parseMembersCsv(
      csv(header.split(',').join(TAB), ['Anne', 'Martin', 'anne@test.fr'].join(TAB)),
      LABELS,
    );

    [commaResult, tabResult].forEach((result) => {
      expect(result.errors).toEqual([]);
      expect(column(result.members[0], 'email')).toBe('anne@test.fr');
    });
  });

  it('finds columns by their header whatever their order', () => {
    const content = csv('Ville;Email;Nom;Code postal;Prénom;Adresse 1', 'Nantes;Anne@Test.fr;martin;44000;anne;1 rue A');

    const result = parseMembersCsv(content, LABELS);

    expect(result.errors).toEqual([]);
    expect(result.members[0]).toEqual([
      'Anne',
      'MARTIN',
      'anne@test.fr',
      '',
      '',
      '',
      '',
      '',
      '1 rue A',
      '',
      '44000',
      'Nantes',
    ]);
  });

  it('reads columns in the template order when the header is unknown', () => {
    const content = csv('a;b;c;d', 'Anne;Martin;anne@test.fr;612345678');

    const result = parseMembersCsv(content, LABELS);

    expect(result.errors).toEqual([]);
    expect(result.members).toHaveLength(1);
    // leading 0 removed by the spreadsheet is restored
    expect(column(result.members[0], 'phone')).toBe('0612345678');
  });

  it('keeps the first line when there is no header but a member', () => {
    const content = csv('Anne;Martin;anne@test.fr', 'Paul;Durand;paul@test.fr');

    const result = parseMembersCsv(content, LABELS);

    expect(result.members).toHaveLength(2);
    expect(result.lines).toEqual([1, 2]);
  });

  it('keeps lines with missing trailing columns and ignores empty lines', () => {
    const content = csv(TEMPLATE_HEADER, 'Anne;Martin;anne@test.fr', ';;;;;;;;;;;', '', 'Paul;Durand;paul@test.fr;;');

    const result = parseMembersCsv(content, LABELS);

    expect(result.errors).toEqual([]);
    expect(result.members).toHaveLength(2);
    expect(result.lines).toEqual([2, 5]);
  });

  it('reports errors with the line number', () => {
    const content = csv(
      TEMPLATE_HEADER,
      'Anne;Martin;anne@test.fr;;;;;;;;;',
      ';Durand;paul@test.fr;;;;;;;;;',
      'Marc;Petit;;;;;;;;;;',
      'Léa;Roux;lea@;12;;;;;;;44000;',
    );

    const result = parseMembersCsv(content, LABELS);

    expect(result.members).toHaveLength(4);
    const errors = result.errors.map(({ line, code }) => `${line}:${code}`);
    // every error of a line is reported, in any order
    expect(errors.sort()).toEqual(
      ['3:missingNames', '4:missingEmail', '5:email', '5:phone', '5:address1', '5:city'].sort(),
    );
    // errors point to their member, to ignore those of existing accounts
    expect(result.errors.find((error) => error.line === 4)?.memberIndex).toBe(2);
    expect(result.errors.filter((error) => error.line === 5).every((error) => error.memberIndex === 3)).toBe(true);
  });

  it('refuses a file whose header misses a required column', () => {
    const result = parseMembersCsv(csv('Prénom;Nom;Téléphone', 'Anne;Martin;0612345678'), LABELS);

    expect(result.fileError).toBe('missingColumns');
    expect(result.missingColumns).toEqual(['email']);
  });

  it('refuses a file with an unclosed quote', () => {
    const result = parseMembersCsv(csv(TEMPLATE_HEADER, 'Anne;"Martin;anne@test.fr', 'Paul;Durand;paul@test.fr'), LABELS);

    expect(result.fileError).toBe('unreadableFile');
  });

  it('reports an empty file', () => {
    expect(parseMembersCsv('', LABELS).fileError).toBe('emptyFile');
    expect(parseMembersCsv(csv(TEMPLATE_HEADER, ''), LABELS).fileError).toBe('emptyFile');
  });
});

describe('isExistingAccount', () => {
  const member = (email: string, email2 = '') => {
    const row = MEMBER_CSV_COLUMNS.map(() => '');
    row[MEMBER_CSV_COLUMNS.indexOf('email')] = email;
    row[MEMBER_CSV_COLUMNS.indexOf('email2')] = email2;
    return row;
  };

  it('matches an account whose email has uppercase letters', () => {
    expect(isExistingAccount(member('anne.martin@test.fr'), [{ email: 'Anne.Martin@Test.fr' }])).toBe(true);
  });

  it('matches by the partner email on either side', () => {
    expect(isExistingAccount(member('anne@test.fr', 'paul@test.fr'), [{ email: 'Paul@test.fr' }])).toBe(true);
    expect(isExistingAccount(member('anne@test.fr'), [{ email: 'paul@test.fr', email2: 'ANNE@test.fr' }])).toBe(true);
  });

  it('tells whether the account found has the name of the member or of the partner', () => {
    const row = member('michel@test.fr', 'micheline@test.fr');
    row[MEMBER_CSV_COLUMNS.indexOf('firstName')] = 'Michel';
    row[MEMBER_CSV_COLUMNS.indexOf('lastName')] = 'GALABRU';
    row[MEMBER_CSV_COLUMNS.indexOf('firstName2')] = 'Micheline';
    row[MEMBER_CSV_COLUMNS.indexOf('lastName2')] = 'GALABRU';

    const sameMember = findExistingAccount(row, [{ firstName: 'Michel', lastName: 'Galabru', email: 'MICHEL@test.fr' }]);
    expect(sameMember).toMatchObject({ matchedEmail: 'michel@test.fr', sameName: true });

    // the partner email is the second email of the partner account, accents and case ignored
    const partner = findExistingAccount(row, [
      { firstName: 'Michéline', lastName: 'galabru', email: 'x@mozmail.com', email2: 'micheline@test.fr' },
    ]);
    expect(partner).toMatchObject({ matchedEmail: 'micheline@test.fr', sameName: true });

    // the partner email is the second email of someone else
    const otherPerson = findExistingAccount(row, [
      { firstName: 'Pierre', lastName: 'KIROULE', email: 'y@mozmail.com', email2: 'micheline@test.fr' },
    ]);
    expect(otherPerson?.account.lastName).toBe('KIROULE');
    expect(otherPerson?.sameName).toBe(false);

    expect(findExistingAccount(row, [{ email: 'z@test.fr' }])).toBeNull();
  });

  it('does not match other accounts nor empty emails', () => {
    expect(isExistingAccount(member('anne@test.fr'), [{ email: 'paul@test.fr', email2: null }])).toBe(false);
    expect(isExistingAccount(member(''), [{ email: 'paul@test.fr', email2: '' }])).toBe(false);
  });
});

describe('buildMembersCsv', () => {
  it('builds a file that can be imported again', () => {
    const members = [
      {
        firstName: 'Louis',
        lastName: 'DE FUNÈS',
        email: 'louis@caramail.com',
        phone: '0612345678',
        address1: `Appt 32${LF}Bâtiment "B"`,
        zipCode: '75001',
        city: 'Paris',
        email2: null,
      },
      { firstName: 'Anne', lastName: 'MARTIN', email: 'anne@test.fr' },
    ];

    const content = buildMembersCsv(members, LABELS);

    expect(content.startsWith(BOM)).toBe(true);
    expect(content.split(CRLF)[0]).toBe(`${BOM}"${MEMBER_CSV_COLUMNS.map((c) => LABELS[c]).join('";"')}"`);

    const result = parseMembersCsv(content, LABELS);
    expect(result.fileError).toBeNull();
    expect(result.errors).toEqual([]);
    expect(result.members).toEqual([
      ['Louis', 'DE FUNÈS', 'louis@caramail.com', '0612345678', '', '', '', '', `Appt 32${LF}Bâtiment "B"`, '', '75001', 'Paris'],
      ['Anne', 'MARTIN', 'anne@test.fr', '', '', '', '', '', '', '', '', ''],
    ]);
  });
});
