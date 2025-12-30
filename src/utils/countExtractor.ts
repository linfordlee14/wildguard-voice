/**
 * Count Extractor Utility
 * 
 * Extracts numeric counts from natural language expressions.
 * Handles numeric digits, word numbers (one-twenty), and collective nouns (pair, trio).
 * 
 * Requirements: 2.2 - Extract numeric values from natural speech count mentions
 */

/**
 * Mapping of word numbers to their numeric values (one through twenty)
 */
const WORD_NUMBERS: Record<string, number> = {
  'zero': 0,
  'one': 1,
  'two': 2,
  'three': 3,
  'four': 4,
  'five': 5,
  'six': 6,
  'seven': 7,
  'eight': 8,
  'nine': 9,
  'ten': 10,
  'eleven': 11,
  'twelve': 12,
  'thirteen': 13,
  'fourteen': 14,
  'fifteen': 15,
  'sixteen': 16,
  'seventeen': 17,
  'eighteen': 18,
  'nineteen': 19,
  'twenty': 20,
};

/**
 * Mapping of collective nouns to their numeric values
 */
const COLLECTIVE_NOUNS: Record<string, number> = {
  'a': 1,
  'an': 1,
  'single': 1,
  'solo': 1,
  'lone': 1,
  'pair': 2,
  'couple': 2,
  'duo': 2,
  'trio': 3,
  'triple': 3,
  'triplet': 3,
  'quartet': 4,
  'quad': 4,
  'quintet': 5,
  'half dozen': 6,
  'half-dozen': 6,
  'sextet': 6,
  'septet': 7,
  'octet': 8,
  'dozen': 12,
  'bakers dozen': 13,
  "baker's dozen": 13,
  'score': 20,
};

/**
 * Result of count extraction
 */
export interface CountExtractionResult {
  /** The extracted count, or null if not parseable */
  count: number | null;
  /** The original input string */
  original: string;
  /** The type of match found */
  matchType: 'numeric' | 'word' | 'collective' | 'none';
  /** Confidence score from 0 to 1 */
  confidence: number;
}

/**
 * Extracts a numeric count from a natural language expression.
 * 
 * @param input - The natural language string containing a count
 * @returns The extracted count as a number, or null if unparseable
 * 
 * @example
 * extractCount("5") // returns 5
 * extractCount("three") // returns 3
 * extractCount("a pair") // returns 2
 * extractCount("dozen elephants") // returns 12
 * extractCount("hello world") // returns null
 */
export function extractCount(input: string): number | null {
  const result = extractCountWithDetails(input);
  return result.count;
}

/**
 * Extracts a numeric count with detailed result information.
 * 
 * @param input - The natural language string containing a count
 * @returns Detailed extraction result including match type and confidence
 */
export function extractCountWithDetails(input: string): CountExtractionResult {
  if (!input || typeof input !== 'string') {
    return {
      count: null,
      original: input ?? '',
      matchType: 'none',
      confidence: 0,
    };
  }

  const normalized = input.trim().toLowerCase();

  if (!normalized) {
    return {
      count: null,
      original: input,
      matchType: 'none',
      confidence: 0,
    };
  }

  // Try numeric extraction first (highest confidence)
  const numericResult = extractNumeric(normalized);
  if (numericResult !== null) {
    return {
      count: numericResult,
      original: input,
      matchType: 'numeric',
      confidence: 1.0,
    };
  }

  // Try word number extraction
  const wordResult = extractWordNumber(normalized);
  if (wordResult !== null) {
    return {
      count: wordResult,
      original: input,
      matchType: 'word',
      confidence: 0.95,
    };
  }

  // Try collective noun extraction
  const collectiveResult = extractCollectiveNoun(normalized);
  if (collectiveResult !== null) {
    return {
      count: collectiveResult,
      original: input,
      matchType: 'collective',
      confidence: 0.85,
    };
  }

  return {
    count: null,
    original: input,
    matchType: 'none',
    confidence: 0,
  };
}

/**
 * Extracts a numeric value from the input string.
 * Handles integers and ignores decimals (returns floor value).
 * 
 * @param normalized - The lowercase, trimmed input string
 * @returns The extracted number or null
 */
function extractNumeric(normalized: string): number | null {
  // Match standalone numbers or numbers at word boundaries
  const numericPattern = /\b(\d+)\b/;
  const match = normalized.match(numericPattern);

  if (match && match[1]) {
    const num = parseInt(match[1], 10);
    // Only accept reasonable counts (positive integers)
    if (!isNaN(num) && num >= 0 && num <= 10000) {
      return num;
    }
  }

  return null;
}

/**
 * Extracts a word number (one through twenty) from the input string.
 * 
 * @param normalized - The lowercase, trimmed input string
 * @returns The extracted number or null
 */
function extractWordNumber(normalized: string): number | null {
  // Check for exact match first
  if (WORD_NUMBERS[normalized] !== undefined) {
    return WORD_NUMBERS[normalized];
  }

  // Check if any word number appears in the input
  // Sort by length descending to match longer words first (e.g., "fourteen" before "four")
  const sortedWords = Object.keys(WORD_NUMBERS).sort((a, b) => b.length - a.length);

  for (const word of sortedWords) {
    // Use word boundary matching to avoid partial matches
    const pattern = new RegExp(`\\b${word}\\b`, 'i');
    if (pattern.test(normalized)) {
      return WORD_NUMBERS[word] ?? null;
    }
  }

  return null;
}

/**
 * Extracts a collective noun count from the input string.
 * 
 * @param normalized - The lowercase, trimmed input string
 * @returns The extracted number or null
 */
function extractCollectiveNoun(normalized: string): number | null {
  // Check for exact match first
  if (COLLECTIVE_NOUNS[normalized] !== undefined) {
    return COLLECTIVE_NOUNS[normalized];
  }

  // Sort by length descending to match longer phrases first
  const sortedNouns = Object.keys(COLLECTIVE_NOUNS).sort((a, b) => b.length - a.length);

  for (const noun of sortedNouns) {
    // Use word boundary matching for single words, substring for phrases
    if (noun.includes(' ') || noun.includes('-')) {
      // Multi-word phrases - check for substring
      if (normalized.includes(noun)) {
        return COLLECTIVE_NOUNS[noun] ?? null;
      }
    } else {
      // Single words - use word boundary
      const pattern = new RegExp(`\\b${noun}\\b`, 'i');
      if (pattern.test(normalized)) {
        return COLLECTIVE_NOUNS[noun] ?? null;
      }
    }
  }

  return null;
}

/**
 * Gets all supported word numbers.
 * 
 * @returns Array of supported word number strings
 */
export function getSupportedWordNumbers(): string[] {
  return Object.keys(WORD_NUMBERS).sort((a, b) => 
    (WORD_NUMBERS[a] ?? 0) - (WORD_NUMBERS[b] ?? 0)
  );
}

/**
 * Gets all supported collective nouns.
 * 
 * @returns Array of supported collective noun strings
 */
export function getSupportedCollectiveNouns(): string[] {
  return Object.keys(COLLECTIVE_NOUNS).sort((a, b) => 
    (COLLECTIVE_NOUNS[a] ?? 0) - (COLLECTIVE_NOUNS[b] ?? 0)
  );
}

/**
 * Checks if a string contains a parseable count.
 * 
 * @param input - The string to check
 * @returns True if the input contains a parseable count
 */
export function hasParseableCount(input: string): boolean {
  return extractCount(input) !== null;
}
