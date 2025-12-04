const GEMINI_API_KEY = 'AIzaSyC80gX_ytMoxkBDY1pVDrUgWK8RWah2Ldw';

export function useApiKey() {
  return {
    apiKey: GEMINI_API_KEY,
    hasApiKey: true,
    isLoaded: true
  };
}
