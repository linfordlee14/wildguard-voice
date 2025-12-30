/**
 * MapDemo Component
 * 
 * A simple demonstration that shows the map components working together.
 * This is used for verification during the checkpoint.
 */

import { useState, useCallback } from 'react';
import { MapView } from './MapView';
import { SightingMarkers } from './SightingMarkers';
import { HeatmapLayer } from './HeatmapLayer';
import type { Sighting, MapBounds } from '../../types';

// Sample sighting data for demonstration
const DEMO_SIGHTINGS: Sighting[] = [
  {
    id: '1',
    species: 'African Elephant',
    count: 5,
    lat: -24.0167,
    lng: 31.4833,
    geohash: 'kd9vw',
    timestamp: new Date('2024-01-15T10:00:00Z'),
    observations: 'Large herd with calves near waterhole',
    rangerId: 'ranger1',
    threatLevel: 'low',
    hasCalves: true
  },
  {
    id: '2',
    species: 'Black Rhino',
    count: 1,
    lat: -24.1,
    lng: 31.5,
    geohash: 'kd9vx',
    timestamp: new Date('2024-01-14T14:30:00Z'),
    observations: 'Adult male, healthy condition',
    rangerId: 'ranger2',
    threatLevel: 'medium'
  },
  {
    id: '3',
    species: 'African Lion',
    count: 3,
    lat: -23.9,
    lng: 31.6,
    geohash: 'kd9vy',
    timestamp: new Date('2024-01-13T08:15:00Z'),
    observations: 'Pride resting under acacia tree',
    rangerId: 'ranger1',
    threatLevel: 'low'
  }
];

export interface MapDemoProps {
  /** Google Maps API key */
  apiKey: string;
}

/**
 * MapDemo Component
 * 
 * Demonstrates the integration of MapView, SightingMarkers, and HeatmapLayer.
 */
export function MapDemo({ apiKey }: MapDemoProps) {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [selectedSightingId, setSelectedSightingId] = useState<string | undefined>();
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [bounds, setBounds] = useState<MapBounds | null>(null);

  const handleMapReady = useCallback((mapInstance: google.maps.Map) => {
    setMap(mapInstance);
    console.log('Map is ready!');
  }, []);

  const handleBoundsChange = useCallback((newBounds: MapBounds) => {
    setBounds(newBounds);
    console.log('Map bounds changed:', newBounds);
  }, []);

  const handleMarkerClick = useCallback((sighting: Sighting) => {
    setSelectedSightingId(sighting.id);
    console.log('Marker clicked:', sighting.species);
  }, []);

  return (
    <div className="w-full h-screen bg-zinc-900 text-white">
      {/* Controls */}
      <div className="absolute top-4 left-4 z-10 bg-zinc-800 p-4 rounded-lg shadow-lg">
        <h2 className="text-lg font-semibold mb-2">Map Demo</h2>
        <div className="space-y-2">
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={showHeatmap}
              onChange={(e) => setShowHeatmap(e.target.checked)}
              className="rounded"
            />
            <span>Show Heatmap</span>
          </label>
          <div className="text-sm text-zinc-400">
            Sightings: {DEMO_SIGHTINGS.length}
          </div>
          {selectedSightingId && (
            <div className="text-sm text-emerald-400">
              Selected: {DEMO_SIGHTINGS.find(s => s.id === selectedSightingId)?.species}
            </div>
          )}
          {bounds && (
            <div className="text-xs text-zinc-500">
              Bounds: {bounds.north.toFixed(3)}, {bounds.south.toFixed(3)}
            </div>
          )}
        </div>
      </div>

      {/* Map */}
      <MapView
        apiKey={apiKey}
        onMapReady={handleMapReady}
        onBoundsChange={handleBoundsChange}
        className="w-full h-full"
      >
        {/* Render markers when map is ready */}
        {map && (
          <SightingMarkers
            map={map}
            sightings={DEMO_SIGHTINGS}
            onMarkerClick={handleMarkerClick}
            selectedSightingId={selectedSightingId}
          />
        )}

        {/* Render heatmap when map is ready and enabled */}
        {map && showHeatmap && (
          <HeatmapLayer
            map={map}
            sightings={DEMO_SIGHTINGS}
            visible={showHeatmap}
          />
        )}
      </MapView>
    </div>
  );
}

export default MapDemo;