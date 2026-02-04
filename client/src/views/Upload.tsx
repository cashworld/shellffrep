
import React, { useState, useEffect } from 'react';
import { Copy, Activity } from 'lucide-react';
import { WalletBalance, Album, FeatureFlags, TerritoryPool, Venture } from '../types';
import { apiClient } from '../services/api';
import { walletService } from '../services/walletService';
import { adminService } from '../services/adminService';
import { authService } from '../services/authService';
import { CreatorReleases } from './upload/CreatorReleases';
import { UploadWizard } from './upload/UploadWizard';
import { DistributionHub } from './upload/DistributionHub';
import { CreatorEvents } from './upload/CreatorEvents'; 
import { CreatorVentures } from './upload/CreatorVentures';
import { MOCK_ALBUMS, MOCK_VENTURES } from '../constants';

export const Upload: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'releases' | 'upload' | 'codes' | 'events' | 'ventures'>('releases');
  const [myReleases, setMyReleases] = useState<Album[]>([]);
  const [myVentures, setMyVentures] = useState<Venture[]>([]);
  const [balance, setBalance] = useState<WalletBalance>({ shc: 0, sol: 0, fiat: 0, purchasesBalance: 0, usdLocked: 0, qualifiedStreams: 0, streamsReceived: 0, softLocked: 0, isFrozen: false, cryptoAddresses: {}, localBalances: {} });
  const [codeStats, setCodeStats] = useState<any>(null);
  const [fees, setFees] = useState({ albumFee: 4.99, singleFee: 1.99, audiobookFee: 9.99, movieFee: 14.99 });
  const [creatorSci, setCreatorSci] = useState<string | null>(null);
  const [pools, setPools] = useState<TerritoryPool[]>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>({ s2e: true, usd_s2e: true, registration: true, crypto_withdrawals: true, album_uploads: true, singles_uploads: true, audiobook_uploads: true, movie_uploads: true, events: true, market: true, barcodes: true, notifications: true, offline_mode: true, comments: true, creator_ventures: true, promotion_payment_source: 'purchases', require_ad_review: true, generate_barcodes: true, external_content: true, offline_external: false, youtube_music: true, youtube_videos: true, youtube_audiobooks: true, audiomack_integration: true, soundcloud_integration: true });

  useEffect(() => { loadData(); }, [activeTab]);

  const loadData = async () => {
      const currentToken = localStorage.getItem('access_token');
      try {
          const config: any = await adminService.getSystemConfig();
          if (config.s2eConfig) setFees(config.s2eConfig);
          if (config.featureFlags) setFeatureFlags(config.featureFlags);

          const [bal, releases, ventures, stats, profile, pl] = await Promise.all([
              walletService.getBalance(),
              apiClient.get<Album[]>('/content/my-releases').catch(() => []),
              apiClient.get<Venture[]>('/market/ventures/my').catch(() => []), 
              apiClient.get<any>('/content/stats/codes').catch(() => null),
              authService.getProfile(),
              apiClient.get<TerritoryPool[]>('/admin/revenue/pools').catch(() => [])
          ]);
          setBalance(bal);
          
          // HARD FALLBACK FOR CYBERWAVE (u-c1)
          if (currentToken === 'u-c1' && (releases.length === 0)) {
              setMyReleases(MOCK_ALBUMS.filter(a => a.creatorId === 'u-c1'));
          } else {
              setMyReleases(Array.isArray(releases) ? releases : []);
          }

          setMyVentures(Array.isArray(ventures) ? ventures : []);
          
          // MOCK STATS FOR CYBERWAVE
          if (currentToken === 'u-c1' && !stats) {
              setCodeStats({
                totalGenerated: 1250,
                totalRedeemed: 450,
                redemptionRate: 36,
                recentBatches: [
                    { batchId: 'B-88291', albumId: 'a1', albumName: 'Neon Nights Vol. 2', albumType: 'ALBUM', count: 500, date: new Date().toISOString() }
                ]
              });
          } else {
              setCodeStats(stats);
          }

          if (profile?.sci) setCreatorSci(profile.sci);
          if (Array.isArray(pl)) setPools(pl);
      } catch (e) { 
          // CATCH-ALL FALLBACK
          if (currentToken === 'u-c1') {
              setMyReleases(MOCK_ALBUMS.filter(a => a.creatorId === 'u-c1'));
              setCreatorSci('SCI-88291');
          }
          console.warn("Studio sync issues, using available local data."); 
      }
  };

  const handleCopySci = () => {
      if (creatorSci) {
          navigator.clipboard.writeText(creatorSci);
          alert('Copied SCI ID');
      }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto pb-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
                <h2 className="text-3xl font-display font-bold text-white">Creator Studio</h2>
                <div className="flex items-center gap-2 mt-1">
                    <p className="text-shellff-neutral">Manage your releases and royalties.</p>
                    {creatorSci && (
                        <button onClick={handleCopySci} className="text-lg font-bold text-white px-2 py-1 rounded border border-white/20 flex items-center gap-2 hover:bg-white/10 transition-colors" title="Copy Creator ID">
                            {creatorSci} <Copy size={16} className="opacity-50" />
                        </button>
                    )}
                </div>
            </div>
            <div className="bg-shellff-surface px-4 py-2 rounded-xl border border-shellff-gray flex items-center gap-4 self-start">
                <div>
                    <p className="text-[10px] text-shellff-neutral uppercase">Mining (SHC)</p>
                    <p className="text-xl font-bold text-white">{(balance.shc ?? 0).toLocaleString()}</p>
                </div>
                <div className="h-8 w-[1px] bg-shellff-gray"></div>
                <div>
                    <p className="text-[10px] text-shellff-neutral uppercase flex items-center gap-1"><Activity size={10} className="text-shellff-purple"/> Global Wallet</p>
                    <p className="text-xl font-bold text-shellff-purple">${Number(balance.purchasesBalance ?? 0).toFixed(2)}</p>
                </div>
            </div>
        </div>

        <div className="flex gap-4 border-b border-shellff-gray pb-1 overflow-x-auto scrollbar-hide">
            <button onClick={() => setActiveTab('releases')} className={`px-4 py-2 font-medium transition-colors border-b-2 whitespace-nowrap ${activeTab === 'releases' ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}`}>My Releases</button>
            {featureFlags.creator_ventures && (
                <button onClick={() => setActiveTab('ventures')} className={`px-4 py-2 font-medium transition-colors border-b-2 whitespace-nowrap ${activeTab === 'ventures' ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}`}>Ventures</button>
            )}
            {featureFlags.events && (
                <button onClick={() => setActiveTab('events')} className={`px-4 py-2 font-medium transition-colors border-b-2 whitespace-nowrap ${activeTab === 'events' ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}`}>Live Events</button>
            )}
            <button onClick={() => setActiveTab('upload')} className={`px-4 py-2 font-medium transition-colors border-b-2 whitespace-nowrap ${activeTab === 'upload' ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}`}>Upload New</button>
            <button onClick={() => setActiveTab('codes')} className={`px-4 py-2 font-medium transition-colors border-b-2 whitespace-nowrap ${activeTab === 'codes' ? 'border-shellff-purple text-shellff-purple' : 'border-transparent text-shellff-neutral hover:text-white'}`}>Distribution Hub</button>
        </div>

        {activeTab === 'releases' && (
            <CreatorReleases 
                releases={myReleases} 
                onSelectForCodes={() => setActiveTab('codes')} 
                onNavigateUpload={() => setActiveTab('upload')} 
            />
        )}

        {activeTab === 'ventures' && featureFlags.creator_ventures && (
            <CreatorVentures 
                ventures={myVentures} 
                onRefresh={loadData}
            />
        )}

        {activeTab === 'events' && featureFlags.events && (
            <CreatorEvents onNavigateUpload={() => setActiveTab('upload')} />
        )}

        {activeTab === 'upload' && (
            <UploadWizard 
                balance={balance} 
                fees={fees} 
                pools={pools} 
                featureFlags={featureFlags} 
                onSuccess={() => { setActiveTab('releases'); loadData(); }} 
            />
        )}

        {activeTab === 'codes' && (
            <DistributionHub 
                releases={myReleases} 
                codeStats={codeStats} 
                balance={balance} 
                onRefresh={loadData} 
            />
        )}
    </div>
  );
};
