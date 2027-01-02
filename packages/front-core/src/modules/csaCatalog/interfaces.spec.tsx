import { canChooseAbsence } from './interfaces';

describe('canChooseAbsence', () => {
  it('offers a date once', () => {
    expect(canChooseAbsence(4, 0, [3, 5], [3, 5])).toBe(true);
    expect(canChooseAbsence(5, 0, [3, 5], [3, 5])).toBe(false);
    expect(canChooseAbsence(5, 1, [3, 5], [3, 5])).toBe(true);
  });

  it('keeps both absences of a merged date, without allowing a third one', () => {
    expect(canChooseAbsence(5, 0, [5, 5, 7], [5, 5, 7])).toBe(true);
    expect(canChooseAbsence(5, 1, [5, 5, 7], [5, 5, 7])).toBe(true);
    expect(canChooseAbsence(5, 2, [5, 5, 7], [5, 5, 7])).toBe(false);
  });
});
