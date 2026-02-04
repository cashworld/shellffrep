
import React, { useState, useEffect } from 'react';
import { User, PayoutMethod } from '../../types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Store, Truck, Bell, CreditCard, ShoppingBag, Check } from 'lucide-react';
import { userService } from '../../services/userService';
import { walletService } from '../../services/walletService';

interface ShopSettingsProps {
    user: User;
    onUpdateUser: (user: User) => void;
    showToast: (type: 'success' | 'error', msg: string) => void;
}

export const ShopSettings: React.FC<ShopSettingsProps> = ({ user, onUpdateUser, showToast }) => {
    const [shopProfile, setShopProfile] = useState({
        shopName: user.name || '',
        description: 'Authorized Reseller',
        hqCountry: user.homeCountry || '',
        supportEmail: user.email || ''
    });

    const [logistics, setLogistics] = useState({
        defaultShippingAddress: '',
        autoRestock: false,
        lowStockThreshold: 10
    });

    const [notifications, setNotifications] = useState({
        newInventoryAlerts: true,
        soldOutAlerts: true,
        marketingEmails: false
    });
    
    const [payoutMethods, setPayoutMethods] = useState<PayoutMethod[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        loadPayouts();
    }, []);

    const loadPayouts = async () => {
        try {
            const methods = await walletService.getPayoutMethods();
            setPayoutMethods(Array.isArray(methods) ? methods : []);
        } catch (e) {
            console.warn("Failed to load payout methods");
            setPayoutMethods([]);
        }
    };

    const handleSaveProfile = async () => {
        setIsSaving(true);
        try {
            const updated = await userService.updateProfile({ 
                ...user, 
                name: shopProfile.shopName,
                // In a real app, we'd update dedicated shop fields in a separate table/object
            });
            onUpdateUser(updated);
            showToast('success', 'Shop profile updated');
        } catch (e) {
            showToast('error', 'Update failed');
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveLogistics = () => {
        // Mock save
        showToast('success', 'Logistics preferences saved');
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-20">
            
            {/* Universal Identity Header */}
            <div className="bg-shellff-surface rounded-2xl p-6 md:p-8 border border-shellff-gray relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                    <ShoppingBag size={120} className="text-white"/>
                </div>
                
                <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6">
                    <div className="relative shrink-0">
                        <div className="w-24 h-24 rounded-2xl border-2 border-shellff-teal p-1 bg-shellff-dark">
                            <img src={user.avatar} alt={user.name} className="w-full h-full rounded-xl object-cover" />
                        </div>
                    </div>
                    
                    <div className="flex-1 text-center md:text-left space-y-2">
                        <h2 className="text-3xl font-display font-bold text-white tracking-tight">{user.name}</h2>
                        
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-shellff-teal text-black">
                                Authorized Shop
                            </span>
                            {user.kycStatus === 'verified' && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-green-500/10 border border-green-500/20 text-green-500 flex items-center gap-1">
                                    <Check size={10} /> Verified
                                </span>
                            )}
                            {shopProfile.hqCountry && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-shellff-dark border border-shellff-gray text-shellff-neutral">
                                    HQ: {shopProfile.hqCountry}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Profile Card */}
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Store size={18} className="text-shellff-purple"/> Store Profile</h3>
                    <div className="space-y-4">
                        <Input label="Shop Name" value={shopProfile.shopName} onChange={e => setShopProfile({...shopProfile, shopName: e.target.value})} />
                        <Input label="Description / Bio" value={shopProfile.description} onChange={e => setShopProfile({...shopProfile, description: e.target.value})} />
                        <div className="grid grid-cols-2 gap-4">
                            <Input label="HQ Location (Country)" value={shopProfile.hqCountry} onChange={e => setShopProfile({...shopProfile, hqCountry: e.target.value})} />
                            <Input label="Support Email" value={shopProfile.supportEmail} onChange={e => setShopProfile({...shopProfile, supportEmail: e.target.value})} />
                        </div>
                        <Button onClick={handleSaveProfile} isLoading={isSaving} className="w-full">Save Profile</Button>
                    </div>
                </Card>

                {/* Logistics Card */}
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Truck size={18} className="text-blue-400"/> Logistics & Inventory</h3>
                    <div className="space-y-4">
                        <Input label="Default Shipping Address" value={logistics.defaultShippingAddress} onChange={e => setLogistics({...logistics, defaultShippingAddress: e.target.value})} placeholder="For physical asset delivery" />
                        
                        <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray space-y-3">
                            <div className="flex justify-between items-center">
                                <div>
                                    <p className="text-sm font-bold text-white">Auto-Restock</p>
                                    <p className="text-[10px] text-shellff-neutral">Automatically buy popular codes when low.</p>
                                </div>
                                <input type="checkbox" checked={logistics.autoRestock} onChange={e => setLogistics({...logistics, autoRestock: e.target.checked})} className="accent-shellff-teal w-5 h-5"/>
                            </div>
                            {logistics.autoRestock && (
                                <Input label="Low Stock Threshold" type="number" value={logistics.lowStockThreshold} onChange={e => setLogistics({...logistics, lowStockThreshold: parseInt(e.target.value)})} />
                            )}
                        </div>
                        <Button variant="secondary" onClick={handleSaveLogistics} className="w-full">Update Logistics</Button>
                    </div>
                </Card>

                {/* Notifications */}
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Bell size={18} className="text-yellow-500"/> Alerts</h3>
                    <div className="space-y-3">
                         <div className="flex justify-between items-center p-3 bg-shellff-dark rounded-lg">
                             <span className="text-sm text-white">New Inventory Drops</span>
                             <input type="checkbox" checked={notifications.newInventoryAlerts} onChange={e => setNotifications({...notifications, newInventoryAlerts: e.target.checked})} className="accent-shellff-purple"/>
                         </div>
                         <div className="flex justify-between items-center p-3 bg-shellff-dark rounded-lg">
                             <span className="text-sm text-white">Sold Out Warnings</span>
                             <input type="checkbox" checked={notifications.soldOutAlerts} onChange={e => setNotifications({...notifications, soldOutAlerts: e.target.checked})} className="accent-shellff-purple"/>
                         </div>
                    </div>
                </Card>

                {/* Payouts Preview */}
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><CreditCard size={18} className="text-green-400"/> Linked Payouts</h3>
                    {payoutMethods.length > 0 ? (
                        <div className="space-y-2">
                            {payoutMethods.map(pm => (
                                <div key={pm.id} className="p-3 bg-shellff-dark rounded-lg flex justify-between items-center border border-shellff-gray">
                                    <span className="text-sm font-bold text-white">{pm.name}</span>
                                    <span className="text-[10px] text-shellff-neutral uppercase">{pm.type}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-shellff-neutral italic mb-4">No payout methods linked.</p>
                    )}
                    <Button variant="secondary" className="w-full mt-4" onClick={() => window.location.hash = 'wallet'}>Manage in Wallet</Button>
                </Card>
            </div>
        </div>
    );
};
