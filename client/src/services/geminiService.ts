
// This service is now deprecated and redirects to the internal Intelligence Service.
// It is kept for backward compatibility with older components.

import { checkContentModeration as checkMod, getAiRecommendations as getRecs, generatePlaylistDetails as genPlay } from './intelligenceService';

export const checkContentModeration = checkMod;
export const getAiRecommendations = getRecs;
export const generatePlaylistDetails = genPlay;
