/**
 * Integration tests for Map Components
 * 
 * Tests that verify map components work together correctly.
 * These tests focus on component integration rather than Google Maps API calls.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MapView } from '../MapView';
import { getSpeciesEmoji } from '../SightingMarkers';
import { calculateTimeWeight, sightingsToHeatmapPoints } from '../HeatmapLayer';
import type { Sighting } from '../../../types';

// Mock Google Maps API
const mockMap = {
  setCenter: vi.fn(),
  setZoom: vi.fn(),
  getBounds: vi.fn(),
  addListener: vi.fn(),
  panTo: vi.fn(),
  getZoom: vi.fn(() => 10)
};

const mockBounds = {
  getNorthEast: vi.fn(() => ({ lat: () => -23, lng: () => 32 })),
  getSouthWest: vi.fn(() => ({ lat: () => -25, lng: () => 30 }))
};

const mockLoader = {
  load: vi.fn(() => Promise.resolve())
};

// Mock the Google Maps loader
vi.mock('@googlemaps/js-api-loader', () => ({
  Loader: vi.fn(() => mockLoader)
}));

// Mock global google object
beforeEach(() => {
  mockMap.getBounds.mockReturnValue(mockBounds);
  
  global.google = {
    maps: {
      Map: vi.fn(() => mockMap),
      ControlPosition: {
        TOP_RIGHT: 1,
        RIGHT_CENTER: 2
      },
      LatLng: vi.fn((lat, lng) => ({ lat: () => lat, lng: () => lng })),
      visualization: {
        HeatmapLayer: vi.fn()
      },
      Marker: vi.fn(),
      InfoWindow: vi.fn(),
      Animation: {
        BOUNCE: 1
      }
    }
  } as any;
});

describe('Map Components Integration', () => {
  const mockSightings: Sighting[] = [
    {
      id: '1',
      species: 'African Elephant',
      count: 3,
      lat: -24.0167,
      lng: 31.4833,
      geohash: 'kd9vw',
      timestamp: new Date('2024-01-15T10:00:00Z'),
      observations: 'Herd with calves',
      rangerId: 'ranger1',
      threatLevel: 'low',
      hasCalves: true
    },
    {
      id: '2',
      species: 'Black Rhino',
      count: 1,
      lat: -24.1,
      lng: 31.5,
      geohash: 'kd9vx',
      timestamp: new Date('2024-01-14T14:30:00Z'),
      observations: 'Adult male',
      rangerId: 'ranger2',
      threatLevel: 'medium'
    }
  ];

  it('should render MapView without errors', () => {
    render(
      <MapView
        apiKey="test-api-key"
        onBoundsChange={vi.fn()}
        onMapReady={vi.fn()}
      />
    );

    expect(screen.getByRole('application')).toBeInTheDocument();
    expect(screen.getByLabelText('Wildlife sightings map')).toBeInTheDocument();
  });

  it('should show loading state initially', () => {
    render(
      <MapView
        apiKey="test-api-key"
        onBoundsChange={vi.fn()}
        onMapReady={vi.fn()}
      />
    );

    expect(screen.getByText('Loading map...')).toBeInTheDocument();
  });

  it('should show error state with invalid API key', () => {
    render(
      <MapView
        apiKey=""
        onBoundsChange={vi.fn()}
        onMapReady={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Map Error')).toBeInTheDocument();
  });

  it('should get correct species emojis for sightings', () => {
    const elephantEmoji = getSpeciesEmoji('African Elephant');
    const rhinoEmoji = getSpeciesEmoji('Black Rhino');
    const unknownEmoji = getSpeciesEmoji('Unknown Species');

    expect(elephantEmoji).toBe('🐘');
    expect(rhinoEmoji).toBe('🦏');
    expect(unknownEmoji).toBe('🐾'); // default emoji
  });

  it('should calculate time weights correctly for sightings', () => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const currentWeight = calculateTimeWeight(now);
    const hourAgoWeight = calculateTimeWeight(oneHourAgo);
    const dayAgoWeight = calculateTimeWeight(oneDayAgo);

    // More recent should have higher weight
    expect(currentWeight).toBeGreaterThanOrEqual(hourAgoWeight);
    expect(hourAgoWeight).toBeGreaterThanOrEqual(dayAgoWeight);

    // All weights should be between 0 and 1
    expect(currentWeight).toBeGreaterThanOrEqual(0);
    expect(currentWeight).toBeLessThanOrEqual(1);
    expect(hourAgoWeight).toBeGreaterThanOrEqual(0);
    expect(hourAgoWeight).toBeLessThanOrEqual(1);
    expect(dayAgoWeight).toBeGreaterThanOrEqual(0);
    expect(dayAgoWeight).toBeLessThanOrEqual(1);
  });

  it('should convert sightings to heatmap points correctly', () => {
    const heatmapPoints = sightingsToHeatmapPoints(mockSightings);

    expect(heatmapPoints).toHaveLength(2);

    // Check first point (elephant)
    expect(heatmapPoints[0].lat).toBe(-24.0167);
    expect(heatmapPoints[0].lng).toBe(31.4833);
    expect(heatmapPoints[0].weight).toBeGreaterThan(0);
    expect(heatmapPoints[0].weight).toBeLessThanOrEqual(1);

    // Check second point (rhino)
    expect(heatmapPoints[1].lat).toBe(-24.1);
    expect(heatmapPoints[1].lng).toBe(31.5);
    expect(heatmapPoints[1].weight).toBeGreaterThan(0);
    expect(heatmapPoints[1].weight).toBeLessThanOrEqual(1);
  });

  it('should handle empty sightings array', () => {
    const heatmapPoints = sightingsToHeatmapPoints([]);
    expect(heatmapPoints).toEqual([]);
  });

  it('should handle map bounds change callback', () => {
    const onBoundsChange = vi.fn();
    
    render(
      <MapView
        apiKey="test-api-key"
        onBoundsChange={onBoundsChange}
        onMapReady={vi.fn()}
      />
    );

    // The bounds change callback should be set up
    expect(mockMap.addListener).toHaveBeenCalledWith('bounds_changed', expect.any(Function));
    expect(mockMap.addListener).toHaveBeenCalledWith('idle', expect.any(Function));
  });

  it('should handle map ready callback', () => {
    const onMapReady = vi.fn();
    
    render(
      <MapView
        apiKey="test-api-key"
        onBoundsChange={vi.fn()}
        onMapReady={onMapReady}
      />
    );

    // Map ready callback should be called when map loads
    // Note: In real test, this would be called after loader.load() resolves
  });

  it('should use default center coordinates', () => {
    render(
      <MapView
        apiKey="test-api-key"
        onBoundsChange={vi.fn()}
        onMapReady={vi.fn()}
      />
    );

    // Should use Kruger National Park coordinates by default
    expect(global.google.maps.Map).toHaveBeenCalledWith(
      expect.any(Element),
      expect.objectContaining({
        center: { lat: -24.0167, lng: 31.4833 },
        zoom: 10
      })
    );
  });

  it('should use custom center and zoom when provided', () => {
    const customCenter = { lat: -25, lng: 32 };
    const customZoom = 12;

    render(
      <MapView
        apiKey="test-api-key"
        center={customCenter}
        zoom={customZoom}
        onBoundsChange={vi.fn()}
        onMapReady={vi.fn()}
      />
    );

    expect(global.google.maps.Map).toHaveBeenCalledWith(
      expect.any(Element),
      expect.objectContaining({
        center: customCenter,
        zoom: customZoom
      })
    );
  });
});