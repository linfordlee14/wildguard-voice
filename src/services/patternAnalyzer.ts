/**
 * Pattern Analyzer Service
 * 
 * Analyzes sighting and threat patterns using Groq AI to identify risk zones
 * and generate predictive insights for wildlife conservation.
 * 
 * Requirements: 10.1, 10.3 - Predictive analytics and risk zone identification
 */

import { GroqClient, createGroqClient } from './groqClient';
import { Sighting, Threat, PredictionZone, GroqMessage } from '../types';
import { encodeGeohash, decodeGeohash, calculateDistance } from '../utils/geoService';

/**
 * Configuration for pattern analysis
 */
export interface PatternAnalysisConfig {
  minSightingsForAnalysis: number;
  minThreatsForAnalysis: number;
  analysisTimeWindowDays: number;
  riskZonePrecision: number;
  maxRiskZones: number;
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: PatternAnalysisConfig = {
  minSightingsForAnalysis: 10,
  minThreatsForAnalysis: 2,
  analysisTimeWindowDays: 30,
  riskZonePrecision: 4, // ~20km precision for risk zones
  maxRiskZones: 10,
};

/**
 * System prompt for pattern analysis
 */
const PATTERN_ANALYSIS_PROMPT = `You are an AI wildlife conservation analyst. Your task is to analyze wildlife sighting and threat data to identify high-risk zones that require increased ranger patrols.

Analyze the provided data and identify areas with:
1. High threat density (multiple threats in close proximity)
2. Valuable wildlife concentrations (endangered species, breeding areas)
3. Patterns indicating poaching activity or habitat disruption
4. Areas where threats and valuable wildlife overlap

For each high-risk zone identified, provide:
- A geohash representing the zone center
- A risk score from 0.0 to 1.0 (1.0 being highest risk)
- A confidence score from 0.0 to 1.0 (1.0 being most confident)
- A specific recommended action for rangers

Consider factors like:
- Threat types (snare traps, poaching evidence are high priority)
- Species vulnerability (rhinos, elephants are high value targets)
- Temporal patterns (recent activity is more concerning)
- Spatial clustering (multiple incidents in same area)

Respond with a JSON array of risk zones:
\`\`\`json
[
  {
    "geohash": "string",
    "riskScore": number,
    "confidence": number,
    "recommendedAction": "string"
  }
]
\`\`\``;

/**
 * Data summary for analysis
 */
interface AnalysisData {
  sightings: Array<{
    species: string;
    count: number;
    geohash: string;
    timestamp: string;
    threatLevel: string;
    observations: string;
  }>;
  threats: Array<{
    type: string;
    count: number;
    geohash: string;
    timestamp: string;
    status: string;
    description?: string;
  }>;
  timeWindow: string;
  totalSightings: number;
  totalThreats: number;
}

/**
 * Pattern analyzer service for wildlife conservation
 */
export class PatternAnalyzer {
  private groqClient: GroqClient;
  private config: PatternAnalysisConfig;

  constructor(config: Partial<PatternAnalysisConfig> = {}) {
    this.groqClient = createGroqClient();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Analyzes sighting and threat patterns to identify risk zones
   * @param sightings - Array of wildlife sightings
   * @param threats - Array of conservation threats
   * @returns Promise resolving to array of prediction zones
   */
  async analyzePatterns(sightings: Sighting[], threats: Threat[]): Promise<PredictionZone[]> {
    // Filter data to recent time window
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.analysisTimeWindowDays);

    const recentSightings = sightings.filter(s => s.timestamp >= cutoffDate);
    const recentThreats = threats.filter(t => t.timestamp >= cutoffDate);

    // Check if we have sufficient data for analysis
    if (recentSightings.length < this.config.minSightingsForAnalysis || 
        recentThreats.length < this.config.minThreatsForAnalysis) {
      return [];
    }

    // Prepare data for analysis
    const analysisData = this.prepareAnalysisData(recentSightings, recentThreats);

    // Generate analysis prompt
    const messages: GroqMessage[] = [
      { role: 'system', content: PATTERN_ANALYSIS_PROMPT },
      { 
        role: 'user', 
        content: `Analyze this wildlife conservation data and identify high-risk zones:\n\n${JSON.stringify(analysisData, null, 2)}` 
      }
    ];

    try {
      // Get analysis from Groq
      const response = await this.groqClient.chat(messages);
      
      // Parse the response
      const riskZones = this.parseAnalysisResponse(response);
      
      // Validate and filter results
      return this.validateRiskZones(riskZones);
    } catch (error) {
      console.error('Pattern analysis failed:', error);
      // Return empty array on failure rather than throwing
      return [];
    }
  }

  /**
   * Prepares sighting and threat data for analysis
   */
  private prepareAnalysisData(sightings: Sighting[], threats: Threat[]): AnalysisData {
    return {
      sightings: sightings.map(s => ({
        species: s.species,
        count: s.count,
        geohash: s.geohash.substring(0, this.config.riskZonePrecision),
        timestamp: s.timestamp.toISOString(),
        threatLevel: s.threatLevel,
        observations: s.observations
      })),
      threats: threats.map(t => ({
        type: t.type,
        count: t.count,
        geohash: t.geohash.substring(0, this.config.riskZonePrecision),
        timestamp: t.timestamp.toISOString(),
        status: t.status,
        description: t.description
      })),
      timeWindow: `${this.config.analysisTimeWindowDays} days`,
      totalSightings: sightings.length,
      totalThreats: threats.length
    };
  }

  /**
   * Parses the Groq response to extract risk zones
   */
  private parseAnalysisResponse(response: string): PredictionZone[] {
    try {
      // Extract JSON from response
      const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[1]);
      
      if (!Array.isArray(parsed)) {
        throw new Error('Response is not an array');
      }

      return parsed.map((zone: any) => ({
        geohash: zone.geohash,
        riskScore: zone.riskScore,
        confidence: zone.confidence,
        recommendedAction: zone.recommendedAction
      }));
    } catch (error) {
      console.error('Failed to parse analysis response:', error);
      return [];
    }
  }

  /**
   * Validates and filters risk zones
   */
  private validateRiskZones(zones: PredictionZone[]): PredictionZone[] {
    return zones
      .filter(zone => this.isValidRiskZone(zone))
      .sort((a, b) => b.riskScore - a.riskScore) // Sort by risk score descending
      .slice(0, this.config.maxRiskZones); // Limit number of zones
  }

  /**
   * Validates a single risk zone
   */
  private isValidRiskZone(zone: PredictionZone): boolean {
    // Check geohash validity
    if (!zone.geohash || typeof zone.geohash !== 'string' || zone.geohash.length === 0) {
      return false;
    }

    // Validate geohash by attempting to decode it
    try {
      decodeGeohash(zone.geohash);
    } catch {
      return false;
    }

    // Check risk score range
    if (typeof zone.riskScore !== 'number' || zone.riskScore < 0 || zone.riskScore > 1) {
      return false;
    }

    // Check confidence range
    if (typeof zone.confidence !== 'number' || zone.confidence < 0 || zone.confidence > 1) {
      return false;
    }

    // Check recommended action
    if (!zone.recommendedAction || typeof zone.recommendedAction !== 'string' || zone.recommendedAction.trim().length === 0) {
      return false;
    }

    return true;
  }

  /**
   * Gets risk zones within a specific area
   * @param centerLat - Center latitude
   * @param centerLng - Center longitude
   * @param radiusKm - Radius in kilometers
   * @param sightings - Sighting data
   * @param threats - Threat data
   * @returns Promise resolving to risk zones in the area
   */
  async getRiskZonesInArea(
    centerLat: number, 
    centerLng: number, 
    radiusKm: number,
    sightings: Sighting[], 
    threats: Threat[]
  ): Promise<PredictionZone[]> {
    const allZones = await this.analyzePatterns(sightings, threats);
    
    return allZones.filter(zone => {
      const zoneCoords = decodeGeohash(zone.geohash);
      const distance = calculateDistance(
        { lat: centerLat, lng: centerLng },
        zoneCoords
      );
      return distance <= radiusKm;
    });
  }

  /**
   * Updates configuration
   */
  updateConfig(newConfig: Partial<PatternAnalysisConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Gets current configuration
   */
  getConfig(): PatternAnalysisConfig {
    return { ...this.config };
  }
}

/**
 * Creates a pattern analyzer instance with default configuration
 */
export function createPatternAnalyzer(config?: Partial<PatternAnalysisConfig>): PatternAnalyzer {
  return new PatternAnalyzer(config);
}

/**
 * Default pattern analyzer instance
 */
export const patternAnalyzer = createPatternAnalyzer();