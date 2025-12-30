/**
 * HeatmapLayer Component
 * 
 * Renders a time-weighted density heatmap overlay on the map.
 * Uses Google Maps visualization library for heatmap rendering.
 * 
 * Requirements: 7.1, 7.2, 7.3
 */

import { useEffect, useRef, useMemo } from 'react';
import type { Sighting, HeatmapPoint } from '../../types';

export interface HeatmapLayerProps {
  /** Google Maps instance */
  map: google.maps.Map;
  /** Array of sightings to visualize */
  sightings: Sighting[];
  /** Whether the heatmap is visible */
  visible: boolean;
  /** Radius of influence for each point (in pixels) */
  radius?: number;
  /** Opacity of the heatmap (0-1) */
  opacity?: number;
  /** Maximum intensity value for normalization */
  maxIntensity?: number;
  /** Number of days for time decay calculation */
  decayDays?: number;
}

// Default configuration
const DEFAULT_RADIUS = 30;
const DEFAULT_OPACITY = 0.7;
const DEFAULT_MAX_INTENSITY = 10;
const DEFAULT_DECAY_DAYS = 30;

// Gradient colors from green (low) to red (high) activity
const HEATMAP_GRADIENT = [
  'rgba(0, 255, 0, 0)',      // transparent
  'rgba(0, 255, 0, 0.5)',    // green (low)
  'rgba(128, 255, 0, 0.6)',  // yellow-green
  'rgba(255, 255, 0, 0.7)',  // yellow
  'rgba(255, 192, 0, 0.8)',  // orange-yellow
  'rgba(255, 128, 0, 0.85)', // orange
  'rgba(255, 64, 0, 0.9)',   // red-orange
  'rgba(255, 0, 0, 1)'       // red (high)
];

/**
 * Calculates time-weighted density for a sighting.
 * More recent sightings have higher weights.
 * 
 * @param timestamp - Sighting timestamp
 * @param decayDays - Number of days for full decay
 * @returns Weight value between 0 and 1
 */
export function calculateTimeWeight(timestamp: Date, decayDays: number = DEFAULT_DECAY_DAYS): number {
  const now = new Date();
  const sightingTime = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const ageInMs = now.getTime() - sightingTime.getTime();
  const ageInDays = ageInMs / (1000 * 60 * 60 * 24);
  
  // Exponential decay: weight = e^(-age/decayDays)
  // This gives recent sightings higher weight
  const weight = Math.exp(-ageInDays / decayDays);
  
  // Clamp between 0 and 1
  return Math.max(0, Math.min(1, weight));
}

/**
 * Converts sightings to weighted heatmap points.
 * 
 * @param sightings - Array of sightings
 * @param decayDays - Number of days for time decay
 * @returns Array of HeatmapPoint objects
 */
export function sightingsToHeatmapPoints(
  sightings: Sighting[],
  decayDays: number = DEFAULT_DECAY_DAYS
): HeatmapPoint[] {
  return sightings.map((sighting) => {
    const timestamp = sighting.timestamp instanceof Date 
      ? sighting.timestamp 
      : new Date(sighting.timestamp);
    
    // Base weight from time decay
    const timeWeight = calculateTimeWeight(timestamp, decayDays);
    
    // Multiply by count for density (more animals = higher weight)
    const countWeight = Math.min(sighting.count / 10, 1); // Normalize count
    
    // Combine weights
    const weight = timeWeight * (0.5 + countWeight * 0.5);
    
    return {
      lat: sighting.lat,
      lng: sighting.lng,
      weight
    };
  });
}

/**
 * HeatmapLayer Component
 * 
 * Renders a density heatmap overlay showing wildlife activity patterns.
 * Uses time-weighted calculations to emphasize recent sightings.
 */
export function HeatmapLayer({
  map,
  sightings,
  visible,
  radius = DEFAULT_RADIUS,
  opacity = DEFAULT_OPACITY,
  maxIntensity = DEFAULT_MAX_INTENSITY,
  decayDays = DEFAULT_DECAY_DAYS
}: HeatmapLayerProps) {
  const heatmapRef = useRef<google.maps.visualization.HeatmapLayer | null>(null);

  // Calculate weighted heatmap data
  const heatmapData = useMemo(() => {
    if (!sightings.length) return [];
    
    const points = sightingsToHeatmapPoints(sightings, decayDays);
    
    // Convert to Google Maps LatLng with weight
    return points.map((point) => ({
      location: new google.maps.LatLng(point.lat, point.lng),
      weight: point.weight
    }));
  }, [sightings, decayDays]);

  // Initialize heatmap layer
  useEffect(() => {
    if (!map || !google.maps.visualization) {
      console.warn('Google Maps visualization library not loaded');
      return;
    }

    // Create heatmap layer if it doesn't exist
    if (!heatmapRef.current) {
      heatmapRef.current = new google.maps.visualization.HeatmapLayer({
        map: visible ? map : null,
        data: heatmapData,
        radius,
        opacity,
        maxIntensity,
        gradient: HEATMAP_GRADIENT
      });
    }

    // Cleanup on unmount
    return () => {
      if (heatmapRef.current) {
        heatmapRef.current.setMap(null);
        heatmapRef.current = null;
      }
    };
  }, [map]);

  // Update heatmap data when sightings change
  useEffect(() => {
    if (!heatmapRef.current) return;
    
    heatmapRef.current.setData(heatmapData);
  }, [heatmapData]);

  // Update visibility
  useEffect(() => {
    if (!heatmapRef.current) return;
    
    heatmapRef.current.setMap(visible ? map : null);
  }, [visible, map]);

  // Update radius
  useEffect(() => {
    if (!heatmapRef.current) return;
    
    heatmapRef.current.set('radius', radius);
  }, [radius]);

  // Update opacity
  useEffect(() => {
    if (!heatmapRef.current) return;
    
    heatmapRef.current.set('opacity', opacity);
  }, [opacity]);

  // Update max intensity
  useEffect(() => {
    if (!heatmapRef.current) return;
    
    heatmapRef.current.set('maxIntensity', maxIntensity);
  }, [maxIntensity]);

  // This component doesn't render any DOM elements
  return null;
}

// Export gradient for use in legends
export { HEATMAP_GRADIENT };

export default HeatmapLayer;
