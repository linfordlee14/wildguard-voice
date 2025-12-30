/**
 * ConversationPanel Container
 * 
 * Main container component that composes:
 * - MessageHistory: Displays conversation messages
 * - VoiceControls: Connect/disconnect and interrupt controls
 * - StatusIndicator: Visual feedback for conversation state
 * 
 * Manages conversation state and voice service integration.
 * Integrates conversation engine for data extraction and Firebase persistence.
 * 
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 3.4, 4.4, 4.5
 */

import { useCallback, useState, useRef, useEffect } from 'react';
import { MessageHistory } from './MessageHistory';
import { VoiceControls } from './VoiceControls';
import { StatusIndicator } from './StatusIndicator';
import { useVoiceService } from '../../hooks/useVoiceService';
import { ConversationEngine, createConversationEngine } from '../../services/conversationEngine';
import { dataService } from '../../services/dataService';
import { encodeGeohash } from '../../utils/geoService';
import type { Sighting, GroqMessage, ExtractedSightingData } from '../../types';

export interface ConversationPanelProps {
  className?: string;
  onSightingExtracted?: (data: ExtractedSightingData) => void;
  onSightingSaved?: (sighting: Sighting) => void;
}

/**
 * ConversationPanel Component
 * 
 * The main voice conversation interface that integrates all conversation
 * sub-components and manages the voice service connection.
 * Handles end-to-end flow from voice input to data persistence.
 */
export function ConversationPanel({ 
  className = '',
  onSightingExtracted,
  onSightingSaved
}: ConversationPanelProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [pendingSighting, setPendingSighting] = useState<Partial<Sighting> | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveRetryCount, setSaveRetryCount] = useState(0);
  
  // Conversation engine instance
  const conversationEngineRef = useRef<ConversationEngine>();
  const conversationHistoryRef = useRef<GroqMessage[]>([]);
  
  // Initialize conversation engine
  useEffect(() => {
    conversationEngineRef.current = createConversationEngine();
  }, []);

  // Maximum retry attempts for save operations
  const MAX_SAVE_RETRIES = 3;

  /**
   * Saves a sighting to Firebase with retry logic
   * Requirements: 3.4, 4.4, 4.5 - Confirmation triggers persistence, save confirmation, error handling
   */
  const saveSightingWithRetry = useCallback(async (
    extractedData: ExtractedSightingData,
    retryCount: number = 0
  ): Promise<void> => {
    if (!extractedData.species || extractedData.count === undefined || !extractedData.coordinates) {
      throw new Error('Missing required sighting data');
    }

    try {
      setIsSaving(true);
      setSaveError(null);

      // Create sighting object
      const sighting: Omit<Sighting, 'id'> = {
        species: extractedData.species,
        count: extractedData.count,
        lat: extractedData.coordinates.lat,
        lng: extractedData.coordinates.lng,
        geohash: encodeGeohash(extractedData.coordinates.lat, extractedData.coordinates.lng, 5),
        timestamp: extractedData.time || new Date(),
        observations: extractedData.observations || '',
        rangerId: 'current-ranger', // TODO: Get from auth context
        threatLevel: extractedData.threatIndicators?.length ? 'high' : 'low'
      };

      // Save to Firebase
      const sightingId = await dataService.saveSighting(sighting);
      
      // Create complete sighting object with ID
      const savedSighting: Sighting = {
        ...sighting,
        id: sightingId
      };

      // Clear pending sighting and reset retry count
      setPendingSighting(null);
      setSaveRetryCount(0);
      
      // Notify parent component
      onSightingSaved?.(savedSighting);
      
      // Trigger voice confirmation
      await speakConfirmation(savedSighting);
      
    } catch (error) {
      console.error('Failed to save sighting:', error);
      
      if (retryCount < MAX_SAVE_RETRIES) {
        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, retryCount) * 1000;
        setTimeout(() => {
          setSaveRetryCount(retryCount + 1);
          saveSightingWithRetry(extractedData, retryCount + 1);
        }, delay);
      } else {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setSaveError(`Failed to save sighting after ${MAX_SAVE_RETRIES} attempts: ${errorMessage}`);
        
        // Speak error message
        await speakError(errorMessage);
      }
    } finally {
      setIsSaving(false);
    }
  }, [onSightingSaved]);

  /**
   * Speaks a confirmation message after successful save
   */
  const speakConfirmation = useCallback(async (sighting: Sighting): Promise<void> => {
    // The voice service will automatically speak the assistant's response
    // We just need to add the confirmation message to the conversation history
    const confirmationMessage = `Great! I've successfully recorded your sighting of ${sighting.count} ${sighting.species} at coordinates ${sighting.lat.toFixed(4)}, ${sighting.lng.toFixed(4)}. The sighting has been saved to the database and will appear on the dashboard.`;
    
    // Add to conversation history
    conversationHistoryRef.current.push({
      role: 'assistant',
      content: confirmationMessage
    });
  }, []);

  /**
   * Speaks an error message when save fails
   */
  const speakError = useCallback(async (errorMessage: string): Promise<void> => {
    const errorResponse = `I'm sorry, but I encountered an error while saving your sighting: ${errorMessage}. Please try again or contact support if the problem persists.`;
    
    // Add to conversation history
    conversationHistoryRef.current.push({
      role: 'assistant',
      content: errorResponse
    });
  }, []);

  /**
   * Processes user transcript through conversation engine
   * Requirements: 2.5, 2.6, 3.1, 3.2, 3.4, 3.5 - Conversation management and data extraction
   */
  const processUserMessage = useCallback(async (userMessage: string): Promise<void> => {
    if (!conversationEngineRef.current) return;

    try {
      // Add user message to history
      conversationHistoryRef.current.push({
        role: 'user',
        content: userMessage
      });

      // Process message through conversation engine
      const result = await conversationEngineRef.current.processMessage(
        userMessage,
        conversationHistoryRef.current,
        pendingSighting
      );

      // Add assistant response to history
      conversationHistoryRef.current.push({
        role: 'assistant',
        content: result.response
      });

      // Update pending sighting data
      if (result.extractedData.species || result.extractedData.count !== undefined || result.extractedData.coordinates) {
        const updatedSighting: Partial<Sighting> = {
          ...pendingSighting,
          species: result.extractedData.species || pendingSighting?.species,
          count: result.extractedData.count !== undefined ? result.extractedData.count : pendingSighting?.count,
          lat: result.extractedData.coordinates?.lat || pendingSighting?.lat,
          lng: result.extractedData.coordinates?.lng || pendingSighting?.lng,
          timestamp: result.extractedData.time || pendingSighting?.timestamp,
          observations: result.extractedData.observations || pendingSighting?.observations
        };
        
        setPendingSighting(updatedSighting);
        onSightingExtracted?.(result.extractedData);
      }

      // Handle save action
      if (result.action === 'save' && result.extractedData) {
        await saveSightingWithRetry(result.extractedData);
      }

    } catch (error) {
      console.error('Error processing user message:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setSaveError(`Failed to process message: ${errorMessage}`);
    }
  }, [pendingSighting, onSightingExtracted, saveSightingWithRetry]);

  // Handle transcript for conversation engine processing
  const handleTranscript = useCallback((text: string) => {
    console.log('User transcript:', text);
    processUserMessage(text);
  }, [processUserMessage]);

  // Handle assistant messages (these come from ElevenLabs, not our conversation engine)
  const handleAssistantMessage = useCallback((text: string) => {
    console.log('Assistant message from ElevenLabs:', text);
    // ElevenLabs handles the voice synthesis automatically
    // Our conversation engine responses are handled in processUserMessage
  }, []);

  // Handle voice service errors
  const handleError = useCallback((error: Error) => {
    console.error('Voice service error:', error);
    setConnectionError(error.message);
    setIsConnecting(false);
  }, []);

  // Initialize voice service hook
  const {
    isConnected,
    status,
    messages,
    connect,
    disconnect,
    error
  } = useVoiceService({
    onTranscript: handleTranscript,
    onAssistantMessage: handleAssistantMessage,
    onError: handleError
  });

  // Handle connect with loading state
  const handleConnect = useCallback(async () => {
    setIsConnecting(true);
    setConnectionError(null);
    try {
      await connect();
    } catch (err) {
      // Error is handled by onError callback
    } finally {
      setIsConnecting(false);
    }
  }, [connect]);

  // Handle disconnect
  const handleDisconnect = useCallback(() => {
    disconnect();
    setConnectionError(null);
  }, [disconnect]);

  // Handle interrupt (stop assistant speaking)
  const handleInterrupt = useCallback(() => {
    // The ElevenLabs SDK handles interruption automatically
    // when the user starts speaking. This is a manual interrupt option.
    console.log('Interrupt requested');
  }, []);

  // Display error message (connection or save errors)
  const displayError = connectionError || saveError || error?.message;

  return (
    <div 
      className={`flex flex-col h-full bg-zinc-900 ${className}`}
      role="region"
      aria-label="Voice conversation"
    >
      {/* Header with status */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
        <h2 className="text-lg font-semibold text-contrast-high">
          WildGuard Voice
        </h2>
        <StatusIndicator status={isConnected ? status : 'idle'} />
      </div>

      {/* Error banner */}
      {displayError && (
        <div 
          className="px-4 py-2 bg-red-900/50 border-b border-red-800 text-red-200 text-sm"
          role="alert"
          aria-live="assertive"
        >
          <span className="font-medium">Error:</span> {displayError}
          <button
            onClick={() => {
              setConnectionError(null);
              setSaveError(null);
            }}
            className="ml-2 min-w-[44px] min-h-[44px] touch-target text-red-300 hover:text-red-100 underline focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 focus:ring-offset-red-900"
            aria-label="Dismiss error message"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Save status banner */}
      {isSaving && (
        <div 
          className="px-4 py-2 bg-blue-900/50 border-b border-blue-800 text-blue-200 text-sm"
          role="status"
          aria-live="polite"
        >
          <span className="font-medium">Saving:</span> Recording your sighting...
          {saveRetryCount > 0 && (
            <span className="ml-2 text-blue-300">
              (Retry {saveRetryCount}/{MAX_SAVE_RETRIES})
            </span>
          )}
        </div>
      )}

      {/* Pending sighting info */}
      {pendingSighting && Object.keys(pendingSighting).length > 0 && (
        <div 
          className="px-4 py-2 bg-green-900/30 border-b border-green-800 text-green-200 text-sm"
          role="status"
          aria-live="polite"
        >
          <span className="font-medium">Current sighting:</span>
          {pendingSighting.species && <span className="ml-2">{pendingSighting.species}</span>}
          {pendingSighting.count !== undefined && <span className="ml-2">({pendingSighting.count})</span>}
          {pendingSighting.lat && pendingSighting.lng && (
            <span className="ml-2">at {pendingSighting.lat.toFixed(4)}, {pendingSighting.lng.toFixed(4)}</span>
          )}
        </div>
      )}

      {/* Message history */}
      <MessageHistory 
        messages={messages} 
        className="flex-1 min-h-0"
      />

      {/* Voice controls */}
      <div className="border-t border-zinc-800">
        <VoiceControls
          status={status}
          isConnected={isConnected}
          onConnect={handleConnect}
          onDisconnect={handleDisconnect}
          onInterrupt={handleInterrupt}
          disabled={isConnecting}
        />
        
        {/* Connection hint */}
        {!isConnected && !isConnecting && (
          <p className="text-center text-xs text-contrast-low pb-3">
            Tap the button to start reporting a wildlife sighting
          </p>
        )}
        
        {isConnecting && (
          <p className="text-center text-xs text-contrast-medium pb-3 animate-pulse">
            Connecting to voice service...
          </p>
        )}
      </div>
    </div>
  );
}

export default ConversationPanel;
