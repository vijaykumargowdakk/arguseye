// API key is now securely stored in the backend
// This hook is kept for backward compatibility but the key is no longer needed client-side

export function useApiKey() {
  return {
    apiKey: 'backend-secured', // Placeholder - actual key is in backend
    hasApiKey: true,
    isLoaded: true
  };
}
