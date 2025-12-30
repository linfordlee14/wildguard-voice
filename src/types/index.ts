// Voice conversation types
export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  audioUrl?: string;
}

export interface ConversationState {
  status: 'idle' | 'listening' | 'processing' | 'speaking';
  messages: ConversationMessage[];
  pendingSighting: Partial<Sighting> | null;
}

// Sighting data types
export interface Sighting {
  id: string;
  species: string;
  count: number;
  lat: number;
  lng: number;
  geohash: string;
  timestamp: Date;
  observations: string;
  rangerId: string;
  threatLevel: 'low' | 'medium' | 'high';
  hasCalves?: boolean;
  behavioralNotes?: string;
}

export interface Threat {
  id: string;
  type: 'snare_trap' | 'poaching_evidence' | 'vehicle_tracks' | 'gunshots' | 'other';
  count: number;
  lat: number;
  lng: number;
  geohash: string;
  timestamp: Date;
  status: 'reported' | 'investigating' | 'resolved';
  rangerId: string;
  description?: string;
}

// Groq conversation types
export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ExtractedSightingData {
  species?: string;
  count?: number;
  coordinates?: { lat: number; lng: number };
  time?: Date;
  observations?: string;
  threatIndicators?: string[];
  confidence: number;
}

// Dashboard types
export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

export interface PredictionZone {
  geohash: string;
  riskScore: number;
  confidence: number;
  recommendedAction: string;
}

// Coordinate type for utility functions
export interface Coordinates {
  lat: number;
  lng: number;
}

// Voice service types
export type VoiceStatus = ConversationState['status'];

export interface VoiceServiceConfig {
  agentId: string;
  onTranscript?: (text: string) => void;
  onStatusChange?: (status: VoiceStatus) => void;
  onAssistantMessage?: (text: string) => void;
  onError?: (error: Error) => void;
}

export interface VoiceService {
  connect(): Promise<void>;
  disconnect(): void;
  startListening(): void;
  stopListening(): void;
  speak(text: string): Promise<void>;
  onTranscript(callback: (text: string) => void): void;
  onStatusChange(callback: (status: VoiceStatus) => void): void;
  getStatus(): VoiceStatus;
  isConnected(): boolean;
}
