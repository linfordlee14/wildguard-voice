/**
 * MapView Component
 * 
 * Interactive Google Maps component for displaying wildlife sightings.
 * Handles viewport changes and triggers geohash-based queries.
 * 
 * Requirements: 6.1, 6.5
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { Loader } from '@googlemaps/js-api-loader';
import type { MapBounds } from '../../types';

export interface MapViewProps {
  /** Google Maps API key */
  apiKey: string;
  /** Initial center coordinates (defaults to Kruger National Park) */
  center?: { lat: number; lng: number };
  /** Initial zoom level */
  zoom?: number;
  /** Callback when viewport bounds change */
  onBoundsChange?: (bounds: MapBounds) => void;
  /** Callback when map is ready */
  onMapReady?: (map: google.maps.Map) => void;
  /** Additional CSS classes */
  className?: string;
  /** Children components (markers, overlays, etc.) */
  children?: React.ReactNode;
}

// Default center: Kruger National Park, South Africa
const DEFAULT_CENTER = { lat: -24.0167, lng: 31.4833 };
const DEFAULT_ZOOM = 10;

// Debounce delay for bounds change events (ms)
const BOUNDS_CHANGE_DEBOUNCE = 300;

/**
 * MapView Component
 * 
 * Renders an interactive Google Map centered on the wildlife reserve.
 * Emits viewport bounds changes for efficient geohash-based queries.
 */
export function MapView({
  apiKey,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  onBoundsChange,
  onMapReady,
  className = '',
  children
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boundsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Extract bounds from map and notify parent
  const handleBoundsChanged = useCallback(() => {
    if (!mapRef.current || !onBoundsChange) return;

    // Debounce bounds change events
    if (boundsTimeoutRef.current) {
      clearTimeout(boundsTimeoutRef.current);
    }

    boundsTimeoutRef.current = setTimeout(() => {
      const bounds = mapRef.current?.getBounds();
      if (!bounds) return;

      const ne = bounds.getNorthEast();
      const sw = bounds.getSouthWest();

      const mapBounds: MapBounds = {
        north: ne.lat(),
        south: sw.lat(),
        east: ne.lng(),
        west: sw.lng()
      };

      onBoundsChange(mapBounds);
    }, BOUNDS_CHANGE_DEBOUNCE);
  }, [onBoundsChange]);

  // Initialize Google Maps
  useEffect(() => {
    if (!apiKey) {
      setError('Google Maps API key is required');
      return;
    }

    const loader = new Loader({
      apiKey,
      version: 'weekly',
      libraries: ['visualization', 'marker']
    });

    loader
      .load()
      .then(() => {
        if (!mapContainerRef.current) return;

        const map = new google.maps.Map(mapContainerRef.current, {
          center,
          zoom,
          mapTypeId: 'terrain',
          mapTypeControl: true,
          mapTypeControlOptions: {
            position: google.maps.ControlPosition.TOP_RIGHT
          },
          fullscreenControl: true,
          streetViewControl: false,
          zoomControl: true,
          zoomControlOptions: {
            position: google.maps.ControlPosition.RIGHT_CENTER
          },
          styles: [
            // Dark mode styling for better visibility
            { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
            { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
            { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
            {
              featureType: 'administrative.locality',
              elementType: 'labels.text.fill',
              stylers: [{ color: '#d59563' }]
            },
            {
              featureType: 'poi',
              elementType: 'labels.text.fill',
              stylers: [{ color: '#d59563' }]
            },
            {
              featureType: 'poi.park',
              elementType: 'geometry',
              stylers: [{ color: '#263c3f' }]
            },
            {
              featureType: 'poi.park',
              elementType: 'labels.text.fill',
              stylers: [{ color: '#6b9a76' }]
            },
            {
              featureType: 'road',
              elementType: 'geometry',
              stylers: [{ color: '#38414e' }]
            },
            {
              featureType: 'road',
              elementType: 'geometry.stroke',
              stylers: [{ color: '#212a37' }]
            },
            {
              featureType: 'road',
              elementType: 'labels.text.fill',
              stylers: [{ color: '#9ca5b3' }]
            },
            {
              featureType: 'road.highway',
              elementType: 'geometry',
              stylers: [{ color: '#746855' }]
            },
            {
              featureType: 'road.highway',
              elementType: 'geometry.stroke',
              stylers: [{ color: '#1f2835' }]
            },
            {
              featureType: 'road.highway',
              elementType: 'labels.text.fill',
              stylers: [{ color: '#f3d19c' }]
            },
            {
              featureType: 'water',
              elementType: 'geometry',
              stylers: [{ color: '#17263c' }]
            },
            {
              featureType: 'water',
              elementType: 'labels.text.fill',
              stylers: [{ color: '#515c6d' }]
            },
            {
              featureType: 'water',
              elementType: 'labels.text.stroke',
              stylers: [{ color: '#17263c' }]
            }
          ]
        });

        mapRef.current = map;
        setIsLoaded(true);

        // Add bounds change listener
        map.addListener('bounds_changed', handleBoundsChanged);
        map.addListener('idle', handleBoundsChanged);

        // Notify parent that map is ready
        if (onMapReady) {
          onMapReady(map);
        }

        // Trigger initial bounds change
        handleBoundsChanged();
      })
      .catch((err) => {
        console.error('Failed to load Google Maps:', err);
        setError('Failed to load Google Maps. Please check your API key.');
      });

    // Cleanup
    return () => {
      if (boundsTimeoutRef.current) {
        clearTimeout(boundsTimeoutRef.current);
      }
    };
  }, [apiKey, center, zoom, handleBoundsChanged, onMapReady]);

  // Update center when prop changes
  useEffect(() => {
    if (mapRef.current && center) {
      mapRef.current.setCenter(center);
    }
  }, [center]);

  // Update zoom when prop changes
  useEffect(() => {
    if (mapRef.current && zoom) {
      mapRef.current.setZoom(zoom);
    }
  }, [zoom]);

  if (error) {
    return (
      <div 
        className={`flex items-center justify-center bg-zinc-900 text-red-400 ${className}`}
        role="alert"
      >
        <div className="text-center p-4">
          <p className="font-medium">Map Error</p>
          <p className="text-sm text-zinc-400 mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      {/* Map container */}
      <div
        ref={mapContainerRef}
        className="w-full h-full"
        role="application"
        aria-label="Wildlife sightings map"
      />

      {/* Loading overlay */}
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto" />
            <p className="text-zinc-400 mt-2 text-sm">Loading map...</p>
          </div>
        </div>
      )}

      {/* Render children (markers, overlays) when map is ready */}
      {isLoaded && mapRef.current && children}
    </div>
  );
}

// Export map ref getter for child components
export function useMapInstance(): google.maps.Map | null {
  // This would be implemented with context in a real app
  // For now, child components receive the map via props
  return null;
}

export default MapView;
