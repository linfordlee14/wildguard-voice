import { describe, it, expect } from 'vitest';
import {
  encodeGeohash,
  decodeGeohash,
  getGeohashesInBounds,
  getGeohashBounds,
  calculateDistance,
  getNeighbors
} from '../geoService';

describe('geoService', () => {
  describe('encodeGeohash', () => {
    it('should encode known coordinates correctly', () => {
      // San Francisco area
      const hash = encodeGeohash(37.7749, -122.4194, 5);
      expect(hash).toBe('9q8yy');
    });

    it('should encode with default precision of 5', () => {
      const hash = encodeGeohash(0, 0);
      expect(hash.length).toBe(5);
    });

    it('should encode coordinates at origin', () => {
      const hash = encodeGeohash(0, 0, 5);
      expect(hash).toBe('s0000');
    });

    it('should throw for invalid latitude', () => {
      expect(() => encodeGeohash(91, 0)).toThrow('Invalid latitude');
      expect(() => encodeGeohash(-91, 0)).toThrow('Invalid latitude');
    });

    it('should throw for invalid longitude', () => {
      expect(() => encodeGeohash(0, 181)).toThrow('Invalid longitude');
      expect(() => encodeGeohash(0, -181)).toThrow('Invalid longitude');
    });

    it('should throw for invalid precision', () => {
      expect(() => encodeGeohash(0, 0, 0)).toThrow('Invalid precision');
      expect(() => encodeGeohash(0, 0, 13)).toThrow('Invalid precision');
    });
  });

  describe('decodeGeohash', () => {
    it('should decode known geohash correctly', () => {
      const coords = decodeGeohash('9q8yy');
      // Should be close to San Francisco
      expect(coords.lat).toBeCloseTo(37.77, 1);
      expect(coords.lng).toBeCloseTo(-122.42, 1);
    });

    it('should decode origin geohash', () => {
      const coords = decodeGeohash('s0000');
      expect(coords.lat).toBeCloseTo(0, 1);
      expect(coords.lng).toBeCloseTo(0, 1);
    });

    it('should throw for empty geohash', () => {
      expect(() => decodeGeohash('')).toThrow('Geohash cannot be empty');
    });

    it('should throw for invalid characters', () => {
      expect(() => decodeGeohash('abc!')).toThrow('Invalid geohash character');
    });

    it('should handle case-insensitive input', () => {
      const lower = decodeGeohash('9q8yy');
      const upper = decodeGeohash('9Q8YY');
      expect(lower.lat).toBeCloseTo(upper.lat, 5);
      expect(lower.lng).toBeCloseTo(upper.lng, 5);
    });
  });

  describe('encode/decode round-trip', () => {
    it('should round-trip coordinates within precision tolerance', () => {
      const originalLat = 37.7749;
      const originalLng = -122.4194;
      
      const hash = encodeGeohash(originalLat, originalLng, 8);
      const decoded = decodeGeohash(hash);
      
      // 8-character precision should be within ~0.02 degrees
      expect(decoded.lat).toBeCloseTo(originalLat, 2);
      expect(decoded.lng).toBeCloseTo(originalLng, 2);
    });
  });


  describe('getGeohashBounds', () => {
    it('should return valid bounds for a geohash', () => {
      const bounds = getGeohashBounds('9q8yy');
      
      expect(bounds.north).toBeGreaterThan(bounds.south);
      expect(bounds.east).toBeGreaterThan(bounds.west);
      expect(bounds.north).toBeLessThanOrEqual(90);
      expect(bounds.south).toBeGreaterThanOrEqual(-90);
    });

    it('should throw for empty geohash', () => {
      expect(() => getGeohashBounds('')).toThrow('Geohash cannot be empty');
    });
  });

  describe('getGeohashesInBounds', () => {
    it('should return geohashes covering a small area', () => {
      const bounds = {
        north: 37.8,
        south: 37.7,
        east: -122.3,
        west: -122.5
      };
      
      const geohashes = getGeohashesInBounds(bounds, 5);
      
      expect(geohashes.length).toBeGreaterThan(0);
      expect(geohashes.every(h => h.length === 5)).toBe(true);
    });

    it('should throw for invalid bounds (north < south)', () => {
      const bounds = {
        north: 37.0,
        south: 38.0,
        east: -122.0,
        west: -123.0
      };
      
      expect(() => getGeohashesInBounds(bounds)).toThrow('north must be greater than or equal to south');
    });

    it('should throw for invalid latitude bounds', () => {
      const bounds = {
        north: 91,
        south: 0,
        east: 0,
        west: -10
      };
      
      expect(() => getGeohashesInBounds(bounds)).toThrow('Invalid latitude bounds');
    });
  });

  describe('calculateDistance', () => {
    it('should calculate distance between two points', () => {
      // San Francisco to Los Angeles (~560 km)
      const sf = { lat: 37.7749, lng: -122.4194 };
      const la = { lat: 34.0522, lng: -118.2437 };
      
      const distance = calculateDistance(sf, la);
      
      expect(distance).toBeGreaterThan(500);
      expect(distance).toBeLessThan(600);
    });

    it('should return 0 for same point', () => {
      const point = { lat: 37.7749, lng: -122.4194 };
      
      const distance = calculateDistance(point, point);
      
      expect(distance).toBe(0);
    });
  });

  describe('getNeighbors', () => {
    it('should return 8 neighboring geohashes', () => {
      const neighbors = getNeighbors('9q8yy');
      
      expect(neighbors.length).toBe(8);
      expect(neighbors.every(h => h.length === 5)).toBe(true);
    });

    it('should return unique neighbors', () => {
      const neighbors = getNeighbors('9q8yy');
      const uniqueNeighbors = new Set(neighbors);
      
      expect(uniqueNeighbors.size).toBe(8);
    });
  });
});
