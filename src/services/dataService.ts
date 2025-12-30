import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
  Unsubscribe,
  DocumentData
} from 'firebase/firestore';
import { getDb, COLLECTIONS } from './firebase';
import { encodeGeohash, getGeohashesInBounds } from '../utils/geoService';
import type { Sighting, Threat, MapBounds } from '../types';

// Default geohash precision (~4.9km)
const GEOHASH_PRECISION = 5;

/**
 * Converts a Firestore document to a Sighting object.
 */
function docToSighting(id: string, data: DocumentData): Sighting {
  return {
    id,
    species: data.species,
    count: data.count,
    lat: data.lat,
    lng: data.lng,
    geohash: data.geohash,
    timestamp: data.timestamp instanceof Timestamp 
      ? data.timestamp.toDate() 
      : new Date(data.timestamp),
    observations: data.observations || '',
    rangerId: data.rangerId,
    threatLevel: data.threatLevel || 'low',
    hasCalves: data.hasCalves,
    behavioralNotes: data.behavioralNotes
  };
}

/**
 * Converts a Firestore document to a Threat object.
 */
function docToThreat(id: string, data: DocumentData): Threat {
  return {
    id,
    type: data.type,
    count: data.count,
    lat: data.lat,
    lng: data.lng,
    geohash: data.geohash,
    timestamp: data.timestamp instanceof Timestamp 
      ? data.timestamp.toDate() 
      : new Date(data.timestamp),
    status: data.status || 'reported',
    rangerId: data.rangerId,
    description: data.description
  };
}


/**
 * Saves a new sighting to Firebase Firestore.
 * Automatically generates a geohash from coordinates.
 * @param sighting - Sighting data without ID
 * @returns The generated document ID
 */
export async function saveSighting(sighting: Omit<Sighting, 'id'>): Promise<string> {
  const db = getDb();
  
  // Generate geohash from coordinates
  const geohash = encodeGeohash(sighting.lat, sighting.lng, GEOHASH_PRECISION);
  
  const sightingData = {
    ...sighting,
    geohash,
    timestamp: Timestamp.fromDate(
      sighting.timestamp instanceof Date 
        ? sighting.timestamp 
        : new Date(sighting.timestamp)
    )
  };
  
  const docRef = await addDoc(collection(db, COLLECTIONS.SIGHTINGS), sightingData);
  return docRef.id;
}

/**
 * Gets a sighting by its ID.
 * @param id - The sighting document ID
 * @returns The sighting or null if not found
 */
export async function getSightingById(id: string): Promise<Sighting | null> {
  const db = getDb();
  const docRef = doc(db, COLLECTIONS.SIGHTINGS, id);
  const docSnap = await getDoc(docRef);
  
  if (!docSnap.exists()) {
    return null;
  }
  
  return docToSighting(docSnap.id, docSnap.data());
}

/**
 * Gets all sightings within the specified map bounds.
 * Uses geohash prefix filtering for efficient queries.
 * @param bounds - MapBounds defining the viewport
 * @returns Array of sightings within bounds
 */
export async function getSightingsInBounds(bounds: MapBounds): Promise<Sighting[]> {
  const db = getDb();
  const geohashes = getGeohashesInBounds(bounds, GEOHASH_PRECISION);
  
  const sightings: Sighting[] = [];
  
  // Query for each geohash prefix
  for (const hash of geohashes) {
    const q = query(
      collection(db, COLLECTIONS.SIGHTINGS),
      where('geohash', '>=', hash),
      where('geohash', '<=', hash + '\uf8ff')
    );
    
    const snapshot = await getDocs(q);
    snapshot.forEach((doc) => {
      const sighting = docToSighting(doc.id, doc.data());
      // Client-side filter for exact bounds
      if (
        sighting.lat >= bounds.south &&
        sighting.lat <= bounds.north &&
        sighting.lng >= bounds.west &&
        sighting.lng <= bounds.east
      ) {
        sightings.push(sighting);
      }
    });
  }
  
  // Remove duplicates (same sighting might match multiple geohash queries)
  const uniqueSightings = Array.from(
    new Map(sightings.map(s => [s.id, s])).values()
  );
  
  return uniqueSightings;
}


/**
 * Subscribes to real-time sighting updates within the specified bounds.
 * @param bounds - MapBounds defining the viewport
 * @param callback - Function called with updated sightings array
 * @returns Unsubscribe function to stop listening
 */
export function subscribeSightings(
  bounds: MapBounds,
  callback: (sightings: Sighting[]) => void
): Unsubscribe {
  const db = getDb();
  const geohashes = getGeohashesInBounds(bounds, GEOHASH_PRECISION);
  
  const unsubscribers: Unsubscribe[] = [];
  const sightingsMap = new Map<string, Sighting>();
  
  // Subscribe to each geohash prefix
  for (const hash of geohashes) {
    const q = query(
      collection(db, COLLECTIONS.SIGHTINGS),
      where('geohash', '>=', hash),
      where('geohash', '<=', hash + '\uf8ff')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        const sighting = docToSighting(change.doc.id, change.doc.data());
        
        // Client-side filter for exact bounds
        const inBounds = 
          sighting.lat >= bounds.south &&
          sighting.lat <= bounds.north &&
          sighting.lng >= bounds.west &&
          sighting.lng <= bounds.east;
        
        if (change.type === 'removed' || !inBounds) {
          sightingsMap.delete(sighting.id);
        } else {
          sightingsMap.set(sighting.id, sighting);
        }
      });
      
      callback(Array.from(sightingsMap.values()));
    });
    
    unsubscribers.push(unsubscribe);
  }
  
  // Return combined unsubscribe function
  return () => {
    unsubscribers.forEach(unsub => unsub());
  };
}

/**
 * Gets recent sightings ordered by timestamp.
 * @param limitCount - Maximum number of sightings to return
 * @returns Array of recent sightings
 */
export async function getRecentSightings(limitCount: number = 50): Promise<Sighting[]> {
  const db = getDb();
  
  try {
    const q = query(
      collection(db, COLLECTIONS.SIGHTINGS),
      orderBy('timestamp', 'desc'),
      limit(limitCount)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => docToSighting(doc.id, doc.data()));
  } catch (error) {
    // If collection doesn't exist or query fails, return empty array
    console.warn('Failed to get recent sightings:', error);
    return [];
  }
}


/**
 * Saves a new threat to Firebase Firestore.
 * Automatically generates a geohash from coordinates.
 * @param threat - Threat data without ID
 * @returns The generated document ID
 */
export async function saveThreat(threat: Omit<Threat, 'id'>): Promise<string> {
  const db = getDb();
  
  // Generate geohash from coordinates
  const geohash = encodeGeohash(threat.lat, threat.lng, GEOHASH_PRECISION);
  
  const threatData = {
    ...threat,
    geohash,
    timestamp: Timestamp.fromDate(
      threat.timestamp instanceof Date 
        ? threat.timestamp 
        : new Date(threat.timestamp)
    )
  };
  
  const docRef = await addDoc(collection(db, COLLECTIONS.THREATS), threatData);
  return docRef.id;
}

/**
 * Gets a threat by its ID.
 * @param id - The threat document ID
 * @returns The threat or null if not found
 */
export async function getThreatById(id: string): Promise<Threat | null> {
  const db = getDb();
  const docRef = doc(db, COLLECTIONS.THREATS, id);
  const docSnap = await getDoc(docRef);
  
  if (!docSnap.exists()) {
    return null;
  }
  
  return docToThreat(docSnap.id, docSnap.data());
}

/**
 * Gets all active threats (status = 'reported' or 'investigating').
 * @returns Array of active threats
 */
export async function getActiveThreats(): Promise<Threat[]> {
  const db = getDb();
  
  try {
    const q = query(
      collection(db, COLLECTIONS.THREATS),
      where('status', 'in', ['reported', 'investigating']),
      orderBy('timestamp', 'desc')
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => docToThreat(doc.id, doc.data()));
  } catch (error) {
    // If collection doesn't exist or query fails, return empty array
    console.warn('Failed to get active threats:', error);
    return [];
  }
}

/**
 * Subscribes to real-time threat updates.
 * @param callback - Function called with updated threats array
 * @returns Unsubscribe function to stop listening
 */
export function subscribeThreats(
  callback: (threats: Threat[]) => void
): Unsubscribe {
  const db = getDb();
  
  const q = query(
    collection(db, COLLECTIONS.THREATS),
    where('status', 'in', ['reported', 'investigating']),
    orderBy('timestamp', 'desc')
  );
  
  return onSnapshot(q, (snapshot) => {
    const threats = snapshot.docs.map(doc => docToThreat(doc.id, doc.data()));
    callback(threats);
  });
}


/**
 * Gets threats within the same geohash prefix (proximity check).
 * Used for elevated alert generation.
 * @param geohash - The geohash to search around
 * @param daysBack - Number of days to look back (default: 7)
 * @returns Array of threats in proximity
 */
export async function getThreatsInProximity(
  geohash: string,
  daysBack: number = 7
): Promise<Threat[]> {
  const db = getDb();
  
  // Use the first 4 characters for broader proximity search
  const geohashPrefix = geohash.substring(0, 4);
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysBack);
  
  const q = query(
    collection(db, COLLECTIONS.THREATS),
    where('geohash', '>=', geohashPrefix),
    where('geohash', '<=', geohashPrefix + '\uf8ff')
  );
  
  const snapshot = await getDocs(q);
  const threats = snapshot.docs
    .map(doc => docToThreat(doc.id, doc.data()))
    .filter(threat => threat.timestamp >= cutoffDate);
  
  return threats;
}

/**
 * Gets sighting counts grouped by species for analytics.
 * @param days - Number of days to look back
 * @returns Record mapping species to count
 */
export async function getSightingsBySpecies(
  days: number = 30
): Promise<Record<string, number>> {
  const db = getDb();
  
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    const q = query(
      collection(db, COLLECTIONS.SIGHTINGS),
      where('timestamp', '>=', Timestamp.fromDate(cutoffDate))
    );
    
    const snapshot = await getDocs(q);
    const speciesCounts: Record<string, number> = {};
    
    snapshot.forEach((doc) => {
      const data = doc.data();
      const species = data.species;
      speciesCounts[species] = (speciesCounts[species] || 0) + (data.count || 1);
    });
    
    return speciesCounts;
  } catch (error) {
    // If collection doesn't exist or query fails, return empty object
    console.warn('Failed to get sightings by species:', error);
    return {};
  }
}

// Export the DataService interface for type checking
export interface DataService {
  // Sightings
  saveSighting(sighting: Omit<Sighting, 'id'>): Promise<string>;
  getSightingById(id: string): Promise<Sighting | null>;
  getSightingsInBounds(bounds: MapBounds): Promise<Sighting[]>;
  subscribeSightings(
    bounds: MapBounds,
    callback: (sightings: Sighting[]) => void
  ): Unsubscribe;
  getRecentSightings(limit: number): Promise<Sighting[]>;
  
  // Threats
  saveThreat(threat: Omit<Threat, 'id'>): Promise<string>;
  getThreatById(id: string): Promise<Threat | null>;
  getActiveThreats(): Promise<Threat[]>;
  subscribeThreats(callback: (threats: Threat[]) => void): Unsubscribe;
  getThreatsInProximity(geohash: string, daysBack?: number): Promise<Threat[]>;
  
  // Analytics
  getSightingsBySpecies(days: number): Promise<Record<string, number>>;
}

// Default export as a service object
export const dataService: DataService = {
  saveSighting,
  getSightingById,
  getSightingsInBounds,
  subscribeSightings,
  getRecentSightings,
  saveThreat,
  getThreatById,
  getActiveThreats,
  subscribeThreats,
  getThreatsInProximity,
  getSightingsBySpecies
};
