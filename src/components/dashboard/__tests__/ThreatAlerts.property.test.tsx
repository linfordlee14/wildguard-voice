import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import * as fc from 'fast-check';
import { ThreatAlerts } from '../ThreatAlerts';
import { dataService } from '../../../services/dataService';
import type { Threat } from '../../../types';

/**
 * Property-based tests for ThreatAlerts component
 * Feature: wildguard-voice
 * 
 * **Validates: Requirements 9.1, 9.2**
 */

// Mock the dataService
vi.mock('../../../services/dataService', () => ({
  dataService: {
    getActiveThreats: vi.fn(),
    subscribeThreats: vi.fn(),
  },
}));

const mockDataService = vi.mocked(dataService);

// Arbitraries for generating test data
const threatTypeArbitrary = fc.constantFrom(
  'snare_trap',
  'poaching_evidence', 
  'vehicle_tracks',
  'gunshots',
  'other'
) as fc.Arbitrary<Threat['type']>;

const reportedThreatArbitrary = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  type: threatTypeArbitrary,
  count: fc.integer({ min: 1, max: 10 }),
  lat: fc.double({ min: -90, max: 90 }),
  lng: fc.double({ min: -180, max: 180 }),
  geohash: fc.string({ minLength: 5, maxLength: 5 }),
  timestamp: fc.date({ min: new Date('2020-01-01'), max: new Date() }),
  status: fc.constant('reported' as const),
  rangerId: fc.string({ minLength: 1, maxLength: 20 }),
  description: fc.option(fc.string({ minLength: 1, maxLength: 100 })),
}) as fc.Arbitrary<Threat>;

const nonReportedThreatArbitrary = fc.record({
  id: fc.string({ minLength: 1, maxLength: 20 }),
  type: threatTypeArbitrary,
  count: fc.integer({ min: 1, max: 10 }),
  lat: fc.double({ min: -90, max: 90 }),
  lng: fc.double({ min: -180, max: 180 }),
  geohash: fc.string({ minLength: 5, maxLength: 5 }),
  timestamp: fc.date({ min: new Date('2020-01-01'), max: new Date() }),
  status: fc.constantFrom('investigating', 'resolved') as fc.Arbitrary<'investigating' | 'resolved'>,
  rangerId: fc.string({ minLength: 1, maxLength: 20 }),
  description: fc.option(fc.string({ minLength: 1, maxLength: 100 })),
}) as fc.Arbitrary<Threat>;

describe('Property 20: Threat Alert Rendering Completeness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    mockDataService.subscribeThreats.mockReturnValue(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('should render all required threat information for any threat object', async () => {
    await fc.assert(
      fc.asyncProperty(reportedThreatArbitrary, async (threat) => {
        // Mock the data service to return our test threat
        mockDataService.getActiveThreats.mockResolvedValue([threat]);
        
        render(<ThreatAlerts />);
        
        // Wait for component to load
        await screen.findByText('Active Threat Alerts', {}, { timeout: 3000 });
        
        // Check that threat type is displayed
        const threatTypeName = getThreatTypeName(threat.type);
        expect(screen.getByText(threatTypeName)).toBeInTheDocument();
        
        // Check that count is displayed (if > 1)
        if (threat.count > 1) {
          expect(screen.getByText(`(${threat.count} instances)`)).toBeInTheDocument();
        }
        
        // Check that coordinates are displayed
        const coordinatesText = formatCoordinates(threat.lat, threat.lng);
        expect(screen.getByText(coordinatesText)).toBeInTheDocument();
        
        // Check that recommended action is displayed
        const recommendedAction = getRecommendedAction(threat);
        expect(screen.getByText(recommendedAction)).toBeInTheDocument();
        
        // Check that "Recommended Action:" label is present
        expect(screen.getByText('Recommended Action:')).toBeInTheDocument();
        
        // Clean up after each property test iteration
        cleanup();
      }),
      { numRuns: 30, timeout: 15000 }
    );
  });
});

describe('Property 21: Reported Threats in Alert Panel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    mockDataService.subscribeThreats.mockReturnValue(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('should display only threats with "reported" status', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(reportedThreatArbitrary, { minLength: 1, maxLength: 2 }),
        async (reportedThreats) => {
          // Mock the data service to return only reported threats
          mockDataService.getActiveThreats.mockResolvedValue(reportedThreats);
          
          render(<ThreatAlerts />);
          
          // Wait for component to load
          await screen.findByText('Active Threat Alerts', {}, { timeout: 3000 });
          
          // Check that all reported threats are displayed
          for (const threat of reportedThreats) {
            const threatTypeName = getThreatTypeName(threat.type);
            expect(screen.getByText(threatTypeName)).toBeInTheDocument();
          }
          
          // Verify that the total number of displayed threat cards matches reported threats
          const threatCards = screen.getAllByText(/Recommended Action:/);
          expect(threatCards).toHaveLength(reportedThreats.length);
          
          // Clean up after each property test iteration
          cleanup();
        }
      ),
      { numRuns: 20, timeout: 15000 }
    );
  });

  it('should show "No active threats" when no reported threats exist', async () => {
    // Test with empty array (no threats at all)
    mockDataService.getActiveThreats.mockResolvedValue([]);
    
    render(<ThreatAlerts />);
    
    // Wait for component to load
    await screen.findByText('Active Threat Alerts', {}, { timeout: 3000 });
    
    // Should show "No active threats reported" message
    expect(screen.getByText('No active threats reported')).toBeInTheDocument();
    
    // Should not show any threat cards
    expect(screen.queryByText('Recommended Action:')).not.toBeInTheDocument();
    
    cleanup();
  });

  it('should hide non-reported threats', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(nonReportedThreatArbitrary, { minLength: 1, maxLength: 3 }),
        async (nonReportedThreats) => {
          // Mock the data service to return only non-reported threats
          mockDataService.getActiveThreats.mockResolvedValue(nonReportedThreats);
          
          render(<ThreatAlerts />);
          
          // Wait for component to load
          await screen.findByText('Active Threat Alerts', {}, { timeout: 3000 });
          
          // Should show "No active threats reported" message since no threats have "reported" status
          expect(screen.getByText('No active threats reported')).toBeInTheDocument();
          
          // Should not show any threat cards
          expect(screen.queryByText('Recommended Action:')).not.toBeInTheDocument();
          
          // Clean up after each property test iteration
          cleanup();
        }
      ),
      { numRuns: 15, timeout: 15000 }
    );
  });
});

// Helper functions extracted from ThreatAlerts component for testing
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

function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${latDir}, ${Math.abs(lng).toFixed(4)}°${lngDir}`;
}