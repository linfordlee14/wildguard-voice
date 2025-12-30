/**
 * SightingMarkers Component
 * 
 * Renders markers on the map for wildlife sightings with species-specific icons.
 * Implements marker click to show sighting details popup.
 * 
 * Requirements: 6.2, 6.3, 6.4
 */

import { useEffect, useRef, useCallback } from 'react';
import type { Sighting } from '../../types';

export interface SightingMarkersProps {
  /** Google Maps instance */
  map: google.maps.Map;
  /** Array of sightings to display */
  sightings: Sighting[];
  /** Callback when a marker is clicked */
  onMarkerClick?: (sighting: Sighting) => void;
  /** Currently selected sighting ID */
  selectedSightingId?: string;
}

// Species to emoji mapping for marker icons
const SPECIES_EMOJI_MAP: Record<string, string> = {
  'Black Rhino': '🦏',
  'White Rhino': '🦏',
  'African Elephant': '🐘',
  'African Lion': '🦁',
  'African Leopard': '🐆',
  'Cape Buffalo': '🐃',
  'African Wild Dog': '🐕',
  'Cheetah': '🐆',
  'Giraffe': '🦒',
  'Zebra': '🦓',
  'Hippopotamus': '🦛',
  'Crocodile': '🐊',
  'Hyena': '🐺',
  'Warthog': '🐗',
  'Impala': '🦌',
  'Kudu': '🦌',
  'Wildebeest': '🐂',
  'Baboon': '🐒',
  'Vulture': '🦅',
  'Eagle': '🦅'
};

// Default emoji for unknown species
const DEFAULT_EMOJI = '🐾';

/**
 * Gets the emoji icon for a species.
 */
export function getSpeciesEmoji(species: string): string {
  return SPECIES_EMOJI_MAP[species] || DEFAULT_EMOJI;
}

/**
 * Gets the marker color based on threat level.
 */
function getThreatLevelColor(threatLevel: Sighting['threatLevel']): string {
  switch (threatLevel) {
    case 'high':
      return '#ef4444'; // red-500
    case 'medium':
      return '#f59e0b'; // amber-500
    case 'low':
    default:
      return '#10b981'; // emerald-500
  }
}

/**
 * Formats a date for display in the info window.
 */
function formatTimestamp(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

/**
 * Creates the HTML content for the info window popup.
 */
function createInfoWindowContent(sighting: Sighting): string {
  const emoji = getSpeciesEmoji(sighting.species);
  const threatColor = getThreatLevelColor(sighting.threatLevel);
  const timestamp = formatTimestamp(
    sighting.timestamp instanceof Date 
      ? sighting.timestamp 
      : new Date(sighting.timestamp)
  );

  return `
    <div style="
      font-family: system-ui, -apple-system, sans-serif;
      padding: 8px;
      min-width: 200px;
      color: #e4e4e7;
    ">
      <div style="
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      ">
        <span style="font-size: 24px;">${emoji}</span>
        <div>
          <h3 style="
            margin: 0;
            font-size: 16px;
            font-weight: 600;
            color: #fafafa;
          ">${sighting.species}</h3>
          <p style="
            margin: 2px 0 0 0;
            font-size: 12px;
            color: #a1a1aa;
          ">${timestamp}</p>
        </div>
      </div>
      
      <div style="
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 4px 12px;
        font-size: 13px;
      ">
        <span style="color: #71717a;">Count:</span>
        <span style="font-weight: 500;">${sighting.count}</span>
        
        <span style="color: #71717a;">Location:</span>
        <span style="font-weight: 500;">${sighting.lat.toFixed(4)}, ${sighting.lng.toFixed(4)}</span>
        
        <span style="color: #71717a;">Threat:</span>
        <span style="
          font-weight: 500;
          color: ${threatColor};
          text-transform: capitalize;
        ">${sighting.threatLevel}</span>
        
        ${sighting.hasCalves ? `
          <span style="color: #71717a;">Calves:</span>
          <span style="font-weight: 500; color: #fbbf24;">Yes</span>
        ` : ''}
      </div>
      
      ${sighting.observations ? `
        <div style="
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid #3f3f46;
        ">
          <p style="
            margin: 0;
            font-size: 12px;
            color: #a1a1aa;
            line-height: 1.4;
          ">${sighting.observations}</p>
        </div>
      ` : ''}
      
      ${sighting.behavioralNotes ? `
        <div style="
          margin-top: 8px;
          padding: 6px 8px;
          background: #27272a;
          border-radius: 4px;
        ">
          <p style="
            margin: 0;
            font-size: 11px;
            color: #d4d4d8;
            font-style: italic;
          ">${sighting.behavioralNotes}</p>
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * SightingMarkers Component
 * 
 * Manages Google Maps markers for wildlife sightings.
 * Each marker displays a species-specific emoji and shows
 * detailed information in a popup when clicked.
 */
export function SightingMarkers({
  map,
  sightings,
  onMarkerClick,
  selectedSightingId
}: SightingMarkersProps) {
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  // Create or update markers when sightings change
  useEffect(() => {
    if (!map) return;

    // Create info window if it doesn't exist
    if (!infoWindowRef.current) {
      infoWindowRef.current = new google.maps.InfoWindow({
        maxWidth: 300
      });
    }

    const currentMarkers = markersRef.current;
    const sightingIds = new Set(sightings.map(s => s.id));

    // Remove markers for sightings that no longer exist
    currentMarkers.forEach((marker, id) => {
      if (!sightingIds.has(id)) {
        marker.setMap(null);
        currentMarkers.delete(id);
      }
    });

    // Add or update markers for current sightings
    sightings.forEach((sighting) => {
      let marker = currentMarkers.get(sighting.id);
      const emoji = getSpeciesEmoji(sighting.species);
      const isSelected = sighting.id === selectedSightingId;

      if (!marker) {
        // Create new marker
        marker = new google.maps.Marker({
          position: { lat: sighting.lat, lng: sighting.lng },
          map,
          title: `${sighting.species} (${sighting.count})`,
          label: {
            text: emoji,
            fontSize: isSelected ? '28px' : '24px'
          },
          animation: isSelected ? google.maps.Animation.BOUNCE : undefined,
          zIndex: isSelected ? 1000 : 1
        });

        // Add click listener
        marker.addListener('click', () => {
          if (infoWindowRef.current) {
            infoWindowRef.current.setContent(createInfoWindowContent(sighting));
            infoWindowRef.current.open(map, marker);
          }
          onMarkerClick?.(sighting);
        });

        currentMarkers.set(sighting.id, marker);
      } else {
        // Update existing marker position
        marker.setPosition({ lat: sighting.lat, lng: sighting.lng });
        marker.setTitle(`${sighting.species} (${sighting.count})`);
        marker.setLabel({
          text: emoji,
          fontSize: isSelected ? '28px' : '24px'
        });
        marker.setAnimation(isSelected ? google.maps.Animation.BOUNCE : null);
        marker.setZIndex(isSelected ? 1000 : 1);
      }
    });

    // Cleanup function
    return () => {
      // Don't remove markers on cleanup - they persist across re-renders
    };
  }, [map, sightings, selectedSightingId, onMarkerClick]);

  // Open info window for selected sighting
  useEffect(() => {
    if (!selectedSightingId || !infoWindowRef.current) return;

    const marker = markersRef.current.get(selectedSightingId);
    const sighting = sightings.find(s => s.id === selectedSightingId);

    if (marker && sighting) {
      infoWindowRef.current.setContent(createInfoWindowContent(sighting));
      infoWindowRef.current.open(map, marker);
    }
  }, [selectedSightingId, map, sightings]);

  // Cleanup all markers on unmount
  useEffect(() => {
    return () => {
      markersRef.current.forEach((marker) => {
        marker.setMap(null);
      });
      markersRef.current.clear();
      
      if (infoWindowRef.current) {
        infoWindowRef.current.close();
      }
    };
  }, []);

  // Pan to marker helper function (currently unused but available for future use)
  const panToSighting = useCallback((sightingId: string) => {
    const sighting = sightings.find(s => s.id === sightingId);
    if (sighting && map) {
      map.panTo({ lat: sighting.lat, lng: sighting.lng });
      map.setZoom(Math.max(map.getZoom() || 10, 12));
    }
  }, [map, sightings]);

  // Suppress unused variable warning - this function is available for future use
  void panToSighting;

  // Expose pan function via ref (for parent components)
  // This component doesn't render any DOM elements
  return null;
}

// Export the species emoji map for use in other components
export { SPECIES_EMOJI_MAP };

export default SightingMarkers;
