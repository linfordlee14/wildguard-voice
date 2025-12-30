/**
 * Voice Service - ElevenLabs SDK Wrapper
 * 
 * Implements the VoiceService interface for voice conversation functionality.
 * This service wraps the ElevenLabs Conversational AI SDK to provide:
 * - WebRTC audio connection management
 * - Speech-to-text transcription
 * - Text-to-speech synthesis
 * - Conversation status tracking
 * 
 * Requirements: 1.1, 1.2, 1.3, 1.6
 */

import type { ConversationState } from '../types';

/**
 * Voice service status type matching ConversationState status
 */
export type VoiceStatus = ConversationState['status'];

/**
 * Callback type for transcript events
 */
export type TranscriptCallback = (text: string) => void;

/**
 * Callback type for status change events
 */
export type StatusChangeCallback = (status: VoiceStatus) => void;

/**
 * Callback type for assistant message events
 */
export type AssistantMessageCallback = (text: string) => void;

/**
 * Configuration options for the voice service
 */
export interface VoiceServiceConfig {
  agentId: string;
  onTranscript?: TranscriptCallback;
  onStatusChange?: StatusChangeCallback;
  onAssistantMessage?: AssistantMessageCallback;
  onError?: (error: Error) => void;
}

/**
 * ElevenLabs conversation session interface
 * Represents the active conversation session returned by the SDK
 */
export interface ConversationSession {
  endSession: () => Promise<void>;
  setVolume: (options: { volume: number }) => void;
}

/**
 * VoiceService interface as defined in the design document
 */
export interface VoiceService {
  connect(): Promise<void>;
  disconnect(): void;
  startListening(): void;
  stopListening(): void;
  speak(text: string): Promise<void>;
  onTranscript(callback: TranscriptCallback): void;
  onStatusChange(callback: StatusChangeCallback): void;
  getStatus(): VoiceStatus;
  isConnected(): boolean;
}

/**
 * ElevenLabs Voice Service Implementation
 * 
 * This class provides a wrapper around the ElevenLabs Conversational AI SDK.
 * It manages the WebRTC connection, handles transcription callbacks, and
 * tracks conversation status.
 * 
 * Note: The actual ElevenLabs SDK integration uses the useConversation hook
 * in React components. This service provides the interface and state management
 * that components can use to interact with the voice functionality.
 */
export class ElevenLabsVoiceService implements VoiceService {
  private config: VoiceServiceConfig;
  private status: VoiceStatus = 'idle';
  private connected: boolean = false;
  private session: ConversationSession | null = null;
  
  // Callback registrations
  private transcriptCallbacks: TranscriptCallback[] = [];
  private statusChangeCallbacks: StatusChangeCallback[] = [];
  private assistantMessageCallbacks: AssistantMessageCallback[] = [];

  constructor(config: VoiceServiceConfig) {
    this.config = config;
    
    // Register initial callbacks if provided
    if (config.onTranscript) {
      this.transcriptCallbacks.push(config.onTranscript);
    }
    if (config.onStatusChange) {
      this.statusChangeCallbacks.push(config.onStatusChange);
    }
    if (config.onAssistantMessage) {
      this.assistantMessageCallbacks.push(config.onAssistantMessage);
    }
  }

  /**
   * Get the ElevenLabs agent ID from configuration
   */
  getAgentId(): string {
    return this.config.agentId;
  }

  /**
   * Connect to ElevenLabs and establish WebRTC audio connection
   * Requirements: 1.1 - Establish WebRTC audio connection via ElevenLabs SDK
   */
  async connect(): Promise<void> {
    if (this.connected) {
      return;
    }

    try {
      this.setStatus('processing');
      
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      this.connected = true;
      this.setStatus('idle');
    } catch (error) {
      this.setStatus('idle');
      this.connected = false;
      
      if (this.config.onError) {
        this.config.onError(error instanceof Error ? error : new Error('Failed to connect'));
      }
      throw error;
    }
  }

  /**
   * Disconnect from ElevenLabs and clean up resources
   * Requirements: 1.6 - Gracefully disconnect and preserve conversation history
   */
  disconnect(): void {
    if (this.session) {
      this.session.endSession().catch(console.error);
      this.session = null;
    }
    
    this.connected = false;
    this.setStatus('idle');
  }

  /**
   * Start listening for user speech
   * Requirements: 1.4 - Display visual indicator showing listening state
   */
  startListening(): void {
    if (!this.connected) {
      console.warn('VoiceService: Cannot start listening - not connected');
      return;
    }
    
    this.setStatus('listening');
  }

  /**
   * Stop listening for user speech
   */
  stopListening(): void {
    if (this.status === 'listening') {
      this.setStatus('idle');
    }
  }

  /**
   * Synthesize and play speech for the given text
   * Requirements: 1.3 - Synthesize speech via ElevenLabs and play to ranger
   * Requirements: 1.5 - Display visual indicator and allow interruption
   */
  async speak(text: string): Promise<void> {
    if (!this.connected) {
      console.warn('VoiceService: Cannot speak - not connected');
      return;
    }

    this.setStatus('speaking');
    
    // Notify assistant message callbacks
    this.notifyAssistantMessage(text);
    
    // The actual speech synthesis is handled by the ElevenLabs SDK
    // through the useConversation hook in the React component.
    // This method updates status and notifies callbacks.
    
    // Note: In the actual implementation with useConversation,
    // the speaking state is managed by the SDK's onModeChange callback
  }

  /**
   * Register a callback for transcript events
   * Requirements: 1.2 - Transcribe audio and display in message history
   */
  onTranscript(callback: TranscriptCallback): void {
    this.transcriptCallbacks.push(callback);
  }

  /**
   * Register a callback for status change events
   */
  onStatusChange(callback: StatusChangeCallback): void {
    this.statusChangeCallbacks.push(callback);
  }

  /**
   * Register a callback for assistant message events
   */
  onAssistantMessage(callback: AssistantMessageCallback): void {
    this.assistantMessageCallbacks.push(callback);
  }

  /**
   * Get the current voice service status
   */
  getStatus(): VoiceStatus {
    return this.status;
  }

  /**
   * Check if the service is connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Set the active conversation session
   * Called by the React component when useConversation establishes a session
   */
  setSession(session: ConversationSession | null): void {
    this.session = session;
    this.connected = session !== null;
  }

  /**
   * Handle transcript from ElevenLabs SDK
   * Called by the React component when a transcript is received
   */
  handleTranscript(text: string): void {
    this.notifyTranscript(text);
  }

  /**
   * Handle mode change from ElevenLabs SDK
   * Maps ElevenLabs modes to our VoiceStatus
   */
  handleModeChange(mode: { mode: 'speaking' | 'listening' | 'idle' }): void {
    const statusMap: Record<string, VoiceStatus> = {
      'speaking': 'speaking',
      'listening': 'listening',
      'idle': 'idle'
    };
    
    const newStatus = statusMap[mode.mode] || 'idle';
    this.setStatus(newStatus);
  }

  /**
   * Handle assistant message from ElevenLabs SDK
   */
  handleAssistantMessage(text: string): void {
    this.notifyAssistantMessage(text);
  }

  /**
   * Update status and notify callbacks
   */
  private setStatus(status: VoiceStatus): void {
    if (this.status !== status) {
      this.status = status;
      this.notifyStatusChange(status);
    }
  }

  /**
   * Notify all transcript callbacks
   */
  private notifyTranscript(text: string): void {
    for (const callback of this.transcriptCallbacks) {
      try {
        callback(text);
      } catch (error) {
        console.error('VoiceService: Error in transcript callback', error);
      }
    }
  }

  /**
   * Notify all status change callbacks
   */
  private notifyStatusChange(status: VoiceStatus): void {
    for (const callback of this.statusChangeCallbacks) {
      try {
        callback(status);
      } catch (error) {
        console.error('VoiceService: Error in status change callback', error);
      }
    }
  }

  /**
   * Notify all assistant message callbacks
   */
  private notifyAssistantMessage(text: string): void {
    for (const callback of this.assistantMessageCallbacks) {
      try {
        callback(text);
      } catch (error) {
        console.error('VoiceService: Error in assistant message callback', error);
      }
    }
  }
}

/**
 * Create a new ElevenLabs voice service instance
 */
export function createVoiceService(config: VoiceServiceConfig): ElevenLabsVoiceService {
  return new ElevenLabsVoiceService(config);
}

/**
 * Map ElevenLabs conversation status to our VoiceStatus
 * Utility function for use with the useConversation hook
 */
export function mapElevenLabsStatus(
  isSpeaking: boolean,
  isListening: boolean,
  isConnected: boolean
): VoiceStatus {
  if (!isConnected) return 'idle';
  if (isSpeaking) return 'speaking';
  if (isListening) return 'listening';
  return 'idle';
}

/**
 * Default agent ID from environment variable
 */
export const DEFAULT_AGENT_ID = import.meta.env.VITE_ELEVENLABS_AGENT_ID || '';
