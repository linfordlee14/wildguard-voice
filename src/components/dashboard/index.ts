/**
 * Dashboard Components
 * 
 * Export all dashboard-related components for the WildGuard Voice application.
 */

export { MapView } from './MapView';
export type { MapViewProps } from './MapView';

export { SightingMarkers, getSpeciesEmoji, SPECIES_EMOJI_MAP } from './SightingMarkers';
export type { SightingMarkersProps } from './SightingMarkers';

export { 
  HeatmapLayer, 
  calculateTimeWeight, 
  sightingsToHeatmapPoints,
  HEATMAP_GRADIENT 
} from './HeatmapLayer';
export type { HeatmapLayerProps } from './HeatmapLayer';

export { SightingsList } from './SightingsList';
export type { SightingsListProps } from './SightingsList';

export { ThreatAlerts } from './ThreatAlerts';
export type { ThreatAlertsProps } from './ThreatAlerts';

export { 
  ThreatOverlay, 
  ThreatOverlayLegend,
  useRiskZoneStats 
} from './ThreatOverlay';
export type { ThreatOverlayProps } from './ThreatOverlay';

export { DashboardPanel } from './DashboardPanel';
export type { DashboardPanelProps } from './DashboardPanel';
