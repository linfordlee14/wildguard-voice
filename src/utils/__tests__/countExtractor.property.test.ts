import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  extractCount,
  extractCountWithDetails,
  getSupportedWordNumbers,
  getSupportedCollectiveNouns,
} from '../countExtractor';

/**
 * Property-based tests for countExtractor
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check
 * with minimum 100 iterations per property.
 */

// Get supported word numbers and collective nouns for arbitrary generation
const wordNumbers = getSupportedWordNumbers();
const collectiveNouns = getSupportedCollectiveNouns();

// Expected values for word numbers (one through twenty)
const WORD_NUMBER_VALUES: Record<string, number> = {
  'zero': 0, 'one': 1, 'two': 2, 'three': 3, 'four': 4,
  'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9,
  'ten': 10, 'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14,
  'fifteen': 15, 'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19,
  'twenty': 20,
};

// Expected values for collective nouns
const COLLECTIVE_NOUN_VALUES: Record<string, number> = {
  'a': 1, 'an': 1, 'single': 1, 'solo': 1, 'lone': 1,
  'pair': 2, 'couple': 2, 'duo': 2,
  'trio': 3, 'triple': 3, 'triplet': 3,
  'quartet': 4, 'quad': 4,
  'quintet': 5,
  'half dozen': 6, 'half-dozen': 6, 'sextet': 6,
  'septet': 7,
  'octet': 8,
  'dozen': 12,
  'bakers dozen': 13, "baker's dozen": 13,
  'score': 20,
};

// Arbitrary for numeric digits (reasonable wildlife counts)
const numericCountArbitrary = fc.integer({ min: 0, max: 10000 });

// Arbitrary for word numbers
const wordNumberArbitrary = fc.constantFrom(...wordNumbers);

// Arbitrary for collective nouns
const collectiveNounArbitrary = fc.constantFrom(...collectiveNouns);

// Arbitrary for case variations
const caseVariationArbitrary = (word: string) => fc.constantFrom(
  word.toLowerCase(),
  word.toUpperCase(),
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
);

describe('countExtractor Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 2: Count Extraction Accuracy
   * 
   * *For any* natural language count expression (numeric digits, word numbers,
   * or collective nouns like "trio", "pair"), the count extractor SHALL return
   * the correct integer value.
   * 
   * **Validates: Requirements 2.2**
   */
  describe('Property 2: Count Extraction Accuracy', () => {
    it('should correctly extract numeric digit counts', () => {
      fc.assert(
        fc.property(numericCountArbitrary, (num) => {
          const input = String(num);
          const result = extractCount(input);
          
          // Should return the exact numeric value
          expect(result).toBe(num);
        }),
        { numRuns: 100 }
      );
    });

    it('should correctly extract numeric counts embedded in text', () => {
      fc.assert(
        fc.property(
          numericCountArbitrary,
          fc.constantFrom('elephants', 'lions', 'rhinos', 'buffalo'),
          (num, animal) => {
            const input = `${num} ${animal}`;
            const result = extractCount(input);
            
            // Should return the exact numeric value
            expect(result).toBe(num);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should correctly extract word number counts', () => {
      fc.assert(
        fc.property(wordNumberArbitrary, (word) => {
          const result = extractCount(word);
          const expectedValue = WORD_NUMBER_VALUES[word];
          
          // Should return the correct integer value for the word
          expect(result).toBe(expectedValue);
        }),
        { numRuns: 100 }
      );
    });

    it('should correctly extract word numbers with case variations', () => {
      fc.assert(
        fc.property(
          wordNumberArbitrary.chain(word => 
            caseVariationArbitrary(word).map(variation => ({ word, variation }))
          ),
          ({ word, variation }) => {
            const result = extractCount(variation);
            const expectedValue = WORD_NUMBER_VALUES[word];
            
            // Should return the correct integer value regardless of case
            expect(result).toBe(expectedValue);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should correctly extract collective noun counts', () => {
      fc.assert(
        fc.property(collectiveNounArbitrary, (noun) => {
          const result = extractCount(noun);
          const expectedValue = COLLECTIVE_NOUN_VALUES[noun];
          
          // Should return the correct integer value for the collective noun
          expect(result).toBe(expectedValue);
        }),
        { numRuns: 100 }
      );
    });

    it('should return correct match type for different input types', () => {
      fc.assert(
        fc.property(numericCountArbitrary, (num) => {
          const result = extractCountWithDetails(String(num));
          
          expect(result.matchType).toBe('numeric');
          expect(result.count).toBe(num);
          expect(result.confidence).toBe(1.0);
        }),
        { numRuns: 100 }
      );
    });

    it('should return null for unparseable inputs', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(
            'hello world',
            'no numbers here',
            'xyz',
            'random text',
            ''
          ),
          (input) => {
            const result = extractCount(input);
            
            // Should return null for unparseable inputs
            expect(result).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle word numbers embedded in sentences', () => {
      fc.assert(
        fc.property(
          wordNumberArbitrary,
          fc.constantFrom('elephants', 'lions', 'rhinos'),
          (word, animal) => {
            const input = `I saw ${word} ${animal}`;
            const result = extractCount(input);
            const expectedValue = WORD_NUMBER_VALUES[word];
            
            // Should extract the word number from the sentence
            expect(result).toBe(expectedValue);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle collective nouns embedded in sentences', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('pair', 'trio', 'dozen', 'duo'),
          fc.constantFrom('elephants', 'lions', 'rhinos'),
          (noun, animal) => {
            const input = `a ${noun} of ${animal}`;
            const result = extractCount(input);
            const expectedValue = COLLECTIVE_NOUN_VALUES[noun];
            
            // Should extract the collective noun count from the sentence
            expect(result).toBe(expectedValue);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
