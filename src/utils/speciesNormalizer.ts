/**
 * Species Normalizer Utility
 * 
 * Normalizes species names and variations to canonical species names.
 * Handles case-insensitive matching and partial matches for African wildlife.
 * 
 * Requirements: 2.1 - Extract and normalize species identifiers from natural speech
 */

/**
 * Comprehensive alias map for African wildlife species.
 * Maps common names, plurals, and variations to canonical species names.
 */
export const SPECIES_ALIASES: Record<string, string> = {
  // Rhinos
  'rhino': 'Black Rhino',
  'rhinos': 'Black Rhino',
  'black rhino': 'Black Rhino',
  'black rhinos': 'Black Rhino',
  'black rhinoceros': 'Black Rhino',
  'hook-lipped rhino': 'Black Rhino',
  'white rhino': 'White Rhino',
  'white rhinos': 'White Rhino',
  'white rhinoceros': 'White Rhino',
  'square-lipped rhino': 'White Rhino',
  'rhinoceros': 'Black Rhino',
  
  // Elephants
  'elephant': 'African Elephant',
  'elephants': 'African Elephant',
  'african elephant': 'African Elephant',
  'african elephants': 'African Elephant',
  'bush elephant': 'African Elephant',
  'savanna elephant': 'African Elephant',
  'forest elephant': 'African Forest Elephant',
  'african forest elephant': 'African Forest Elephant',
  
  // Lions
  'lion': 'African Lion',
  'lions': 'African Lion',
  'african lion': 'African Lion',
  'african lions': 'African Lion',
  'lioness': 'African Lion',
  'lionesses': 'African Lion',
  'male lion': 'African Lion',
  'female lion': 'African Lion',
  'lion pride': 'African Lion',
  'pride of lions': 'African Lion',
  
  // Leopards
  'leopard': 'African Leopard',
  'leopards': 'African Leopard',
  'african leopard': 'African Leopard',
  'african leopards': 'African Leopard',
  
  // Buffalo
  'buffalo': 'Cape Buffalo',
  'buffalos': 'Cape Buffalo',
  'buffaloes': 'Cape Buffalo',
  'cape buffalo': 'Cape Buffalo',
  'cape buffalos': 'Cape Buffalo',
  'african buffalo': 'Cape Buffalo',
  'water buffalo': 'Cape Buffalo',
  
  // Wild Dogs
  'wild dog': 'African Wild Dog',
  'wild dogs': 'African Wild Dog',
  'african wild dog': 'African Wild Dog',
  'african wild dogs': 'African Wild Dog',
  'painted dog': 'African Wild Dog',
  'painted dogs': 'African Wild Dog',
  'painted wolf': 'African Wild Dog',
  'painted wolves': 'African Wild Dog',
  'hunting dog': 'African Wild Dog',
  'cape hunting dog': 'African Wild Dog',
  
  // Cheetahs
  'cheetah': 'Cheetah',
  'cheetahs': 'Cheetah',
  'african cheetah': 'Cheetah',
  
  // Giraffes
  'giraffe': 'Giraffe',
  'giraffes': 'Giraffe',
  'african giraffe': 'Giraffe',
  'masai giraffe': 'Masai Giraffe',
  'reticulated giraffe': 'Reticulated Giraffe',
  
  // Zebras
  'zebra': 'Plains Zebra',
  'zebras': 'Plains Zebra',
  'plains zebra': 'Plains Zebra',
  'common zebra': 'Plains Zebra',
  'burchells zebra': 'Plains Zebra',
  "burchell's zebra": 'Plains Zebra',
  'grevy zebra': "Grevy's Zebra",
  "grevy's zebra": "Grevy's Zebra",
  'mountain zebra': 'Mountain Zebra',
  
  // Hippos
  'hippo': 'Hippopotamus',
  'hippos': 'Hippopotamus',
  'hippopotamus': 'Hippopotamus',
  'hippopotamuses': 'Hippopotamus',
  'river horse': 'Hippopotamus',
  
  // Crocodiles
  'crocodile': 'Nile Crocodile',
  'crocodiles': 'Nile Crocodile',
  'croc': 'Nile Crocodile',
  'crocs': 'Nile Crocodile',
  'nile crocodile': 'Nile Crocodile',
  'nile croc': 'Nile Crocodile',
  
  // Hyenas
  'hyena': 'Spotted Hyena',
  'hyenas': 'Spotted Hyena',
  'spotted hyena': 'Spotted Hyena',
  'spotted hyenas': 'Spotted Hyena',
  'brown hyena': 'Brown Hyena',
  'striped hyena': 'Striped Hyena',
  
  // Warthogs
  'warthog': 'Warthog',
  'warthogs': 'Warthog',
  'common warthog': 'Warthog',
  
  // Antelopes
  'impala': 'Impala',
  'impalas': 'Impala',
  'kudu': 'Greater Kudu',
  'kudus': 'Greater Kudu',
  'greater kudu': 'Greater Kudu',
  'lesser kudu': 'Lesser Kudu',
  'wildebeest': 'Blue Wildebeest',
  'wildebeests': 'Blue Wildebeest',
  'gnu': 'Blue Wildebeest',
  'gnus': 'Blue Wildebeest',
  'blue wildebeest': 'Blue Wildebeest',
  'black wildebeest': 'Black Wildebeest',
  'springbok': 'Springbok',
  'springboks': 'Springbok',
  'gemsbok': 'Gemsbok',
  'gemsboks': 'Gemsbok',
  'oryx': 'Gemsbok',
  'eland': 'Common Eland',
  'elands': 'Common Eland',
  'common eland': 'Common Eland',
  'giant eland': 'Giant Eland',
  'hartebeest': 'Hartebeest',
  'hartebeests': 'Hartebeest',
  'topi': 'Topi',
  'topis': 'Topi',
  'waterbuck': 'Waterbuck',
  'waterbucks': 'Waterbuck',
  'bushbuck': 'Bushbuck',
  'bushbucks': 'Bushbuck',
  'nyala': 'Nyala',
  'nyalas': 'Nyala',
  'sable': 'Sable Antelope',
  'sable antelope': 'Sable Antelope',
  'roan': 'Roan Antelope',
  'roan antelope': 'Roan Antelope',
  
  // Primates
  'gorilla': 'Mountain Gorilla',
  'gorillas': 'Mountain Gorilla',
  'mountain gorilla': 'Mountain Gorilla',
  'silverback': 'Mountain Gorilla',
  'chimpanzee': 'Chimpanzee',
  'chimpanzees': 'Chimpanzee',
  'chimp': 'Chimpanzee',
  'chimps': 'Chimpanzee',
  'baboon': 'Olive Baboon',
  'baboons': 'Olive Baboon',
  'olive baboon': 'Olive Baboon',
  'yellow baboon': 'Yellow Baboon',
  'vervet': 'Vervet Monkey',
  'vervet monkey': 'Vervet Monkey',
  'colobus': 'Colobus Monkey',
  'colobus monkey': 'Colobus Monkey',
  
  // Birds (notable species)
  'ostrich': 'Common Ostrich',
  'ostriches': 'Common Ostrich',
  'vulture': 'African Vulture',
  'vultures': 'African Vulture',
  'secretary bird': 'Secretary Bird',
  'flamingo': 'Greater Flamingo',
  'flamingos': 'Greater Flamingo',
  'marabou': 'Marabou Stork',
  'marabou stork': 'Marabou Stork',
  
  // Other notable species
  'pangolin': 'Ground Pangolin',
  'pangolins': 'Ground Pangolin',
  'ground pangolin': 'Ground Pangolin',
  'aardvark': 'Aardvark',
  'aardvarks': 'Aardvark',
  'honey badger': 'Honey Badger',
  'ratel': 'Honey Badger',
  'jackal': 'Black-backed Jackal',
  'jackals': 'Black-backed Jackal',
  'black-backed jackal': 'Black-backed Jackal',
  'side-striped jackal': 'Side-striped Jackal',
  'serval': 'Serval',
  'servals': 'Serval',
  'caracal': 'Caracal',
  'caracals': 'Caracal',
};

/**
 * Set of all canonical species names for quick lookup
 */
export const CANONICAL_SPECIES: Set<string> = new Set(Object.values(SPECIES_ALIASES));

/**
 * Result of species normalization
 */
export interface NormalizationResult {
  /** The normalized canonical species name, or null if not found */
  species: string | null;
  /** The original input string */
  original: string;
  /** Whether an exact alias match was found */
  exactMatch: boolean;
  /** Whether a partial match was found */
  partialMatch: boolean;
  /** Confidence score from 0 to 1 */
  confidence: number;
}

/**
 * Normalizes a species name or variation to its canonical form.
 * 
 * @param input - The species name or variation to normalize
 * @returns The canonical species name, or null if not recognized
 */
export function normalizeSpecies(input: string): string | null {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const normalized = input.trim().toLowerCase();
  
  if (!normalized) {
    return null;
  }

  // Check for exact alias match
  if (SPECIES_ALIASES[normalized]) {
    return SPECIES_ALIASES[normalized] || null;
  }

  // Check if input is already a canonical name (case-insensitive)
  for (const canonical of CANONICAL_SPECIES) {
    if (canonical.toLowerCase() === normalized) {
      return canonical;
    }
  }

  // Try partial matching - check if input contains or is contained by an alias
  const partialMatch = findPartialMatch(normalized);
  if (partialMatch) {
    return partialMatch;
  }

  return null;
}

/**
 * Normalizes a species name with detailed result information.
 * 
 * @param input - The species name or variation to normalize
 * @returns Detailed normalization result including confidence
 */
export function normalizeSpeciesWithDetails(input: string): NormalizationResult {
  if (!input || typeof input !== 'string') {
    return {
      species: null,
      original: input ?? '',
      exactMatch: false,
      partialMatch: false,
      confidence: 0,
    };
  }

  const normalized = input.trim().toLowerCase();
  
  if (!normalized) {
    return {
      species: null,
      original: input,
      exactMatch: false,
      partialMatch: false,
      confidence: 0,
    };
  }

  // Check for exact alias match
  if (SPECIES_ALIASES[normalized]) {
    return {
      species: SPECIES_ALIASES[normalized],
      original: input,
      exactMatch: true,
      partialMatch: false,
      confidence: 1.0,
    };
  }

  // Check if input is already a canonical name (case-insensitive)
  for (const canonical of CANONICAL_SPECIES) {
    if (canonical.toLowerCase() === normalized) {
      return {
        species: canonical,
        original: input,
        exactMatch: true,
        partialMatch: false,
        confidence: 1.0,
      };
    }
  }

  // Try partial matching
  const partialMatch = findPartialMatch(normalized);
  if (partialMatch) {
    return {
      species: partialMatch,
      original: input,
      exactMatch: false,
      partialMatch: true,
      confidence: 0.7,
    };
  }

  return {
    species: null,
    original: input,
    exactMatch: false,
    partialMatch: false,
    confidence: 0,
  };
}

/**
 * Finds a partial match for the input string in the alias map.
 * Checks if the input contains an alias or if an alias contains the input.
 * 
 * @param normalizedInput - The lowercase, trimmed input string
 * @returns The canonical species name if a partial match is found, null otherwise
 */
function findPartialMatch(normalizedInput: string): string | null {
  // Sort aliases by length (descending) to prefer longer, more specific matches
  const sortedAliases = Object.keys(SPECIES_ALIASES).sort((a, b) => b.length - a.length);

  // First, check if input contains a known alias (e.g., "big elephant" contains "elephant")
  for (const alias of sortedAliases) {
    if (normalizedInput.includes(alias)) {
      const result = SPECIES_ALIASES[alias];
      if (result !== undefined) {
        return result;
      }
    }
  }

  // Then, check if an alias contains the input (e.g., "eleph" is contained in "elephant")
  // Only for inputs of 4+ characters to avoid false positives
  if (normalizedInput.length >= 4) {
    for (const alias of sortedAliases) {
      if (alias.includes(normalizedInput)) {
        const result = SPECIES_ALIASES[alias];
        if (result !== undefined) {
          return result;
        }
      }
    }
  }

  return null;
}

/**
 * Gets all known canonical species names.
 * 
 * @returns Array of all canonical species names
 */
export function getAllCanonicalSpecies(): string[] {
  return Array.from(CANONICAL_SPECIES).sort();
}

/**
 * Gets all aliases for a given canonical species name.
 * 
 * @param canonicalName - The canonical species name
 * @returns Array of aliases that map to this species
 */
export function getAliasesForSpecies(canonicalName: string): string[] {
  return Object.entries(SPECIES_ALIASES)
    .filter(([, canonical]) => canonical === canonicalName)
    .map(([alias]) => alias)
    .sort();
}

/**
 * Checks if a string is a known species (either alias or canonical).
 * 
 * @param input - The string to check
 * @returns True if the input is a known species
 */
export function isKnownSpecies(input: string): boolean {
  return normalizeSpecies(input) !== null;
}
