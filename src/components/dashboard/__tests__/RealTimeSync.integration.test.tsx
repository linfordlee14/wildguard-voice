/**
 * Real-Time Sync Integration Tests
 * 
 * Tests to verify that real-time subscriptions work correctly
 * and that components update when data changes.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { Sighting, Threat } from '../../../types';

// Mock the data service with controllable subscriptions
vi.mock('../../../services/dataService', () => {
  const mockSubscribeSightings = vi.fn();
  const mockSubscribeThreats = vi.fn();
  const mockGetRecentSightings = vi.fn();
  const mockGetActiveThreats = vi.fn();
  
  return {
    dataService: {
      getRecentSightings: mockGetRecentSightings,
      getActiveThreats: mockGetActiveThreats,
      subscribeSightings: mockSubscribeSightings,
      subscribeThreats: mockSubscribeThreats
    },
    // Export mocks for test access
    __mocks: {
      mockSubscribeSightings,
      mockSubscribeThreats,
      mockGetRecentSightings,
      mockGetActiveThreats
    }
  };
});

// Mock test data service
vi.mock('../../../services/testData', () => ({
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

// Mock SightingMarkers to avoid import issues
vi.mock('../SightingMarkers', () => ({
  getSpeciesEmoji: vi.fn().mockReturnValue('🐾')
}));

// Import components after mocks
import { SightingsList } from '../SightingsList';
import { ThreatAlerts } from '../ThreatAlerts';

describe('Real-Time Sync Integration', () => {
  const mockSighting: Sighting = {
    id: 'test-sighting-1',
    species: 'African Elephant',
    count: 2,
    lat: -24.0167,
    lng: 31.4833,
    geohash: 'kf7wy',
    timestamp: new Date(),
    observations: 'Test sighting',
    rangerId: 'ranger-001',
    threatLevel: 'low'
  };

  const mockThreat: Threat = {
    id: 'test-threat-1',
    type: 'snare_trap',
    count: 1,
    lat: -24.0200,
    lng: 31.4900,
    geohash: 'kf7wy',
    timestamp: new Date(),
    status: 'reported',
    rangerId: 'ranger-001',
    description: 'Test threat'
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    
    // Get mock functions from the mocked module
    const { __mocks } = await import('../../../services/dataService');
    __mocks.mockGetRecentSightings.mockResolvedValue([]);
    __mocks.mockGetActiveThreats.mockResolvedValue([]);
    __mocks.mockSubscribeSightings.mockReturnValue(() => {});
    __mocks.mockSubscribeThreats.mockReturnValue(() => {});
  });

  describe('SightingsList Real-Time Updates', () => {
    it('should set up real-time subscription on mount', async () => {
      const { __mocks } = await import('../../../services/dataService');
      __mocks.mockGetRecentSightings.mockResolvedValue([mockSighting]);
      
      render(<SightingsList limit={10} />);
      
      await waitFor(() => {
        expect(__mocks.mockGetRecentSightings).toHaveBeenCalledWith(10);
      });
      
      // Should set up subscription with global bounds
      expect(__mocks.mockSubscribeSightings).toHaveBeenCalledWith(
        {
          north: 90,
          south: -90,
          east: 180,
          west: -180
        },
        expect.any(Function)
      );
    });

    it('should update when subscription callback is called', async () => {
      const { __mocks } = await import('../../../services/dataService');
      let subscriptionCallback: ((sightings: Sighting[]) => void) | null = null;
      
      __mocks.mockGetRecentSightings.mockResolvedValue([]);
      __mocks.mockSubscribeSightings.mockImplementation((bounds, callback) => {
        subscriptionCallback = callback;
        return () => {};
      });
      
      render(<SightingsList limit={10} />);
      
      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByText('No sightings recorded yet')).toBeInTheDocument();
      });
      
      // Simulate new sighting via subscription
      if (subscriptionCallback) {
        subscriptionCallback([mockSighting]);
      }
      
      // Should display the new sighting
      await waitFor(() => {
        expect(screen.getByText('African Elephant')).toBeInTheDocument();
      });
    });

    it('should clean up subscription on unmount', async () => {
      const { __mocks } = await import('../../../services/dataService');
      const mockUnsubscribe = vi.fn();
      __mocks.mockSubscribeSightings.mockReturnValue(mockUnsubscribe);
      
      const { unmount } = render(<SightingsList limit={10} />);
      
      await waitFor(() => {
        expect(__mocks.mockSubscribeSightings).toHaveBeenCalled();
      });
      
      unmount();
      
      expect(mockUnsubscribe).toHaveBeenCalled();
    });
  });

  describe('ThreatAlerts Real-Time Updates', () => {
    it('should set up real-time subscription on mount', async () => {
      const { __mocks } = await import('../../../services/dataService');
      __mocks.mockGetActiveThreats.mockResolvedValue([mockThreat]);
      
      render(<ThreatAlerts />);
      
      await waitFor(() => {
        expect(__mocks.mockGetActiveThreats).toHaveBeenCalled();
      });
      
      expect(__mocks.mockSubscribeThreats).toHaveBeenCalledWith(expect.any(Function));
    });

    it('should update when subscription callback is called', async () => {
      const { __mocks } = await import('../../../services/dataService');
      let subscriptionCallback: ((threats: Threat[]) => void) | null = null;
      
      __mocks.mockGetActiveThreats.mockResolvedValue([]);
      __mocks.mockSubscribeThreats.mockImplementation((callback) => {
        subscriptionCallback = callback;
        return () => {};
      });
      
      render(<ThreatAlerts />);
      
      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByText('No active threats reported')).toBeInTheDocument();
      });
      
      // Simulate new threat via subscription
      if (subscriptionCallback) {
        subscriptionCallback([mockThreat]);
      }
      
      // Should display the new threat
      await waitFor(() => {
        expect(screen.getByText('Snare Trap')).toBeInTheDocument();
      });
    });

    it('should clean up subscription on unmount', async () => {
      const { __mocks } = await import('../../../services/dataService');
      const mockUnsubscribe = vi.fn();
      __mocks.mockSubscribeThreats.mockReturnValue(mockUnsubscribe);
      
      const { unmount } = render(<ThreatAlerts />);
      
      await waitFor(() => {
        expect(__mocks.mockSubscribeThreats).toHaveBeenCalled();
      });
      
      unmount();
      
      expect(mockUnsubscribe).toHaveBeenCalled();
    });
  });

  describe('Real-Time Data Flow', () => {
    it('should handle rapid updates without losing data', async () => {
      const { __mocks } = await import('../../../services/dataService');
      let subscriptionCallback: ((sightings: Sighting[]) => void) | null = null;
      
      __mocks.mockGetRecentSightings.mockResolvedValue([]);
      __mocks.mockSubscribeSightings.mockImplementation((bounds, callback) => {
        subscriptionCallback = callback;
        return () => {};
      });
      
      render(<SightingsList limit={10} />);
      
      await waitFor(() => {
        expect(__mocks.mockSubscribeSightings).toHaveBeenCalled();
      });
      
      // Simulate rapid updates
      const sighting1 = { ...mockSighting, id: 'sighting-1', species: 'Lion' };
      const sighting2 = { ...mockSighting, id: 'sighting-2', species: 'Elephant' };
      const sighting3 = { ...mockSighting, id: 'sighting-3', species: 'Rhino' };
      
      if (subscriptionCallback) {
        subscriptionCallback([sighting1]);
        subscriptionCallback([sighting1, sighting2]);
        subscriptionCallback([sighting1, sighting2, sighting3]);
      }
      
      // Should display all sightings
      await waitFor(() => {
        expect(screen.getByText('Lion')).toBeInTheDocument();
        expect(screen.getByText('Elephant')).toBeInTheDocument();
        expect(screen.getByText('Rhino')).toBeInTheDocument();
      });
    });
  });
});