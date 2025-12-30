/**
 * Conversation Engine
 * 
 * Implements the ConversationEngine interface for processing wildlife sighting reports.
 * Handles multi-turn conversations, data extraction, and action determination.
 * 
 * Requirements: 2.5, 2.6, 3.1, 3.2, 3.4, 3.5 - Conversation management and data extraction
 */

import { 
  GroqMessage, 
  ExtractedSightingData, 
  Sighting, 
  Threat, 
  PredictionZone 
} from '../types';
import { GroqClient, createGroqClient } from './groqClient';
import { normalizeSpecies } from '../utils/speciesNormalizer';
import { parseCoordinates } from '../utils/coordinateParser';
import { extractCount, extractCountWithDetails } from '../utils/countExtractor';
import { parseTime } from '../utils/timeParser';

/** Action types for conversation flow */
export type ConversationAction = 'continue' | 'confirm' | 'save' | 'query';

/** Result of processing a message */
export interface ProcessMessageResult {
  response: string;
  extractedData: ExtractedSightingData;
  action: ConversationAction;
}

/** Parsed JSON data from Groq response */
interface ParsedGroqData {
  extracted: {
    species?: string | null;
    count?: number | null;
    coordinates?: { lat: number; lng: number } | null;
    time?: string | null;
    observations?: string | null;
    threatIndicators?: string[];
  };
  action: ConversationAction;
  missingFields?: string[];
}

/** Required fields for a complete sighting */
export const REQUIRED_FIELDS = ['species', 'count', 'coordinates'] as const;

/** Threshold for significant count difference (50%) */
const COUNT_DIFF_THRESHOLD = 0.5;

/** Threshold for significant coordinate difference (1km in degrees, approx) */
const COORD_DIFF_THRESHOLD = 0.009;


/**
 * Conversation Engine for wildlife sighting reports
 */
export class ConversationEngine {
  private groqClient: GroqClient;

  constructor(groqClient?: GroqClient) {
    this.groqClient = groqClient ?? createGroqClient();
  }

  /**
   * Processes a user message and returns a response with extracted data
   */
  async processMessage(
    userMessage: string,
    conversationHistory: GroqMessage[],
    pendingSighting: Partial<Sighting> | null
  ): Promise<ProcessMessageResult> {
    const messages = this.buildMessages(userMessage, conversationHistory, pendingSighting);
    const rawResponse = await this.groqClient.chat(messages);
    const { textResponse, parsedData } = this.parseResponse(rawResponse);
    const extractedData = this.extractDataFromMessage(userMessage, parsedData);
    const mergedData = this.mergeWithPending(extractedData, pendingSighting);
    const action = this.determineAction(parsedData, mergedData, pendingSighting);
    
    return { response: textResponse, extractedData: mergedData, action };
  }

  /**
   * Analyzes patterns in sightings and threats to identify risk zones
   */
  async analyzePatterns(sightings: Sighting[], threats: Threat[]): Promise<PredictionZone[]> {
    if (sightings.length < 10 || threats.length < 2) {
      return [];
    }
    const analysisPrompt = this.buildAnalysisPrompt(sightings, threats);
    const messages: GroqMessage[] = [{ role: 'user', content: analysisPrompt }];
    const response = await this.groqClient.chat(messages);
    return this.parseAnalysisResponse(response);
  }

  private buildMessages(
    userMessage: string,
    conversationHistory: GroqMessage[],
    pendingSighting: Partial<Sighting> | null
  ): GroqMessage[] {
    const messages: GroqMessage[] = [...conversationHistory];
    if (pendingSighting && Object.keys(pendingSighting).length > 0) {
      messages.push({ role: 'system', content: this.buildPendingContext(pendingSighting) });
    }
    messages.push({ role: 'user', content: userMessage });
    return messages;
  }

  private buildPendingContext(pendingSighting: Partial<Sighting>): string {
    const fields: string[] = [];
    if (pendingSighting.species) fields.push(`Species: ${pendingSighting.species}`);
    if (pendingSighting.count !== undefined) fields.push(`Count: ${pendingSighting.count}`);
    if (pendingSighting.lat !== undefined && pendingSighting.lng !== undefined) {
      fields.push(`Location: ${pendingSighting.lat}, ${pendingSighting.lng}`);
    }
    if (pendingSighting.timestamp) fields.push(`Time: ${pendingSighting.timestamp.toISOString()}`);
    if (pendingSighting.observations) fields.push(`Observations: ${pendingSighting.observations}`);
    return `Current sighting data collected so far:\n${fields.join('\n')}\n\nContinue collecting any missing information.`;
  }


  private parseResponse(rawResponse: string): { textResponse: string; parsedData: ParsedGroqData | null } {
    const jsonMatch = rawResponse.match(/```json\s*([\s\S]*?)\s*```/);
    let textResponse = rawResponse;
    let parsedData: ParsedGroqData | null = null;
    
    if (jsonMatch && jsonMatch[1]) {
      try {
        parsedData = JSON.parse(jsonMatch[1]) as ParsedGroqData;
        textResponse = rawResponse.replace(/```json\s*[\s\S]*?\s*```/, '').trim();
      } catch {
        parsedData = null;
      }
    }
    return { textResponse, parsedData };
  }

  private extractDataFromMessage(userMessage: string, parsedData: ParsedGroqData | null): ExtractedSightingData {
    const extracted: ExtractedSightingData = { confidence: 0 };

    if (parsedData?.extracted) {
      const groqExtracted = parsedData.extracted;
      if (groqExtracted.species) {
        const normalized = normalizeSpecies(groqExtracted.species);
        if (normalized) extracted.species = normalized;
      }
      // Only set count if Groq actually extracted a count (not null)
      if (typeof groqExtracted.count === 'number' && groqExtracted.count > 0) {
        extracted.count = groqExtracted.count;
      }
      if (groqExtracted.coordinates) {
        extracted.coordinates = groqExtracted.coordinates;
      }
      if (groqExtracted.time) {
        const parsedTime = new Date(groqExtracted.time);
        if (!isNaN(parsedTime.getTime())) extracted.time = parsedTime;
      }
      if (groqExtracted.observations) extracted.observations = groqExtracted.observations;
      if (groqExtracted.threatIndicators?.length) {
        extracted.threatIndicators = groqExtracted.threatIndicators;
      }
    }

    this.extractFromUserMessage(userMessage, extracted);
    extracted.confidence = this.calculateConfidence(extracted);
    return extracted;
  }

  private extractFromUserMessage(userMessage: string, extracted: ExtractedSightingData): void {
    if (!extracted.species) {
      const species = normalizeSpecies(userMessage);
      if (species) extracted.species = species;
    }
    if (extracted.count === undefined) {
      const count = extractCount(userMessage);
      // Only use extracted count if it's not just from articles "a" or "an"
      // and if the message seems to be specifically about count
      if (count !== null && count !== 1) {
        extracted.count = count;
      } else if (count === 1) {
        // For count of 1, check if it's from a meaningful count expression
        // not just from articles "a" or "an"
        const countDetails = extractCountWithDetails(userMessage);
        if (countDetails.matchType === 'numeric' || 
            countDetails.matchType === 'word' ||
            (countDetails.matchType === 'collective' && 
             !userMessage.toLowerCase().match(/\b(a|an)\s+\w+/))) {
          extracted.count = count;
        }
      }
    }
    if (!extracted.coordinates) {
      const coordResult = parseCoordinates(userMessage);
      if (coordResult.success && coordResult.coordinates) {
        extracted.coordinates = coordResult.coordinates;
      }
    }
    if (!extracted.time) {
      const time = parseTime(userMessage);
      if (time) extracted.time = time;
    }
  }


  private mergeWithPending(
    extracted: ExtractedSightingData,
    pendingSighting: Partial<Sighting> | null
  ): ExtractedSightingData {
    if (!pendingSighting) return extracted;

    const merged: ExtractedSightingData = { ...extracted };
    if (!merged.species && pendingSighting.species) merged.species = pendingSighting.species;
    if (merged.count === undefined && pendingSighting.count !== undefined) {
      merged.count = pendingSighting.count;
    }
    if (!merged.coordinates && pendingSighting.lat !== undefined && pendingSighting.lng !== undefined) {
      merged.coordinates = { lat: pendingSighting.lat, lng: pendingSighting.lng };
    }
    if (!merged.time && pendingSighting.timestamp) merged.time = pendingSighting.timestamp;
    if (!merged.observations && pendingSighting.observations) {
      merged.observations = pendingSighting.observations;
    }
    merged.confidence = this.calculateConfidence(merged);
    return merged;
  }

  private determineAction(
    parsedData: ParsedGroqData | null,
    mergedData: ExtractedSightingData,
    pendingSighting: Partial<Sighting> | null
  ): ConversationAction {
    if (parsedData?.action) {
      const groqAction = parsedData.action;
      if (groqAction === 'save') {
        return this.hasAllRequiredFields(mergedData) ? 'save' : 'confirm';
      }
      if (groqAction === 'confirm') {
        return this.hasAllRequiredFields(mergedData) ? 'confirm' : 'continue';
      }
      return groqAction;
    }
    
    if (this.hasAllRequiredFields(mergedData)) {
      if (pendingSighting && this.hasContradictions(mergedData, pendingSighting)) {
        return 'continue';
      }
      return 'confirm';
    }
    return 'continue';
  }

  private hasAllRequiredFields(data: ExtractedSightingData): boolean {
    return !!(data.species && data.count !== undefined && data.coordinates);
  }

  private hasContradictions(extracted: ExtractedSightingData, pending: Partial<Sighting>): boolean {
    // Check count contradiction (>50% difference)
    if (extracted.count !== undefined && pending.count !== undefined) {
      const diff = Math.abs(extracted.count - pending.count);
      const avg = (extracted.count + pending.count) / 2;
      if (avg > 0 && diff / avg > COUNT_DIFF_THRESHOLD) return true;
    }
    
    // Check coordinate contradiction (>1km difference)
    if (extracted.coordinates && pending.lat !== undefined && pending.lng !== undefined) {
      const latDiff = Math.abs(extracted.coordinates.lat - pending.lat);
      const lngDiff = Math.abs(extracted.coordinates.lng - pending.lng);
      if (latDiff > COORD_DIFF_THRESHOLD || lngDiff > COORD_DIFF_THRESHOLD) return true;
    }
    
    return false;
  }


  private calculateConfidence(data: ExtractedSightingData): number {
    let score = 0;
    const weights = { species: 0.3, count: 0.2, coordinates: 0.3, time: 0.1, observations: 0.1 };
    
    if (data.species) score += weights.species;
    if (data.count !== undefined) score += weights.count;
    if (data.coordinates) score += weights.coordinates;
    if (data.time) score += weights.time;
    if (data.observations) score += weights.observations;
    
    return score;
  }

  private buildAnalysisPrompt(sightings: Sighting[], threats: Threat[]): string {
    const sightingSummary = sightings.slice(0, 50).map(s => 
      `${s.species} (${s.count}) at ${s.geohash} on ${s.timestamp.toISOString()}`
    ).join('\n');
    
    const threatSummary = threats.slice(0, 20).map(t =>
      `${t.type} (${t.count}) at ${t.geohash} on ${t.timestamp.toISOString()}`
    ).join('\n');

    return `Analyze the following wildlife sighting and threat data to identify high-risk zones.

Recent Sightings:
${sightingSummary}

Recent Threats:
${threatSummary}

Identify areas with high poaching risk based on:
1. Concentration of endangered species
2. Proximity to recent threats
3. Patterns in timing and location

Return your analysis as JSON:
\`\`\`json
{
  "zones": [
    {
      "geohash": "5-char geohash",
      "riskScore": 0.0-1.0,
      "confidence": 0.0-1.0,
      "recommendedAction": "description of recommended patrol action"
    }
  ]
}
\`\`\``;
  }

  private parseAnalysisResponse(response: string): PredictionZone[] {
    const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
    if (!jsonMatch || !jsonMatch[1]) return [];
    
    try {
      const parsed = JSON.parse(jsonMatch[1]) as { zones: PredictionZone[] };
      return (parsed.zones || []).filter(z => 
        z.geohash && 
        typeof z.riskScore === 'number' && 
        z.riskScore >= 0 && z.riskScore <= 1 &&
        typeof z.confidence === 'number' &&
        z.confidence >= 0 && z.confidence <= 1 &&
        z.recommendedAction
      );
    } catch {
      return [];
    }
  }
}

/**
 * Creates a conversation engine instance
 */
export function createConversationEngine(groqClient?: GroqClient): ConversationEngine {
  return new ConversationEngine(groqClient);
}

/**
 * Checks if extracted data has all required fields for saving
 */
export function isReadyToSave(data: ExtractedSightingData): boolean {
  return !!(data.species && data.count !== undefined && data.coordinates);
}

/**
 * Gets the list of missing required fields
 */
export function getMissingFields(data: ExtractedSightingData): string[] {
  const missing: string[] = [];
  if (!data.species) missing.push('species');
  if (data.count === undefined) missing.push('count');
  if (!data.coordinates) missing.push('coordinates');
  return missing;
}
