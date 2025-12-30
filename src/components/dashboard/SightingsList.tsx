import { useState, useEffect } from 'react';
import { Clock, MapPin, Eye, User } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { getSpeciesEmoji } from './SightingMarkers';
import type { Sighting } from '../../types';

export interface SightingsListProps {
  /**
   * Maximum number of sightings to display
   * @default 50
   */
  limit?: number;
  
  /**
   * Callback when a sighting is clicked to pan map to location
   */
  onSightingClick?: (sighting: Sighting) => void;
  
  /**
   * Additional CSS classes
   */
  className?: string;
}

/**
 * Formats a timestamp to a human-readable relative time string
 */
function formatRelativeTime(timestamp: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - timestamp.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffMinutes < 1) {
    return 'Just now';
  } else if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return timestamp.toLocaleDateString();
  }
}

/**
 * Formats coordinates to a readable string
 */
function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lng).toFixed(4)}°${lngDir}`;
}

/**
 * Gets the appropriate color class for threat level
 */
function getThreatLevelColor(threatLevel: Sighting['threatLevel']): string {
  switch (threatLevel) {
    case 'high':
      return 'threat-high';
    case 'medium':
      return 'threat-medium';
    case 'low':
    default:
      return 'threat-low';
  }
}

/**
 * SightingsList component displays recent wildlife sightings with real-time updates.
 * Implements requirements 8.1, 8.2, 8.3, 8.4 for displaying sighting information
 * and enabling map navigation.
 */
export function SightingsList({ 
  limit = 50, 
  onSightingClick, 
  className = '' 
}: SightingsListProps) {
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const loadSightings = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Get initial recent sightings
        const initialSightings = await dataService.getRecentSightings(limit);
        setSightings(initialSightings);
        
        // Set up real-time subscription for sightings
        // Since we don't have a direct subscription for recent sightings,
        // we'll use a global bounds subscription and filter client-side
        const globalBounds = {
          north: 90,
          south: -90,
          east: 180,
          west: -180
        };
        
        unsubscribe = dataService.subscribeSightings(globalBounds, async (updatedSightings) => {
          // Sort by timestamp descending and limit
          const sortedSightings = updatedSightings
            .sort((a, b) => {
              const aTime = a.timestamp instanceof Date ? a.timestamp : new Date(a.timestamp);
              const bTime = b.timestamp instanceof Date ? b.timestamp : new Date(b.timestamp);
              return bTime.getTime() - aTime.getTime();
            })
            .slice(0, limit);
          
          setSightings(sortedSightings);
        });
        
      } catch (err) {
        console.error('Failed to load sightings:', err);
        setError('Failed to load sightings. Please check your connection.');
        // Don't show error for empty database - just show empty state
        setSightings([]);
      } finally {
        setLoading(false);
      }
    };

    loadSightings();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [limit]);

  const handleSightingClick = (sighting: Sighting) => {
    if (onSightingClick) {
      onSightingClick(sighting);
    }
  };

  const handleSightingKeyDown = (event: React.KeyboardEvent, sighting: Sighting) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleSightingClick(sighting);
    }
  };

  if (loading) {
    return (
      <div className={`p-4 ${className}`}>
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-700 rounded w-1/3"></div>
          {[...Array(3)].map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 bg-gray-700 rounded w-3/4"></div>
              <div className="h-3 bg-gray-700 rounded w-1/2"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`p-4 ${className}`}>
        <div className="text-red-400 text-sm">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className={`p-4 ${className}`}>
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <Eye className="w-5 h-5" aria-hidden="true" />
        Recent Sightings
      </h3>
      
      {sightings.length === 0 ? (
        <div 
          className="text-gray-400 text-sm text-center py-8"
          role="status"
          aria-label="No sightings available"
        >
          <div className="space-y-3">
            <div>No sightings recorded yet</div>
            <button
              onClick={async () => {
                try {
                  const { initializeSampleData } = await import('../../services/testData');
                  await initializeSampleData();
                  // Refresh the data
                  const refreshedSightings = await dataService.getRecentSightings(limit);
                  setSightings(refreshedSightings);
                } catch (err) {
                  console.error('Failed to add sample data:', err);
                }
              }}
              className="px-3 py-1 min-w-[44px] min-h-[44px] touch-target bg-emerald-600 text-white text-xs rounded hover:bg-emerald-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-gray-900"
              aria-label="Add sample wildlife sighting data"
            >
              Add Sample Data
            </button>
          </div>
        </div>
      ) : (
        <div 
          className="space-y-3 max-h-96 overflow-y-auto"
          role="region"
          aria-label={`List of ${sightings.length} recent wildlife sightings`}
        >
          {sightings.map((sighting) => (
            <div
              key={sighting.id}
              onClick={() => handleSightingClick(sighting)}
              onKeyDown={(e) => handleSightingKeyDown(e, sighting)}
              className="bg-gray-800 rounded-lg p-3 min-h-[44px] touch-target cursor-pointer hover:bg-gray-700 transition-colors border border-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-gray-900"
              role="button"
              tabIndex={0}
              aria-label={`View ${sighting.species} sighting with ${sighting.count} individuals on map`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg" aria-hidden="true">
                    {getSpeciesEmoji(sighting.species)}
                  </span>
                  <span className="text-contrast-high font-medium">
                    {sighting.species}
                  </span>
                  <span className="text-contrast-medium text-sm">
                    ({sighting.count} {sighting.count === 1 ? 'individual' : 'individuals'})
                  </span>
                </div>
                <div 
                  className={`text-xs px-2 py-1 rounded ${getThreatLevelColor(sighting.threatLevel)}`}
                  aria-label={`Threat level: ${sighting.threatLevel}`}
                >
                  {sighting.threatLevel.toUpperCase()}
                </div>
              </div>

              {/* Time and location */}
              <div className="flex items-center gap-4 text-sm text-contrast-medium mb-2">
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>{formatRelativeTime(sighting.timestamp)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span>{formatCoordinates(sighting.lat, sighting.lng)}</span>
                </div>
              </div>

              {/* Ranger and observations */}
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-contrast-low">
                  <User className="w-3 h-3" aria-hidden="true" />
                  <span>Reported by {sighting.rangerId}</span>
                </div>
                
                {sighting.observations && (
                  <div 
                    className="text-sm text-contrast-medium bg-gray-900 rounded p-2 mt-2"
                    role="note"
                    aria-label="Observation notes"
                  >
                    {sighting.observations}
                  </div>
                )}
                
                {/* Additional details */}
                {(sighting.hasCalves || sighting.behavioralNotes) && (
                  <div className="text-xs text-contrast-medium mt-1 space-y-1" role="list" aria-label="Additional details">
                    {sighting.hasCalves && (
                      <div role="listitem">• Calves present</div>
                    )}
                    {sighting.behavioralNotes && (
                      <div role="listitem">• {sighting.behavioralNotes}</div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default SightingsList;