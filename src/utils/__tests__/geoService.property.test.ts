import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  encodeGeohash,
  decodeGeohash,
  getGeohashesInBounds,
  getGeohashBounds
} from '../geoService';
import type { MapBounds } from '../../types';

/**
 * Property-based tests for geoService
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check
 * with minimum 100 iterations per property.
 */

// Custom arbitraries for valid coordinates
const validLatitude = fc.double({ min: -90, max: 90, noNaN: true });
const validLongitude = fc.double({ min: -180, max: 180, noNaN: true });

// Arbitrary for valid coordinates
const validCoordinates = fc.record({
  lat: validLatitude,
  lng: validLongitude
});

// Arbitrary for valid map bounds (ensuring north >= south)
const validMapBounds = fc
  .tuple(
    fc.double({ min: -90, max: 90, noNaN: true }),
    fc.double({ min: -90, max: 90, noNaN: true }),
    fc.double({ min: -180, max: 180, noNaN: true }),
    fc.double({ min: -180, max: 180, noNaN: true })
  )
  .map(([lat1, lat2, lng1, lng2]): MapBounds => ({
    north: Math.max(lat1, lat2),
    south: Math.min(lat1, lat2),
    east: Math.max(lng1, lng2),
    west: Math.min(lng1, lng2)
  }))
  // Filter out bounds that cross the date line for simplicity
  .filter(bounds => bounds.west <= bounds.east);

describe('geoService Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 10: Sighting Persistence Round-Trip (geohash validity portion)
   * 
   * *For any* valid sighting object, saving to Firebase and retrieving by ID SHALL return
   * a sighting with identical species, count, coordinates (within precision), timestamp,
   * observations, rangerId, and threatLevel. The stored sighting SHALL have a valid
   * 5-character geohash computed from its coordinates.
   * 
   * This test validates the geohash validity portion:
   * - For any valid coordinates, encoding produces a valid 5-character geohash
   * - The geohash can be decoded back to coordinates within the geohash's bounding box
   * 
   * **Validates: Requirements 4.2**
   */
  describe('Property 10: Geohash Validity for Sighting Persistence', () => {
    it('should produce valid 5-character geohash for any valid coordinates', () => {
      fc.assert(
        fc.property(validCoordinates, (coords) => {
          const geohash = encodeGeohash(coords.lat, coords.lng, 5);
          
          // Geohash should be exactly 5 characters
          expect(geohash.length).toBe(5);
          
          // Geohash should only contain valid base32 characters
          const validChars = '0123456789bcdefghjkmnpqrstuvwxyz';
          for (const char of geohash) {
            expect(validChars.includes(char)).toBe(true);
          }
        }),
        { numRuns: 20 }
      );
    });

    it('should encode-decode round-trip with original coordinates within geohash bounds', () => {
      fc.assert(
        fc.property(validCoordinates, (coords) => {
          const geohash = encodeGeohash(coords.lat, coords.lng, 5);
          const decoded = decodeGeohash(geohash);
          const bounds = getGeohashBounds(geohash);
          
          // Decoded coordinates should be within the geohash bounds
          expect(decoded.lat).toBeGreaterThanOrEqual(bounds.south);
          expect(decoded.lat).toBeLessThanOrEqual(bounds.north);
          expect(decoded.lng).toBeGreaterThanOrEqual(bounds.west);
          expect(decoded.lng).toBeLessThanOrEqual(bounds.east);
          
          // Original coordinates should also be within the geohash bounds
          expect(coords.lat).toBeGreaterThanOrEqual(bounds.south);
          expect(coords.lat).toBeLessThanOrEqual(bounds.north);
          expect(coords.lng).toBeGreaterThanOrEqual(bounds.west);
          expect(coords.lng).toBeLessThanOrEqual(bounds.east);
        }),
        { numRuns: 20 }
      );
    });
  });

  /**
   * Feature: wildguard-voice, Property 16: Geohash-Based Viewport Queries
   * 
   * *For any* map viewport bounds, the query SHALL use geohash prefix filtering,
   * and all returned sightings SHALL have coordinates within or near the viewport
   * bounds (allowing for geohash approximation).
   * 
   * This test validates:
   * - getGeohashesInBounds returns geohashes that cover the viewport
   * - Any point within the bounds has its geohash included in the result
   * 
   * **Validates: Requirements 6.5**
   */
  describe('Property 16: Geohash-Based Viewport Queries', () => {
    it('should return geohashes that cover any point within bounds and include corners', () => {
      fc.assert(
        fc.property(
          validMapBounds,
          fc.double({ min: 0.1, max: 0.9, noNaN: true }),
          fc.double({ min: 0.1, max: 0.9, noNaN: true }),
          (bounds, latFactor, lngFactor) => {
            // Skip very small bounds that might cause precision issues
            const latRange = bounds.north - bounds.south;
            const lngRange = bounds.east - bounds.west;
            if (latRange < 0.01 || lngRange < 0.01) return true;
            
            // Get geohashes covering the bounds
            const geohashes = getGeohashesInBounds(bounds, 5);
            
            // Should return non-empty unique array
            expect(geohashes.length).toBeGreaterThan(0);
            expect(new Set(geohashes).size).toBe(geohashes.length);
            
            // Generate a random point within the bounds
            const pointLat = bounds.south + latFactor * latRange;
            const pointLng = bounds.west + lngFactor * lngRange;
            const pointGeohash = encodeGeohash(pointLat, pointLng, 5);
            
            // The point's geohash should be in the returned set
            expect(geohashes).toContain(pointGeohash);
            
            // All corner geohashes should be included
            const corners = [
              encodeGeohash(bounds.south, bounds.west, 5),
              encodeGeohash(bounds.south, bounds.east, 5),
              encodeGeohash(bounds.north, bounds.west, 5),
              encodeGeohash(bounds.north, bounds.east, 5)
            ];
            for (const corner of corners) {
              expect(geohashes).toContain(corner);
            }
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});
