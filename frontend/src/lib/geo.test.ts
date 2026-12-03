import { describe, expect, it } from 'vitest';
import { haversineMeters } from './geo';

describe('haversineMeters', () => {
  it('returns 0 for the same point', () => {
    expect(haversineMeters(17.385, 78.4867, 17.385, 78.4867)).toBe(0);
  });
  it('matches ~111 m per 0.001° of latitude', () => {
    const d = haversineMeters(17.385, 78.4867, 17.386, 78.4867);
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112);
  });
  it('agrees with the backend edge case (~222 m)', () => {
    expect(haversineMeters(17.385, 78.4867, 17.387, 78.4867)).toBeGreaterThan(200);
  });
});
