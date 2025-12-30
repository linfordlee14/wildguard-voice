/**
 * ThreatOverlay Component
 * 
 * Displays highlighted zones for high-risk predictions on the map.
 * Shows confidence scores and recommended patrol routes.
 * 
 * Requirements: 10.2 - Prediction zone map display
 */

import { useEffect, useRef, useMemo, useState } from 'react';
import type { PredictionZone } from '../../types';
import { decodeGeohash, getGeohashBounds } from '../../utils/geoService';

export interface ThreatOverlayProps {
  /** Google Maps instance */
  map: google.maps.Map;
  /** Array of prediction zones to display */
  predictionZones: PredictionZone[];
  /** Whether the overlay is visible */
  visible: boolean;
  /** Minimum risk score to display (0-1) */
  minRiskScore?: number;
  /** Whether to show info windows on click */
  showInfoWindows?: boolean;
  /** Callback when a zone is clicked */
  onZoneClick?: (zone: PredictionZone) => void;
}

// Default configuration
const DEFAULT_MIN_RISK_SCORE = 0.3;

// Risk level colors and opacity
const RISK_COLORS = {
  low: '#FEF3C7',      // yellow-100
  medium: '#FCD34D',   // yellow-400
  high: '#F59E0B',     // yellow-600
  critical: '#DC2626'  // red-600
};

const RISK_STROKE_COLORS = {
  low: '#F59E0B',      // yellow-600
  medium: '#D97706',   // yellow-700
  high: '#B45309',     // yellow-800
  critical: '#991B1B'  // red-800
};

/**
 * Determines risk level based on risk score
 */
function getRiskLevel(riskScore: number): 'low' | 'medium' | 'high' | 'critical' {
  if (riskScore >= 0.8) return 'critical';
  if (riskScore >= 0.6) return 'high';
  if (riskScore >= 0.4) return 'medium';
  return 'low';
}

/**
 * Gets polygon style based on risk level
 */
function getPolygonStyle(riskLevel: 'low' | 'medium' | 'high' | 'critical') {
  return {
    fillColor: RISK_COLORS[riskLevel],
    fillOpacity: 0.4,
    strokeColor: RISK_STROKE_COLORS[riskLevel],
    strokeOpacity: 0.8,
    strokeWeight: 2
  };
}

/**
 * Creates info window content for a prediction zone
 */
function createInfoWindowContent(zone: PredictionZone): string {
  const riskLevel = getRiskLevel(zone.riskScore);
  const riskPercentage = Math.round(zone.riskScore * 100);
  const confidencePercentage = Math.round(zone.confidence * 100);
  
  return `
    <div class="p-3 max-w-sm">
      <div class="flex items-center gap-2 mb-2">
        <div class="w-3 h-3 rounded-full" style="background-color: ${RISK_COLORS[riskLevel]}"></div>
        <h3 class="font-semibold text-gray-900 capitalize">${riskLevel} Risk Zone</h3>
      </div>
      
      <div class="space-y-2 text-sm">
        <div class="flex justify-between">
          <span class="text-gray-600">Risk Score:</span>
          <span class="font-medium">${riskPercentage}%</span>
        </div>
        
        <div class="flex justify-between">
          <span class="text-gray-600">Confidence:</span>
          <span class="font-medium">${confidencePercentage}%</span>
        </div>
        
        <div class="mt-3">
          <span class="text-gray-600 block mb-1">Recommended Action:</span>
          <p class="text-gray-900 text-xs leading-relaxed">${zone.recommendedAction}</p>
        </div>
        
        <div class="mt-2 pt-2 border-t border-gray-200">
          <span class="text-xs text-gray-500">Zone: ${zone.geohash}</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * ThreatOverlay Component
 * 
 * Renders prediction zones as colored polygons on the map.
 * Higher risk zones are displayed with more prominent colors.
 */
export function ThreatOverlay({
  map,
  predictionZones,
  visible,
  minRiskScore = DEFAULT_MIN_RISK_SCORE,
  showInfoWindows = true,
  onZoneClick
}: ThreatOverlayProps) {
  const polygonsRef = useRef<google.maps.Polygon[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [selectedZone, setSelectedZone] = useState<PredictionZone | null>(null);

  // Filter zones by minimum risk score and visibility
  const visibleZones = useMemo(() => {
    if (!visible) return [];
    return predictionZones.filter(zone => zone.riskScore >= minRiskScore);
  }, [predictionZones, visible, minRiskScore]);

  // Create polygon data from prediction zones
  const polygonData = useMemo(() => {
    return visibleZones.map(zone => {
      try {
        const bounds = getGeohashBounds(zone.geohash);
        const riskLevel = getRiskLevel(zone.riskScore);
        
        // Create rectangle coordinates from geohash bounds
        const paths = [
          { lat: bounds.north, lng: bounds.west },
          { lat: bounds.north, lng: bounds.east },
          { lat: bounds.south, lng: bounds.east },
          { lat: bounds.south, lng: bounds.west }
        ];

        return {
          zone,
          paths,
          style: getPolygonStyle(riskLevel)
        };
      } catch (error) {
        console.warn(`Invalid geohash in prediction zone: ${zone.geohash}`, error);
        return null;
      }
    }).filter(Boolean) as Array<{
      zone: PredictionZone;
      paths: google.maps.LatLngLiteral[];
      style: any;
    }>;
  }, [visibleZones]);

  // Create info window instance
  useEffect(() => {
    if (!showInfoWindows) return;

    infoWindowRef.current = new google.maps.InfoWindow({
      maxWidth: 300
    });

    return () => {
      if (infoWindowRef.current) {
        infoWindowRef.current.close();
        infoWindowRef.current = null;
      }
    };
  }, [showInfoWindows]);

  // Create and manage polygons
  useEffect(() => {
    if (!map) return;

    // Clear existing polygons
    polygonsRef.current.forEach(polygon => {
      polygon.setMap(null);
    });
    polygonsRef.current = [];

    // Create new polygons
    polygonData.forEach(({ zone, paths, style }) => {
      const polygon = new google.maps.Polygon({
        paths,
        ...style,
        map,
        clickable: true
      });

      // Add click listener
      polygon.addListener('click', (event: google.maps.MapMouseEvent) => {
        // Handle zone click callback
        if (onZoneClick) {
          onZoneClick(zone);
        }

        // Show info window if enabled
        if (showInfoWindows && infoWindowRef.current && event.latLng) {
          const content = createInfoWindowContent(zone);
          infoWindowRef.current.setContent(content);
          infoWindowRef.current.setPosition(event.latLng);
          infoWindowRef.current.open(map);
          setSelectedZone(zone);
        }
      });

      // Add hover effects
      polygon.addListener('mouseover', () => {
        polygon.setOptions({
          fillOpacity: 0.6,
          strokeWeight: 3
        });
      });

      polygon.addListener('mouseout', () => {
        polygon.setOptions({
          fillOpacity: style.fillOpacity,
          strokeWeight: style.strokeWeight
        });
      });

      polygonsRef.current.push(polygon);
    });

    // Cleanup on unmount
    return () => {
      polygonsRef.current.forEach(polygon => {
        polygon.setMap(null);
      });
      polygonsRef.current = [];
    };
  }, [map, polygonData, onZoneClick, showInfoWindows]);

  // Update visibility
  useEffect(() => {
    polygonsRef.current.forEach(polygon => {
      polygon.setMap(visible ? map : null);
    });
  }, [visible, map]);

  // Close info window when zones change
  useEffect(() => {
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
      setSelectedZone(null);
    }
  }, [predictionZones]);

  // This component doesn't render any DOM elements
  return null;
}

/**
 * Hook to get risk zone statistics
 */
export function useRiskZoneStats(zones: PredictionZone[]) {
  return useMemo(() => {
    const stats = {
      total: zones.length,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      averageRisk: 0,
      averageConfidence: 0
    };

    if (zones.length === 0) return stats;

    let totalRisk = 0;
    let totalConfidence = 0;

    zones.forEach(zone => {
      const level = getRiskLevel(zone.riskScore);
      stats[level]++;
      totalRisk += zone.riskScore;
      totalConfidence += zone.confidence;
    });

    stats.averageRisk = totalRisk / zones.length;
    stats.averageConfidence = totalConfidence / zones.length;

    return stats;
  }, [zones]);
}

/**
 * Component for displaying risk zone legend
 */
export function ThreatOverlayLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-lg ${className}`}>
      <h4 className="font-semibold text-gray-900 text-sm mb-2">Risk Zones</h4>
      <div className="space-y-1">
        {Object.entries(RISK_COLORS).map(([level, color]) => (
          <div key={level} className="flex items-center gap-2 text-xs">
            <div 
              className="w-3 h-3 rounded border"
              style={{ 
                backgroundColor: color,
                borderColor: RISK_STROKE_COLORS[level as keyof typeof RISK_STROKE_COLORS]
              }}
            />
            <span className="capitalize text-gray-700">{level}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ThreatOverlay;