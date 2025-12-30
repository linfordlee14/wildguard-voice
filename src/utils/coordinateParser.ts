import { Coordinates } from '../types';

/**
 * Result of a coordinate parsing attempt
 */
export interface ParseResult {
  success: boolean;
  coordinates?: Coordinates;
  error?: string;
}

/**
 * Validates that latitude is within valid range (-90 to 90)
 */
export function isValidLatitude(lat: number): boolean {
  return !isNaN(lat) && lat >= -90 && lat <= 90;
}

/**
 * Validates that longitude is within valid range (-180 to 180)
 */
export function isValidLongitude(lng: number): boolean {
  return !isNaN(lng) && lng >= -180 && lng <= 180;
}

/**
 * Validates a coordinate pair
 */
export function isValidCoordinates(lat: number, lng: number): boolean {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

/**
 * Parses decimal degrees format: "-34.523, 18.412" or "-34.523 18.412"
 */
function parseDecimalDegrees(input: string): ParseResult {
  // Match patterns like: -34.523, 18.412 or -34.523 18.412
  const decimalPattern = /^([+-]?\d+\.?\d*)[,\s]+([+-]?\d+\.?\d*)$/;
  const match = input.trim().match(decimalPattern);
  
  if (!match) {
    return { success: false, error: 'Invalid decimal degrees format' };
  }
  
  const lat = parseFloat(match[1] ?? '0');
  const lng = parseFloat(match[2] ?? '0');
  
  if (!isValidCoordinates(lat, lng)) {
    return { success: false, error: 'Coordinates out of valid range' };
  }
  
  return { success: true, coordinates: { lat, lng } };
}

/**
 * Parses degrees with symbols format: "-34.523° 18.412°" or "34.523°S 18.412°E"
 */
function parseDegreesWithSymbols(input: string): ParseResult {
  // Match patterns like: -34.523° 18.412° or 34.523°S 18.412°E
  const symbolPattern = /^([+-]?\d+\.?\d*)°\s*([NSEW])?[,\s]+([+-]?\d+\.?\d*)°\s*([NSEW])?$/i;
  const match = input.trim().match(symbolPattern);
  
  if (!match) {
    return { success: false, error: 'Invalid degrees with symbols format' };
  }
  
  let lat = parseFloat(match[1] ?? '0');
  const latDir = match[2]?.toUpperCase() ?? '';
  let lng = parseFloat(match[3] ?? '0');
  const lngDir = match[4]?.toUpperCase() ?? '';
  
  // Apply direction modifiers
  if (latDir === 'S') lat = -Math.abs(lat);
  else if (latDir === 'N') lat = Math.abs(lat);
  
  if (lngDir === 'W') lng = -Math.abs(lng);
  else if (lngDir === 'E') lng = Math.abs(lng);
  
  if (!isValidCoordinates(lat, lng)) {
    return { success: false, error: 'Coordinates out of valid range' };
  }
  
  return { success: true, coordinates: { lat, lng } };
}

/**
 * Converts DMS (degrees, minutes, seconds) to decimal degrees
 */
function dmsToDecimal(degrees: number, minutes: number, seconds: number, direction: string): number {
  let decimal = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  
  // Apply sign based on direction or original sign
  if (direction === 'S' || direction === 'W' || degrees < 0) {
    decimal = -decimal;
  }
  
  return decimal;
}

/**
 * Parses DMS format: "34°31'22"S 18°24'43"E" or "34°31'22.5"S 18°24'43.2"E"
 */
function parseDMS(input: string): ParseResult {
  // Match DMS patterns - supports various quote styles for minutes/seconds
  // Pattern: degrees°minutes'seconds"direction
  const dmsPattern = /(\d+)°\s*(\d+)[′']\s*(\d+\.?\d*)[″"]\s*([NSEW])/gi;
  const matches = [...input.matchAll(dmsPattern)];
  
  if (matches.length !== 2) {
    return { success: false, error: 'Invalid DMS format - expected two coordinate components' };
  }
  
  let lat: number | null = null;
  let lng: number | null = null;
  
  for (const match of matches) {
    const degrees = parseInt(match[1] ?? '0', 10);
    const minutes = parseInt(match[2] ?? '0', 10);
    const seconds = parseFloat(match[3] ?? '0');
    const direction = (match[4] ?? '').toUpperCase();
    
    // Validate minutes and seconds
    if (minutes < 0 || minutes >= 60 || seconds < 0 || seconds >= 60) {
      return { success: false, error: 'Invalid minutes or seconds value' };
    }
    
    const decimal = dmsToDecimal(degrees, minutes, seconds, direction);
    
    if (direction === 'N' || direction === 'S') {
      lat = decimal;
    } else {
      lng = decimal;
    }
  }
  
  if (lat === null || lng === null) {
    return { success: false, error: 'Missing latitude or longitude component' };
  }
  
  if (!isValidCoordinates(lat, lng)) {
    return { success: false, error: 'Coordinates out of valid range' };
  }
  
  return { success: true, coordinates: { lat, lng } };
}

/**
 * Parses coordinates from various string formats.
 * Supported formats:
 * - Decimal degrees: "-34.523, 18.412" or "-34.523 18.412"
 * - Degrees with symbols: "-34.523° 18.412°" or "34.523°S 18.412°E"
 * - DMS format: "34°31'22"S 18°24'43"E"
 * 
 * @param input - The coordinate string to parse
 * @returns ParseResult with success status and coordinates or error message
 */
export function parseCoordinates(input: string): ParseResult {
  if (!input || typeof input !== 'string') {
    return { success: false, error: 'Input must be a non-empty string' };
  }
  
  const trimmed = input.trim();
  
  if (trimmed.length === 0) {
    return { success: false, error: 'Input must be a non-empty string' };
  }
  
  // Try DMS format first (most specific pattern)
  if (trimmed.includes('°') && (trimmed.includes("'") || trimmed.includes('′'))) {
    const dmsResult = parseDMS(trimmed);
    if (dmsResult.success) return dmsResult;
  }
  
  // Try degrees with symbols
  if (trimmed.includes('°')) {
    const symbolResult = parseDegreesWithSymbols(trimmed);
    if (symbolResult.success) return symbolResult;
  }
  
  // Try decimal degrees
  const decimalResult = parseDecimalDegrees(trimmed);
  if (decimalResult.success) return decimalResult;
  
  return { success: false, error: 'Unable to parse coordinates - unrecognized format' };
}

/**
 * Formats coordinates to decimal degrees string
 */
export function formatToDecimalDegrees(coords: Coordinates): string {
  return `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}`;
}

/**
 * Formats coordinates to degrees with symbols and direction
 */
export function formatToDegreesWithSymbols(coords: Coordinates): string {
  const latDir = coords.lat >= 0 ? 'N' : 'S';
  const lngDir = coords.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(coords.lat).toFixed(6)}°${latDir} ${Math.abs(coords.lng).toFixed(6)}°${lngDir}`;
}

/**
 * Converts decimal degrees to DMS components
 */
function decimalToDMS(decimal: number): { degrees: number; minutes: number; seconds: number } {
  const absolute = Math.abs(decimal);
  const degrees = Math.floor(absolute);
  const minutesDecimal = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesDecimal);
  const seconds = (minutesDecimal - minutes) * 60;
  
  return { degrees, minutes, seconds };
}

/**
 * Formats coordinates to DMS string
 */
export function formatToDMS(coords: Coordinates): string {
  const latDMS = decimalToDMS(coords.lat);
  const lngDMS = decimalToDMS(coords.lng);
  const latDir = coords.lat >= 0 ? 'N' : 'S';
  const lngDir = coords.lng >= 0 ? 'E' : 'W';
  
  return `${latDMS.degrees}°${latDMS.minutes}'${latDMS.seconds.toFixed(2)}"${latDir} ${lngDMS.degrees}°${lngDMS.minutes}'${lngDMS.seconds.toFixed(2)}"${lngDir}`;
}
