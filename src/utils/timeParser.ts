/**
 * Time Parser Utility
 * 
 * Parses time references from natural language expressions.
 * Handles absolute times (3 PM, 15:00) and relative times (2 hours ago).
 * Converts all outputs to UTC timestamps.
 * 
 * Requirements: 2.4 - Convert time references to UTC timestamps
 */

/**
 * Result of time parsing
 */
export interface TimeParseResult {
  /** Whether parsing was successful */
  success: boolean;
  /** The parsed UTC timestamp, or undefined if parsing failed */
  timestamp?: Date;
  /** Error message if parsing failed */
  error?: string;
  /** The type of time reference parsed */
  matchType?: 'absolute-12h' | 'absolute-24h' | 'relative' | 'time-of-day';
  /** Confidence score from 0 to 1 */
  confidence?: number;
}

/**
 * Word numbers for relative time parsing
 */
const WORD_NUMBERS: Record<string, number> = {
  'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
  'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
  'eleven': 11, 'twelve': 12, 'fifteen': 15, 'twenty': 20,
  'thirty': 30, 'forty': 40, 'forty-five': 45, 'fifty': 50,
  'a': 1, 'an': 1, 'half': 0.5,
};

/**
 * Time of day mappings (approximate hours)
 */
const TIME_OF_DAY: Record<string, number> = {
  'dawn': 6,
  'sunrise': 6,
  'morning': 8,
  'mid-morning': 10,
  'midmorning': 10,
  'noon': 12,
  'midday': 12,
  'afternoon': 14,
  'mid-afternoon': 15,
  'midafternoon': 15,
  'evening': 18,
  'dusk': 18,
  'sunset': 18,
  'night': 21,
  'midnight': 0,
};

/**
 * Parses a time reference string and returns a UTC timestamp.
 * 
 * @param input - The time reference string to parse
 * @param referenceDate - Optional reference date for relative times (defaults to now)
 * @returns The parsed UTC Date, or null if unparseable
 * 
 * @example
 * parseTime("3 PM") // returns Date for 3 PM today in UTC
 * parseTime("15:00") // returns Date for 15:00 today in UTC
 * parseTime("2 hours ago") // returns Date for 2 hours before now
 * parseTime("yesterday morning") // returns Date for yesterday at 8 AM
 */
export function parseTime(input: string, referenceDate?: Date): Date | null {
  const result = parseTimeWithDetails(input, referenceDate);
  return result.success ? (result.timestamp ?? null) : null;
}

/**
 * Parses a time reference with detailed result information.
 * 
 * @param input - The time reference string to parse
 * @param referenceDate - Optional reference date for relative times (defaults to now)
 * @returns Detailed parsing result including match type and confidence
 */
export function parseTimeWithDetails(input: string, referenceDate?: Date): TimeParseResult {
  if (!input || typeof input !== 'string') {
    return { success: false, error: 'Input must be a non-empty string' };
  }

  const normalized = input.trim().toLowerCase();
  if (!normalized) {
    return { success: false, error: 'Input must be a non-empty string' };
  }

  const now = referenceDate ?? new Date();

  // Try 24-hour format first (most specific)
  const time24Result = parse24HourTime(normalized, now);
  if (time24Result.success) return time24Result;

  // Try 12-hour format with AM/PM
  const time12Result = parse12HourTime(normalized, now);
  if (time12Result.success) return time12Result;

  // Try relative time expressions
  const relativeResult = parseRelativeTime(normalized, now);
  if (relativeResult.success) return relativeResult;

  // Try time of day expressions
  const todResult = parseTimeOfDay(normalized, now);
  if (todResult.success) return todResult;

  return { success: false, error: 'Unable to parse time reference - unrecognized format' };
}

/**
 * Parses 24-hour time format: "15:00", "15:30", "0800"
 */
function parse24HourTime(normalized: string, referenceDate: Date): TimeParseResult {
  // Skip if input contains AM/PM indicators (should be handled by 12-hour parser)
  if (/\b(am|pm|a\.m\.|p\.m\.)\b/i.test(normalized)) {
    return { success: false, error: 'Contains AM/PM indicator' };
  }

  // Match patterns like: 15:00, 15:30:45, 0800
  const pattern24 = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/;
  const patternNoColon = /\b(\d{2})(\d{2})\b/;
  
  let hours: number | null = null;
  let minutes: number | null = null;
  let seconds = 0;

  const colonMatch = normalized.match(pattern24);
  if (colonMatch) {
    hours = parseInt(colonMatch[1] ?? '0', 10);
    minutes = parseInt(colonMatch[2] ?? '0', 10);
    seconds = colonMatch[3] ? parseInt(colonMatch[3], 10) : 0;
  } else {
    const noColonMatch = normalized.match(patternNoColon);
    if (noColonMatch && !normalized.includes('ago') && !normalized.includes('hour')) {
      hours = parseInt(noColonMatch[1] ?? '0', 10);
      minutes = parseInt(noColonMatch[2] ?? '0', 10);
    }
  }

  if (hours === null || minutes === null) {
    return { success: false, error: 'Invalid 24-hour time format' };
  }

  // Validate ranges
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
    return { success: false, error: 'Time values out of valid range' };
  }

  const timestamp = new Date(referenceDate);
  timestamp.setUTCHours(hours, minutes, seconds, 0);

  return {
    success: true,
    timestamp,
    matchType: 'absolute-24h',
    confidence: 0.95,
  };
}

/**
 * Parses 12-hour time format: "3 PM", "3:30 AM", "3pm"
 */
function parse12HourTime(normalized: string, referenceDate: Date): TimeParseResult {
  // Match patterns like: 3 PM, 3:30 AM, 3pm, 3:30pm
  const pattern12 = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/i;
  const match = normalized.match(pattern12);

  if (!match) {
    return { success: false, error: 'Invalid 12-hour time format' };
  }

  let hours = parseInt(match[1] ?? '0', 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = (match[3] ?? '').toLowerCase().replace(/\./g, '');

  // Validate 12-hour format
  if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
    return { success: false, error: 'Time values out of valid range' };
  }

  // Convert to 24-hour format
  if (meridiem === 'am') {
    if (hours === 12) hours = 0; // 12 AM = 00:00
  } else if (meridiem === 'pm') {
    if (hours !== 12) hours += 12; // 1 PM = 13:00, 12 PM stays 12:00
  }

  const timestamp = new Date(referenceDate);
  timestamp.setUTCHours(hours, minutes, 0, 0);

  return {
    success: true,
    timestamp,
    matchType: 'absolute-12h',
    confidence: 0.95,
  };
}

/**
 * Parses relative time expressions: "2 hours ago", "30 minutes ago", "yesterday"
 */
function parseRelativeTime(normalized: string, referenceDate: Date): TimeParseResult {
  const timestamp = new Date(referenceDate);

  // Handle "just now", "now"
  if (/\b(just now|now|right now)\b/.test(normalized)) {
    return {
      success: true,
      timestamp,
      matchType: 'relative',
      confidence: 0.9,
    };
  }

  // Handle "X minutes/hours/days ago"
  const agoPattern = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|forty-five|fifty|a|an|half)\s*(minute|minutes|min|mins|hour|hours|hr|hrs|day|days|week|weeks)\s*ago/i;
  const agoMatch = normalized.match(agoPattern);

  if (agoMatch) {
    const amountStr = agoMatch[1]?.toLowerCase() ?? '1';
    const unit = agoMatch[2]?.toLowerCase() ?? 'hour';
    
    let amount = WORD_NUMBERS[amountStr] ?? parseFloat(amountStr);
    if (isNaN(amount)) amount = 1;

    if (unit.startsWith('minute') || unit.startsWith('min')) {
      timestamp.setUTCMinutes(timestamp.getUTCMinutes() - amount);
    } else if (unit.startsWith('hour') || unit.startsWith('hr')) {
      timestamp.setUTCHours(timestamp.getUTCHours() - amount);
    } else if (unit.startsWith('day')) {
      timestamp.setUTCDate(timestamp.getUTCDate() - amount);
    } else if (unit.startsWith('week')) {
      timestamp.setUTCDate(timestamp.getUTCDate() - (amount * 7));
    }

    return {
      success: true,
      timestamp,
      matchType: 'relative',
      confidence: 0.9,
    };
  }

  // Handle "yesterday", "today", "this morning"
  if (/\byesterday\b/.test(normalized)) {
    timestamp.setUTCDate(timestamp.getUTCDate() - 1);
    
    // Check for time of day modifier
    const todMatch = findTimeOfDay(normalized);
    if (todMatch !== null) {
      timestamp.setUTCHours(todMatch, 0, 0, 0);
    }

    return {
      success: true,
      timestamp,
      matchType: 'relative',
      confidence: 0.85,
    };
  }

  if (/\btoday\b/.test(normalized)) {
    const todMatch = findTimeOfDay(normalized);
    if (todMatch !== null) {
      timestamp.setUTCHours(todMatch, 0, 0, 0);
    }

    return {
      success: true,
      timestamp,
      matchType: 'relative',
      confidence: 0.85,
    };
  }

  // Handle "this morning", "this afternoon", etc.
  if (/\bthis\s+(morning|afternoon|evening|night)\b/.test(normalized)) {
    const todMatch = findTimeOfDay(normalized);
    if (todMatch !== null) {
      timestamp.setUTCHours(todMatch, 0, 0, 0);
      return {
        success: true,
        timestamp,
        matchType: 'relative',
        confidence: 0.8,
      };
    }
  }

  // Handle "last night", "last week"
  if (/\blast\s+(night|evening)\b/.test(normalized)) {
    timestamp.setUTCDate(timestamp.getUTCDate() - 1);
    timestamp.setUTCHours(21, 0, 0, 0);
    return {
      success: true,
      timestamp,
      matchType: 'relative',
      confidence: 0.8,
    };
  }

  return { success: false, error: 'Invalid relative time format' };
}

/**
 * Parses time of day expressions: "morning", "afternoon", "noon"
 */
function parseTimeOfDay(normalized: string, referenceDate: Date): TimeParseResult {
  const hour = findTimeOfDay(normalized);
  
  if (hour === null) {
    return { success: false, error: 'Invalid time of day expression' };
  }

  const timestamp = new Date(referenceDate);
  timestamp.setUTCHours(hour, 0, 0, 0);

  return {
    success: true,
    timestamp,
    matchType: 'time-of-day',
    confidence: 0.7,
  };
}

/**
 * Finds a time of day keyword in the input and returns the corresponding hour
 */
function findTimeOfDay(normalized: string): number | null {
  // Sort by length descending to match longer phrases first
  const sortedTimes = Object.keys(TIME_OF_DAY).sort((a, b) => b.length - a.length);

  for (const tod of sortedTimes) {
    const pattern = new RegExp(`\\b${tod}\\b`, 'i');
    if (pattern.test(normalized)) {
      return TIME_OF_DAY[tod] ?? null;
    }
  }

  return null;
}

/**
 * Formats a Date to a human-readable time string
 */
export function formatTime(date: Date): string {
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  const displayMinutes = minutes.toString().padStart(2, '0');
  
  return `${displayHours}:${displayMinutes} ${meridiem} UTC`;
}

/**
 * Formats a Date to ISO 8601 string
 */
export function formatTimeISO(date: Date): string {
  return date.toISOString();
}

/**
 * Checks if a string contains a parseable time reference
 */
export function hasParseableTime(input: string): boolean {
  return parseTime(input) !== null;
}

/**
 * Gets all supported time of day keywords
 */
export function getSupportedTimeOfDay(): string[] {
  return Object.keys(TIME_OF_DAY);
}
