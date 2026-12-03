import { describe, expect, it } from 'vitest';
import { distance, average } from './face';
import { fmtDate, fmtDuration, percent, yearLabel } from './format';

describe('format helpers', () => {
  it('formats durations', () => {
    expect(fmtDuration(65)).toBe('1m 05s');
    expect(fmtDuration(3 * 3600 + 120)).toBe('3h 02m');
    expect(fmtDuration(-5)).toBe('0m 00s');
  });
  it('formats date-only strings without timezone shift', () => {
    expect(fmtDate('2026-12-03')).toContain('03');
    expect(fmtDate('2026-12-03')).toContain('Dec');
  });
  it('computes percentages safely', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(5, 0)).toBe(0);
  });
  it('labels years', () => {
    expect(yearLabel(1)).toBe('1st Year');
    expect(yearLabel(2)).toBe('2nd Year');
    expect(yearLabel(3)).toBe('3rd Year');
    expect(yearLabel(4)).toBe('4th Year');
  });
});

describe('face math', () => {
  it('computes euclidean distance and average', () => {
    expect(distance([0, 0], [3, 4])).toBe(5);
    expect(average([[0, 2], [2, 4]])).toEqual([1, 3]);
  });
});
