import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  parseTime,
  parseTimeWithDetails,
  getSupportedTimeOfDay,
} from '../timeParser';

/**
 * Property-based tests for timeParser
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check.
 */

// Arbitrary for valid hours (0-23)
const validHour24 = fc.integer({ min: 0, max: 23 });

// Arbitrary for valid hours (1-12) for 12-hour format
const validHour12 = fc.integer({ min: 1, max: 12 });

// Arbitrary for valid minutes (0-59)
const validMinutes = fc.integer({ min: 0, max: 59 });

// Arbitrary for AM/PM
const meridiemArbitrary = fc.constantFrom('AM', 'PM', 'am', 'pm');

// Arbitrary for relative time units
const relativeUnitArbitrary = fc.constantFrom('minutes', 'hours', 'days');

// Arbitrary for relative time amounts (reasonable range)
const relativeAmountArbitrary = fc.integer({ min: 1, max: 12 });

// Arbitrary for time of day keywords
const timeOfDayArbitrary = fc.constantFrom(...getSupportedTimeOfDay());

describe('timeParser Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 4: Time Reference Parsing
   * 
   * *For any* valid time reference string (absolute or relative), the time parser
   * SHALL produce a valid UTC timestamp that correctly represents the intended time.
   * 
   * **Validates: Requirements 2.4**
   */
  describe('Property 4: Time Reference Parsing', () => {
    it('should correctly parse 24-hour format times', () => {
      fc.assert(
        fc.property(validHour24, validMinutes, (hour, minute) => {
          const input = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
          const referenceDate = new Date('2024-06-15T12:00:00Z');
          
          const result = parseTime(input, referenceDate);
          
          expect(result).not.toBeNull();
          expect(result!.getUTCHours()).toBe(hour);
          expect(result!.getUTCMinutes()).toBe(minute);
        }),
        { numRuns: 50 }
      );
    });

    it('should correctly parse 12-hour format times with AM/PM', () => {
      fc.assert(
        fc.property(validHour12, validMinutes, meridiemArbitrary, (hour, minute, meridiem) => {
          const input = `${hour}:${minute.toString().padStart(2, '0')} ${meridiem}`;
          const referenceDate = new Date('2024-06-15T12:00:00Z');
          
          const result = parseTime(input, referenceDate);
          
          expect(result).not.toBeNull();
          
          const isPM = meridiem.toLowerCase() === 'pm';
          let expected24Hour: number;
          if (isPM) {
            expected24Hour = hour === 12 ? 12 : hour + 12;
          } else {
            expected24Hour = hour === 12 ? 0 : hour;
          }
          
          expect(result!.getUTCHours()).toBe(expected24Hour);
          expect(result!.getUTCMinutes()).toBe(minute);
        }),
        { numRuns: 50 }
      );
    });

    it('should correctly parse relative time expressions (X units ago)', () => {
      fc.assert(
        fc.property(relativeAmountArbitrary, relativeUnitArbitrary, (amount, unit) => {
          const input = `${amount} ${unit} ago`;
          const referenceDate = new Date('2024-06-15T12:00:00Z');
          
          const result = parseTime(input, referenceDate);
          
          expect(result).not.toBeNull();
          expect(result!.getTime()).toBeLessThan(referenceDate.getTime());
          
          const diffMs = referenceDate.getTime() - result!.getTime();
          
          if (unit === 'minutes') {
            expect(Math.round(diffMs / (1000 * 60))).toBe(amount);
          } else if (unit === 'hours') {
            expect(Math.round(diffMs / (1000 * 60 * 60))).toBe(amount);
          } else if (unit === 'days') {
            expect(Math.round(diffMs / (1000 * 60 * 60 * 24))).toBe(amount);
          }
        }),
        { numRuns: 50 }
      );
    });

    it('should correctly parse time of day expressions', () => {
      fc.assert(
        fc.property(timeOfDayArbitrary, (timeOfDay) => {
          const referenceDate = new Date('2024-06-15T12:00:00Z');
          
          const result = parseTime(timeOfDay, referenceDate);
          
          expect(result).not.toBeNull();
          expect(result!.getTime()).not.toBeNaN();
          expect(result!.getUTCHours()).toBeGreaterThanOrEqual(0);
          expect(result!.getUTCHours()).toBeLessThanOrEqual(23);
        }),
        { numRuns: 50 }
      );
    });

    it('should return valid UTC timestamps with correct metadata', () => {
      const validTimeInputArbitrary = fc.oneof(
        fc.tuple(validHour24, validMinutes).map(([h, m]) => 
          `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
        ),
        fc.tuple(validHour12, meridiemArbitrary).map(([h, mer]) => 
          `${h} ${mer}`
        ),
        timeOfDayArbitrary
      );

      fc.assert(
        fc.property(validTimeInputArbitrary, (input) => {
          const referenceDate = new Date('2024-06-15T12:00:00Z');
          const result = parseTimeWithDetails(input, referenceDate);
          
          expect(result.success).toBe(true);
          expect(result.timestamp!.getTime()).not.toBeNaN();
          expect(['absolute-12h', 'absolute-24h', 'relative', 'time-of-day']).toContain(result.matchType);
          expect(result.confidence).toBeGreaterThan(0);
          expect(result.confidence).toBeLessThanOrEqual(1);
        }),
        { numRuns: 50 }
      );
    });
  });
});
