import type { Threat } from '../types';
import { getThreatsInProximity } from './dataService';

/**
 * Alert severity levels based on threat concentration
 */
export type AlertSeverity = 'normal' | 'elevated' | 'critical';

/**
 * Represents an elevated threat alert generated when multiple threats
 * are detected in proximity within a time window.
 */
export interface ThreatAlert {
  /** Unique identifier for the alert */
  id: string;
  /** Severity level of the alert */
  severity: AlertSeverity;
  /** Geohash area where threats are concentrated */
  geohash: string;
  /** Number of threats detected in the area */
  threatCount: number;
  /** The threats that triggered this alert */
  threats: Threat[];
  /** When the alert was generated */
  generatedAt: Date;
  /** Recommended action for rangers */
  recommendedAction: string;
}

/**
 * Configuration for threat analysis
 */
export interface ThreatAnalyzerConfig {
  /** Minimum number of threats to trigger elevated alert (default: 3) */
  elevatedThreshold: number;
  /** Minimum number of threats to trigger critical alert (default: 5) */
  criticalThreshold: number;
  /** Number of days to look back for threats (default: 7) */
  daysBack: number;
}

const DEFAULT_CONFIG: ThreatAnalyzerConfig = {
  elevatedThreshold: 3,
  criticalThreshold: 5,
  daysBack: 7
};

/**
 * Generates a unique alert ID based on geohash and timestamp
 */
function generateAlertId(geohash: string): string {
  return `alert-${geohash}-${Date.now()}`;
}

/**
 * Determines the recommended action based on threat types and count
 */
function getRecommendedAction(threats: Threat[], severity: AlertSeverity): string {
  const threatTypes = new Set(threats.map(t => t.type));
  
  if (severity === 'critical') {
    if (threatTypes.has('poaching_evidence') || threatTypes.has('gunshots')) {
      return 'URGENT: Deploy armed response team immediately. Coordinate with law enforcement.';
    }
    return 'URGENT: Deploy multiple ranger patrols to the area immediately.';
  }
  
  if (threatTypes.has('snare_trap')) {
    return 'Deploy de-snaring team to sweep the area. Increase patrol frequency.';
  }
  
  if (threatTypes.has('poaching_evidence')) {
    return 'Investigate poaching activity. Consider setting up surveillance.';
  }
  
  if (threatTypes.has('vehicle_tracks')) {
    return 'Monitor vehicle access points. Check for unauthorized entry.';
  }
  
  return 'Increase patrol frequency in this area. Monitor for additional threats.';
}

/**
 * Determines alert severity based on threat count and thresholds
 */
export function determineSeverity(
  threatCount: number,
  config: ThreatAnalyzerConfig = DEFAULT_CONFIG
): AlertSeverity {
  if (threatCount >= config.criticalThreshold) {
    return 'critical';
  }
  if (threatCount >= config.elevatedThreshold) {
    return 'elevated';
  }
  return 'normal';
}

/**
 * Analyzes threats in proximity to a given geohash and generates
 * an alert if the threshold is exceeded.
 * 
 * @param geohash - The geohash to analyze (typically from a new threat)
 * @param config - Optional configuration overrides
 * @returns ThreatAlert if threshold exceeded, null otherwise
 */
export async function analyzeThreatsInProximity(
  geohash: string,
  config: ThreatAnalyzerConfig = DEFAULT_CONFIG
): Promise<ThreatAlert | null> {
  const threats = await getThreatsInProximity(geohash, config.daysBack);
  
  const severity = determineSeverity(threats.length, config);
  
  if (severity === 'normal') {
    return null;
  }
  
  return {
    id: generateAlertId(geohash),
    severity,
    geohash,
    threatCount: threats.length,
    threats,
    generatedAt: new Date(),
    recommendedAction: getRecommendedAction(threats, severity)
  };
}

/**
 * Analyzes a list of threats and generates alerts for areas
 * that exceed the threshold. Groups threats by geohash prefix.
 * 
 * @param threats - Array of threats to analyze
 * @param config - Optional configuration overrides
 * @returns Array of ThreatAlerts for areas exceeding threshold
 */
export function analyzeThreatsForAlerts(
  threats: Threat[],
  config: ThreatAnalyzerConfig = DEFAULT_CONFIG
): ThreatAlert[] {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - config.daysBack);
  
  // Filter to recent threats only
  const recentThreats = threats.filter(t => t.timestamp >= cutoffDate);
  
  // Group threats by 4-character geohash prefix (broader area)
  const threatsByArea = new Map<string, Threat[]>();
  
  for (const threat of recentThreats) {
    const areaPrefix = threat.geohash.substring(0, 4);
    const existing = threatsByArea.get(areaPrefix) || [];
    existing.push(threat);
    threatsByArea.set(areaPrefix, existing);
  }
  
  // Generate alerts for areas exceeding threshold
  const alerts: ThreatAlert[] = [];
  
  for (const [areaPrefix, areaThreats] of threatsByArea) {
    const severity = determineSeverity(areaThreats.length, config);
    
    if (severity !== 'normal') {
      alerts.push({
        id: generateAlertId(areaPrefix),
        severity,
        geohash: areaPrefix,
        threatCount: areaThreats.length,
        threats: areaThreats,
        generatedAt: new Date(),
        recommendedAction: getRecommendedAction(areaThreats, severity)
      });
    }
  }
  
  // Sort by severity (critical first) then by threat count
  return alerts.sort((a, b) => {
    const severityOrder = { critical: 0, elevated: 1, normal: 2 };
    const severityDiff = severityOrder[a.severity] - severityOrder[b.severity];
    if (severityDiff !== 0) return severityDiff;
    return b.threatCount - a.threatCount;
  });
}

/**
 * Checks if a newly reported threat should trigger an elevated alert.
 * This is the main entry point when a new threat is saved.
 * 
 * @param threat - The newly reported threat
 * @param config - Optional configuration overrides
 * @returns ThreatAlert if threshold exceeded, null otherwise
 */
export async function checkForElevatedAlert(
  threat: Threat,
  config: ThreatAnalyzerConfig = DEFAULT_CONFIG
): Promise<ThreatAlert | null> {
  return analyzeThreatsInProximity(threat.geohash, config);
}

// Export the ThreatAnalyzer interface for type checking
export interface ThreatAnalyzer {
  analyzeThreatsInProximity(
    geohash: string,
    config?: ThreatAnalyzerConfig
  ): Promise<ThreatAlert | null>;
  analyzeThreatsForAlerts(
    threats: Threat[],
    config?: ThreatAnalyzerConfig
  ): ThreatAlert[];
  checkForElevatedAlert(
    threat: Threat,
    config?: ThreatAnalyzerConfig
  ): Promise<ThreatAlert | null>;
  determineSeverity(
    threatCount: number,
    config?: ThreatAnalyzerConfig
  ): AlertSeverity;
}

// Default export as a service object
export const threatAnalyzer: ThreatAnalyzer = {
  analyzeThreatsInProximity,
  analyzeThreatsForAlerts,
  checkForElevatedAlert,
  determineSeverity
};
