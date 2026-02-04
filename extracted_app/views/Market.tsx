
import React, { useState, useEffect } from 'react';
import { Zap, Shield, Box, ShoppingBag, BarChart3, Rocket, Crown, DollarSign, Globe, MonitorSmartphone, Activity, Info, Lock, CheckCircle, TrendingUp, Clock, AlertTriangle, Users, Link as LinkIcon, Minus, Plus, Play, Music, Video, Pause, X } from 'lucide-react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Modal } from '../components/Modal';
import { MarketItem, UserInventoryItem, User, WalletBalance, Venture, ProjectKey, TerritoryPool, PatronageListing, PatronageTier } from '../types';
import { apiClient } from '../services/api';
import { walletService } from '../services/walletService';
import { MOCK_VENTURES, MOCK_MARKET_ITEMS, MOCK_INVENTORY_ITEMS, MOCK_ALICE_PORTFOLIO, MOCK_PATRONAGE_LISTINGS } from '../constants';
import { SecureVideoPlayer } from '../components/SecureVideoPlayer';

interface MarketProps {
    user: User;
    onRefreshUser: () => void;
}

export const Market: React.FC<MarketProps> = ({ user, onRefreshUser }) => {
    const [activeTab, setActiveTab] = useState<'patronage' | 'shop' | 'ventures' | 'inventory' | 'portfolio'>('patronage');
    const [items, setItems] = useState<MarketItem[]>(MOCK_MARKET_ITEMS);
    const [inventory, setInventory] = useState<UserInventoryItem[]>(MOCK_INVENTORY_ITEMS);
    const [ventures, setVentures] = useState<Venture[]>(MOCK_VENTURES);
    const [portfolio, setPortfolio] = useState<ProjectKey[]>(user.id === 'u-l1' ? MOCK_ALICE_PORTFOLIO : []);
    const [listings, setListings] = useState<PatronageListing[]>(MOCK_PATRONAGE_LISTINGS);
    const [pools, setPools] = useState<TerritoryPool[]>([]);
    const [balance, setBalance] = useState<WalletBalance>({ shc: 0, sol: 0, fiat: 0, purchasesBalance: 0, usdLocked: 0, qualifiedStreams: 0, streamsReceived: 0, softLocked: 0, isFrozen: false, cryptoAddresses: {}, localBalances: {} });
    
    // UI State
    const [selectedItem, setSelectedItem] = useState<MarketItem | null>(null);
    const [selectedVenture, setSelectedVenture] = useState<Venture | null>(null);
    const [selectedListing, setSelectedListing] = useState<PatronageListing | null>(null);
    const [purchasingTierId, setPurchasingTierId] = useState<string | null>(null);
    const [isPurchasing, setIsPurchasing] = useState(false);
    const [purchaseCurrency, setPurchaseCurrency] = useState('USD');
    const [purchaseQuantity, setPurchaseQuantity] = useState(1);

    // Media Player State
    const [activeSnippet, setActiveSnippet] = useState<{ url: string, title: string, type: 'audio' | 'video' } | null>(null);
    const [isPlayingSnippet, setIsPlayingSnippet] = useState(false);
    const snippetAudioRef = React.useRef<HTMLAudioElement | null>(null);
    const [showPreviewModal, setShowPreviewModal] = useState(false); // For full preview

    useEffect(() => {
        loadData();
    }, [activeTab]);

    useEffect(() => {
        // Future: Handle deep linking via window.location.hash or query params if needed
    }, []);

    const loadData = async () => {
        try {
            const [marketItems, userInventory, ventureList, userPortfolio, poolList, bal, patronageList] = await Promise.all([
                apiClient.get<MarketItem[]>('/market/items').catch(() => MOCK_MARKET_ITEMS),
                apiClient.get<UserInventoryItem[]>('/market/inventory').catch(() => MOCK_INVENTORY_ITEMS),
                apiClient.get<Venture[]>('/market/ventures').catch(() => MOCK_VENTURES),
                apiClient.get<ProjectKey[]>('/market/ventures/portfolio').catch(() => user.id === 'u-l1' ? MOCK_ALICE_PORTFOLIO : []),
                apiClient.get<TerritoryPool[]>('/admin/revenue/pools').catch(() => []),
                walletService.getBalance(),
                apiClient.get<PatronageListing[]>('/market/patronage/listings').catch(() => MOCK_PATRONAGE_LISTINGS)
            ]);
            
            setItems(marketItems.length > 0 ? marketItems : MOCK_MARKET_ITEMS);
            setInventory(userInventory.length > 0 ? userInventory : MOCK_INVENTORY_ITEMS);
            setVentures(ventureList.length > 0 ? ventureList : MOCK_VENTURES);
            
            const finalPortfolio = user.id === 'u-l1' ? 
                (userPortfolio.length > 0 ? userPortfolio : MOCK_ALICE_PORTFOLIO) : 
                userPortfolio;
            setPortfolio(finalPortfolio);
            
            setPools(poolList);
            setBalance(bal);
            setListings(patronageList.length > 0 ? patronageList : MOCK_PATRONAGE_LISTINGS);
        } catch (e) {
            console.error("Market Data Refresh Error", e);
        }
    };

    const handlePurchaseTier = async (tier: PatronageTier) => {
        if (!selectedListing) return;
        setPurchasingTierId(tier.id);
        try {
            await apiClient.post('/market/patronage/purchase', { 
                tierId: tier.id, 
                recurring: true // Default to auto-renew for now
            });
            // Immediately refresh user to update local wallet balance UI
            await onRefreshUser();
            await loadData();
            
            alert(`Success! Subscribed to ${selectedListing.creatorName}. Check your Rewards tab.`);
            setSelectedListing(null);
        } catch (e: any) {
            alert(e.message || 'Subscription failed.');
        } finally {
            setPurchasingTierId(null);
        }
    };

    const handleBackProject = async () => {
        if (!selectedVenture) return;
        setIsPurchasing(true);
        try {
            await apiClient.post('/market/ventures/purchase', { 
                ventureId: selectedVenture.id, 
                currency: purchaseCurrency,
                fingerprint: 'mock-fp',
                quantity: purchaseQuantity
            });
            alert(`Strategic backing initialized! Added ${purchaseQuantity} nodes for ${selectedVenture.title}.`);
            setSelectedVenture(null);
            setPurchaseQuantity(1);
            onRefreshUser();
            loadData();
        } catch (e: any) {
            alert(e.message || 'Backing failed.');
        } finally {
            setIsPurchasing(false);
        }
    };

    const handlePurchaseItem = async (item: MarketItem) => {
        setIsPurchasing(true);
        try {
            await apiClient.post('/market/purchase', { itemId: item.id, useCurrency: 'USD' });
            alert(`Purchased ${item.name}! Check Equipment to activate.`);
            setSelectedItem(null);
            loadData();
        } catch (e: any) {
            alert(e.message || 'Purchase failed.');
        } finally {
            setIsPurchasing(false);
        }
    };

    const handlePlaySnippet = (snippet: { url: string, title: string, type: 'audio' | 'video' }) => {
        if (snippet.type === 'video') {
            setActiveSnippet(snippet);
            setShowPreviewModal(true);
        } else {
            if (activeSnippet?.url === snippet.url && isPlayingSnippet) {
                snippetAudioRef.current?.pause();
                setIsPlayingSnippet(false);
            } else {
                if (snippetAudioRef.current) {
                    snippetAudioRef.current.src = snippet.url;
                    snippetAudioRef.current.play();
                }
                setActiveSnippet(snippet);
                setIsPlayingSnippet(true);
            }
        }
    };

    const handleMarketPreview = (l: PatronageListing) => {
        if (l.previewUrl) {
            setActiveSnippet({ 
                url: l.previewUrl, 
                title: l.contentTitle, 
                type: 'video' // Assume video or fallback for audio in video player
            });
            setShowPreviewModal(true);
        } else {
            alert("No preview available for this listing.");
        }
    };

    // STRICT CURRENCY VISIBILITY RULE
    const filteredListings = listings.filter(l => {
        if (user.homeCountry && user.preferredEconomy) {
            // If user has a local market, strict filter:
            // Show only if poolCode matches home country AND currency matches preferred economy
            // NOTE: The requirement said "will not see patronage markets that are priced in USD"
            // So we explicitly check against 'USD'/GL for dedicated pool users.
            if (l.poolCode === user.homeCountry) return true;
            return false; // Hide Global/Foreign
        }
        
        // Global users (no home country) see Global
        if (!user.homeCountry && l.poolCode === 'GL') return true;
        
        return false;
    });

    const checkAffordability = (tier: PatronageTier) => {
        if (tier.currency === 'USD') {
            return (balance.purchasesBalance || 0) >= tier.price;
        }
        // Local currency check
        const localBal = balance.localBalances?.[tier.currency]?.purchases || 0;
        return localBal >= tier.price;
    };

    // Safe formatting to prevent toFixed crash
    const formatPrice = (price: number | undefined, currency: string) => {
        const safePrice = typeof price === 'number' ? price : Number(price || 0);
        if (isNaN(safePrice)) return '0.00';
        
        return currency === 'USD' 
            ? `$${safePrice.toFixed(2)}` 
            : `${currency === 'NGN' ? '₦' : currency + ' '}${safePrice.toLocaleString()}`;
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6 md:space-y-8 animate-fade-in pb-20">
            {/* Header Navigation */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 md:gap-6 bg-shellff-surface p-4 md:p-6 rounded-2xl md:rounded-3xl border border-shellff-gray relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 md:opacity-10 pointer-events-none">
                    <Zap size={120} className="text-shellff-purple" />
                </div>
                <div className="relative z-10">
                    <h2 className="text-2xl md:text-3xl font-display font-bold text-white uppercase tracking-tighter">Shellff Hub</h2>
                    <p className="text-shellff-neutral text-xs md:text-sm">Strategic Equipment & Project Backing</p>
                </div>
                <div className="flex w-full lg:w-auto bg-shellff-dark p-1 rounded-xl md:rounded-2xl border border-shellff-gray overflow-x-auto scrollbar-hide relative z-10">
                    <div className="flex min-w-full lg:min-w-0 gap-1">
                        {[
                            { id: 'patronage', label: 'Patronage', icon: Crown },
                            { id: 'shop', label: 'Bazaar', icon: ShoppingBag },
                            { id: 'ventures', label: 'Ventures', icon: Rocket },
                            { id: 'inventory', label: 'Equipment', icon: Box },
                            { id: 'portfolio', label: 'Portfolio', icon: BarChart3 }
                        ].map(tab => (
                            <button 
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`flex-1 lg:flex-none px-3 md:px-4 py-2 rounded-lg md:rounded-xl font-bold text-xs md:text-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap ${activeTab === tab.id ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral hover:text-white'}`}
                            >
                                <tab.icon size={16} /> {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Hidden Audio Element for Snippets */}
            <audio ref={snippetAudioRef} onEnded={() => setIsPlayingSnippet(false)} />

            {/* PATRONAGE VIEW */}
            {activeTab === 'patronage' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
                    {filteredListings.map(l => (
                        <Card key={l.id} className="p-0 overflow-hidden border-shellff-gray hover:border-shellff-purple transition-all group flex flex-col relative">
                            <div className="h-48 relative">
                                <img src={l.contentArt} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all" />
                                <div className="absolute bottom-4 left-4">
                                    <h4 className="text-xl font-bold text-white shadow-black drop-shadow-md">{l.contentTitle}</h4>
                                    <p className="text-xs text-white/80">{l.creatorName}</p>
                                </div>
                                <button 
                                    onClick={(e) => { e.stopPropagation(); handleMarketPreview(l); }}
                                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white/20 hover:bg-shellff-purple text-white rounded-full p-3 backdrop-blur opacity-0 group-hover:opacity-100 transition-all transform hover:scale-110"
                                >
                                    <Play size={24} fill="currentColor" />
                                </button>
                                {l.poolCode !== 'GL' && (
                                    <div className="absolute top-4 left-4 bg-shellff-teal text-black text-[10px] font-bold px-2 py-1 rounded uppercase shadow-lg flex items-center gap-1">
                                        <Globe size={10}/> {l.poolCode} Market
                                    </div>
                                )}
                            </div>
                            <div className="p-4 flex-1 flex flex-col justify-between bg-shellff-surface">
                                <div className="space-y-2 mb-4">
                                    {l.tiers.slice(0, 2).map(t => (
                                        <div key={t.id} className="flex justify-between text-xs text-shellff-neutral border-b border-white/5 pb-1">
                                            <span>{t.name}</span>
                                            <span className="text-white font-mono">{formatPrice(t.price, t.currency)} / mo</span>
                                        </div>
                                    ))}
                                    {l.tiers.length > 2 && <p className="text-[10px] text-shellff-neutral italic">+{l.tiers.length - 2} more options...</p>}
                                </div>
                                <Button className="w-full shadow-glow-purple" onClick={() => setSelectedListing(l)}>
                                    View Tiers & Subscribe
                                </Button>
                            </div>
                        </Card>
                    ))}
                    {filteredListings.length === 0 && (
                        <div className="col-span-full py-20 text-center text-shellff-neutral border-2 border-dashed border-shellff-gray rounded-2xl bg-shellff-surface/30">
                            <Crown size={48} className="mx-auto mb-4 opacity-20" />
                            <p className="text-lg font-medium text-white">No active markets available.</p>
                            <p className="text-sm">
                                {user.homeCountry 
                                    ? `Showing only ${user.preferredEconomy} markets for ${user.homeCountry}.` 
                                    : "Showing global markets."}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* BAZAAR VIEW */}
            {activeTab === 'shop' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 animate-fade-in">
                    {items.map(item => (
                        <Card key={item.id} className="p-0 overflow-hidden border-shellff-gray hover:border-shellff-purple transition-all group flex flex-col">
                            <div className="aspect-video relative">
                                <img src={item.imageUrl} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all" />
                                <div className="absolute top-2 left-2 bg-shellff-purple text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-widest">{item.category}</div>
                            </div>
                            <div className="p-4 md:p-5 flex-1 flex flex-col">
                                <div className="mb-4">
                                    <h4 className="font-bold text-white text-base md:text-lg">{item.name}</h4>
                                    <p className="text-xs text-shellff-neutral line-clamp-2 mt-1">{item.description}</p>
                                </div>

                                <div className="flex justify-between items-end mt-auto pt-4 border-t border-white/5">
                                    <div>
                                        <p className="text-[10px] text-shellff-neutral uppercase tracking-widest">Unit Cost</p>
                                        <p className="text-lg md:text-xl font-display font-bold text-white">${Number(item.basePrice || 0).toFixed(2)}</p>
                                    </div>
                                    <Button size="sm" onClick={() => setSelectedItem(item)}>
                                        Acquire
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {/* VENTURES VIEW */}
            {activeTab === 'ventures' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 animate-fade-in">
                    {ventures.map(v => (
                        <Card key={v.id} className="p-0 overflow-hidden border-shellff-gray hover:border-shellff-purple transition-all group flex flex-col">
                            <div className="aspect-video relative">
                                <img src={v.coverArt} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-all" />
                                <div className="absolute top-2 left-2 bg-shellff-purple text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-widest">{v.type}</div>
                                <div className="absolute top-2 right-2 bg-black/60 backdrop-blur text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-lg uppercase border border-white/10">
                                    {v.baseCurrency || 'USD'}
                                </div>
                            </div>
                            <div className="p-4 md:p-5 space-y-4 flex-1 flex flex-col">
                                <div>
                                    <h4 className="font-bold text-white text-base md:text-lg truncate">{v.title}</h4>
                                    <p className="text-xs text-shellff-neutral">by {v.creatorName}</p>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between text-[10px] font-bold text-shellff-neutral uppercase">
                                        <span>Fuel Progress</span>
                                        <span className="text-white">{Math.round((v.keysSold / v.totalKeys) * 100)}%</span>
                                    </div>
                                    <div className="h-1.5 bg-shellff-dark rounded-full overflow-hidden border border-white/5">
                                        <div className="h-full bg-shellff-purple" style={{ width: `${(v.keysSold / v.totalKeys) * 100}%` }}></div>
                                    </div>
                                    <div className="flex justify-between text-[10px] text-shellff-neutral">
                                        <span>{v.keysSold} Units Sold</span>
                                        <span>{v.totalKeys - v.keysSold} Left</span>
                                    </div>
                                </div>

                                <div className="flex justify-between items-end pt-2 mt-auto">
                                    <div>
                                        <p className="text-[10px] text-shellff-neutral uppercase tracking-widest">Node Cost</p>
                                        <p className="text-lg md:text-xl font-display font-bold text-white">{formatPrice(v.keyPrice, v.baseCurrency || 'USD')}</p>
                                    </div>
                                    <Button 
                                        size="sm"
                                        disabled={v.status !== 'FUNDING' || v.keysSold >= v.totalKeys} 
                                        onClick={() => { 
                                            setPurchaseQuantity(1); 
                                            setPurchaseCurrency(v.forceLocalCurrency ? (v.baseCurrency || 'USD') : (user.preferredEconomy || 'USD'));
                                            setSelectedVenture(v); 
                                        }}
                                    >
                                        Fuel
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {/* EQUIPMENT VIEW */}
            {activeTab === 'inventory' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 animate-fade-in">
                    {inventory.map(item => (
                        <Card key={item.id} className={`p-3 md:p-4 border-shellff-gray hover:border-shellff-teal transition-all flex gap-3 md:gap-4 items-center ${item.isActivated ? 'bg-shellff-teal/5 border-shellff-teal/50' : ''}`}>
                            <div className="h-12 w-12 md:h-16 md:w-16 rounded-lg md:rounded-xl overflow-hidden shrink-0 border border-white/10">
                                <img src={item.imageUrl} className="w-full h-full object-cover" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-white truncate text-sm md:text-base">{item.name}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                    <span className="text-[9px] md:text-[10px] text-shellff-neutral uppercase font-bold">{item.category}</span>
                                    {item.isActivated ? (
                                        <span className="text-[8px] bg-green-500/20 text-green-400 px-1 py-0.5 rounded font-bold border border-green-500/30 flex items-center gap-1"><Activity size={8}/> ACTIVE</span>
                                    ) : (
                                        <span className="text-[8px] bg-shellff-gray text-shellff-neutral px-1 py-0.5 rounded font-bold uppercase tracking-tighter">Ready</span>
                                    )}
                                </div>
                            </div>
                            <div className="shrink-0">
                                {item.isActivated && item.expiresAt ? (
                                    <div className="text-right">
                                        <p className="text-[8px] md:text-[9px] text-shellff-neutral uppercase font-bold">Expires</p>
                                        <p className="text-[10px] md:text-xs text-shellff-teal font-mono">{new Date(item.expiresAt).toLocaleDateString()}</p>
                                    </div>
                                ) : (
                                    <Button size="sm" variant="secondary" className="h-7 md:h-8 text-[9px] md:text-[10px]" disabled={item.isActivated}>Activate</Button>
                                )}
                            </div>
                        </Card>
                    ))}
                </div>
            )}

            {/* PORTFOLIO VIEW */}
            {activeTab === 'portfolio' && (
                <div className="space-y-6 animate-fade-in">
                    {/* ... (Existing Portfolio UI) ... */}
                    <div className="text-center p-10 border border-dashed border-shellff-gray rounded-xl">
                        <p className="text-shellff-neutral">Portfolio visualization coming soon to Market Hub.</p>
                    </div>
                </div>
            )}

            {/* PATRONAGE TIER SELECTION MODAL */}
            <Modal isOpen={!!selectedListing} onClose={() => setSelectedListing(null)} title="Select Patron Tier">
                {selectedListing && (
                    <div className="space-y-6">
                        <div className="flex items-center gap-4 bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                            <img src={selectedListing.contentArt} className="w-16 h-16 rounded object-cover" />
                            <div>
                                <h4 className="font-bold text-white text-lg">{selectedListing.contentTitle}</h4>
                                <p className="text-sm text-shellff-neutral">{selectedListing.creatorName}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {selectedListing.tiers.map(tier => {
                                const canAfford = checkAffordability(tier);
                                return (
                                    <div key={tier.id} className={`relative p-4 rounded-xl border transition-all group flex flex-col justify-between h-full ${canAfford ? 'border-shellff-gray bg-shellff-surface hover:border-shellff-purple' : 'border-red-500/30 bg-red-500/5 opacity-80'}`}>
                                        <div>
                                            <p className="text-xs font-bold text-shellff-neutral uppercase tracking-widest mb-2">{tier.name}</p>
                                            <p className={`text-3xl font-display font-bold mb-4 ${canAfford ? 'text-white' : 'text-red-400'}`}>{formatPrice(tier.price, tier.currency)}</p>
                                            <ul className="space-y-2 text-xs text-shellff-neutral mb-4">
                                                <li className="flex items-center gap-2"><CheckCircle size={12} className="text-green-400"/> Ad-Free Listening</li>
                                                <li className="flex items-center gap-2"><CheckCircle size={12} className="text-green-400"/> {tier.miningMultiplier}x Mining Boost</li>
                                                <li className="flex items-center gap-2"><CheckCircle size={12} className="text-green-400"/> {tier.dailySkips === -1 ? 'Unlimited' : tier.dailySkips} Daily Skips</li>
                                            </ul>
                                        </div>
                                        <Button 
                                            className="w-full mt-auto" 
                                            onClick={() => handlePurchaseTier(tier)} 
                                            isLoading={purchasingTierId === tier.id}
                                            disabled={(purchasingTierId !== null && purchasingTierId !== tier.id) || !canAfford}
                                            variant={canAfford ? 'primary' : 'danger'}
                                        >
                                            {canAfford ? 'Select' : 'Insufficient Funds'}
                                        </Button>
                                        {!canAfford && <p className="text-[10px] text-red-500 text-center mt-2">Required: {formatPrice(tier.price, tier.currency)}</p>}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </Modal>

            {/* BAZAAR PURCHASE MODAL */}
            <Modal isOpen={!!selectedItem} onClose={() => setSelectedItem(null)} title="Bazaar Acquisition">
                {selectedItem && (
                    <div className="space-y-6 text-center">
                        <div className="mx-auto w-24 h-24 rounded-2xl overflow-hidden shadow-2xl border-2 border-shellff-purple/30">
                            <img src={selectedItem.imageUrl} className="h-full w-full object-cover" />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-white">{selectedItem.name}</h3>
                            <p className="text-sm text-shellff-neutral mt-2">{selectedItem.description}</p>
                        </div>
                        <div className="bg-shellff-dark p-6 rounded-2xl border border-shellff-gray">
                            <p className="text-[10px] text-shellff-neutral uppercase tracking-widest mb-1">Total Cost</p>
                            <p className="text-4xl font-display font-bold text-white">${Number(selectedItem.basePrice || 0).toFixed(2)}</p>
                        </div>
                        <div className="flex gap-3">
                            <Button variant="ghost" className="flex-1" onClick={() => setSelectedItem(null)}>Cancel</Button>
                            <Button className="flex-1 shadow-glow-purple h-14 uppercase font-bold" onClick={() => handlePurchaseItem(selectedItem)} isLoading={isPurchasing}>Initialize Order</Button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* VENTURE BACKING MODAL */}
            <Modal isOpen={!!selectedVenture} onClose={() => { setSelectedVenture(null); setActiveSnippet(null); setIsPlayingSnippet(false); }} title="Creative Backing">
                 {selectedVenture && (
                    <div className="space-y-6 max-h-[85vh] overflow-y-auto pr-2 custom-scrollbar">
                         <div className="flex flex-col md:flex-row gap-6">
                             <div className="w-full md:w-1/3">
                                 <div className="aspect-[2/3] rounded-xl overflow-hidden mb-4 relative group">
                                     <img src={selectedVenture.coverArt} className="w-full h-full object-cover" />
                                     <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                         <Play size={48} className="text-white drop-shadow-lg" fill="currentColor"/>
                                     </div>
                                 </div>
                             </div>
                             <div className="flex-1 space-y-4">
                                 <div>
                                     <h3 className="text-2xl font-bold text-white mb-1">{selectedVenture.title}</h3>
                                     <p className="text-sm text-shellff-neutral">by {selectedVenture.creatorName}</p>
                                 </div>
                                 
                                 <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray space-y-3">
                                     <div className="flex justify-between items-center text-sm">
                                         <span className="text-shellff-neutral">Funding Goal</span>
                                         <span className="text-white font-bold">{selectedVenture.fundingGoal.toLocaleString()} {selectedVenture.baseCurrency}</span>
                                     </div>
                                     <div className="w-full h-2 bg-black rounded-full overflow-hidden">
                                         <div className="h-full bg-shellff-teal" style={{ width: `${Math.min(100, (selectedVenture.keysSold / selectedVenture.totalKeys) * 100)}%` }}></div>
                                     </div>
                                     <div className="flex justify-between items-center text-xs">
                                         <span className="text-shellff-neutral">{selectedVenture.keysSold} Backers</span>
                                         <span className="text-shellff-teal">{Math.round((selectedVenture.keysSold / selectedVenture.totalKeys) * 100)}% Funded</span>
                                     </div>
                                 </div>
                                 
                                 <p className="text-sm text-white/80 leading-relaxed">{selectedVenture.description}</p>
                                 
                                 {(selectedVenture as any).scope === 'CREATOR' && (
                                     <div className="p-3 bg-shellff-purple/10 border border-shellff-purple/30 rounded-lg text-xs text-white">
                                         <span className="font-bold text-shellff-purple block mb-1">Legacy Key Benefits</span>
                                         Share in all future streaming revenue from this creator for 5 years.
                                     </div>
                                 )}
                             </div>
                         </div>

                         {/* Pitch Deck Media */}
                         {(selectedVenture.presentationMedia as any)?.audio?.length > 0 && (
                             <div>
                                 <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2"><Music size={14}/> Audio Demos</h4>
                                 <div className="space-y-2">
                                     {(selectedVenture.presentationMedia as any).audio.map((m: any, i: number) => (
                                         <div key={i} className="flex items-center justify-between p-3 bg-shellff-dark rounded-lg border border-shellff-gray hover:border-shellff-teal cursor-pointer" onClick={() => handlePlaySnippet(m)}>
                                             <div className="flex items-center gap-3">
                                                 <div className="h-8 w-8 bg-shellff-surface rounded flex items-center justify-center">
                                                     {activeSnippet?.url === m.url && isPlayingSnippet ? <Pause size={14} fill="white"/> : <Play size={14} fill="white"/>}
                                                 </div>
                                                 <span className="text-sm text-white">{m.title}</span>
                                             </div>
                                             <span className="text-xs text-shellff-neutral">Preview</span>
                                         </div>
                                     ))}
                                 </div>
                             </div>
                         )}

                         <div className="pt-4 border-t border-shellff-gray">
                             <div className="flex justify-between items-center mb-4">
                                 <div>
                                     <p className="text-xs text-shellff-neutral uppercase">Node Price</p>
                                     <p className="text-2xl font-bold text-white">{formatPrice(selectedVenture.keyPrice, selectedVenture.baseCurrency || 'USD')}</p>
                                 </div>
                                 <div className="flex items-center gap-3">
                                     <button onClick={() => setPurchaseQuantity(Math.max(1, purchaseQuantity - 1))} className="p-2 bg-shellff-dark rounded-lg border border-shellff-gray hover:text-white"><Minus size={16}/></button>
                                     <span className="text-xl font-mono font-bold text-white w-8 text-center">{purchaseQuantity}</span>
                                     <button onClick={() => setPurchaseQuantity(Math.min(selectedVenture.allowMultipleKeys ? 10 : 1, purchaseQuantity + 1))} className="p-2 bg-shellff-dark rounded-lg border border-shellff-gray hover:text-white" disabled={!selectedVenture.allowMultipleKeys && purchaseQuantity >= 1}><Plus size={16}/></button>
                                 </div>
                             </div>
                             
                             <Button onClick={handleBackProject} isLoading={isPurchasing} className="w-full h-12 shadow-glow-purple uppercase font-bold tracking-widest">
                                 Back Project
                             </Button>
                         </div>
                    </div>
                 )}
            </Modal>

            {/* PREVIEW MODAL */}
            <SecureVideoPlayer
                isOpen={showPreviewModal}
                onClose={() => { setShowPreviewModal(false); setActiveSnippet(null); }}
                videoSource="native"
                videoUrl={activeSnippet?.url || ''}
                title={activeSnippet?.title || 'Preview'}
            />
        </div>
    );
};
