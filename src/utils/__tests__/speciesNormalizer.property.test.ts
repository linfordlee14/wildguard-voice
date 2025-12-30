import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  normalizeSpecies,
  SPECIES_ALIASES,
  CANONICAL_SPECIES,
  getAllCanonicalSpecies
} from '../speciesNormalizer';

/**
 * Property-based tests for speciesNormalizer
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check
 * with minimum 100 iterations per property.
 */

// Get all known aliases as an array for arbitrary generation
const knownAliases = Object.keys(SPECIES_ALIASES);
const canonicalSpecies = getAllCanonicalSpecies();

// Arbitrary for known species aliases
const knownAliasArbitrary = fc.constantFrom(...knownAliases);

// Arbitrary for canonical species names
const canonicalSpeciesArbitrary = fc.constantFrom(...canonicalSpecies);

// Arbitrary for case variations of known aliases
const caseVariationArbitrary = knownAliasArbitrary.chain(alias =>
  fc.constantFrom(
    alias.toLowerCase(),
    alias.toUpperCase(),
    alias.charAt(0).toUpperCase() + alias.slice(1).toLowerCase(),
    alias.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  )
);

describe('speciesNormalizer Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 1: Species Normalization Consistency
   * 
   * *For any* valid species alias string from the known alias set, the species
   * normalizer SHALL return the canonical species name, and normalizing the
   * result again SHALL return the same canonical name (idempotence).
   * 
   * **Validates: Requirements 2.1**
   */
  describe('Property 1: Species Normalization Consistency', () => {
    it('should return canonical name for any known alias', () => {
      fc.assert(
        fc.property(knownAliasArbitrary, (alias) => {
          const result = normalizeSpecies(alias);
          
          // Should return a non-null canonical name
          expect(result).not.toBeNull();
          
          // Result should be in the set of canonical species
          expect(CANONICAL_SPECIES.has(result!)).toBe(true);
        }),
        { numRuns: 100 }
      );
    });

    it('should be idempotent - normalizing a canonical name returns the same name', () => {
      fc.assert(
        fc.property(canonicalSpeciesArbitrary, (canonical) => {
          const result = normalizeSpecies(canonical);
          
          // Normalizing a canonical name should return itself
          expect(result).toBe(canonical);
          
          // Normalizing again should still return the same
          const doubleNormalized = normalizeSpecies(result!);
          expect(doubleNormalized).toBe(canonical);
        }),
        { numRuns: 100 }
      );
    });

    it('should be idempotent - normalizing any alias twice returns same result', () => {
      fc.assert(
        fc.property(knownAliasArbitrary, (alias) => {
          const firstNormalization = normalizeSpecies(alias);
          expect(firstNormalization).not.toBeNull();
          
          const secondNormalization = normalizeSpecies(firstNormalization!);
          
          // Second normalization should return the same canonical name
          expect(secondNormalization).toBe(firstNormalization);
        }),
        { numRuns: 100 }
      );
    });

    it('should handle case-insensitive matching for known aliases', () => {
      fc.assert(
        fc.property(caseVariationArbitrary, (aliasVariation) => {
          const result = normalizeSpecies(aliasVariation);
          
          // Should still return a valid canonical name
          expect(result).not.toBeNull();
          expect(CANONICAL_SPECIES.has(result!)).toBe(true);
          
          // Should be idempotent
          const secondResult = normalizeSpecies(result!);
          expect(secondResult).toBe(result);
        }),
        { numRuns: 100 }
      );
    });
  });
});
