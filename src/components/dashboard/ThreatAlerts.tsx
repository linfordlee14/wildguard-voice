import { useState, useEffect } from 'react';
import { AlertTriangle, Clock, MapPin, Shield, Target, Car, Volume2, HelpCircle } from 'lucide-react';
import { dataService } from '../../services/dataService';
import type { Threat } from '../../types';

export interface ThreatAlertsProps {
  /**
   * Callback when a threat alert is clicked to pan map to location
   */
  onThreatClick?: (threat: Threat) => void;
  
  /**
   * Additional CSS classes
   */
  className?: string;
}

/**
 * Gets the appropriate icon for a threat type
 */
function getThreatIcon(type: Threat['type']) {
  switch (type) {
    case 'snare_trap':
      return Target;
    case 'poaching_evidence':
      return Shield;
    case 'vehicle_tracks':
      return Car;
    case 'gunshots':
      return Volume2;
    case 'other':
    default:
      return HelpCircle;
  }
}

/**
 * Gets the display name for a threat type
 */
function getThreatTypeName(type: Threat['type']): string {
  switch (type) {
    case 'snare_trap':
      return 'Snare Trap';
    case 'poaching_evidence':
      return 'Poaching Evidence';
    case 'vehicle_tracks':
      return 'Vehicle Tracks';
    case 'gunshots':
      return 'Gunshots';
    case 'other':
    default:
      return 'Other Threat';
  }
}

/**
 * Gets the recommended action for a threat type
 */
function getRecommendedAction(threat: Threat): string {
  switch (threat.type) {
    case 'snare_trap':
      return 'Deploy ranger patrol immediately. Remove traps and investigate area.';
    case 'poaching_evidence':
      return 'Alert anti-poaching unit. Secure evidence and track perpetrators.';
    case 'vehicle_tracks':
      return 'Investigate vehicle access points. Increase patrol frequency.';
    case 'gunshots':
      return 'Emergency response required. Contact law enforcement immediately.';
    case 'other':
    default:
      return 'Assess threat level and deploy appropriate response team.';
  }
}

/**
 * Gets the appropriate color classes for threat status
 */
function getThreatStatusColor(status: Threat['status']): string {
  switch (status) {
    case 'reported':
      return 'status-error border-red-500';
    case 'investigating':
      return 'status-warning border-yellow-500';
    case 'resolved':
      return 'status-success border-green-500';
    default:
      return 'bg-gray-900 border-gray-500 text-contrast-high';
  }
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
 * Determines if a threat is "new" (reported within the last hour)
 */
function isNewThreat(timestamp: Date): boolean {
  const now = new Date();
  const diffMs = now.getTime() - timestamp.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  return diffHours < 1;
}

/**
 * ThreatAlerts component displays active conservation threats with real-time updates.
 * Implements requirements 9.1, 9.2, 9.3, 9.4 for displaying threat information
 * and enabling map navigation.
 */
export function ThreatAlerts({ 
  onThreatClick, 
  className = '' 
}: ThreatAlertsProps) {
  const [threats, setThreats] = useState<Threat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const loadThreats = async () => {
      try {
        setLoading(true);
        setError(null);
        
        // Get initial active threats
        const initialThreats = await dataService.getActiveThreats();
        setThreats(initialThreats);
        
        // Set up real-time subscription for threat updates
        unsubscribe = dataService.subscribeThreats((updatedThreats) => {
          setThreats(updatedThreats);
        });
        
      } catch (err) {
        console.error('Failed to load threats:', err);
        setError('Failed to load threat alerts. Please check your connection.');
        // Don't show error for empty database - just show empty state
        setThreats([]);
      } finally {
        setLoading(false);
      }
    };

    loadThreats();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const handleThreatClick = (threat: Threat) => {
    if (onThreatClick) {
      onThreatClick(threat);
    }
  };

  const handleThreatKeyDown = (event: React.KeyboardEvent, threat: Threat) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleThreatClick(threat);
    }
  };

  // Filter to only show "reported" threats as per requirement 9.1
  const reportedThreats = threats.filter(threat => threat.status === 'reported');

  if (loading) {
    return (
      <div className={`p-4 ${className}`}>
        <div className="animate-pulse space-y-4">
          <div className="h-4 bg-gray-700 rounded w-1/3"></div>
          {[...Array(2)].map((_, i) => (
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
        <AlertTriangle className="w-5 h-5 text-red-400" aria-hidden="true" />
        Active Threat Alerts
        {reportedThreats.length > 0 && (
          <span 
            className="bg-red-600 text-white text-xs px-2 py-1 rounded-full"
            aria-label={`${reportedThreats.length} active threats`}
          >
            {reportedThreats.length}
          </span>
        )}
      </h3>
      
      {reportedThreats.length === 0 ? (
        <div 
          className="text-gray-400 text-sm text-center py-8"
          role="status"
          aria-label="No active threats"
        >
          <Shield className="w-8 h-8 mx-auto mb-2 text-green-400" aria-hidden="true" />
          <div className="space-y-3">
            <div>No active threats reported</div>
            <button
              onClick={async () => {
                try {
                  const { initializeSampleData } = await import('../../services/testData');
                  await initializeSampleData();
                  // The real-time subscription will automatically update the threats
                } catch (err) {
                  console.error('Failed to add sample data:', err);
                }
              }}
              className="px-3 py-1 min-w-[44px] min-h-[44px] touch-target bg-emerald-600 text-white text-xs rounded hover:bg-emerald-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-gray-900"
              aria-label="Add sample threat data"
            >
              Add Sample Data
            </button>
          </div>
        </div>
      ) : (
        <div 
          className="space-y-3 max-h-96 overflow-y-auto"
          role="region"
          aria-label={`List of ${reportedThreats.length} active threat alerts`}
        >
          {reportedThreats.map((threat) => {
            const ThreatIcon = getThreatIcon(threat.type);
            const isNew = isNewThreat(threat.timestamp);
            
            return (
              <div
                key={threat.id}
                onClick={() => handleThreatClick(threat)}
                onKeyDown={(e) => handleThreatKeyDown(e, threat)}
                className={`rounded-lg p-4 min-h-[44px] touch-target cursor-pointer hover:opacity-80 transition-all border-2 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 focus:ring-offset-gray-900 ${getThreatStatusColor(threat.status)} ${
                  isNew ? 'ring-2 ring-red-400 animate-pulse' : ''
                }`}
                role="button"
                tabIndex={0}
                aria-label={`View ${getThreatTypeName(threat.type)} threat at ${formatCoordinates(threat.lat, threat.lng)} on map`}
              >
                {/* Header with threat type and new indicator */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ThreatIcon className="w-5 h-5" aria-hidden="true" />
                    <span className="font-semibold">
                      {getThreatTypeName(threat.type)}
                    </span>
                    {threat.count > 1 && (
                      <span className="text-sm opacity-75">
                        ({threat.count} instances)
                      </span>
                    )}
                  </div>
                  {isNew && (
                    <span 
                      className="bg-red-500 text-white text-xs px-2 py-1 rounded-full font-medium"
                      aria-label="New threat alert"
                    >
                      NEW
                    </span>
                  )}
                </div>

                {/* Time and location */}
                <div className="flex items-center gap-4 text-sm opacity-75 mb-3">
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                    <span>{formatRelativeTime(threat.timestamp)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                    <span>{formatCoordinates(threat.lat, threat.lng)}</span>
                  </div>
                </div>

                {/* Description if available */}
                {threat.description && (
                  <div 
                    className="text-sm opacity-90 mb-3 bg-black bg-opacity-20 rounded p-2"
                    role="note"
                    aria-label="Threat description"
                  >
                    {threat.description}
                  </div>
                )}

                {/* Recommended action */}
                <div className="text-sm">
                  <div className="font-medium mb-1">Recommended Action:</div>
                  <div className="opacity-90">
                    {getRecommendedAction(threat)}
                  </div>
                </div>

                {/* Ranger info */}
                <div className="text-xs opacity-60 mt-2">
                  Reported by {threat.rangerId}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ThreatAlerts;