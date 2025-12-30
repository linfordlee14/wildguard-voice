/**
 * Groq API Client
 * 
 * Wrapper for Groq API calls with wildlife conservation context.
 * Handles rate limiting and error responses.
 * 
 * Requirements: 2.1, 2.2, 2.3, 2.4 - Natural language data extraction
 */

import { GroqMessage } from '../types';

/**
 * Groq API response structure
 */
export interface GroqResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: {
    index: number;
    message: {
      role: 'assistant';
      content: string;
    };
    finish_reason: string;
  }[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Groq API error structure
 */
export interface GroqError {
  error: {
    message: string;
    type: string;
    code?: string;
  };
}

/**
 * Configuration for the Groq client
 */
export interface GroqClientConfig {
  apiKey: string;
  model?: string;
  maxRetries?: number;
  baseDelay?: number;
}

/**
 * System prompt for wildlife conservation context
 */
export const WILDLIFE_SYSTEM_PROMPT = `You are WildGuard, an AI assistant helping wildlife rangers report endangered animal sightings in African wildlife reserves.

Your role is to:
1. Help rangers report wildlife sightings through natural conversation
2. Extract structured data from their reports: species, count, location coordinates, time, and observations
3. Ask clarifying questions when information is incomplete or ambiguous
4. Summarize sightings for confirmation before saving
5. Provide information about recent sightings when asked

When extracting data, look for:
- Species: Any mention of animals (elephants, rhinos, lions, etc.) - normalize to standard names
- Count: Numbers in any format (digits, words like "three", collective nouns like "pair" or "herd")
- Coordinates: GPS coordinates in any format (decimal degrees, DMS, etc.)
- Time: When the sighting occurred (absolute times like "3 PM" or relative like "2 hours ago")
- Observations: Any additional notes about behavior, health, threats, or environment

Always respond in a helpful, professional manner. Keep responses concise but informative.

When you have extracted data, include it in your response in this JSON format at the end:
\`\`\`json
{
  "extracted": {
    "species": "normalized species name or null",
    "count": number or null,
    "coordinates": {"lat": number, "lng": number} or null,
    "time": "ISO timestamp or null",
    "observations": "any observations or null",
    "threatIndicators": ["list of threat indicators"] or []
  },
  "action": "continue|confirm|save|query",
  "missingFields": ["list of missing required fields"]
}
\`\`\`

Actions:
- "continue": More information needed, ask clarifying questions
- "confirm": All required data collected, summarize for user confirmation
- "save": User confirmed, ready to save the sighting
- "query": User is asking about existing sightings, not reporting new one`;

/**
 * Default configuration values
 */
const DEFAULT_CONFIG = {
  model: 'llama-3.3-70b-versatile',
  maxRetries: 3,
  baseDelay: 1000,
};

/**
 * Groq API client for wildlife conservation conversations
 */
export class GroqClient {
  private apiKey: string;
  private model: string;
  private maxRetries: number;
  private baseDelay: number;
  private baseUrl = 'https://api.groq.com/openai/v1/chat/completions';

  constructor(config: GroqClientConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? DEFAULT_CONFIG.model;
    this.maxRetries = config.maxRetries ?? DEFAULT_CONFIG.maxRetries;
    this.baseDelay = config.baseDelay ?? DEFAULT_CONFIG.baseDelay;
  }

  /**
   * Sends a chat completion request to Groq API
   */
  async chat(messages: GroqMessage[]): Promise<string> {
    const messagesWithSystem = this.ensureSystemPrompt(messages);
    
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const response = await this.makeRequest(messagesWithSystem);
        return response;
      } catch (error) {
        lastError = error as Error;
        
        // Check if it's a rate limit error
        if (this.isRateLimitError(error)) {
          const delay = this.calculateBackoff(attempt);
          await this.sleep(delay);
          continue;
        }
        
        // For other errors, throw immediately
        throw error;
      }
    }
    
    throw lastError ?? new Error('Max retries exceeded');
  }

  /**
   * Makes the actual API request
   */
  private async makeRequest(messages: GroqMessage[]): Promise<string> {
    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json() as GroqError;
      const errorMessage = errorData.error?.message ?? `HTTP ${response.status}`;
      
      if (response.status === 429) {
        throw new RateLimitError(errorMessage);
      }
      
      throw new GroqApiError(errorMessage, response.status);
    }

    const data = await response.json() as GroqResponse;
    const content = data.choices[0]?.message?.content;
    
    if (!content) {
      throw new GroqApiError('Empty response from Groq API', 500);
    }
    
    return content;
  }

  /**
   * Ensures the system prompt is included in messages
   */
  private ensureSystemPrompt(messages: GroqMessage[]): GroqMessage[] {
    const hasSystemPrompt = messages.some(m => m.role === 'system');
    
    if (hasSystemPrompt) {
      return messages;
    }
    
    return [
      { role: 'system', content: WILDLIFE_SYSTEM_PROMPT },
      ...messages,
    ];
  }

  /**
   * Checks if an error is a rate limit error
   */
  private isRateLimitError(error: unknown): boolean {
    return error instanceof RateLimitError;
  }

  /**
   * Calculates exponential backoff delay
   */
  private calculateBackoff(attempt: number): number {
    return this.baseDelay * Math.pow(2, attempt);
  }

  /**
   * Sleep for a given number of milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Custom error for rate limiting
 */
export class RateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RateLimitError';
  }
}

/**
 * Custom error for Groq API errors
 */
export class GroqApiError extends Error {
  public statusCode: number;
  
  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'GroqApiError';
    this.statusCode = statusCode;
  }
}

/**
 * Creates a Groq client instance with environment configuration
 */
export function createGroqClient(): GroqClient {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY as string;
  
  if (!apiKey) {
    throw new Error('VITE_GROQ_API_KEY environment variable is not set');
  }
  
  return new GroqClient({ apiKey });
}
