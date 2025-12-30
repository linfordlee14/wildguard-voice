/**
 * Test Data Service
 * 
 * Provides sample data for development and testing when Firebase is empty.
 * This helps avoid dashboard errors when no real data exists.
 */

import type { Sighting, Threat } from '../types';

/**
 * Sample sightings for testing
 */
export const SAMPLE_SIGHTINGS: Omit<Sighting, 'id'>[] = [
  {
    species: 'African Elephant',
    count: 3,
    lat: -24.0167,
    lng: 31.4833,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
    observations: 'Family group with one calf, feeding near water source',
    rangerId: 'ranger-001',
    threatLevel: 'low',
    hasCalves: true,
    behavioralNotes: 'Calm behavior, no signs of distress'
  },
  {
    species: 'African Lion',
    count: 2,
    lat: -24.0200,
    lng: 31.4900,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000), // 4 hours ago
    observations: 'Adult male and female, resting in shade',
    rangerId: 'ranger-002',
    threatLevel: 'medium',
    behavioralNotes: 'Alert but not aggressive'
  },
  {
    species: 'Black Rhino',
    count: 1,
    lat: -24.0100,
    lng: 31.4700,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000), // 6 hours ago
    observations: 'Single adult, grazing peacefully',
    rangerId: 'ranger-001',
    threatLevel: 'high',
    behavioralNotes: 'Healthy appearance, no visible injuries'
  },
  {
    species: 'Cape Buffalo',
    count: 12,
    lat: -24.0300,
    lng: 31.5000,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000), // 8 hours ago
    observations: 'Large herd moving towards water',
    rangerId: 'ranger-003',
    threatLevel: 'low',
    behavioralNotes: 'Normal herd behavior'
  },
  {
    species: 'African Leopard',
    count: 1,
    lat: -24.0050,
    lng: 31.4600,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000), // 12 hours ago
    observations: 'Spotted in tree, appeared to be resting',
    rangerId: 'ranger-002',
    threatLevel: 'medium',
    behavioralNotes: 'Solitary, typical leopard behavior'
  }
];

/**
 * Sample threats for testing
 */
export const SAMPLE_THREATS: Omit<Threat, 'id'>[] = [
  {
    type: 'snare_trap',
    count: 2,
    lat: -24.0250,
    lng: 31.4750,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
    status: 'reported',
    rangerId: 'ranger-001',
    description: 'Two wire snares found near game trail, removed and secured as evidence'
  },
  {
    type: 'vehicle_tracks',
    count: 1,
    lat: -24.0180,
    lng: 31.4820,
    geohash: 'kf7wy',
    timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
    status: 'reported',
    rangerId: 'ranger-002',
    description: 'Unauthorized vehicle tracks leading into restricted area'
  }
];

/**
 * Populates Firebase with sample data if collections are empty
 */
export async function initializeSampleData(): Promise<void> {
  try {
    const { dataService } = await import('./dataService');
    
    // Check if we already have data
    const existingThreats = await dataService.getActiveThreats();
    const existingSightings = await dataService.getRecentSightings(1);
    
    // Only add sample data if database is empty
    if (existingThreats.length === 0 && existingSightings.length === 0) {
      console.log('Database is empty, adding sample data...');
      
      // Add sample sightings
      for (const sighting of SAMPLE_SIGHTINGS) {
        await dataService.saveSighting(sighting);
      }
      
      // Add sample threats
      for (const threat of SAMPLE_THREATS) {
        await dataService.saveThreat(threat);
      }
      
      console.log('Sample data added successfully');
    }
  } catch (error) {
    console.warn('Failed to initialize sample data:', error);
    // Don't throw - this is optional
  }
}

/**
 * Gets fallback analytics data when Firebase queries fail
 */
export function getFallbackAnalytics() {
  return {
    totalSightings: SAMPLE_SIGHTINGS.length,
    totalThreats: SAMPLE_THREATS.length,
    speciesCounts: SAMPLE_SIGHTINGS.reduce((counts, sighting) => {
      counts[sighting.species] = (counts[sighting.species] || 0) + sighting.count;
      return counts;
    }, {} as Record<string, number>),
    recentActivity: {
      sightingsToday: 2,
      threatsToday: 1,
      sightingsThisWeek: SAMPLE_SIGHTINGS.length,
      threatsThisWeek: SAMPLE_THREATS.length
    }
  };
}