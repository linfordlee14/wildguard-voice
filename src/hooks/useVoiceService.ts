/**
 * useVoiceService Hook
 * 
 * React hook that integrates the ElevenLabs useConversation hook
 * with our VoiceService interface. Provides a unified API for
 * voice conversation functionality in React components.
 * 
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConversation } from '@elevenlabs/react';
import type { ConversationMessage, VoiceStatus } from '../types';
import { DEFAULT_AGENT_ID, mapElevenLabsStatus } from '../services/voiceService';

/**
 * Options for the useVoiceService hook
 */
export interface UseVoiceServiceOptions {
  agentId?: string;
  onTranscript?: (text: string) => void;
  onAssistantMessage?: (text: string) => void;
  onError?: (error: Error) => void;
}

/**
 * Return type for the useVoiceService hook
 */
export interface UseVoiceServiceReturn {
  // Connection state
  isConnected: boolean;
  status: VoiceStatus;
  
  // Message history
  messages: ConversationMessage[];
  
  // Actions
  connect: () => Promise<void>;
  disconnect: () => void;
  startListening: () => void;
  stopListening: () => void;
  
  // Error state
  error: Error | null;
}

/**
 * Generate a unique message ID
 */
function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * useVoiceService Hook
 * 
 * Integrates ElevenLabs Conversational AI with our application.
 * Handles WebRTC connection, transcription, and speech synthesis.
 */
export function useVoiceService(options: UseVoiceServiceOptions = {}): UseVoiceServiceReturn {
  const {
    agentId = DEFAULT_AGENT_ID,
    onTranscript,
    onAssistantMessage,
    onError
  } = options;

  // State
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  
  // Refs for callbacks to avoid stale closures
  const onTranscriptRef = useRef(onTranscript);
  const onAssistantMessageRef = useRef(onAssistantMessage);
  const onErrorRef = useRef(onError);
  
  // Update refs when callbacks change
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onAssistantMessageRef.current = onAssistantMessage;
    onErrorRef.current = onError;
  }, [onTranscript, onAssistantMessage, onError]);

  /**
   * Handle assistant message from ElevenLabs
   * Requirements: 1.2, 1.3 - Transcribe audio and synthesize speech
   */
  const handleMessage = useCallback((message: { message: string; source: string }) => {
    if (message.message.trim()) {
      const role = message.source === 'user' ? 'user' : 'assistant';
      const newMessage: ConversationMessage = {
        id: generateMessageId(),
        role,
        content: message.message,
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, newMessage]);
      
      if (role === 'user') {
        onTranscriptRef.current?.(message.message);
      } else {
        onAssistantMessageRef.current?.(message.message);
      }
    }
  }, []);

  /**
   * Handle errors from ElevenLabs
   */
  const handleError = useCallback((errorMessage: string) => {
    const err = new Error(errorMessage);
    setError(err);
    onErrorRef.current?.(err);
  }, []);

  // Initialize ElevenLabs conversation hook
  const conversation = useConversation({
    onMessage: handleMessage,
    onError: handleError
  });

  /**
   * Map ElevenLabs status to our VoiceStatus
   * Requirements: 1.4, 1.5 - Display visual indicators for listening/speaking states
   */
  const status: VoiceStatus = useMemo(() => {
    return mapElevenLabsStatus(
      conversation.isSpeaking,
      conversation.status === 'connected' && !conversation.isSpeaking,
      conversation.status === 'connected'
    );
  }, [conversation.isSpeaking, conversation.status]);

  /**
   * Connect to ElevenLabs
   * Requirements: 1.1 - Establish WebRTC audio connection
   */
  const connect = useCallback(async () => {
    if (!agentId) {
      const err = new Error('ElevenLabs Agent ID is not configured');
      setError(err);
      onErrorRef.current?.(err);
      return;
    }

    try {
      setError(null);
      
      // Request microphone permission first
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Start the conversation session with WebRTC connection
      // connectionType can be 'webrtc' or 'websocket'
      await conversation.startSession({
        agentId,
        connectionType: 'webrtc' as const
      });
      
      setIsConnected(true);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to connect to voice service');
      setError(error);
      onErrorRef.current?.(error);
      setIsConnected(false);
    }
  }, [agentId, conversation]);

  /**
   * Disconnect from ElevenLabs
   * Requirements: 1.6 - Gracefully disconnect and preserve conversation history
   */
  const disconnect = useCallback(() => {
    conversation.endSession();
    setIsConnected(false);
    // Note: We preserve messages in state for conversation history
  }, [conversation]);

  /**
   * Start listening for user speech
   * The ElevenLabs SDK handles this automatically when connected
   */
  const startListening = useCallback(() => {
    // ElevenLabs handles listening automatically when connected
    // This is a no-op but provided for interface compatibility
  }, []);

  /**
   * Stop listening for user speech
   */
  const stopListening = useCallback(() => {
    // ElevenLabs handles this automatically
    // This is a no-op but provided for interface compatibility
  }, []);

  // Update connected state based on conversation status
  useEffect(() => {
    setIsConnected(conversation.status === 'connected');
  }, [conversation.status]);

  return {
    isConnected,
    status,
    messages,
    connect,
    disconnect,
    startListening,
    stopListening,
    error
  };
}

export default useVoiceService;
