import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { getSpeciesEmoji, SPECIES_EMOJI_MAP } from '../SightingMarkers';

/**
 * Property-based tests for SightingMarkers
 * Feature: wildguard-voice
 * 
 * **Validates: Requirements 6.4**
 */

const knownSpecies = Object.keys(SPECIES_EMOJI_MAP);
const DEFAULT_EMOJI = '🐾';

const knownSpeciesArbitrary = fc.constantFrom(...knownSpecies);
const unknownSpeciesArbitrary = fc.string({ minLength: 1, maxLength: 50 })
  .filter(s => !knownSpecies.includes(s) && s.trim().length > 0);

describe('Property 15: Species-Specific Marker Icons', () => {
  it('should return correct emoji for known species and default for unknown', () => {
    fc.assert(
      fc.property(knownSpeciesArbitrary, (species) => {
        const emoji = getSpeciesEmoji(species);
        expect(emoji).toBe(SPECIES_EMOJI_MAP[species]);
        expect(emoji).not.toBe(DEFAULT_EMOJI);
      }),
      { numRuns: 30 }
    );

    fc.assert(
      fc.property(unknownSpeciesArbitrary, (species) => {
        expect(getSpeciesEmoji(species)).toBe(DEFAULT_EMOJI);
      }),
      { numRuns: 30 }
    );
  });

  it('should be deterministic and always return non-empty string', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 50 }), (species) => {
        const emoji = getSpeciesEmoji(species);
        expect(typeof emoji).toBe('string');
        expect(emoji.length).toBeGreaterThan(0);
        expect(getSpeciesEmoji(species)).toBe(emoji);
      }),
      { numRuns: 40 }
    );
  });
});
