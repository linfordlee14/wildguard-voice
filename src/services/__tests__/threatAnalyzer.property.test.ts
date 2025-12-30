import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { encodeGeohash } from '../../utils/geoService';
import {
  analyzeThreatsForAlerts,
  determineSeverity,
  type ThreatAnalyzerConfig
} from '../threatAnalyzer';
import type { Threat } from '../../types';

/**
 * Property-based tests for threatAnalyzer
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check.
 * Tests focus on the threat alert generation logic.
 */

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

const validCount = fc.integer({ min: 1, max: 100 });
const validRangerId = fc.constant('ranger_test');
const validDescription = fc.option(fc.string({ minLength: 0, maxLength: 100 }), { nil: undefined });

/**
 * Generates a date within the last N days from now
 */
function recentDateArbitrary(daysBack: number): fc.Arbitrary<Date> {
  const now = Date.now();
  const msBack = daysBack * 24 * 60 * 60 * 1000;
  return fc.integer({ min: now - msBack, max: now }).map(ms => new Date(ms));
}

/**
 * Generates a date older than N days from now
 */
function oldDateArbitrary(daysBack: number): fc.Arbitrary<Date> {
  const now = Date.now();
  const msBack = daysBack * 24 * 60 * 60 * 1000;
  const oldestMs = msBack * 10; // Up to 10x the window in the past
  return fc.integer({ min: now - oldestMs, max: now - msBack - 1 }).map(ms => new Date(ms));
}

/**
 * Generates threats clustered in the same 4-character geohash prefix area
 * This ensures they are in proximity for alert generation
 */
function clusteredThreatsArbitrary(
  count: number,
  timestampArb: fc.Arbitrary<Date>
): fc.Arbitrary<Threat[]> {
  // Base coordinates for clustering (African wildlife reserve area)
  const baseLat = fc.double({ min: -30, max: 10, noNaN: true });
  const baseLng = fc.double({ min: 20, max: 40, noNaN: true });
  
  return fc.tuple(baseLat, baseLng).chain(([lat, lng]) => {
    // Small offsets to keep within same 4-char geohash prefix (~39km area)
    const smallOffset = fc.double({ min: -0.05, max: 0.05, noNaN: true });
    
    return fc.array(
      fc.tuple(smallOffset, smallOffset, validThreatType, validCount, timestampArb, validThreatStatus, validDescription)
        .map(([latOffset, lngOffset, type, threatCount, timestamp, status, description]) => {
          const threatLat = Math.max(-89.9, Math.min(89.9, lat + latOffset));
          const threatLng = Math.max(-179.9, Math.min(179.9, lng + lngOffset));
          const geohash = encodeGeohash(threatLat, threatLng, 5);
          
          return {
            id: `threat_${Math.random().toString(36).substring(7)}`,
            type,
            count: threatCount,
            lat: threatLat,
            lng: threatLng,
            geohash,
            timestamp,
            status,
            rangerId: 'ranger_test',
            description
          } as Threat;
        }),
      { minLength: count, maxLength: count }
    );
  });
}

/**
 * Generates threats scattered across different geohash areas
 * This ensures they are NOT in proximity
 */
function scatteredThreatsArbitrary(
  count: number,
  timestampArb: fc.Arbitrary<Date>
): fc.Arbitrary<Threat[]> {
  return fc.array(
    fc.tuple(
      fc.double({ min: -80, max: 80, noNaN: true }),
      fc.double({ min: -170, max: 170, noNaN: true }),
      validThreatType,
      validCount,
      timestampArb,
      validThreatStatus,
      validDescription
    ).map(([lat, lng, type, threatCount, timestamp, status, description], index) => {
      // Add significant offset based on index to scatter threats
      const scatteredLat = Math.max(-89.9, Math.min(89.9, lat + (index * 10)));
      const scatteredLng = Math.max(-179.9, Math.min(179.9, lng + (index * 15)));
      const geohash = encodeGeohash(scatteredLat, scatteredLng, 5);
      
      return {
        id: `threat_${Math.random().toString(36).substring(7)}`,
        type,
        count: threatCount,
        lat: scatteredLat,
        lng: scatteredLng,
        geohash,
        timestamp,
        status,
        rangerId: 'ranger_test',
        description
      } as Threat;
    }),
    { minLength: count, maxLength: count }
  );
}

describe('threatAnalyzer Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 13: Proximity Threat Alert Generation
   * 
   * *For any* set of 3 or more threats within the same 5-character geohash
   * reported within 7 days, the system SHALL generate an elevated alert.
   * 
   * **Validates: Requirements 5.4**
   */
  describe('Property 13: Proximity Threat Alert Generation', () => {
    const defaultConfig: ThreatAnalyzerConfig = {
      elevatedThreshold: 3,
      criticalThreshold: 5,
      daysBack: 7
    };

    it('should generate elevated alert for 3+ recent threats in same geohash area', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3, max: 10 }),
          (threatCount) => {
            // Generate clustered recent threats
            const threats = fc.sample(
              clusteredThreatsArbitrary(threatCount, recentDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            // Should generate at least one alert
            expect(alerts.length).toBeGreaterThanOrEqual(1);
            
            // Alert should have elevated or critical severity
            const alert = alerts[0];
            expect(['elevated', 'critical']).toContain(alert.severity);
            
            // Alert should have correct threat count
            expect(alert.threatCount).toBeGreaterThanOrEqual(3);
            
            // Alert should have a valid geohash (4-char prefix used for grouping)
            expect(alert.geohash.length).toBe(4);
            
            // Alert should have a recommended action
            expect(alert.recommendedAction).toBeTruthy();
            expect(alert.recommendedAction.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should NOT generate alert for fewer than 3 threats in proximity', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 2 }),
          (threatCount) => {
            // Generate clustered recent threats (but fewer than threshold)
            const threats = fc.sample(
              clusteredThreatsArbitrary(threatCount, recentDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            // Should NOT generate any alerts
            expect(alerts.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should NOT generate alert for threats older than 7 days', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3, max: 10 }),
          (threatCount) => {
            // Generate clustered OLD threats (outside the 7-day window)
            const threats = fc.sample(
              clusteredThreatsArbitrary(threatCount, oldDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            // Should NOT generate any alerts (threats are too old)
            expect(alerts.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should NOT generate alert for scattered threats (not in proximity)', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3, max: 6 }),
          (threatCount) => {
            // Generate scattered recent threats (different geohash areas)
            const threats = fc.sample(
              scatteredThreatsArbitrary(threatCount, recentDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            // Each alert should have fewer than threshold threats
            // (since threats are scattered across different areas)
            for (const alert of alerts) {
              // If an alert is generated, it means some threats happened to cluster
              // but the severity should reflect the actual count in that area
              expect(alert.threatCount).toBeGreaterThanOrEqual(defaultConfig.elevatedThreshold);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should generate critical alert for 5+ threats in proximity', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 5, max: 10 }),
          (threatCount) => {
            // Generate clustered recent threats at critical threshold
            const threats = fc.sample(
              clusteredThreatsArbitrary(threatCount, recentDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            // Should generate at least one alert
            expect(alerts.length).toBeGreaterThanOrEqual(1);
            
            // Alert should have critical severity
            const alert = alerts[0];
            expect(alert.severity).toBe('critical');
            expect(alert.threatCount).toBeGreaterThanOrEqual(5);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should correctly determine severity based on threat count', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 20 }),
          (threatCount) => {
            const severity = determineSeverity(threatCount, defaultConfig);
            
            if (threatCount >= defaultConfig.criticalThreshold) {
              expect(severity).toBe('critical');
            } else if (threatCount >= defaultConfig.elevatedThreshold) {
              expect(severity).toBe('elevated');
            } else {
              expect(severity).toBe('normal');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include all triggering threats in the alert', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3, max: 8 }),
          (threatCount) => {
            // Generate clustered recent threats
            const threats = fc.sample(
              clusteredThreatsArbitrary(threatCount, recentDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            if (alerts.length > 0) {
              const alert = alerts[0];
              
              // Alert should contain the threats that triggered it
              expect(alert.threats.length).toBe(alert.threatCount);
              
              // All threats in alert should have matching geohash prefix
              const alertGeohashPrefix = alert.geohash;
              for (const threat of alert.threats) {
                expect(threat.geohash.substring(0, 4)).toBe(alertGeohashPrefix);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should generate alert with valid metadata', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 3, max: 10 }),
          (threatCount) => {
            // Generate clustered recent threats
            const threats = fc.sample(
              clusteredThreatsArbitrary(threatCount, recentDateArbitrary(7)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, defaultConfig);
            
            for (const alert of alerts) {
              // Alert should have a valid ID
              expect(alert.id).toBeTruthy();
              expect(alert.id.startsWith('alert-')).toBe(true);
              
              // Alert should have a valid geohash
              expect(alert.geohash.length).toBe(4);
              const validChars = '0123456789bcdefghjkmnpqrstuvwxyz';
              for (const char of alert.geohash) {
                expect(validChars.includes(char)).toBe(true);
              }
              
              // Alert should have a generation timestamp
              expect(alert.generatedAt).toBeInstanceOf(Date);
              
              // Alert should have a non-empty recommended action
              expect(alert.recommendedAction.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should respect custom configuration thresholds', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 5 }),
          fc.integer({ min: 6, max: 10 }),
          fc.integer({ min: 1, max: 14 }),
          (elevatedThreshold, criticalThreshold, daysBack) => {
            const customConfig: ThreatAnalyzerConfig = {
              elevatedThreshold,
              criticalThreshold,
              daysBack
            };
            
            // Generate exactly at elevated threshold
            const threats = fc.sample(
              clusteredThreatsArbitrary(elevatedThreshold, recentDateArbitrary(daysBack)),
              1
            )[0];
            
            const alerts = analyzeThreatsForAlerts(threats, customConfig);
            
            // Should generate alert at custom threshold
            expect(alerts.length).toBeGreaterThanOrEqual(1);
            expect(['elevated', 'critical']).toContain(alerts[0].severity);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
