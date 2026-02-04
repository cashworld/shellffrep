import { useState, useEffect } from 'react';
import { Tabs } from '../../components/Tabs';
import { ListingCreator } from './patronage/ListingCreator';
import { SettlementDashboard } from './patronage/SettlementDashboard';
import { TierConfig } from './patronage/TierConfig';
import { FeaturedListings } from './patronage/FeaturedListings';
import { PatronConfig } from '../../types';
import { adminService } from '../../services/adminService';

interface AdminPatronageProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminPatronage: React.FC<AdminPatronageProps> = ({ onNotify }) => {
    const [activeTab, setActiveTab] = useState('featured');
    const [config, setConfig] = useState<PatronConfig | null>(null);

    useEffect(() => {
        loadConfig();
    }, []);

    const loadConfig = async () => {
        try {
            const data = await adminService.getPatronConfig();
            setConfig(data);
        } catch {
            setConfig({ 
                enabled: true, 
                pointThreshold: 5, 
                cycleDurationDays: 30, 
                gracePeriodHours: 24, 
                pointWeights: { single: 1, album: 2, audiobook: 2, movie: 3 }, 
                adShieldTiers: [], 
                ticketCashbackPercent: 5,
                earningModePenalty: 0.5,
                globalDayPassPrice: 0.99,
                adGateEnabled: true,
                adGateDurationMinutes: 60
            });
        }
    };

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        Patronage Markets
                    </h3>
                    <p className="text-shellff-neutral text-sm">Manage subscription listings, featured content, settlements, and tiers.</p>
                </div>
            </div>

            <Tabs 
                activeTab={activeTab} 
                onChange={setActiveTab}
                tabs={[
                    { id: 'featured', label: 'Featured on Discover' },
                    { id: 'listings', label: 'Create Market' },
                    { id: 'settlement', label: 'Settlement' },
                    { id: 'tiers', label: 'Global Tier Config' }
                ]}
            />

            {activeTab === 'featured' && <FeaturedListings onNotify={onNotify} />}
            {activeTab === 'listings' && <ListingCreator onNotify={onNotify} />}
            {activeTab === 'settlement' && <SettlementDashboard onNotify={onNotify} />}
            {activeTab === 'tiers' && config && <TierConfig config={config} onSave={(c) => adminService.updatePatronConfig(c).then(() => onNotify('success', 'Config Saved'))} />}
        </div>
    );
};
