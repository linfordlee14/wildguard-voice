/**
 * DashboardPanel Component
 * 
 * Main dashboard container that composes MapView, SightingsList, ThreatAlerts,
 * and analytics components. Manages dashboard state and data subscriptions.
 * 
 * Requirements: 6.1, 8.1, 9.1 - Dashboard map display, sightings list, threat alerts
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { BarChart3, Eye, AlertTriangle, TrendingUp } from 'lucide-react';
import { MapView } from './MapView';
import { SightingsList } from './SightingsList';
import { ThreatAlerts } from './ThreatAlerts';
import { SightingMarkers } from './SightingMarkers';
import { HeatmapLayer } from './HeatmapLayer';
import { ThreatOverlay, ThreatOverlayLegend, useRiskZoneStats } from './ThreatOverlay';
import { dataService } from '../../services/dataService';
import { patternAnalyzer } from '../../services/patternAnalyzer';
import type { Sighting, Threat, MapBounds, PredictionZone } from '../../types';

export interface DashboardPanelProps {
  /** Google Maps API key */
  apiKey: string;
  /** Additional CSS classes */
  className?: string;
  /** Initial map center (defaults to Kruger National Park) */
  initialCenter?: { lat: number; lng: number };
  /** Initial map zoom level */
  initialZoom?: number;
}

/**
 * Analytics data interface
 */
interface AnalyticsData {
  totalSightings: number;
  totalThreats: number;
  speciesCounts: Record<string, number>;
  recentActivity: {
    sightingsToday: number;
    threatsToday: number;
    sightingsThisWeek: number;
    threatsThisWeek: number;
  };
}

/**
 * Simple analytics panel component
 */
function AnalyticsPanel({ 
  analytics, 
  riskZones, 
  className = '' 
}: { 
  analytics: AnalyticsData; 
  riskZones: PredictionZone[];
  className?: string;
}) {
  const riskStats = useRiskZoneStats(riskZones);
  
  // Get top species
  const topSpecies = useMemo(() => {
    return Object.entries(analytics.speciesCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);
  }, [analytics.speciesCounts]);

  return (
    <div className={`p-4 space-y-4 ${className}`} role="region" aria-labelledby="analytics-heading">
      <h3 id="analytics-heading" className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <BarChart3 className="w-5 h-5" aria-hidden="true" />
        Analytics
      </h3>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3" role="group" aria-labelledby="summary-stats">
        <h4 id="summary-stats" className="sr-only">Summary Statistics</h4>
        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
          <div className="flex items-center gap-2 mb-1">
            <Eye className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <span className="text-sm text-contrast-medium">Total Sightings</span>
          </div>
          <div className="text-xl font-bold text-contrast-high" aria-label={`${analytics.totalSightings} total sightings`}>
            {analytics.totalSightings}
          </div>
          <div className="text-xs text-contrast-low">
            {analytics.recentActivity.sightingsToday} today
          </div>
        </div>

        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
          <div className="flex items-center gap-2 mb-1">
            <AlertTriangle className="w-4 h-4 text-red-400" aria-hidden="true" />
            <span className="text-sm text-contrast-medium">Active Threats</span>
          </div>
          <div className="text-xl font-bold text-contrast-high" aria-label={`${analytics.totalThreats} active threats`}>
            {analytics.totalThreats}
          </div>
          <div className="text-xs text-contrast-low">
            {analytics.recentActivity.threatsToday} today
          </div>
        </div>
      </div>

      {/* Risk Zones Summary */}
      {riskZones.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700" role="group" aria-labelledby="risk-zones-summary">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-yellow-400" aria-hidden="true" />
            <span id="risk-zones-summary" className="text-sm text-contrast-medium">Risk Zones</span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-xs" role="list" aria-label="Risk zone counts by severity">
            <div className="text-center" role="listitem">
              <div className="text-red-400 font-bold" aria-label={`${riskStats.critical} critical risk zones`}>
                {riskStats.critical}
              </div>
              <div className="text-contrast-low">Critical</div>
            </div>
            <div className="text-center" role="listitem">
              <div className="text-orange-400 font-bold" aria-label={`${riskStats.high} high risk zones`}>
                {riskStats.high}
              </div>
              <div className="text-contrast-low">High</div>
            </div>
            <div className="text-center" role="listitem">
              <div className="text-yellow-400 font-bold" aria-label={`${riskStats.medium} medium risk zones`}>
                {riskStats.medium}
              </div>
              <div className="text-contrast-low">Medium</div>
            </div>
            <div className="text-center" role="listitem">
              <div className="text-green-400 font-bold" aria-label={`${riskStats.low} low risk zones`}>
                {riskStats.low}
              </div>
              <div className="text-contrast-low">Low</div>
            </div>
          </div>
        </div>
      )}

      {/* Top Species */}
      {topSpecies.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-3 border border-gray-700" role="group" aria-labelledby="top-species">
          <div id="top-species" className="text-sm text-gray-400 mb-2">Most Sighted Species</div>
          <div className="space-y-1" role="list" aria-label="Top 5 most sighted species">
            {topSpecies.map(([species, count]) => (
              <div key={species} className="flex justify-between items-center text-xs" role="listitem">
                <span className="text-contrast-medium truncate">{species}</span>
                <span className="text-contrast-high font-medium" aria-label={`${count} sightings`}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="bg-gray-800 rounded-lg p-3 border border-gray-700" role="group" aria-labelledby="recent-activity">
        <div id="recent-activity" className="text-sm text-contrast-medium mb-2">Recent Activity</div>
        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-contrast-medium">This Week</span>
            <span className="text-contrast-high">
              {analytics.recentActivity.sightingsThisWeek} sightings, {analytics.recentActivity.threatsThisWeek} threats
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * DashboardPanel Component
 * 
 * Main dashboard container that manages all dashboard components and their state.
 * Handles real-time data subscriptions and coordinates between map and list views.
 */
export function DashboardPanel({
  apiKey,
  className = '',
  initialCenter,
  initialZoom
}: DashboardPanelProps) {
  // State management
  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);
  const [currentBounds, setCurrentBounds] = useState<MapBounds | null>(null);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [riskZones, setRiskZones] = useState<PredictionZone[]>([]);
  const [newSightingIds, setNewSightingIds] = useState<Set<string>>(new Set());
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    totalSightings: 0,
    totalThreats: 0,
    speciesCounts: {},
    recentActivity: {
      sightingsToday: 0,
      threatsToday: 0,
      sightingsThisWeek: 0,
      threatsThisWeek: 0
    }
  });
  
  // UI state
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showRiskZones, setShowRiskZones] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Handle map bounds changes for efficient data loading
  const handleBoundsChange = useCallback((bounds: MapBounds) => {
    setCurrentBounds(bounds);
  }, []);

  // Handle map ready
  const handleMapReady = useCallback((map: google.maps.Map) => {
    setMapInstance(map);
  }, []);

  // Handle sighting click - pan map to location
  const handleSightingClick = useCallback((sighting: Sighting) => {
    if (mapInstance) {
      mapInstance.panTo({ lat: sighting.lat, lng: sighting.lng });
      mapInstance.setZoom(15); // Zoom in to show detail
    }
  }, [mapInstance]);

  // Handle threat click - pan map to location and highlight area
  const handleThreatClick = useCallback((threat: Threat) => {
    if (mapInstance) {
      mapInstance.panTo({ lat: threat.lat, lng: threat.lng });
      mapInstance.setZoom(14); // Zoom in to show area
    }
  }, [mapInstance]);

  // Load initial data and set up subscriptions
  useEffect(() => {
    let threatsUnsubscribe: (() => void) | null = null;

    const initializeDashboard = async () => {
      try {
        setLoading(true);
        setError(null);

        // Initialize sample data if database is empty
        try {
          const { initializeSampleData } = await import('../../services/testData');
          await initializeSampleData();
        } catch (err) {
          console.warn('Failed to initialize sample data:', err);
        }

        // Load initial threats (global subscription)
        let initialThreats: Threat[] = [];
        try {
          initialThreats = await dataService.getActiveThreats();
        } catch (err) {
          console.warn('Failed to load threats:', err);
          initialThreats = [];
        }

        // Set up real-time threat subscription
        try {
          threatsUnsubscribe = dataService.subscribeThreats((updatedThreats) => {
            // Update analytics when threats change
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

            const threatsToday = updatedThreats.filter(t => {
              const threatDate = t.timestamp instanceof Date ? t.timestamp : new Date(t.timestamp);
              return threatDate >= today;
            }).length;
            
            const threatsThisWeek = updatedThreats.filter(t => {
              const threatDate = t.timestamp instanceof Date ? t.timestamp : new Date(t.timestamp);
              return threatDate >= weekAgo;
            }).length;

            setAnalytics(prev => ({
              ...prev,
              totalThreats: updatedThreats.length,
              recentActivity: {
                ...prev.recentActivity,
                threatsToday,
                threatsThisWeek
              }
            }));

            // Regenerate risk zones when threats change significantly
            if (updatedThreats.length >= 2) {
              dataService.getRecentSightings(100).then(recentSightings => {
                if (recentSightings.length >= 10) {
                  patternAnalyzer.analyzePatterns(recentSightings, updatedThreats)
                    .then(zones => setRiskZones(zones))
                    .catch(err => console.warn('Risk zone analysis failed:', err));
                }
              }).catch(err => console.warn('Failed to get recent sightings for risk analysis:', err));
            }
          });
        } catch (err) {
          console.warn('Failed to subscribe to threats:', err);
        }

        // Load analytics data with fallbacks
        let speciesCounts: Record<string, number> = {};
        let recentSightings: Sighting[] = [];
        
        try {
          speciesCounts = await dataService.getSightingsBySpecies(30);
          recentSightings = await dataService.getRecentSightings(100);
        } catch (err) {
          console.warn('Failed to load sightings data:', err);
          // Use fallback data
          const { getFallbackAnalytics } = await import('../../services/testData');
          const fallback = getFallbackAnalytics();
          speciesCounts = fallback.speciesCounts;
          setAnalytics(fallback);
          setLoading(false);
          return;
        }
        
        // Calculate analytics
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

        const sightingsToday = recentSightings.filter(s => s.timestamp >= today).length;
        const sightingsThisWeek = recentSightings.filter(s => s.timestamp >= weekAgo).length;
        const threatsToday = initialThreats.filter(t => t.timestamp >= today).length;
        const threatsThisWeek = initialThreats.filter(t => t.timestamp >= weekAgo).length;

        setAnalytics({
          totalSightings: recentSightings.length,
          totalThreats: initialThreats.length,
          speciesCounts,
          recentActivity: {
            sightingsToday,
            threatsToday,
            sightingsThisWeek,
            threatsThisWeek
          }
        });

        // Generate risk zones if we have sufficient data
        if (recentSightings.length >= 10 && initialThreats.length >= 2) {
          try {
            const zones = await patternAnalyzer.analyzePatterns(recentSightings, initialThreats);
            setRiskZones(zones);
          } catch (err) {
            console.warn('Risk zone analysis failed:', err);
            // Continue without risk zones
          }
        }

      } catch (err) {
        console.error('Failed to initialize dashboard:', err);
        // Try to use fallback data instead of showing error
        try {
          const { getFallbackAnalytics } = await import('../../services/testData');
          setAnalytics(getFallbackAnalytics());
          console.log('Using fallback analytics data');
        } catch (fallbackErr) {
          setError('Failed to load dashboard data. Please check your internet connection and try again.');
        }
      } finally {
        setLoading(false);
      }
    };

    initializeDashboard();

    // Cleanup subscriptions
    return () => {
      if (threatsUnsubscribe) threatsUnsubscribe();
    };
  }, []);

  // Set up sightings subscription when bounds change
  useEffect(() => {
    if (!currentBounds) return;

    let unsubscribe: (() => void) | null = null;

    const subscribeSightings = async () => {
      try {
        // Get initial sightings in bounds
        const initialSightings = await dataService.getSightingsInBounds(currentBounds);
        setSightings(initialSightings);

        // Set up real-time subscription
        unsubscribe = dataService.subscribeSightings(currentBounds, (updatedSightings) => {
          // Track new sightings for visual feedback
          setSightings(prevSightings => {
            const prevIds = new Set(prevSightings.map(s => s.id));
            const newIds = updatedSightings
              .filter(s => !prevIds.has(s.id))
              .map(s => s.id);
            
            if (newIds.length > 0) {
              setNewSightingIds(new Set(newIds));
              // Clear new sighting indicators after 5 seconds
              setTimeout(() => {
                setNewSightingIds(prev => {
                  const updated = new Set(prev);
                  newIds.forEach(id => updated.delete(id));
                  return updated;
                });
              }, 5000);
            }
            
            return updatedSightings;
          });
          
          // Update analytics when sightings change
          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

          const sightingsToday = updatedSightings.filter(s => {
            const sightingDate = s.timestamp instanceof Date ? s.timestamp : new Date(s.timestamp);
            return sightingDate >= today;
          }).length;
          
          const sightingsThisWeek = updatedSightings.filter(s => {
            const sightingDate = s.timestamp instanceof Date ? s.timestamp : new Date(s.timestamp);
            return sightingDate >= weekAgo;
          }).length;

          // Update species counts from current sightings
          const speciesCounts: Record<string, number> = {};
          updatedSightings.forEach(sighting => {
            speciesCounts[sighting.species] = (speciesCounts[sighting.species] || 0) + sighting.count;
          });

          setAnalytics(prev => ({
            ...prev,
            totalSightings: updatedSightings.length,
            speciesCounts,
            recentActivity: {
              ...prev.recentActivity,
              sightingsToday,
              sightingsThisWeek
            }
          }));
        });
      } catch (err) {
        console.error('Failed to subscribe to sightings:', err);
      }
    };

    subscribeSightings();

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [currentBounds]);

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-zinc-900 ${className}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mx-auto" />
          <p className="text-zinc-400 mt-2">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex items-center justify-center bg-zinc-900 text-red-400 ${className}`}>
        <div className="text-center p-4">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2" />
          <p className="font-medium">Dashboard Error</p>
          <p className="text-sm text-zinc-400 mt-1">{error}</p>
          <div className="mt-4 space-x-2">
            <button
              onClick={() => window.location.reload()}
              className="px-3 py-1 min-w-[44px] min-h-[44px] touch-target bg-emerald-600 text-white text-sm rounded hover:bg-emerald-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
              aria-label="Retry loading dashboard"
            >
              Retry
            </button>
            <button
              onClick={async () => {
                try {
                  const { initializeSampleData } = await import('../../services/testData');
                  await initializeSampleData();
                  window.location.reload();
                } catch (err) {
                  console.error('Failed to add sample data:', err);
                }
              }}
              className="px-3 py-1 min-w-[44px] min-h-[44px] touch-target bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
              aria-label="Add sample data and reload dashboard"
            >
              Add Sample Data
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col lg:flex-row h-full bg-zinc-900 ${className}`}>
      {/* Map Section */}
      <div className="flex-1 relative">
        <MapView
          apiKey={apiKey}
          center={initialCenter}
          zoom={initialZoom}
          onBoundsChange={handleBoundsChange}
          onMapReady={handleMapReady}
          className="h-full"
        >
          {/* Map overlays and markers */}
          {mapInstance && (
            <>
              {/* Sighting markers */}
              <SightingMarkers
                map={mapInstance}
                sightings={sightings}
                onMarkerClick={handleSightingClick}
                selectedSightingId={newSightingIds.size > 0 ? Array.from(newSightingIds)[0] : undefined}
              />

              {/* Heatmap layer */}
              <HeatmapLayer
                map={mapInstance}
                sightings={sightings}
                visible={showHeatmap}
              />

              {/* Risk zone overlay */}
              <ThreatOverlay
                map={mapInstance}
                predictionZones={riskZones}
                visible={showRiskZones}
                onZoneClick={(zone) => {
                  console.log('Risk zone clicked:', zone);
                }}
              />
            </>
          )}
        </MapView>

        {/* Map controls */}
        <div className="absolute top-4 right-4 space-y-2" role="group" aria-label="Map display controls">
          <button
            onClick={() => setShowHeatmap(!showHeatmap)}
            className={`px-3 py-2 min-w-[44px] min-h-[44px] touch-target rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-transparent ${
              showHeatmap
                ? 'bg-emerald-600 text-white'
                : 'bg-white/90 text-gray-900 hover:bg-white'
            }`}
            aria-label={`${showHeatmap ? 'Hide' : 'Show'} wildlife activity heatmap`}
            aria-pressed={showHeatmap}
          >
            Heatmap
          </button>
          
          {riskZones.length > 0 && (
            <button
              onClick={() => setShowRiskZones(!showRiskZones)}
              className={`px-3 py-2 min-w-[44px] min-h-[44px] touch-target rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:ring-offset-2 focus:ring-offset-transparent ${
                showRiskZones
                  ? 'bg-yellow-600 text-white'
                  : 'bg-white/90 text-gray-900 hover:bg-white'
              }`}
              aria-label={`${showRiskZones ? 'Hide' : 'Show'} risk zone predictions`}
              aria-pressed={showRiskZones}
            >
              Risk Zones
            </button>
          )}
        </div>

        {/* Map legend */}
        {showRiskZones && riskZones.length > 0 && (
          <ThreatOverlayLegend className="absolute bottom-4 right-4" />
        )}
      </div>

      {/* Sidebar with lists and analytics */}
      <div className="w-full lg:w-96 bg-zinc-800 border-l border-zinc-700 flex flex-col">
        {/* Analytics Panel */}
        <div className="border-b border-zinc-700">
          <AnalyticsPanel 
            analytics={analytics} 
            riskZones={riskZones}
          />
        </div>

        {/* Threat Alerts */}
        <div className="border-b border-zinc-700 max-h-64 overflow-hidden">
          <ThreatAlerts 
            onThreatClick={handleThreatClick}
          />
        </div>

        {/* Sightings List */}
        <div className="flex-1 overflow-hidden">
          <SightingsList 
            onSightingClick={handleSightingClick}
            limit={50}
          />
        </div>
      </div>
    </div>
  );
}

export default DashboardPanel;