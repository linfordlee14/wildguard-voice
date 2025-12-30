/**
 * App Root Component
 * 
 * Main application root that provides:
 * - Firebase provider and initialization
 * - Voice service context
 * - Dark mode theme implementation
 * - Responsive layout with conversation and dashboard panels
 * 
 * Requirements: 11.1 - Mobile responsive design, dark mode theme
 */

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Layout } from './components/Layout';
import { ConversationPanel } from './components/conversation/ConversationPanel';
import { DashboardPanel } from './components/dashboard/DashboardPanel';
import { initializeFirebase } from './services/firebase';
import type { Sighting, ExtractedSightingData } from './types';

/**
 * App configuration from environment variables
 */
const APP_CONFIG = {
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
  defaultMapCenter: {
    lat: parseFloat(import.meta.env.VITE_DEFAULT_MAP_LAT || '-24.0167'),
    lng: parseFloat(import.meta.env.VITE_DEFAULT_MAP_LNG || '31.4833')
  },
  defaultMapZoom: parseInt(import.meta.env.VITE_DEFAULT_MAP_ZOOM || '10', 10)
};

/**
 * Error boundary component for initialization errors
 */
function InitializationError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen bg-zinc-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-zinc-800 rounded-lg border border-zinc-700 p-6 text-center">
        <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <h1 className="text-xl font-bold text-white mb-2">Initialization Error</h1>
        <p className="text-zinc-400 mb-4 text-sm">{error}</p>
        <button
          onClick={onRetry}
          className="px-4 py-2 min-w-[44px] min-h-[44px] touch-target bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
          aria-label="Retry initialization"
        >
          Retry
        </button>
      </div>
    </div>
  );
}

/**
 * Loading component during app initialization
 */
function AppLoading() {
  return (
    <div className="min-h-screen bg-zinc-900 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto mb-4" />
        <h1 className="text-xl font-bold text-white mb-2">WildGuard Voice</h1>
        <p className="text-zinc-400">Initializing wildlife conservation assistant...</p>
      </div>
    </div>
  );
}

/**
 * Main App Component
 * 
 * Handles app initialization, provides context, and renders the main layout.
 */
function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  // Initialize Firebase and other services
  useEffect(() => {
    const initializeApp = async () => {
      try {
        setInitError(null);
        
        // Validate required environment variables
        if (!APP_CONFIG.googleMapsApiKey) {
          throw new Error('Google Maps API key is required. Please check your environment configuration.');
        }

        // Initialize Firebase
        initializeFirebase();
        
        // Add a small delay to ensure Firebase is fully initialized
        await new Promise(resolve => setTimeout(resolve, 500));
        
        setIsInitialized(true);
      } catch (error) {
        console.error('App initialization failed:', error);
        setInitError(
          error instanceof Error 
            ? error.message 
            : 'Failed to initialize the application. Please check your configuration.'
        );
      }
    };

    initializeApp();
  }, [retryCount]);

  // Handle retry
  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    setIsInitialized(false);
  };

  // Handle sighting extraction from conversation
  const handleSightingExtracted = (data: ExtractedSightingData) => {
    console.log('Sighting data extracted:', data);
    // Data is being processed by conversation engine
  };

  // Handle sighting saved to Firebase
  const handleSightingSaved = (sighting: Sighting) => {
    console.log('Sighting saved to Firebase:', sighting);
    // The dashboard will automatically update via Firebase real-time listeners
    // No additional action needed here as the data service handles real-time sync
  };

  // Show loading state
  if (!isInitialized && !initError) {
    return <AppLoading />;
  }

  // Show error state
  if (initError) {
    return <InitializationError error={initError} onRetry={handleRetry} />;
  }

  // Main app render
  return (
    <div className="h-screen bg-zinc-900 text-white overflow-hidden">
      <Layout
        conversationPanel={
          <ConversationPanel 
            onSightingExtracted={handleSightingExtracted}
            onSightingSaved={handleSightingSaved}
          />
        }
        dashboardPanel={
          <DashboardPanel
            apiKey={APP_CONFIG.googleMapsApiKey}
            initialCenter={APP_CONFIG.defaultMapCenter}
            initialZoom={APP_CONFIG.defaultMapZoom}
          />
        }
      />
    </div>
  );
}

export default App;
