import { describe, expect, it } from 'vitest';
import { hoursFromSeconds } from './timeFormat.js';

describe('hoursFromSeconds', () => {
  it('converts seconds to rounded hours', () => {
    expect(hoursFromSeconds(3600)).toBe(1);
    expect(hoursFromSeconds(5400)).toBe(1.5);
  });
});
