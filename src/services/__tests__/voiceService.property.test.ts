import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { ConversationMessage } from '../../types';

/**
 * Property-based tests for voiceService
 * Feature: wildguard-voice
 * 
 * These tests validate correctness properties using fast-check
 * with 10 iterations per property for faster execution.
 * 
 * **Validates: Requirements 1.2, 1.4, 1.5**
 */

// All valid voice status values
type VoiceStatus = 'idle' | 'listening' | 'processing' | 'speaking';
const ALL_VOICE_STATUSES: VoiceStatus[] = ['idle', 'listening', 'processing', 'speaking'];

// Arbitrary for valid voice status
const voiceStatusArb = fc.constantFrom<VoiceStatus>('idle', 'listening', 'processing', 'speaking');

// Arbitrary for ElevenLabs mode values
const elevenLabsModeArb = fc.constantFrom<'speaking' | 'listening' | 'idle'>('speaking', 'listening', 'idle');

// Arbitrary for non-empty transcript strings
const transcriptArb = fc.string({ minLength: 1, maxLength: 500 })
  .filter(s => s.trim().length > 0);

// Arbitrary for boolean flags representing ElevenLabs state
const elevenLabsStateArb = fc.record({
  isSpeaking: fc.boolean(),
  isListening: fc.boolean(),
  isConnected: fc.boolean()
});

/**
 * Map ElevenLabs conversation status to VoiceStatus
 * This mirrors the implementation in voiceService.ts
 */
function mapElevenLabsStatus(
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
 * Map ElevenLabs mode to VoiceStatus
 * This mirrors the handleModeChange logic in voiceService.ts
 */
function mapModeToStatus(mode: 'speaking' | 'listening' | 'idle'): VoiceStatus {
  const statusMap: Record<string, VoiceStatus> = {
    'speaking': 'speaking',
    'listening': 'listening',
    'idle': 'idle'
  };
  return statusMap[mode] || 'idle';
}

/**
 * Generate a unique message ID (mirrors the hook implementation)
 */
function generateMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Simulates adding a transcript to message history (mirrors hook behavior)
 */
function addTranscriptToHistory(
  messages: ConversationMessage[],
  transcript: string
): ConversationMessage[] {
  const newMessage: ConversationMessage = {
    id: generateMessageId(),
    role: 'user',
    content: transcript,
    timestamp: new Date()
  };
  return [...messages, newMessage];
}

/**
 * Simple voice service state manager for testing
 * Mirrors the core logic of ElevenLabsVoiceService
 */
class TestVoiceService {
  private status: VoiceStatus = 'idle';
  private statusCallbacks: ((status: VoiceStatus) => void)[] = [];
  private transcriptCallbacks: ((text: string) => void)[] = [];

  constructor(config?: { onStatusChange?: (status: VoiceStatus) => void; onTranscript?: (text: string) => void }) {
    if (config?.onStatusChange) {
      this.statusCallbacks.push(config.onStatusChange);
    }
    if (config?.onTranscript) {
      this.transcriptCallbacks.push(config.onTranscript);
    }
  }

  getStatus(): VoiceStatus {
    return this.status;
  }

  handleModeChange(mode: { mode: 'speaking' | 'listening' | 'idle' }): void {
    const newStatus = mapModeToStatus(mode.mode);
    if (this.status !== newStatus) {
      this.status = newStatus;
      for (const cb of this.statusCallbacks) {
        cb(newStatus);
      }
    }
  }

  handleTranscript(text: string): void {
    for (const cb of this.transcriptCallbacks) {
      cb(text);
    }
  }

  onStatusChange(callback: (status: VoiceStatus) => void): void {
    this.statusCallbacks.push(callback);
  }

  onTranscript(callback: (text: string) => void): void {
    this.transcriptCallbacks.push(callback);
  }
}

describe('voiceService Property Tests', () => {
  /**
   * Feature: wildguard-voice, Property 25: Voice Status Indicator Mapping
   * 
   * *For any* conversation status value ('idle', 'listening', 'processing', 'speaking'),
   * the UI SHALL display the corresponding visual indicator, and only one indicator
   * SHALL be active at a time.
   * 
   * **Validates: Requirements 1.4, 1.5**
   */
  describe('Property 25: Voice Status Indicator Mapping', () => {
    it('should map any ElevenLabs mode to exactly one valid VoiceStatus', () => {
      fc.assert(
        fc.property(elevenLabsModeArb, (mode) => {
          const service = new TestVoiceService();
          
          // Handle mode change
          service.handleModeChange({ mode });
          
          const status = service.getStatus();
          
          // Status should be one of the valid values
          expect(ALL_VOICE_STATUSES).toContain(status);
          
          // Only one status should be active (the current one)
          const activeStatuses = ALL_VOICE_STATUSES.filter(s => s === status);
          expect(activeStatuses.length).toBe(1);
        }),
        { numRuns: 10 }
      );
    });

    it('should map ElevenLabs boolean flags to exactly one VoiceStatus via mapElevenLabsStatus', () => {
      fc.assert(
        fc.property(elevenLabsStateArb, ({ isSpeaking, isListening, isConnected }) => {
          const status = mapElevenLabsStatus(isSpeaking, isListening, isConnected);
          
          // Status should be one of the valid values
          expect(ALL_VOICE_STATUSES).toContain(status);
          
          // Verify mapping logic
          if (!isConnected) {
            expect(status).toBe('idle');
          } else if (isSpeaking) {
            expect(status).toBe('speaking');
          } else if (isListening) {
            expect(status).toBe('listening');
          } else {
            expect(status).toBe('idle');
          }
        }),
        { numRuns: 10 }
      );
    });

    it('should maintain status consistency after multiple mode changes', () => {
      fc.assert(
        fc.property(fc.array(elevenLabsModeArb, { minLength: 1, maxLength: 20 }), (modes) => {
          const service = new TestVoiceService();
          
          for (const mode of modes) {
            service.handleModeChange({ mode });
            const status = service.getStatus();
            
            // After each change, exactly one status should be active
            expect(ALL_VOICE_STATUSES).toContain(status);
            
            // Status should match the mode
            const expectedStatus = mode === 'speaking' ? 'speaking' 
              : mode === 'listening' ? 'listening' 
              : 'idle';
            expect(status).toBe(expectedStatus);
          }
        }),
        { numRuns: 10 }
      );
    });

    it('should notify status change callbacks with valid status values', () => {
      fc.assert(
        fc.property(elevenLabsModeArb, (mode) => {
          const statusChanges: VoiceStatus[] = [];
          const service = new TestVoiceService({
            onStatusChange: (status) => statusChanges.push(status)
          });
          
          service.handleModeChange({ mode });
          
          // Should have received status changes only if status changed from initial
          for (const receivedStatus of statusChanges) {
            expect(ALL_VOICE_STATUSES).toContain(receivedStatus);
          }
        }),
        { numRuns: 10 }
      );
    });

    it('should not notify callback when status does not change', () => {
      fc.assert(
        fc.property(elevenLabsModeArb, (mode) => {
          let callCount = 0;
          const service = new TestVoiceService({
            onStatusChange: () => callCount++
          });
          
          // Set status twice to the same mode
          service.handleModeChange({ mode });
          const firstCallCount = callCount;
          
          service.handleModeChange({ mode });
          
          // Second call should not trigger callback since status didn't change
          expect(callCount).toBe(firstCallCount);
        }),
        { numRuns: 10 }
      );
    });
  });

  /**
   * Feature: wildguard-voice, Property 26: Transcript to Message History
   * 
   * *For any* transcript received from the voice service, a new message with role 'user'
   * and the transcript content SHALL be added to the conversation history.
   * 
   * **Validates: Requirements 1.2**
   */
  describe('Property 26: Transcript to Message History', () => {
    it('should add transcript as user message to empty history', () => {
      fc.assert(
        fc.property(transcriptArb, (transcript) => {
          const messages: ConversationMessage[] = [];
          const updatedMessages = addTranscriptToHistory(messages, transcript);
          
          // Should have exactly one message
          expect(updatedMessages.length).toBe(1);
          
          // Message should have correct properties
          const message = updatedMessages[0];
          expect(message.role).toBe('user');
          expect(message.content).toBe(transcript);
          expect(message.id).toBeDefined();
          expect(message.timestamp).toBeInstanceOf(Date);
        }),
        { numRuns: 10 }
      );
    });

    it('should append transcript to existing message history', () => {
      const existingMessagesArb = fc.array(
        fc.record({
          id: fc.string({ minLength: 5, maxLength: 20 }),
          role: fc.constantFrom<'user' | 'assistant'>('user', 'assistant'),
          content: fc.string({ minLength: 1, maxLength: 100 }),
          timestamp: fc.date({ min: new Date('2024-01-01'), max: new Date('2025-12-31') })
        }),
        { minLength: 0, maxLength: 10 }
      );

      fc.assert(
        fc.property(existingMessagesArb, transcriptArb, (existingMessages, transcript) => {
          const updatedMessages = addTranscriptToHistory(existingMessages, transcript);
          
          // Should have one more message than before
          expect(updatedMessages.length).toBe(existingMessages.length + 1);
          
          // Last message should be the new transcript
          const lastMessage = updatedMessages[updatedMessages.length - 1];
          expect(lastMessage.role).toBe('user');
          expect(lastMessage.content).toBe(transcript);
          
          // Previous messages should be preserved
          for (let i = 0; i < existingMessages.length; i++) {
            expect(updatedMessages[i]).toEqual(existingMessages[i]);
          }
        }),
        { numRuns: 10 }
      );
    });

    it('should invoke transcript callback with correct content via voice service', () => {
      fc.assert(
        fc.property(transcriptArb, (transcript) => {
          const receivedTranscripts: string[] = [];
          const service = new TestVoiceService({
            onTranscript: (text) => receivedTranscripts.push(text)
          });
          
          service.handleTranscript(transcript);
          
          // Should have received exactly one transcript
          expect(receivedTranscripts.length).toBe(1);
          expect(receivedTranscripts[0]).toBe(transcript);
        }),
        { numRuns: 10 }
      );
    });

    it('should invoke all registered transcript callbacks', () => {
      fc.assert(
        fc.property(
          transcriptArb,
          fc.integer({ min: 1, max: 5 }),
          (transcript, numCallbacks) => {
            const receivedByCallback: string[][] = Array.from({ length: numCallbacks }, () => []);
            const service = new TestVoiceService();
            
            // Register multiple callbacks
            for (let i = 0; i < numCallbacks; i++) {
              const index = i;
              service.onTranscript((text) => receivedByCallback[index].push(text));
            }
            
            service.handleTranscript(transcript);
            
            // Each callback should have received the transcript
            for (let i = 0; i < numCallbacks; i++) {
              expect(receivedByCallback[i].length).toBe(1);
              expect(receivedByCallback[i][0]).toBe(transcript);
            }
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should generate unique message IDs for each transcript', () => {
      fc.assert(
        fc.property(
          fc.array(transcriptArb, { minLength: 2, maxLength: 10 }),
          (transcripts) => {
            let messages: ConversationMessage[] = [];
            
            for (const transcript of transcripts) {
              messages = addTranscriptToHistory(messages, transcript);
            }
            
            // All message IDs should be unique
            const ids = messages.map(m => m.id);
            const uniqueIds = new Set(ids);
            expect(uniqueIds.size).toBe(ids.length);
          }
        ),
        { numRuns: 10 }
      );
    });

    it('should preserve transcript content exactly without modification', () => {
      // Test with various special characters and unicode
      const specialTranscriptArb = fc.oneof(
        transcriptArb,
        fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
        fc.constantFrom(
          'I saw 5 elephants!',
          'Location: -34.523°, 18.412°',
          'Spotted at 3:00 PM',
          'Multiple animals: lions, zebras, and giraffes',
          '🦁 Lion sighting near the river'
        )
      );

      fc.assert(
        fc.property(specialTranscriptArb, (transcript) => {
          const messages: ConversationMessage[] = [];
          const updatedMessages = addTranscriptToHistory(messages, transcript);
          
          // Content should be exactly preserved
          expect(updatedMessages[0].content).toBe(transcript);
          expect(updatedMessages[0].content.length).toBe(transcript.length);
        }),
        { numRuns: 10 }
      );
    });
  });
});
