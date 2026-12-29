import { arePaymentsClosed, isPaymentsClosedByDefault } from "./payments-closing";

describe("payments closing", () => {
  const now = new Date(2026, 11, 27, 12);
  const recent = new Date(2026, 6, 1);
  const old = new Date(2026, 5, 29);

  it("closes a catalog 180 days after its end", () => {
    expect(isPaymentsClosedByDefault(recent, now)).toBe(false);
    expect(isPaymentsClosedByDefault(old, now)).toBe(true);
  });

  it("follows the choice of the group first", () => {
    expect(arePaymentsClosed({ paymentsClosed: null, endDate: old }, now)).toBe(true);
    expect(arePaymentsClosed({ paymentsClosed: false, endDate: old }, now)).toBe(false);
    expect(arePaymentsClosed({ paymentsClosed: true, endDate: recent }, now)).toBe(true);
  });
});
