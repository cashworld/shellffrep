import { useState, useEffect } from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { PatronageListing } from '../../../types';
import { apiClient } from '../../../services/api';
import { Star, StarOff, RefreshCw, ArrowUp, ArrowDown, Eye } from 'lucide-react';

interface FeaturedListingsProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const FeaturedListings: React.FC<FeaturedListingsProps> = ({ onNotify }) => {
    const [listings, setListings] = useState<PatronageListing[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    useEffect(() => {
        loadListings();
    }, []);

    const loadListings = async () => {
        setIsLoading(true);
        try {
            const data = await apiClient.get<PatronageListing[]>('/admin/patronage/listings');
            setListings(Array.isArray(data) ? data : []);
        } catch {
            setListings([]);
        } finally {
            setIsLoading(false);
        }
    };

    const toggleFeatured = async (listing: PatronageListing) => {
        setUpdatingId(listing.id);
        try {
            const newFeatured = !listing.featuredOnDiscover;
            const featuredOrders = listings.filter(l => l.featuredOnDiscover).map(l => l.featuredOrder || 0);
            const maxOrder = featuredOrders.length > 0 ? Math.max(...featuredOrders) : 0;
            await apiClient.patch(`/admin/patronage/${listing.id}/feature`, {
                featuredOnDiscover: newFeatured,
                featuredOrder: newFeatured ? maxOrder + 1 : 0
            });
            onNotify('success', newFeatured ? 'Added to Discover' : 'Removed from Discover');
            loadListings();
        } catch (e: any) {
            onNotify('error', e.message || 'Failed to update');
        } finally {
            setUpdatingId(null);
        }
    };

    const updateOrder = async (listing: PatronageListing, direction: 'up' | 'down') => {
        const featured = listings.filter(l => l.featuredOnDiscover).sort((a, b) => (a.featuredOrder || 0) - (b.featuredOrder || 0));
        const currentIdx = featured.findIndex(l => l.id === listing.id);
        if (currentIdx === -1) return;
        
        const swapIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
        if (swapIdx < 0 || swapIdx >= featured.length) return;

        setUpdatingId(listing.id);
        try {
            const current = featured[currentIdx];
            const swap = featured[swapIdx];
            await Promise.all([
                apiClient.patch(`/admin/patronage/${current.id}/feature`, { featuredOrder: swap.featuredOrder || swapIdx }),
                apiClient.patch(`/admin/patronage/${swap.id}/feature`, { featuredOrder: current.featuredOrder || currentIdx })
            ]);
            loadListings();
        } catch {
            onNotify('error', 'Failed to reorder');
        } finally {
            setUpdatingId(null);
        }
    };

    const featuredListings = listings.filter(l => l.featuredOnDiscover).sort((a, b) => (a.featuredOrder || 0) - (b.featuredOrder || 0));
    const unfeaturedListings = listings.filter(l => !l.featuredOnDiscover);

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <div>
                    <h4 className="text-lg font-bold text-white">Featured on Discover</h4>
                    <p className="text-sm text-shellff-neutral">These listings appear in the Patronage Markets segment on the Discover page.</p>
                </div>
                <Button size="sm" variant="secondary" onClick={loadListings} isLoading={isLoading}>
                    <RefreshCw size={16}/>
                </Button>
            </div>

            {featuredListings.length > 0 && (
                <Card className="p-0 overflow-hidden border-[#FFD700]/30">
                    <div className="p-3 bg-[#FFD700]/10 border-b border-[#FFD700]/20">
                        <div className="flex items-center gap-2">
                            <Eye size={16} className="text-[#FFD700]" />
                            <span className="text-sm font-bold text-[#FFD700]">Currently Featured ({featuredListings.length})</span>
                        </div>
                    </div>
                    <table className="w-full text-left text-sm">
                        <thead className="bg-shellff-dark text-shellff-neutral uppercase text-xs">
                            <tr>
                                <th className="p-4 w-16">Order</th>
                                <th className="p-4">Content</th>
                                <th className="p-4">Creator</th>
                                <th className="p-4">Pool</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-shellff-gray">
                            {featuredListings.map((l, idx) => (
                                <tr key={l.id} className="hover:bg-white/5">
                                    <td className="p-4">
                                        <div className="flex flex-col gap-1">
                                            <button 
                                                onClick={() => updateOrder(l, 'up')}
                                                disabled={idx === 0 || updatingId === l.id}
                                                className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                                                data-testid={`button-order-up-${l.id}`}
                                            >
                                                <ArrowUp size={14} />
                                            </button>
                                            <span className="text-center text-xs text-shellff-neutral">{idx + 1}</span>
                                            <button 
                                                onClick={() => updateOrder(l, 'down')}
                                                disabled={idx === featuredListings.length - 1 || updatingId === l.id}
                                                className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                                                data-testid={`button-order-down-${l.id}`}
                                            >
                                                <ArrowDown size={14} />
                                            </button>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            <img src={l.contentArt} className="h-10 w-10 rounded object-cover" alt={l.contentTitle} />
                                            <span className="font-bold text-white">{l.contentTitle}</span>
                                        </div>
                                    </td>
                                    <td className="p-4 text-shellff-neutral">{l.creatorName}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-[10px] font-bold ${l.poolCode === 'GL' ? 'bg-shellff-purple/20 text-shellff-purple' : 'bg-shellff-teal/20 text-shellff-teal'}`}>
                                            {l.poolCode}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right">
                                        <Button
                                            size="sm"
                                            variant="danger"
                                            onClick={() => toggleFeatured(l)}
                                            isLoading={updatingId === l.id}
                                            data-testid={`button-unfeature-${l.id}`}
                                        >
                                            <StarOff size={14} className="mr-1" /> Remove
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Card>
            )}

            <div>
                <h4 className="text-lg font-bold text-white mb-4">Available Listings</h4>
                {unfeaturedListings.length === 0 && !isLoading ? (
                    <Card className="p-6 text-center text-shellff-neutral">
                        All active listings are currently featured on Discover.
                    </Card>
                ) : (
                    <Card className="p-0 overflow-hidden">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-shellff-dark text-shellff-neutral uppercase text-xs">
                                <tr>
                                    <th className="p-4">Content</th>
                                    <th className="p-4">Creator</th>
                                    <th className="p-4">Pool</th>
                                    <th className="p-4">Tiers</th>
                                    <th className="p-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-shellff-gray">
                                {unfeaturedListings.map(l => (
                                    <tr key={l.id} className="hover:bg-white/5">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <img src={l.contentArt} className="h-10 w-10 rounded object-cover" alt={l.contentTitle} />
                                                <span className="font-bold text-white">{l.contentTitle}</span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-shellff-neutral">{l.creatorName}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-[10px] font-bold ${l.poolCode === 'GL' ? 'bg-shellff-purple/20 text-shellff-purple' : 'bg-shellff-teal/20 text-shellff-teal'}`}>
                                                {l.poolCode}
                                            </span>
                                        </td>
                                        <td className="p-4 text-shellff-neutral">{l.tiers.length} tiers</td>
                                        <td className="p-4 text-right">
                                            <Button
                                                size="sm"
                                                variant="primary"
                                                onClick={() => toggleFeatured(l)}
                                                isLoading={updatingId === l.id}
                                                data-testid={`button-feature-${l.id}`}
                                            >
                                                <Star size={14} className="mr-1" /> Feature
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                )}
            </div>
        </div>
    );
};
