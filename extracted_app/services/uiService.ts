
// Simple service to manage UI state persistence across views
const scrollPositions: Record<string, number> = {};
const interactionTargets: Record<string, string> = {};

export const uiService = {
  saveScrollPosition: (viewId: string, position: number) => {
    scrollPositions[viewId] = position;
  },
  
  getScrollPosition: (viewId: string): number => {
    return scrollPositions[viewId] || 0;
  },
  
  clearScrollPosition: (viewId: string) => {
    delete scrollPositions[viewId];
  },

  // Track specific element ID clicked (e.g., specific post in feed)
  setLastInteraction: (viewId: string, elementId: string) => {
    interactionTargets[viewId] = elementId;
  },

  getLastInteraction: (viewId: string): string | null => {
    return interactionTargets[viewId] || null;
  },

  clearLastInteraction: (viewId: string) => {
    delete interactionTargets[viewId];
  }
};
