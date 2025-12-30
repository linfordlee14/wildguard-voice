/**
 * StatusIndicator Component
 * 
 * Visual indicators for conversation states:
 * - idle: Neutral state, ready to start
 * - listening: Actively listening for user speech
 * - processing: Processing user input
 * - speaking: Assistant is speaking
 * 
 * Animated indicators for active states.
 * 
 * Requirements: 1.4, 1.5 - Display visual indicators for listening/speaking states
 */

import type { VoiceStatus } from '../../types';

export interface StatusIndicatorProps {
  status: VoiceStatus;
  className?: string;
}

/**
 * Status configuration for each state
 */
const STATUS_CONFIG: Record<VoiceStatus, {
  label: string;
  color: string;
  bgColor: string;
  animate: boolean;
}> = {
  idle: {
    label: 'Ready',
    color: 'text-zinc-400',
    bgColor: 'bg-zinc-600',
    animate: false
  },
  listening: {
    label: 'Listening...',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500',
    animate: true
  },
  processing: {
    label: 'Processing...',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500',
    animate: true
  },
  speaking: {
    label: 'Speaking...',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500',
    animate: true
  }
};

/**
 * Animated pulse rings for active states
 */
function PulseRings({ color }: { color: string }) {
  return (
    <>
      <span
        className={`absolute inset-0 rounded-full ${color} opacity-75 animate-ping`}
        style={{ animationDuration: '1.5s' }}
      />
      <span
        className={`absolute inset-0 rounded-full ${color} opacity-50 animate-ping`}
        style={{ animationDuration: '2s', animationDelay: '0.5s' }}
      />
    </>
  );
}

/**
 * Sound wave animation for speaking state
 */
function SoundWaves() {
  return (
    <div 
      className="flex items-center justify-center gap-0.5 h-4"
      aria-hidden="true"
      role="img"
      aria-label="Sound waves indicating speech"
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="w-0.5 bg-blue-400 rounded-full animate-soundwave"
          style={{
            animationDelay: `${i * 0.1}s`,
            height: '100%'
          }}
        />
      ))}
    </div>
  );
}

/**
 * Microphone wave animation for listening state
 */
function ListeningWaves() {
  return (
    <div 
      className="flex items-center justify-center gap-0.5 h-4"
      aria-hidden="true"
      role="img"
      aria-label="Sound waves indicating listening"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1 bg-emerald-400 rounded-full animate-soundwave"
          style={{
            animationDelay: `${i * 0.15}s`,
            height: '100%'
          }}
        />
      ))}
    </div>
  );
}

/**
 * StatusIndicator Component
 * 
 * Displays the current conversation status with visual feedback.
 * Only one indicator is active at a time.
 */
export function StatusIndicator({ status, className = '' }: StatusIndicatorProps) {
  const config = STATUS_CONFIG[status];

  return (
    <div
      className={`flex items-center gap-3 px-4 py-2 ${className}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label={`Voice assistant status: ${config.label}`}
    >
      {/* Status dot with animation */}
      <div 
        className="relative flex items-center justify-center w-8 h-8"
        aria-hidden="true"
      >
        {config.animate && <PulseRings color={config.bgColor} />}
        <span
          className={`relative w-3 h-3 rounded-full ${config.bgColor}`}
        />
      </div>

      {/* Status label and animation */}
      <div className="flex flex-col">
        <span className={`text-sm font-medium ${config.color}`}>
          {config.label}
        </span>
        
        {/* Additional visual feedback for active states */}
        {status === 'speaking' && <SoundWaves />}
        {status === 'listening' && <ListeningWaves />}
        {status === 'processing' && (
          <span className="text-xs text-zinc-500" aria-live="polite">
            Analyzing your message...
          </span>
        )}
      </div>
    </div>
  );
}

export default StatusIndicator;
