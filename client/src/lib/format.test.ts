import { describe, expect, it } from 'vitest';
import { formatMoney, parseMoneyToCents } from './format';

describe('money', () => {
  it('formats cents with two decimals', () => {
    expect(formatMoney(125050)).toMatch(/1,250\.50/);
    expect(formatMoney(0)).toMatch(/0\.00/);
  });

  it('parses user input to integer cents without float errors', () => {
    expect(parseMoneyToCents('1,250.5')).toBe(125050);
    expect(parseMoneyToCents('0.29')).toBe(29);
    expect(parseMoneyToCents('10')).toBe(1000);
  });

  it('rejects invalid input', () => {
    expect(parseMoneyToCents('abc')).toBeNull();
    expect(parseMoneyToCents('1.234')).toBeNull();
    expect(parseMoneyToCents('-5')).toBeNull();
  });
});
