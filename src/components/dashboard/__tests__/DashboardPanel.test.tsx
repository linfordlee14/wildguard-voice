/**
 * DashboardPanel Component Tests
 * 
 * Basic tests to verify the DashboardPanel component renders correctly
 * and manages its state properly.
 */

import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { DashboardPanel } from '../DashboardPanel';

// Mock the services
vi.mock('../../services/dataService', () => ({
  dataService: {
    getActiveThreats: vi.fn().mockResolvedValue([]),
    subscribeThreats: vi.fn().mockReturnValue(() => {}),
    getRecentSightings: vi.fn().mockResolvedValue([]),
    getSightingsBySpecies: vi.fn().mockResolvedValue({}),
    getSightingsInBounds: vi.fn().mockResolvedValue([]),
    subscribeSightings: vi.fn().mockReturnValue(() => {})
  }
}));

vi.mock('../../services/patternAnalyzer', () => ({
  patternAnalyzer: {
    analyzePatterns: vi.fn().mockResolvedValue([])
  }
}));

// Mock Firebase
vi.mock('../../services/firebase', () => ({
  getDb: vi.fn().mockReturnValue({}),
  COLLECTIONS: {
    SIGHTINGS: 'sightings',
    THREATS: 'threats'
  }
}));
vi.mock('../../services/testData', () => ({
  initializeSampleData: vi.fn().mockResolvedValue(undefined),
  getFallbackAnalytics: vi.fn().mockReturnValue({
    totalSightings: 0,
    totalThreats: 0,
    speciesCounts: {},
    recentActivity: {
      sightingsToday: 0,
      threatsToday: 0,
      sightingsThisWeek: 0,
      threatsThisWeek: 0
    }
  })
}));

// Mock Google Maps components
vi.mock('../MapView', () => ({
  MapView: ({ children, onMapReady }: any) => {
    // Simulate map ready after a short delay
    setTimeout(() => {
      if (onMapReady) {
        onMapReady({} as google.maps.Map);
      }
    }, 0);
    
    return (
      <div data-testid="map-view">
        Map View
        {children}
      </div>
    );
  }
}));

vi.mock('../SightingsList', () => ({
  SightingsList: () => <div data-testid="sightings-list">Sightings List</div>
}));

vi.mock('../ThreatAlerts', () => ({
  ThreatAlerts: () => <div data-testid="threat-alerts">Threat Alerts</div>
}));

vi.mock('../SightingMarkers', () => ({
  SightingMarkers: () => <div data-testid="sighting-markers">Sighting Markers</div>
}));

vi.mock('../HeatmapLayer', () => ({
  HeatmapLayer: () => <div data-testid="heatmap-layer">Heatmap Layer</div>
}));

vi.mock('../ThreatOverlay', () => ({
  ThreatOverlay: () => <div data-testid="threat-overlay">Threat Overlay</div>,
  ThreatOverlayLegend: () => <div data-testid="threat-overlay-legend">Legend</div>,
  useRiskZoneStats: () => ({
    total: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    averageRisk: 0,
    averageConfidence: 0
  })
}));

describe('DashboardPanel', () => {
  const defaultProps = {
    apiKey: 'test-api-key'
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state initially', () => {
    render(<DashboardPanel {...defaultProps} />);
    
    expect(screen.getByText('Loading dashboard...')).toBeInTheDocument();
  });

  it('renders all main components after loading', async () => {
    render(<DashboardPanel {...defaultProps} />);
    
    // Wait for loading to complete
    await screen.findByTestId('map-view');
    
    // Check that all main components are rendered
    expect(screen.getByTestId('map-view')).toBeInTheDocument();
    expect(screen.getByTestId('sightings-list')).toBeInTheDocument();
    expect(screen.getByTestId('threat-alerts')).toBeInTheDocument();
    expect(screen.getByText('Analytics')).toBeInTheDocument();
  });

  it('renders analytics panel with correct sections', async () => {
    render(<DashboardPanel {...defaultProps} />);
    
    // Wait for loading to complete
    await screen.findByTestId('map-view');
    
    // Check analytics sections
    expect(screen.getByText('Analytics')).toBeInTheDocument();
    expect(screen.getByText('Total Sightings')).toBeInTheDocument();
    expect(screen.getByText('Active Threats')).toBeInTheDocument();
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
  });

  it('renders map controls', async () => {
    render(<DashboardPanel {...defaultProps} />);
    
    // Wait for loading to complete
    await screen.findByTestId('map-view');
    
    // Check for heatmap toggle button
    expect(screen.getByText('Heatmap')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const { container } = render(
      <DashboardPanel {...defaultProps} className="custom-class" />
    );
    
    expect(container.firstChild).toHaveClass('custom-class');
  });
});