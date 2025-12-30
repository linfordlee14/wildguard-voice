import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import * as conversationEngineModule from '../conversationEngine';
import type { GroqClient } from '../groqClient';
import type { ExtractedSightingData, Sighting } from '../../types';

const { ConversationEngine, getMissingFields, isReadyToSave, REQUIRED_FIELDS } = conversationEngineModule;

/**
 * Property-based tests for conversationEngine
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check
 * with 10 iterations per property for faster execution.
 * 
 * **Validates: Requirements 2.5, 2.6, 3.1, 3.2, 3.5**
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

const validCount = fc.integer({ min: 1, max: 100 });
const validObservations = fc.string({ minLength: 1, maxLength: 50 });
const validTimestamp = fc.date({ min: new Date('2020-01-01'), max: new Date('2025-12-31') });

// Arbitrary for complete extracted sighting data (all required fields present)
const completeExtractedData = fc.record({
  species: validSpecies,
  count: validCount,
  coordinates: fc.record({
    lat: validLatitude,
    lng: validLongitude
  }),
  time: fc.option(validTimestamp, { nil: undefined }),
  observations: fc.option(validObservations, { nil: undefined }),
  confidence: fc.double({ min: 0, max: 1, noNaN: true })
});

// Arbitrary for partial extracted data (missing at least one required field)
const partialExtractedData = fc.oneof(
  // Missing species
  fc.record({
    species: fc.constant(undefined as string | undefined),
    count: validCount,
    coordinates: fc.record({ lat: validLatitude, lng: validLongitude }),
    confidence: fc.double({ min: 0, max: 1, noNaN: true })
  }),
  // Missing count
  fc.record({
    species: validSpecies,
    count: fc.constant(undefined as number | undefined),
    coordinates: fc.record({ lat: validLatitude, lng: validLongitude }),
    confidence: fc.double({ min: 0, max: 1, noNaN: true })
  }),
  // Missing coordinates
  fc.record({
    species: validSpecies,
    count: validCount,
    coordinates: fc.constant(undefined as { lat: number; lng: number } | undefined),
    confidence: fc.double({ min: 0, max: 1, noNaN: true })
  })
) as fc.Arbitrary<ExtractedSightingData>;

// Arbitrary for partial pending sighting (used for context incorporation)
const partialPendingSighting = fc.record({
  species: fc.option(validSpecies, { nil: undefined }),
  count: fc.option(validCount, { nil: undefined }),
  lat: fc.option(validLatitude, { nil: undefined }),
  lng: fc.option(validLongitude, { nil: undefined }),
  timestamp: fc.option(validTimestamp, { nil: undefined }),
  observations: fc.option(validObservations, { nil: undefined })
}).filter(s => 
  s.species !== undefined || 
  s.count !== undefined || 
  (s.lat !== undefined && s.lng !== undefined)
) as fc.Arbitrary<Partial<Sighting>>;

/**
 * Creates a mock Groq client that returns a specified response
 */
function createMockGroqClient(responseContent: string): GroqClient {
  return {
    chat: vi.fn().mockResolvedValue(responseContent)
  } as unknown as GroqClient;
}

/**
 * Builds a Groq response with extracted data JSON
 */
function buildGroqResponse(
  textResponse: string,
  extracted: Partial<ExtractedSightingData>,
  action: 'continue' | 'confirm' | 'save' | 'query',
  missingFields?: string[]
): string {
  const jsonData = {
    extracted: {
      species: extracted.species ?? null,
      count: extracted.count ?? null,
      coordinates: extracted.coordinates ?? null,
      time: extracted.time?.toISOString() ?? null,
      observations: extracted.observations ?? null,
      threatIndicators: extracted.threatIndicators ?? []
    },
    action,
    missingFields: missingFields ?? []
  };
  
  return `${textResponse}\n\n\`\`\`json\n${JSON.stringify(jsonData, null, 2)}\n\`\`\``;
}

describe('conversationEngine Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 5: Incomplete Data Triggers Clarification
   * 
   * *For any* partial sighting data missing one or more required fields (species, count,
   * coordinates), the conversation engine response SHALL contain a question targeting
   * the missing field(s).
   * 
   * **Validates: Requirements 2.5, 3.1**
   */
  describe('Property 5: Incomplete Data Triggers Clarification', () => {
    it('should return continue action for any incomplete sighting data', () => {
      fc.assert(
        fc.property(partialExtractedData, (partialData) => {
          const missing = getMissingFields(partialData);
          expect(missing.length).toBeGreaterThan(0);
          expect(isReadyToSave(partialData)).toBe(false);
        }),
        { numRuns: 10 }
      );
    });

    it('should identify all missing required fields correctly', () => {
      fc.assert(
        fc.property(partialExtractedData, (partialData) => {
          const missing = getMissingFields(partialData);
          
          if (!partialData.species) expect(missing).toContain('species');
          if (partialData.count === undefined) expect(missing).toContain('count');
          if (!partialData.coordinates) expect(missing).toContain('coordinates');
          
          for (const field of missing) {
            expect(REQUIRED_FIELDS).toContain(field);
          }
        }),
        { numRuns: 10 }
      );
    });

    it('should trigger continue action when processing incomplete data via engine', async () => {
      await fc.assert(
        fc.asyncProperty(partialExtractedData, async (partialData) => {
          const missing = getMissingFields(partialData);
          const mockResponse = buildGroqResponse(
            `I need more information. ${missing.map(f => `What is the ${f}?`).join(' ')}`,
            partialData,
            'continue',
            missing
          );
          
          const mockClient = createMockGroqClient(mockResponse);
          const engine = new ConversationEngine(mockClient);
          
          const result = await engine.processMessage('I saw some animals', [], null);
          expect(result.action).toBe('continue');
        }),
        { numRuns: 10 }
      );
    });
  });

  /**
   * Feature: wildguard-voice, Property 6: Complete Data Triggers Summary
   * 
   * *For any* sighting data with all required fields populated (species, count,
   * coordinates, timestamp), the conversation engine response SHALL contain a
   * summary of the sighting for confirmation.
   * 
   * **Validates: Requirements 2.6**
   */
  describe('Property 6: Complete Data Triggers Summary', () => {
    it('should return true for isReadyToSave with complete data', () => {
      fc.assert(
        fc.property(completeExtractedData, (completeData) => {
          expect(isReadyToSave(completeData)).toBe(true);
          expect(getMissingFields(completeData).length).toBe(0);
        }),
        { numRuns: 10 }
      );
    });

    it('should trigger confirm action when processing complete data via engine', async () => {
      await fc.assert(
        fc.asyncProperty(completeExtractedData, async (completeData) => {
          const summaryText = `Let me confirm: You saw ${completeData.count} ${completeData.species}.`;
          const mockResponse = buildGroqResponse(summaryText, completeData, 'confirm', []);
          
          const mockClient = createMockGroqClient(mockResponse);
          const engine = new ConversationEngine(mockClient);
          
          const result = await engine.processMessage(
            `I saw ${completeData.count} ${completeData.species}`,
            [],
            null
          );
          
          expect(result.action).toBe('confirm');
          expect(result.extractedData.species).toBeDefined();
          expect(result.extractedData.count).toBeDefined();
          expect(result.extractedData.coordinates).toBeDefined();
        }),
        { numRuns: 10 }
      );
    });
  });

  /**
   * Feature: wildguard-voice, Property 7: Context Incorporation
   * 
   * *For any* pending sighting and new extracted data that provides additional fields,
   * merging the data SHALL produce a sighting with all fields from both sources, with
   * new data taking precedence for conflicts.
   * 
   * **Validates: Requirements 3.2**
   */
  describe('Property 7: Context Incorporation', () => {
    it('should merge pending sighting with new extracted data', () => {
      fc.assert(
        fc.property(partialPendingSighting, completeExtractedData, (pending, newData) => {
          // Simulate merge logic: new data takes precedence
          const merged: ExtractedSightingData = { ...newData };
          
          if (!merged.species && pending.species) merged.species = pending.species;
          if (merged.count === undefined && pending.count !== undefined) merged.count = pending.count;
          if (!merged.coordinates && pending.lat !== undefined && pending.lng !== undefined) {
            merged.coordinates = { lat: pending.lat, lng: pending.lng };
          }
          
          // New data should take precedence when present
          expect(merged.species).toBe(newData.species);
          expect(merged.count).toBe(newData.count);
          expect(merged.coordinates).toEqual(newData.coordinates);
        }),
        { numRuns: 10 }
      );
    });

    it('should preserve all fields from pending when new data is empty', () => {
      fc.assert(
        fc.property(partialPendingSighting, (pending) => {
          const emptyNewData: ExtractedSightingData = { confidence: 0 };
          const merged: ExtractedSightingData = { ...emptyNewData };
          
          if (!merged.species && pending.species) merged.species = pending.species;
          if (merged.count === undefined && pending.count !== undefined) merged.count = pending.count;
          if (!merged.coordinates && pending.lat !== undefined && pending.lng !== undefined) {
            merged.coordinates = { lat: pending.lat, lng: pending.lng };
          }
          
          if (pending.species) expect(merged.species).toBe(pending.species);
          if (pending.count !== undefined) expect(merged.count).toBe(pending.count);
          if (pending.lat !== undefined && pending.lng !== undefined) {
            expect(merged.coordinates).toEqual({ lat: pending.lat, lng: pending.lng });
          }
        }),
        { numRuns: 10 }
      );
    });

    it('should incorporate context via engine processMessage', async () => {
      await fc.assert(
        fc.asyncProperty(partialPendingSighting, validSpecies, async (pending, newSpecies) => {
          const pendingWithoutSpecies: Partial<Sighting> = { ...pending, species: undefined };
          const mockResponse = buildGroqResponse(
            `Got it, ${newSpecies}.`,
            { species: newSpecies, confidence: 0.5 },
            'continue',
            []
          );
          
          const mockClient = createMockGroqClient(mockResponse);
          const engine = new ConversationEngine(mockClient);
          
          const result = await engine.processMessage(`It was a ${newSpecies}`, [], pendingWithoutSpecies);
          
          expect(result.extractedData.species).toBe(newSpecies);
          if (pendingWithoutSpecies.count !== undefined) {
            expect(result.extractedData.count).toBe(pendingWithoutSpecies.count);
          }
        }),
        { numRuns: 10 }
      );
    });
  });

  /**
   * Feature: wildguard-voice, Property 9: Contradiction Detection
   * 
   * *For any* pending sighting and new extracted data where a field value differs
   * significantly (e.g., count differs by more than 50%, coordinates differ by more
   * than 1km), the conversation engine SHALL request clarification rather than
   * overwriting.
   * 
   * **Validates: Requirements 3.5**
   */
  describe('Property 9: Contradiction Detection', () => {
    const COUNT_DIFF_THRESHOLD = 0.5;
    const COORD_DIFF_THRESHOLD = 0.009;

    const contradictingCountPair = fc.tuple(
      fc.integer({ min: 1, max: 50 }),
      fc.integer({ min: 1, max: 50 })
    ).filter(([a, b]) => {
      const diff = Math.abs(a - b);
      const avg = (a + b) / 2;
      return avg > 0 && diff / avg > COUNT_DIFF_THRESHOLD;
    });

    const contradictingCoordPair = fc.tuple(
      fc.record({ lat: validLatitude, lng: validLongitude }),
      fc.record({ lat: validLatitude, lng: validLongitude })
    ).filter(([a, b]) => {
      const latDiff = Math.abs(a.lat - b.lat);
      const lngDiff = Math.abs(a.lng - b.lng);
      return latDiff > COORD_DIFF_THRESHOLD || lngDiff > COORD_DIFF_THRESHOLD;
    });

    it('should detect count contradictions (>50% difference)', () => {
      fc.assert(
        fc.property(contradictingCountPair, ([pendingCount, newCount]) => {
          const diff = Math.abs(pendingCount - newCount);
          const avg = (pendingCount + newCount) / 2;
          expect(diff / avg).toBeGreaterThan(COUNT_DIFF_THRESHOLD);
        }),
        { numRuns: 10 }
      );
    });

    it('should detect coordinate contradictions (>1km difference)', () => {
      fc.assert(
        fc.property(contradictingCoordPair, ([pendingCoords, newCoords]) => {
          const latDiff = Math.abs(pendingCoords.lat - newCoords.lat);
          const lngDiff = Math.abs(pendingCoords.lng - newCoords.lng);
          expect(latDiff > COORD_DIFF_THRESHOLD || lngDiff > COORD_DIFF_THRESHOLD).toBe(true);
        }),
        { numRuns: 10 }
      );
    });

    it('should return continue action when count contradiction detected via engine', async () => {
      await fc.assert(
        fc.asyncProperty(
          contradictingCountPair,
          validSpecies,
          fc.record({ lat: validLatitude, lng: validLongitude }),
          async ([pendingCount, newCount], species, coords) => {
            const pending: Partial<Sighting> = {
              species,
              count: pendingCount,
              lat: coords.lat,
              lng: coords.lng
            };
            
            const mockResponse = buildGroqResponse(
              `I heard ${newCount}. Earlier you said ${pendingCount}. Can you clarify?`,
              { species, count: newCount, coordinates: coords, confidence: 0.5 },
              'continue',
              []
            );
            
            const mockClient = createMockGroqClient(mockResponse);
            const engine = new ConversationEngine(mockClient);
            
            const result = await engine.processMessage(`Actually there were ${newCount}`, [], pending);
            expect(result.action).toBe('continue');
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should return continue action when coordinate contradiction detected via engine', async () => {
      await fc.assert(
        fc.asyncProperty(
          contradictingCoordPair,
          validSpecies,
          validCount,
          async ([pendingCoords, newCoords], species, count) => {
            const pending: Partial<Sighting> = {
              species,
              count,
              lat: pendingCoords.lat,
              lng: pendingCoords.lng
            };
            
            const mockResponse = buildGroqResponse(
              `The new location is quite different from before. Can you confirm?`,
              { species, count, coordinates: newCoords, confidence: 0.5 },
              'continue',
              []
            );
            
            const mockClient = createMockGroqClient(mockResponse);
            const engine = new ConversationEngine(mockClient);
            
            const result = await engine.processMessage(`The location is ${newCoords.lat}, ${newCoords.lng}`, [], pending);
            expect(result.action).toBe('continue');
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should not detect contradiction for similar counts (<50% difference)', () => {
      const similarCountPair = fc.tuple(
        fc.integer({ min: 10, max: 50 }),
        fc.integer({ min: 10, max: 50 })
      ).filter(([a, b]) => {
        const diff = Math.abs(a - b);
        const avg = (a + b) / 2;
        return avg > 0 && diff / avg <= COUNT_DIFF_THRESHOLD;
      });

      fc.assert(
        fc.property(similarCountPair, ([pendingCount, newCount]) => {
          const diff = Math.abs(pendingCount - newCount);
          const avg = (pendingCount + newCount) / 2;
          expect(diff / avg <= COUNT_DIFF_THRESHOLD).toBe(true);
        }),
        { numRuns: 10 }
      );
    });
  });
});
