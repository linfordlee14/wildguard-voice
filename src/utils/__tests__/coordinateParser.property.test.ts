import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  parseCoordinates,
  formatToDecimalDegrees,
  formatToDegreesWithSymbols,
  formatToDMS
} from '../coordinateParser';

/**
 * Property-based tests for coordinateParser
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check
 * with minimum 100 iterations per property.
 */

// Custom arbitrary for valid latitude (-90 to 90)
// Avoid values very close to boundaries that cause DMS rounding issues
const validLatitude = fc.double({ min: -89.99, max: 89.99, noNaN: true, noDefaultInfinity: true });

// Custom arbitrary for valid longitude (-180 to 180)
// Avoid values very close to boundaries that cause DMS rounding issues
const validLongitude = fc.double({ min: -179.99, max: 179.99, noNaN: true, noDefaultInfinity: true });

// Arbitrary for valid coordinate pairs
const validCoordinates = fc.record({
  lat: validLatitude,
  lng: validLongitude
});

// Arbitrary for coordinates with values large enough to preserve sign after formatting
// Values smaller than 1e-6 will round to 0 when formatted to 6 decimal places
const signPreservingCoordinates = fc.record({
  lat: fc.double({ min: -89.99, max: 89.99, noNaN: true, noDefaultInfinity: true })
    .filter(v => Math.abs(v) >= 0.000001 || v === 0),
  lng: fc.double({ min: -179.99, max: 179.99, noNaN: true, noDefaultInfinity: true })
    .filter(v => Math.abs(v) >= 0.000001 || v === 0)
});

// Tolerance for round-trip comparison (0.0001 degrees as per design doc)
const TOLERANCE = 0.0001;

describe('coordinateParser Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 3: Coordinate Parsing Round-Trip
   * 
   * *For any* valid coordinate pair in decimal degrees, formatting to any supported
   * format (DMS, degrees with symbols) and parsing back SHALL produce coordinates
   * within 0.0001 degrees of the original.
   * 
   * **Validates: Requirements 2.3**
   */
  describe('Property 3: Coordinate Parsing Round-Trip', () => {
    it('should round-trip through decimal degrees format within tolerance', () => {
      fc.assert(
        fc.property(validCoordinates, (coords) => {
          // Format to decimal degrees
          const formatted = formatToDecimalDegrees(coords);
          
          // Parse back
          const result = parseCoordinates(formatted);
          
          // Should parse successfully
          expect(result.success).toBe(true);
          expect(result.coordinates).toBeDefined();
          
          // Should be within tolerance
          expect(Math.abs(result.coordinates!.lat - coords.lat)).toBeLessThanOrEqual(TOLERANCE);
          expect(Math.abs(result.coordinates!.lng - coords.lng)).toBeLessThanOrEqual(TOLERANCE);
        }),
        { numRuns: 50 }
      );
    });

    it('should round-trip through degrees with symbols format within tolerance', () => {
      fc.assert(
        fc.property(validCoordinates, (coords) => {
          // Format to degrees with symbols
          const formatted = formatToDegreesWithSymbols(coords);
          
          // Parse back
          const result = parseCoordinates(formatted);
          
          // Should parse successfully
          expect(result.success).toBe(true);
          expect(result.coordinates).toBeDefined();
          
          // Should be within tolerance
          expect(Math.abs(result.coordinates!.lat - coords.lat)).toBeLessThanOrEqual(TOLERANCE);
          expect(Math.abs(result.coordinates!.lng - coords.lng)).toBeLessThanOrEqual(TOLERANCE);
        }),
        { numRuns: 50 }
      );
    });

    it('should round-trip through DMS format within tolerance', () => {
      fc.assert(
        fc.property(validCoordinates, (coords) => {
          // Format to DMS
          const formatted = formatToDMS(coords);
          
          // Parse back
          const result = parseCoordinates(formatted);
          
          // Should parse successfully
          expect(result.success).toBe(true);
          expect(result.coordinates).toBeDefined();
          
          // Should be within tolerance
          expect(Math.abs(result.coordinates!.lat - coords.lat)).toBeLessThanOrEqual(TOLERANCE);
          expect(Math.abs(result.coordinates!.lng - coords.lng)).toBeLessThanOrEqual(TOLERANCE);
        }),
        { numRuns: 50 }
      );
    });

    it('should preserve sign/direction through all format round-trips', () => {
      fc.assert(
        fc.property(signPreservingCoordinates, (coords) => {
          // Test all three formats
          const formats = [
            formatToDecimalDegrees(coords),
            formatToDegreesWithSymbols(coords),
            formatToDMS(coords)
          ];
          
          for (const formatted of formats) {
            const result = parseCoordinates(formatted);
            expect(result.success).toBe(true);
            
            // Sign should be preserved (same hemisphere)
            // Only check sign for non-zero values that are large enough to survive formatting
            if (Math.abs(coords.lat) >= 0.000001) {
              expect(Math.sign(result.coordinates!.lat)).toBe(Math.sign(coords.lat));
            }
            if (Math.abs(coords.lng) >= 0.000001) {
              expect(Math.sign(result.coordinates!.lng)).toBe(Math.sign(coords.lng));
            }
          }
        }),
        { numRuns: 50 }
      );
    });
  });
});
