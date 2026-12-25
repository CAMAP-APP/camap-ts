import { escapeLike, getSearchedCompanyNumber, getSearchWords } from './vendor-search.utils';

describe('vendor search utils', () => {
  it.each([
    ['Le miel des ouvrières', ['miel', 'ouvrières']],
    ["GAEC de l'Abeille-Noire", ['abeille', 'noire']],
    ['miel  MIEL', ['miel']],
    ['44140', ['44140']],
    ['Miel <b>& co', ['miel', 'co']],
    ['B', ['b']],
    // only frequent words: keep them rather than searching nothing
    ['La Ferme', ['la', 'ferme']],
    [' % " ', []],
  ])('getSearchWords(%s)', (search, expected) => {
    expect(getSearchWords(search)).toEqual(expected);
  });

  it.each([
    ['894 805 431 00026', '89480543100026'],
    ['894.805.431', '894805431'],
    ['44140', null],
    ['miel', null],
  ])('getSearchedCompanyNumber(%s)', (search, expected) => {
    expect(getSearchedCompanyNumber(search)).toBe(expected);
  });

  it('escapeLike', () => {
    expect(escapeLike('100%_\\')).toBe('100\\%\\_\\\\');
  });
});
