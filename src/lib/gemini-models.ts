export interface GeminiModelOption {
  id: string;
  label: string;
  description: string;
}

/**
 * Google's current Gemini API text models. The setup screen verifies the
 * selected ID against the user's own key before anything is saved.
 */
export const GEMINI_MODEL_OPTIONS: readonly GeminiModelOption[] = [
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    description: "Best balance of quality and speed for transaction analysis.",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    description: "Fastest and cheapest for large transaction batches.",
  },
  {
    id: "gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro Preview",
    description: "Deeper reasoning for difficult or ambiguous merchants.",
  },
] as const;

export const DEFAULT_GEMINI_MODEL = GEMINI_MODEL_OPTIONS[0].id;
