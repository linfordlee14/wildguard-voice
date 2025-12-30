import type { MapBounds, Coordinates } from '../types';

// Base32 character set for geohash encoding
const BASE32_CHARS = '0123456789bcdefghjkmnpqrstuvwxyz';
const BASE32_MAP: Record<string, number> = Object.fromEntries(
  BASE32_CHARS.split('').map((char, index) => [char, index])
);

// Default precision of 5 characters (~4.9km)
const DEFAULT_PRECISION = 5;

/**
 * Encodes latitude and longitude into a geohash string.
 * @param lat - Latitude in decimal degrees (-90 to 90)
 * @param lng - Longitude in decimal degrees (-180 to 180)
 * @param precision - Number of characters in the geohash (default: 5)
 * @returns Geohash string
 */
export function encodeGeohash(lat: number, lng: number, precision: number = DEFAULT_PRECISION): string {
  if (lat < -90 || lat > 90) {
    throw new Error(`Invalid latitude: ${lat}. Must be between -90 and 90.`);
  }
  if (lng < -180 || lng > 180) {
    throw new Error(`Invalid longitude: ${lng}. Must be between -180 and 180.`);
  }
  if (precision < 1 || precision > 12) {
    throw new Error(`Invalid precision: ${precision}. Must be between 1 and 12.`);
  }

  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  let hash = '';
  let bit = 0;
  let ch = 0;
  let isLng = true; // Start with longitude

  while (hash.length < precision) {
    if (isLng) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch |= (1 << (4 - bit));
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch |= (1 << (4 - bit));
        latMin = mid;
      } else {
        latMax = mid;
      }
    }

    isLng = !isLng;
    bit++;

    if (bit === 5) {
      hash += BASE32_CHARS[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}


/**
 * Decodes a geohash string into latitude and longitude coordinates.
 * Returns the center point of the geohash bounding box.
 * @param hash - Geohash string to decode
 * @returns Coordinates object with lat and lng
 */
export function decodeGeohash(hash: string): Coordinates {
  if (!hash || hash.length === 0) {
    throw new Error('Geohash cannot be empty');
  }

  const normalizedHash = hash.toLowerCase();
  
  // Validate characters
  for (const char of normalizedHash) {
    if (BASE32_MAP[char] === undefined) {
      throw new Error(`Invalid geohash character: ${char}`);
    }
  }

  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let isLng = true;

  for (const char of normalizedHash) {
    const charValue = BASE32_MAP[char];
    if (charValue === undefined) {
      throw new Error(`Invalid geohash character: ${char}`);
    }
    
    for (let bit = 4; bit >= 0; bit--) {
      const bitValue = (charValue >> bit) & 1;
      
      if (isLng) {
        const mid = (lngMin + lngMax) / 2;
        if (bitValue === 1) {
          lngMin = mid;
        } else {
          lngMax = mid;
        }
      } else {
        const mid = (latMin + latMax) / 2;
        if (bitValue === 1) {
          latMin = mid;
        } else {
          latMax = mid;
        }
      }
      
      isLng = !isLng;
    }
  }

  return {
    lat: (latMin + latMax) / 2,
    lng: (lngMin + lngMax) / 2
  };
}

/**
 * Gets the bounding box for a geohash.
 * @param hash - Geohash string
 * @returns MapBounds object with north, south, east, west
 */
export function getGeohashBounds(hash: string): MapBounds {
  if (!hash || hash.length === 0) {
    throw new Error('Geohash cannot be empty');
  }

  const normalizedHash = hash.toLowerCase();
  
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let isLng = true;

  for (const char of normalizedHash) {
    const charValue = BASE32_MAP[char];
    if (charValue === undefined) {
      throw new Error(`Invalid geohash character: ${char}`);
    }
    
    for (let bit = 4; bit >= 0; bit--) {
      const bitValue = (charValue >> bit) & 1;
      
      if (isLng) {
        const mid = (lngMin + lngMax) / 2;
        if (bitValue === 1) {
          lngMin = mid;
        } else {
          lngMax = mid;
        }
      } else {
        const mid = (latMin + latMax) / 2;
        if (bitValue === 1) {
          latMin = mid;
        } else {
          latMax = mid;
        }
      }
      
      isLng = !isLng;
    }
  }

  return {
    north: latMax,
    south: latMin,
    east: lngMax,
    west: lngMin
  };
}


/**
 * Gets all geohashes that cover a given bounding box.
 * Used for efficient viewport-based queries.
 * @param bounds - MapBounds object defining the viewport
 * @param precision - Geohash precision (default: 5)
 * @returns Array of geohash strings covering the bounds
 */
export function getGeohashesInBounds(bounds: MapBounds, precision: number = DEFAULT_PRECISION): string[] {
  const { north, south, east, west } = bounds;
  
  // Validate bounds
  if (north < south) {
    throw new Error('Invalid bounds: north must be greater than or equal to south');
  }
  if (north > 90 || south < -90) {
    throw new Error('Invalid latitude bounds: must be between -90 and 90');
  }
  if (east > 180 || west < -180) {
    throw new Error('Invalid longitude bounds: must be between -180 and 180');
  }

  const geohashes = new Set<string>();
  
  // Calculate step size based on precision
  // Approximate dimensions for each precision level
  const latStep = 180 / Math.pow(2, Math.ceil(precision * 2.5));
  const lngStep = 360 / Math.pow(2, Math.floor(precision * 2.5));
  
  // Handle date line crossing (west > east)
  const crossesDateLine = west > east;
  
  if (crossesDateLine) {
    // Handle crossing the date line by splitting into two regions
    // West side: from west to 180
    for (let lat = south; lat <= north; lat += latStep) {
      for (let lng = west; lng <= 180; lng += lngStep) {
        const clampedLat = Math.min(Math.max(lat, -90), 90);
        const clampedLng = Math.min(Math.max(lng, -180), 180);
        geohashes.add(encodeGeohash(clampedLat, clampedLng, precision));
      }
    }
    // East side: from -180 to east
    for (let lat = south; lat <= north; lat += latStep) {
      for (let lng = -180; lng <= east; lng += lngStep) {
        const clampedLat = Math.min(Math.max(lat, -90), 90);
        const clampedLng = Math.min(Math.max(lng, -180), 180);
        geohashes.add(encodeGeohash(clampedLat, clampedLng, precision));
      }
    }
  } else {
    // Normal case: iterate through the bounding box
    for (let lat = south; lat <= north; lat += latStep) {
      for (let lng = west; lng <= east; lng += lngStep) {
        const clampedLat = Math.min(Math.max(lat, -90), 90);
        const clampedLng = Math.min(Math.max(lng, -180), 180);
        geohashes.add(encodeGeohash(clampedLat, clampedLng, precision));
      }
    }
  }
  
  // Also add corner and edge geohashes to ensure full coverage
  const corners = [
    { lat: south, lng: west },
    { lat: south, lng: east },
    { lat: north, lng: west },
    { lat: north, lng: east }
  ];
  
  for (const corner of corners) {
    const clampedLat = Math.min(Math.max(corner.lat, -90), 90);
    let clampedLng = corner.lng;
    if (clampedLng > 180) clampedLng = 180;
    if (clampedLng < -180) clampedLng = -180;
    geohashes.add(encodeGeohash(clampedLat, clampedLng, precision));
  }

  return Array.from(geohashes);
}

/**
 * Calculates the distance between two coordinates using the Haversine formula.
 * @param point1 - First coordinate
 * @param point2 - Second coordinate
 * @returns Distance in kilometers
 */
export function calculateDistance(point1: Coordinates, point2: Coordinates): number {
  const R = 6371; // Earth's radius in kilometers
  
  const lat1Rad = (point1.lat * Math.PI) / 180;
  const lat2Rad = (point2.lat * Math.PI) / 180;
  const deltaLat = ((point2.lat - point1.lat) * Math.PI) / 180;
  const deltaLng = ((point2.lng - point1.lng) * Math.PI) / 180;

  const a = 
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) *
    Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Gets the neighboring geohashes for a given geohash.
 * Useful for proximity queries.
 * @param hash - Center geohash
 * @returns Array of 8 neighboring geohashes
 */
export function getNeighbors(hash: string): string[] {
  const bounds = getGeohashBounds(hash);
  const center = decodeGeohash(hash);
  const precision = hash.length;
  
  const latDelta = (bounds.north - bounds.south);
  const lngDelta = (bounds.east - bounds.west);
  
  const neighbors: string[] = [];
  
  // 8 directions: N, NE, E, SE, S, SW, W, NW
  const directions = [
    { lat: latDelta, lng: 0 },        // N
    { lat: latDelta, lng: lngDelta }, // NE
    { lat: 0, lng: lngDelta },        // E
    { lat: -latDelta, lng: lngDelta },// SE
    { lat: -latDelta, lng: 0 },       // S
    { lat: -latDelta, lng: -lngDelta },// SW
    { lat: 0, lng: -lngDelta },       // W
    { lat: latDelta, lng: -lngDelta } // NW
  ];
  
  for (const dir of directions) {
    let newLat = center.lat + dir.lat;
    let newLng = center.lng + dir.lng;
    
    // Handle latitude bounds
    if (newLat > 90) newLat = 90;
    if (newLat < -90) newLat = -90;
    
    // Handle longitude wrapping
    if (newLng > 180) newLng -= 360;
    if (newLng < -180) newLng += 360;
    
    neighbors.push(encodeGeohash(newLat, newLng, precision));
  }
  
  return neighbors;
}

// Export the GeoService interface for type checking
export interface GeoService {
  encodeGeohash(lat: number, lng: number, precision?: number): string;
  decodeGeohash(hash: string): Coordinates;
  getGeohashesInBounds(bounds: MapBounds, precision?: number): string[];
  calculateDistance(point1: Coordinates, point2: Coordinates): number;
}

// Default export as a service object
export const geoService: GeoService = {
  encodeGeohash,
  decodeGeohash,
  getGeohashesInBounds,
  calculateDistance
};
