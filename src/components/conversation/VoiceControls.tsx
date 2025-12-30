/**
 * VoiceControls Component
 * 
 * Provides controls for voice conversation including:
 * - Connect/disconnect button
 * - Listening/speaking/idle state buttons
 * - Interrupt capability during bot speech
 * 
 * Requirements: 1.4, 1.5 - Display visual indicators and allow interruption
 */

import type { VoiceStatus } from '../../types';

export interface VoiceControlsProps {
  status: VoiceStatus;
  isConnected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onInterrupt?: () => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Microphone icon for listening state
 */
function MicrophoneIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
      />
    </svg>
  );
}

/**
 * Stop/interrupt icon
 */
function StopIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
  );
}

/**
 * Phone/connect icon
 */
function PhoneIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
      />
    </svg>
  );
}

/**
 * Disconnect/hang up icon
 */
function PhoneOffIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z"
      />
    </svg>
  );
}

/**
 * VoiceControls Component
 * 
 * Renders voice control buttons based on connection and conversation state.
 */
export function VoiceControls({
  status,
  isConnected,
  onConnect,
  onDisconnect,
  onInterrupt,
  disabled = false,
  className = ''
}: VoiceControlsProps) {
  const isSpeaking = status === 'speaking';
  const isListening = status === 'listening';
  const isProcessing = status === 'processing';

  // Handle keyboard events for all buttons
  const handleKeyDown = (event: React.KeyboardEvent, action: () => void) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      action();
    }
  };

  return (
    <div className={`flex items-center justify-center gap-4 p-4 ${className}`} role="group" aria-label="Voice controls">
      {/* Connect/Disconnect Button */}
      {!isConnected ? (
        <button
          onClick={onConnect}
          onKeyDown={(e) => handleKeyDown(e, onConnect)}
          disabled={disabled}
          className="flex items-center justify-center w-14 h-14 min-w-[44px] min-h-[44px] touch-target rounded-full bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
          aria-label="Start voice conversation"
          tabIndex={0}
        >
          <PhoneIcon className="w-6 h-6" />
        </button>
      ) : (
        <>
          {/* Status indicator button - shows current state */}
          <div
            className={`flex items-center justify-center w-14 h-14 min-w-[44px] min-h-[44px] touch-target rounded-full transition-colors ${
              isListening
                ? 'bg-emerald-600 animate-pulse'
                : isSpeaking
                ? 'bg-blue-600'
                : isProcessing
                ? 'bg-amber-600 animate-pulse'
                : 'bg-zinc-700'
            }`}
            role="status"
            aria-label={`Voice status: ${status}`}
            aria-live="polite"
          >
            <MicrophoneIcon className="w-6 h-6 text-white" />
          </div>

          {/* Interrupt button - shown during speaking */}
          {isSpeaking && onInterrupt && (
            <button
              onClick={onInterrupt}
              onKeyDown={(e) => handleKeyDown(e, onInterrupt)}
              className="flex items-center justify-center w-12 h-12 min-w-[44px] min-h-[44px] touch-target rounded-full bg-amber-600 hover:bg-amber-500 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
              aria-label="Interrupt assistant"
              tabIndex={0}
            >
              <StopIcon className="w-5 h-5" />
            </button>
          )}

          {/* Disconnect button */}
          <button
            onClick={onDisconnect}
            onKeyDown={(e) => handleKeyDown(e, onDisconnect)}
            disabled={disabled}
            className="flex items-center justify-center w-14 h-14 min-w-[44px] min-h-[44px] touch-target rounded-full bg-red-600 hover:bg-red-500 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-2 focus:ring-offset-zinc-900"
            aria-label="End voice conversation"
            tabIndex={0}
          >
            <PhoneOffIcon className="w-6 h-6" />
          </button>
        </>
      )}
    </div>
  );
}

export default VoiceControls;
