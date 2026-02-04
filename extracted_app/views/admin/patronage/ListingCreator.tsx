
import React, { useState } from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { Search, CheckCircle, Plus } from 'lucide-react';
import { apiClient } from '../../../services/api';
import { Album } from '../../../types';

interface ListingCreatorProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const ListingCreator: React.FC<ListingCreatorProps> = ({ onNotify }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [foundContent, setFoundContent] = useState<Album | null>(null);
    const [isSearching, setIsSearching] = useState(false);
    const [tiers, setTiers] = useState([
        { name: 'Bronze', price: 5, currency: 'USD', duration: 30, perk: 'Ad-Free' },
        { name: 'Silver', price: 15, currency: 'USD', duration: 30, perk: '1.5x Boost' },
        { name: 'Gold', price: 50, currency: 'USD', duration: 30, perk: '2.0x Boost + Chat' }
    ]);
    const [isCreating, setIsCreating] = useState(false);

    const handleSearch = async () => {
        if (!searchQuery) return;
        setIsSearching(true);
        try {
            // Support searching by Title or PCID
            // Backend search endpoint handles this via OR clause
            const res = await apiClient.get<any>(`/catalog/search?q=${encodeURIComponent(searchQuery)}`);
            if (res.albums && res.albums.length > 0) {
                setFoundContent(res.albums[0]); // Take best match
            } else {
                setFoundContent(null);
                onNotify('error', 'Content not found.');
            }
        } catch (e) {
            onNotify('error', 'Search failed.');
        } finally {
            setIsSearching(false);
        }
    };

    const handleCreate = async () => {
        if (!foundContent) return;
        setIsCreating(true);
        try {
            await apiClient.post('/market/patronage/listings', {
                contentId: foundContent.id,
                tiers
            });
            onNotify('success', 'Patronage Market Created!');
            setFoundContent(null);
            setSearchQuery('');
        } catch (e) {
            onNotify('error', 'Creation failed.');
        } finally {
            setIsCreating(false);
        }
    };

    const updateTier = (idx: number, field: string, value: any) => {
        const newTiers: any = [...tiers];
        newTiers[idx][field] = value;
        setTiers(newTiers);
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <Card className="p-6">
                <h4 className="text-lg font-bold text-white mb-4">Step 1: Select Content</h4>
                <div className="flex gap-4 mb-4">
                    <div className="flex-1 relative">
                        <Input 
                            placeholder="Enter Content Title, Movie Name, or PCID (e.g. SFF.SCI...)" 
                            value={searchQuery} 
                            onChange={e => setSearchQuery(e.target.value)} 
                        />
                    </div>
                    <Button onClick={handleSearch} isLoading={isSearching}><Search size={18}/></Button>
                </div>

                {foundContent && (
                    <div className="bg-shellff-dark p-4 rounded-xl border border-green-500/30 flex items-center gap-4 animate-slide-up">
                        <img src={foundContent.coverArt} className="w-16 h-16 rounded object-cover" />
                        <div className="flex-1">
                            <div className="flex items-center gap-2">
                                <h5 className="font-bold text-white text-lg">{foundContent.title}</h5>
                                <span className="text-[10px] bg-shellff-gray px-2 py-0.5 rounded text-white border border-shellff-gray">{foundContent.type}</span>
                            </div>
                            <p className="text-sm text-shellff-neutral">{foundContent.artist} • {foundContent.pcid || 'No PCID'}</p>
                        </div>
                        <CheckCircle size={24} className="text-green-500" />
                    </div>
                )}
            </Card>

            {foundContent && (
                <Card className="p-6">
                    <h4 className="text-lg font-bold text-white mb-4">Step 2: Configure Tiers</h4>
                    <div className="space-y-4">
                        {tiers.map((tier, idx) => (
                            <div key={idx} className="grid grid-cols-5 gap-4 p-3 bg-shellff-dark rounded-xl border border-shellff-gray items-end">
                                <Input label="Tier Name" value={tier.name} onChange={e => updateTier(idx, 'name', e.target.value)} />
                                <Input label="Price" type="number" value={tier.price} onChange={e => updateTier(idx, 'price', parseFloat(e.target.value))} />
                                <Input label="Duration (Days)" type="number" value={tier.duration} onChange={e => updateTier(idx, 'duration', parseInt(e.target.value))} />
                                <div className="col-span-2">
                                     <Input label="Perk Description" value={tier.perk} onChange={e => updateTier(idx, 'perk', e.target.value)} />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="mt-6 flex justify-end">
                        <Button onClick={handleCreate} isLoading={isCreating} className="px-8 shadow-glow-purple">Publish Market</Button>
                    </div>
                </Card>
            )}
        </div>
    );
};
