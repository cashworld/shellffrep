
import { Contributor, Track, S2EConfig } from '../types';

// New Type Definitions for Pro-Rata Model
export interface TerritoryData {
    countryCode: string;
    netRevenuePool: number; // Total Ad Revenue for this territory
}

export interface StreamRecord {
    trackId: string;
    artistId: string;
    listenerId: string;
    territory: string;
    duration: number; // Seconds
    timestamp: string;
}

export interface PayoutResult {
    territory: string;
    creatorPool: number;   // 70%
    listenerPool: number;  // 10%
    adminShare: number;    // 10%
    remainderPool: number; // 10% + unqualified
    totalQualifiedStreams: number;
    artistPayouts: Record<string, number>;
}

export const royaltyService = {
  // 1. Core Logic: Check Qualification (30s+ rule)
  isQualifiedStream: (duration: number): boolean => {
    return duration >= 30;
  },

  // 2. Pro-Rata Calculation Engine
  calculateMonthlyPayouts: (
      territoryPools: TerritoryData[],
      streams: StreamRecord[],
      trackTotalStreamsLast12Months: Record<string, number> // trackId -> total count
  ): PayoutResult[] => {
      const results: PayoutResult[] = [];

      for (const territory of territoryPools) {
          const { countryCode, netRevenuePool } = territory;

          // Bucket Splits
          const CREATOR_SHARE_PCT = 0.70;
          const LISTENER_SHARE_PCT = 0.10;
          const ADMIN_SHARE_PCT = 0.10;
          const REMAINDER_SHARE_PCT = 0.10;

          // Filter streams for this territory
          const territoryStreams = streams.filter(s => s.territory === countryCode);

          // Identify Qualified Streams & Monetizable Tracks
          let qualifiedStreamCount = 0;
          let monetizableStreamCount = 0;
          const artistStreamCounts: Record<string, number> = {};

          for (const stream of territoryStreams) {
              if (royaltyService.isQualifiedStream(stream.duration)) {
                  qualifiedStreamCount++;

                  // Check Monetization Threshold (1000 streams / 12mo)
                  const trackHistory = trackTotalStreamsLast12Months[stream.trackId] || 0;
                  
                  if (trackHistory >= 1000) {
                      monetizableStreamCount++;
                      // Aggregate for Artist
                      artistStreamCounts[stream.artistId] = (artistStreamCounts[stream.artistId] || 0) + 1;
                  }
              }
          }

          // Initial Allocations
          const creatorPoolAlloc = netRevenuePool * CREATOR_SHARE_PCT;
          const listenerPoolAlloc = netRevenuePool * LISTENER_SHARE_PCT;
          const adminAlloc = netRevenuePool * ADMIN_SHARE_PCT;
          let remainderAlloc = netRevenuePool * REMAINDER_SHARE_PCT;

          // Calculate Per-Artist Payouts (Streamshare)
          const artistPayouts: Record<string, number> = {};
          
          if (monetizableStreamCount > 0) {
              for (const [artistId, count] of Object.entries(artistStreamCounts)) {
                  // Formula: (Artist Streams / Total Monetizable) * Creator Pool
                  const share = (count / monetizableStreamCount) * creatorPoolAlloc;
                  artistPayouts[artistId] = share;
              }
          } else {
              // If no streams qualified for monetization, creator pool moves to remainder
              remainderAlloc += creatorPoolAlloc;
          }

          results.push({
              territory: countryCode,
              creatorPool: creatorPoolAlloc,
              listenerPool: listenerPoolAlloc,
              adminShare: adminAlloc,
              remainderPool: remainderAlloc,
              totalQualifiedStreams: qualifiedStreamCount,
              artistPayouts
          });
      }

      return results;
  },

  // Legacy Helper for simple mocks (deprecated in new model but kept for compatibility)
  calculateSimpleReward: (rate: number) => rate
};
