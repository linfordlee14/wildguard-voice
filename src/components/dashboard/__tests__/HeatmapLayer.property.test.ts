import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { calculateTimeWeight, sightingsToHeatmapPoints } from '../HeatmapLayer';
import type { Sighting } from '../../../types';

/**
 * Property-based tests for HeatmapLayer
 * Feature: wildguard-voice
 * 
 * **Validates: Requirements 7.2, 7.4**
 */

// Arbitrary generators for test data
const coordinateArbitrary = fc.double({ min: -90, max: 90 });
const lngArbitrary = fc.double({ min: -180, max: 180 });
const countArbitrary = fc.integer({ min: 1, max: 100 });
const timestampArbitrary = fc.date({ min: new Date('2020-01-01'), max: new Date() });
const speciesArbitrary = fc.constantFrom('African Elephant', 'Black Rhino', 'African Lion', 'Cheetah', 'Cape Buffalo');
const threatLevelArbitrary = fc.constantFrom('low', 'medium', 'high') as fc.Arbitrary<'low' | 'medium' | 'high'>;

const sightingArbitrary = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  species: speciesArbitrary,
  count: countArbitrary,
  lat: coordinateArbitrary,
  lng: lngArbitrary,
  geohash: fc.string({ minLength: 5, maxLength: 5 }),
  timestamp: timestampArbitrary,
  observations: fc.string({ maxLength: 200 }),
  rangerId: fc.string({ minLength: 1, maxLength: 20 }),
  threatLevel: threatLevelArbitrary
}) as fc.Arbitrary<Sighting>;

describe('Property 17: Heatmap Time-Weighted Density', () => {
  it('should assign higher weights to more recent sightings', () => {
    fc.assert(
      fc.property(
        fc.tuple(timestampArbitrary, timestampArbitrary),
        ([timestamp1, timestamp2]) => {
          // Ensure we have two different timestamps
          if (timestamp1.getTime() === timestamp2.getTime()) return;
          
          const [olderTime, newerTime] = timestamp1 < timestamp2 
            ? [timestamp1, timestamp2] 
            : [timestamp2, timestamp1];
          
          const olderWeight = calculateTimeWeight(olderTime);
          const newerWeight = calculateTimeWeight(newerTime);
          
          // More recent sightings should have higher or equal weight
          expect(newerWeight).toBeGreaterThanOrEqual(olderWeight);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should return weights between 0 and 1', () => {
    fc.assert(
      fc.property(timestampArbitrary, (timestamp) => {
        const weight = calculateTimeWeight(timestamp);
        expect(weight).toBeGreaterThanOrEqual(0);
        expect(weight).toBeLessThanOrEqual(1);
      }),
      { numRuns: 20 }
    );
  });

  it('should be deterministic for the same timestamp', () => {
    fc.assert(
      fc.property(timestampArbitrary, (timestamp) => {
        const weight1 = calculateTimeWeight(timestamp);
        const weight2 = calculateTimeWeight(timestamp);
        expect(weight1).toBe(weight2);
      }),
      { numRuns: 20 }
    );
  });

  it('should handle current timestamp with maximum weight', () => {
    const now = new Date();
    const weight = calculateTimeWeight(now);
    expect(weight).toBeCloseTo(1, 2); // Should be very close to 1
  });
});

describe('Property 18: Heatmap Updates on New Sightings', () => {
  it('should produce different density values when new sightings are added', () => {
    fc.assert(
      fc.property(
        fc.array(sightingArbitrary, { minLength: 1, maxLength: 5 }),
        sightingArbitrary,
        (originalSightings, newSighting) => {
          // Ensure the new sighting is not already in the array
          const isDuplicate = originalSightings.some(s => 
            s.lat === newSighting.lat && 
            s.lng === newSighting.lng && 
            s.timestamp.getTime() === newSighting.timestamp.getTime()
          );
          
          if (isDuplicate) return; // Skip if duplicate
          
          const originalPoints = sightingsToHeatmapPoints(originalSightings);
          const updatedSightings = [...originalSightings, newSighting];
          const updatedPoints = sightingsToHeatmapPoints(updatedSightings);
          
          // The updated points array should be longer
          expect(updatedPoints.length).toBe(originalPoints.length + 1);
          
          // The new point should exist in the updated array
          const newPoint = updatedPoints.find(p => 
            p.lat === newSighting.lat && p.lng === newSighting.lng
          );
          expect(newPoint).toBeDefined();
          expect(newPoint!.weight).toBeGreaterThan(0);
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should preserve existing points when adding new sightings', () => {
    fc.assert(
      fc.property(
        fc.array(sightingArbitrary, { minLength: 1, maxLength: 3 }),
        sightingArbitrary,
        (originalSightings, newSighting) => {
          const originalPoints = sightingsToHeatmapPoints(originalSightings);
          const updatedSightings = [...originalSightings, newSighting];
          const updatedPoints = sightingsToHeatmapPoints(updatedSightings);
          
          // All original points should still exist in the updated array
          originalPoints.forEach(originalPoint => {
            const matchingPoint = updatedPoints.find(p => 
              p.lat === originalPoint.lat && 
              p.lng === originalPoint.lng &&
              Math.abs(p.weight - originalPoint.weight) < 0.001 // Allow for small floating point differences
            );
            expect(matchingPoint).toBeDefined();
          });
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should generate valid heatmap points with proper structure', () => {
    fc.assert(
      fc.property(
        fc.array(sightingArbitrary, { minLength: 1, maxLength: 10 }),
        (sightings) => {
          const points = sightingsToHeatmapPoints(sightings);
          
          expect(points.length).toBe(sightings.length);
          
          points.forEach((point, index) => {
            const sighting = sightings[index];
            
            // Check structure
            expect(point).toHaveProperty('lat');
            expect(point).toHaveProperty('lng');
            expect(point).toHaveProperty('weight');
            
            // Check coordinates match
            expect(point.lat).toBe(sighting.lat);
            expect(point.lng).toBe(sighting.lng);
            
            // Check weight is valid
            expect(point.weight).toBeGreaterThanOrEqual(0);
            expect(point.weight).toBeLessThanOrEqual(1);
            expect(typeof point.weight).toBe('number');
            expect(isFinite(point.weight)).toBe(true);
          });
        }
      ),
      { numRuns: 20 }
    );
  });

  it('should handle empty sightings array', () => {
    const points = sightingsToHeatmapPoints([]);
    expect(points).toEqual([]);
  });

  it('should incorporate count into weight calculation', () => {
    fc.assert(
      fc.property(
        fc.record({
          lat: coordinateArbitrary,
          lng: lngArbitrary,
          timestamp: timestampArbitrary,
          species: speciesArbitrary,
          geohash: fc.string({ minLength: 5, maxLength: 5 }),
          id: fc.string({ minLength: 1, maxLength: 20 }),
          observations: fc.string({ maxLength: 200 }),
          rangerId: fc.string({ minLength: 1, maxLength: 20 }),
          threatLevel: threatLevelArbitrary
        }),
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 10, max: 50 }),
        (baseSighting, lowCount, highCount) => {
          const lowCountSighting: Sighting = { ...baseSighting, count: lowCount };
          const highCountSighting: Sighting = { ...baseSighting, count: highCount };
          
          const lowCountPoints = sightingsToHeatmapPoints([lowCountSighting]);
          const highCountPoints = sightingsToHeatmapPoints([highCountSighting]);
          
          // Higher count should generally result in higher weight (time being equal)
          expect(highCountPoints[0].weight).toBeGreaterThanOrEqual(lowCountPoints[0].weight);
        }
      ),
      { numRuns: 20 }
    );
  });
});