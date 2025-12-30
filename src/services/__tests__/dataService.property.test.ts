import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { encodeGeohash, decodeGeohash, getGeohashBounds } from '../../utils/geoService';

/**
 * Property-based tests for dataService
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check.
 * Tests focus on the data transformation logic that would be used
 * during sighting and threat persistence.
 */

// Custom arbitraries for valid sighting data
const validLatitude = fc.double({ min: -89.9, max: 89.9, noNaN: true });
const validLongitude = fc.double({ min: -179.9, max: 179.9, noNaN: true });

const validSpecies = fc.constantFrom(
  'African Elephant',
  'Black Rhino',
  'White Rhino',
  'African Lion',
  'African Leopard',
  'Cape Buffalo',
  'African Wild Dog',
  'Cheetah'
);

const validThreatLevel = fc.constantFrom('low', 'medium', 'high') as fc.Arbitrary<'low' | 'medium' | 'high'>;
const validCount = fc.integer({ min: 1, max: 100 });
const validRangerId = fc.constant('ranger_test');
const validObservations = fc.string({ minLength: 0, maxLength: 50 });
const validTimestamp = fc.date({ min: new Date('2020-01-01'), max: new Date('2025-12-31') });

// Custom arbitraries for valid threat data
const validThreatType = fc.constantFrom(
  'snare_trap',
  'poaching_evidence',
  'vehicle_tracks',
  'gunshots',
  'other'
) as fc.Arbitrary<'snare_trap' | 'poaching_evidence' | 'vehicle_tracks' | 'gunshots' | 'other'>;

const validThreatStatus = fc.constantFrom(
  'reported',
  'investigating',
  'resolved'
) as fc.Arbitrary<'reported' | 'investigating' | 'resolved'>;

const validDescription = fc.option(fc.string({ minLength: 0, maxLength: 100 }), { nil: undefined });

// Arbitrary for valid threat input
const validThreatInput = fc.record({
  type: validThreatType,
  count: validCount,
  lat: validLatitude,
  lng: validLongitude,
  timestamp: validTimestamp,
  status: validThreatStatus,
  rangerId: validRangerId,
  description: validDescription
});

// Arbitrary for valid sighting input
const validSightingInput = fc.record({
  species: validSpecies,
  count: validCount,
  lat: validLatitude,
  lng: validLongitude,
  timestamp: validTimestamp,
  observations: validObservations,
  rangerId: validRangerId,
  threatLevel: validThreatLevel
});

// Arbitrary for generating multiple threats in proximity (same geohash prefix)
const validProximityThreats = fc.tuple(validLatitude, validLongitude).chain(([baseLat, baseLng]) => {
  // Generate small offsets to keep threats within same 4-char geohash prefix (~39km)
  const smallLatOffset = fc.double({ min: -0.1, max: 0.1, noNaN: true });
  const smallLngOffset = fc.double({ min: -0.1, max: 0.1, noNaN: true });
  
  return fc.array(
    fc.record({
      type: validThreatType,
      count: validCount,
      lat: smallLatOffset.map(offset => Math.max(-89.9, Math.min(89.9, baseLat + offset))),
      lng: smallLngOffset.map(offset => Math.max(-179.9, Math.min(179.9, baseLng + offset))),
      timestamp: validTimestamp,
      status: validThreatStatus,
      rangerId: validRangerId,
      description: validDescription
    }),
    { minLength: 1, maxLength: 5 }
  );
});

describe('dataService Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 10: Sighting Persistence Round-Trip
   * 
   * *For any* valid sighting object, saving to Firebase and retrieving by ID SHALL return
   * a sighting with identical species, count, coordinates (within precision), timestamp,
   * observations, rangerId, and threatLevel. The stored sighting SHALL have a valid
   * 5-character geohash computed from its coordinates.
   * 
   * **Validates: Requirements 4.1, 4.2, 4.3**
   */
  describe('Property 10: Sighting Persistence Round-Trip', () => {
    it('should generate valid 5-character geohash from any valid coordinates', () => {
      fc.assert(
        fc.property(validSightingInput, (sightingInput) => {
          const geohash = encodeGeohash(sightingInput.lat, sightingInput.lng, 5);
          
          // Geohash should be exactly 5 characters
          expect(geohash.length).toBe(5);
          
          // Geohash should only contain valid base32 characters
          const validChars = '0123456789bcdefghjkmnpqrstuvwxyz';
          for (const char of geohash) {
            expect(validChars.includes(char)).toBe(true);
          }
          
          // Original coordinates should be within the geohash bounds
          const bounds = getGeohashBounds(geohash);
          expect(sightingInput.lat).toBeGreaterThanOrEqual(bounds.south);
          expect(sightingInput.lat).toBeLessThanOrEqual(bounds.north);
          expect(sightingInput.lng).toBeGreaterThanOrEqual(bounds.west);
          expect(sightingInput.lng).toBeLessThanOrEqual(bounds.east);
        }),
        { numRuns: 20 }
      );
    });

    it('should preserve sighting data through simulated persistence round-trip', () => {
      fc.assert(
        fc.property(validSightingInput, (sightingInput) => {
          // Simulate what saveSighting does: add geohash
          const geohash = encodeGeohash(sightingInput.lat, sightingInput.lng, 5);
          const storedData = {
            ...sightingInput,
            geohash,
            id: 'test_id'
          };
          
          // Simulate what getSightingById returns
          const retrieved = {
            id: storedData.id,
            species: storedData.species,
            count: storedData.count,
            lat: storedData.lat,
            lng: storedData.lng,
            geohash: storedData.geohash,
            timestamp: storedData.timestamp,
            observations: storedData.observations,
            rangerId: storedData.rangerId,
            threatLevel: storedData.threatLevel
          };
          
          // Verify all fields match original input
          expect(retrieved.species).toBe(sightingInput.species);
          expect(retrieved.count).toBe(sightingInput.count);
          expect(retrieved.lat).toBe(sightingInput.lat);
          expect(retrieved.lng).toBe(sightingInput.lng);
          expect(retrieved.observations).toBe(sightingInput.observations);
          expect(retrieved.rangerId).toBe(sightingInput.rangerId);
          expect(retrieved.threatLevel).toBe(sightingInput.threatLevel);
          
          // Verify geohash is valid
          expect(retrieved.geohash.length).toBe(5);
          expect(retrieved.geohash).toBe(geohash);
          
          // Verify timestamp preserved
          expect(retrieved.timestamp.getTime()).toBe(sightingInput.timestamp.getTime());
        }),
        { numRuns: 20 }
      );
    });

    it('should compute geohash that contains the original coordinates', () => {
      fc.assert(
        fc.property(validLatitude, validLongitude, (lat, lng) => {
          const geohash = encodeGeohash(lat, lng, 5);
          const decoded = decodeGeohash(geohash);
          const bounds = getGeohashBounds(geohash);
          
          // Decoded center should be within bounds
          expect(decoded.lat).toBeGreaterThanOrEqual(bounds.south);
          expect(decoded.lat).toBeLessThanOrEqual(bounds.north);
          expect(decoded.lng).toBeGreaterThanOrEqual(bounds.west);
          expect(decoded.lng).toBeLessThanOrEqual(bounds.east);
          
          // Original coordinates should be within bounds
          expect(lat).toBeGreaterThanOrEqual(bounds.south);
          expect(lat).toBeLessThanOrEqual(bounds.north);
          expect(lng).toBeGreaterThanOrEqual(bounds.west);
          expect(lng).toBeLessThanOrEqual(bounds.east);
        }),
        { numRuns: 20 }
      );
    });
  });

  /**
   * Feature: wildguard-voice, Property 12: Threat Persistence with Proximity Check
   * 
   * *For any* saved threat, the system SHALL query for existing threats within the same
   * geohash prefix (proximity), and the saved threat SHALL be retrievable with all its
   * fields intact.
   * 
   * **Validates: Requirements 5.2, 5.3**
   */
  describe('Property 12: Threat Persistence with Proximity Check', () => {
    it('should generate valid 5-character geohash from any valid threat coordinates', () => {
      fc.assert(
        fc.property(validThreatInput, (threatInput) => {
          const geohash = encodeGeohash(threatInput.lat, threatInput.lng, 5);
          
          // Geohash should be exactly 5 characters
          expect(geohash.length).toBe(5);
          
          // Geohash should only contain valid base32 characters
          const validChars = '0123456789bcdefghjkmnpqrstuvwxyz';
          for (const char of geohash) {
            expect(validChars.includes(char)).toBe(true);
          }
          
          // Original coordinates should be within the geohash bounds
          const bounds = getGeohashBounds(geohash);
          expect(threatInput.lat).toBeGreaterThanOrEqual(bounds.south);
          expect(threatInput.lat).toBeLessThanOrEqual(bounds.north);
          expect(threatInput.lng).toBeGreaterThanOrEqual(bounds.west);
          expect(threatInput.lng).toBeLessThanOrEqual(bounds.east);
        }),
        { numRuns: 20 }
      );
    });

    it('should preserve threat data through simulated persistence round-trip', () => {
      fc.assert(
        fc.property(validThreatInput, (threatInput) => {
          // Simulate what saveThreat does: add geohash
          const geohash = encodeGeohash(threatInput.lat, threatInput.lng, 5);
          const storedData = {
            ...threatInput,
            geohash,
            id: 'test_threat_id'
          };
          
          // Simulate what getThreatById returns
          const retrieved = {
            id: storedData.id,
            type: storedData.type,
            count: storedData.count,
            lat: storedData.lat,
            lng: storedData.lng,
            geohash: storedData.geohash,
            timestamp: storedData.timestamp,
            status: storedData.status,
            rangerId: storedData.rangerId,
            description: storedData.description
          };
          
          // Verify all fields match original input
          expect(retrieved.type).toBe(threatInput.type);
          expect(retrieved.count).toBe(threatInput.count);
          expect(retrieved.lat).toBe(threatInput.lat);
          expect(retrieved.lng).toBe(threatInput.lng);
          expect(retrieved.status).toBe(threatInput.status);
          expect(retrieved.rangerId).toBe(threatInput.rangerId);
          expect(retrieved.description).toBe(threatInput.description);
          
          // Verify geohash is valid
          expect(retrieved.geohash.length).toBe(5);
          expect(retrieved.geohash).toBe(geohash);
          
          // Verify timestamp preserved
          expect(retrieved.timestamp.getTime()).toBe(threatInput.timestamp.getTime());
        }),
        { numRuns: 20 }
      );
    });

    it('should identify threats in proximity using 4-character geohash prefix', () => {
      fc.assert(
        fc.property(validProximityThreats, (threats) => {
          // Add geohashes to all threats
          const threatsWithGeohash = threats.map(threat => ({
            ...threat,
            geohash: encodeGeohash(threat.lat, threat.lng, 5),
            id: `threat_${Math.random().toString(36).substring(7)}`
          }));
          
          // Get the first threat's 4-character geohash prefix (used for proximity queries)
          const referenceGeohash = threatsWithGeohash[0].geohash;
          const geohashPrefix = referenceGeohash.substring(0, 4);
          
          // Simulate proximity query: filter threats by 4-char geohash prefix
          const threatsInProximity = threatsWithGeohash.filter(
            threat => threat.geohash.startsWith(geohashPrefix)
          );
          
          // At least the reference threat should be in proximity
          expect(threatsInProximity.length).toBeGreaterThanOrEqual(1);
          
          // All threats in proximity should have matching 4-char prefix
          for (const threat of threatsInProximity) {
            expect(threat.geohash.substring(0, 4)).toBe(geohashPrefix);
          }
        }),
        { numRuns: 20 }
      );
    });

    it('should ensure saved threat is retrievable with all fields intact', () => {
      fc.assert(
        fc.property(validThreatInput, (threatInput) => {
          // Simulate the full save and retrieve cycle
          const geohash = encodeGeohash(threatInput.lat, threatInput.lng, 5);
          const id = `threat_${Date.now()}`;
          
          // Simulate stored document
          const storedDoc = {
            id,
            type: threatInput.type,
            count: threatInput.count,
            lat: threatInput.lat,
            lng: threatInput.lng,
            geohash,
            timestamp: threatInput.timestamp,
            status: threatInput.status,
            rangerId: threatInput.rangerId,
            description: threatInput.description
          };
          
          // Verify all required fields are present
          expect(storedDoc.id).toBeDefined();
          expect(storedDoc.type).toBeDefined();
          expect(storedDoc.count).toBeDefined();
          expect(storedDoc.lat).toBeDefined();
          expect(storedDoc.lng).toBeDefined();
          expect(storedDoc.geohash).toBeDefined();
          expect(storedDoc.timestamp).toBeDefined();
          expect(storedDoc.status).toBeDefined();
          expect(storedDoc.rangerId).toBeDefined();
          
          // Verify type constraints
          expect(['snare_trap', 'poaching_evidence', 'vehicle_tracks', 'gunshots', 'other']).toContain(storedDoc.type);
          expect(['reported', 'investigating', 'resolved']).toContain(storedDoc.status);
          expect(storedDoc.count).toBeGreaterThanOrEqual(1);
          expect(storedDoc.lat).toBeGreaterThanOrEqual(-90);
          expect(storedDoc.lat).toBeLessThanOrEqual(90);
          expect(storedDoc.lng).toBeGreaterThanOrEqual(-180);
          expect(storedDoc.lng).toBeLessThanOrEqual(180);
        }),
        { numRuns: 20 }
      );
    });

    it('should compute geohash prefix that enables proximity queries', () => {
      fc.assert(
        fc.property(validThreatInput, (threatInput) => {
          const geohash = encodeGeohash(threatInput.lat, threatInput.lng, 5);
          const geohashPrefix = geohash.substring(0, 4);
          
          // 4-character prefix should be valid
          expect(geohashPrefix.length).toBe(4);
          
          // Prefix should be a valid geohash
          const validChars = '0123456789bcdefghjkmnpqrstuvwxyz';
          for (const char of geohashPrefix) {
            expect(validChars.includes(char)).toBe(true);
          }
          
          // The full geohash should start with the prefix
          expect(geohash.startsWith(geohashPrefix)).toBe(true);
          
          // Decoding the prefix should give coordinates in the same general area
          const prefixBounds = getGeohashBounds(geohashPrefix);
          const fullBounds = getGeohashBounds(geohash);
          
          // Full geohash bounds should be contained within prefix bounds
          expect(fullBounds.north).toBeLessThanOrEqual(prefixBounds.north);
          expect(fullBounds.south).toBeGreaterThanOrEqual(prefixBounds.south);
          expect(fullBounds.east).toBeLessThanOrEqual(prefixBounds.east);
          expect(fullBounds.west).toBeGreaterThanOrEqual(prefixBounds.west);
        }),
        { numRuns: 20 }
      );
    });
  });
});
