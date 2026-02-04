
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { VaultConfig } from '../../types';
import { Globe, Lock, Unlock, Plus, RefreshCw } from 'lucide-react';
import { adminService } from '../../services/adminService';

const DEFAULT_CONFIGS: VaultConfig[] = [
    { country: 'GLOBAL', isEnabled: true, commissionPercent: 5, minPrice: 0.50, maxPrice: 50.00 }
];

export const AdminCodeVault: React.FC = () => {
    const [configs, setConfigs] = useState<VaultConfig[]>(DEFAULT_CONFIGS);
    const [showAddModal, setShowAddModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [newCountry, setNewCountry] = useState<Partial<VaultConfig>>({
        country: '',
        isEnabled: true,
        commissionPercent: 5,
        minPrice: 1,
        maxPrice: 100
    });

    useEffect(() => {
        loadConfigs();
    }, []);

    const loadConfigs = async () => {
        setIsLoading(true);
        try {
            const data = await adminService.getVaultConfigs();
            if (Array.isArray(data) && data.length > 0) {
                setConfigs(data);
            }
        } catch (e) {
            console.error("Failed to load vault configs");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSave = async (config: VaultConfig) => {
        setIsSaving(true);
        try {
            await adminService.updateVaultConfigs(configs);
            alert(`Updated ${config.country} configuration`);
        } catch (e) {
            alert("Failed to save configuration");
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddCountry = async () => {
        if (!newCountry.country) return;
        setIsSaving(true);
        try {
            const newConfigs = [...configs, newCountry as VaultConfig];
            await adminService.updateVaultConfigs(newConfigs);
            setConfigs(newConfigs);
            setShowAddModal(false);
            setNewCountry({ country: '', isEnabled: true, commissionPercent: 5, minPrice: 1, maxPrice: 100 });
        } catch (e) {
            alert("Failed to add region");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleStatus = async (index: number) => {
        const newConfigs = [...configs];
        newConfigs[index].isEnabled = !newConfigs[index].isEnabled;
        setConfigs(newConfigs);
        try {
            await adminService.updateVaultConfigs(newConfigs);
        } catch (e) {
            console.error("Failed to toggle status");
        }
    };

    const updateField = (index: number, field: keyof VaultConfig, value: any) => {
        const newConfigs = [...configs];
        (newConfigs[index] as any)[field] = value;
        setConfigs(newConfigs);
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-white flex items-center gap-2"><Lock size={24} className="text-shellff-purple"/> Code Vault Control Center</h3>
                <Button size="sm" onClick={() => setShowAddModal(true)}><Plus size={16} className="mr-2"/> Add Region</Button>
            </div>

            <div className="grid grid-cols-1 gap-6">
                {configs.map((config, idx) => (
                    <Card key={config.country} className={`p-6 border-l-4 ${config.isEnabled ? 'border-l-green-500' : 'border-l-red-500 opacity-75'}`}>
                        <div className="flex justify-between items-center mb-6">
                            <div className="flex items-center gap-3">
                                <Globe size={24} className="text-shellff-neutral" />
                                <div>
                                    <h4 className="font-bold text-white text-lg">{config.country === 'GLOBAL' ? 'Global Vault (USD)' : `${config.country} Market`}</h4>
                                    <p className="text-xs text-shellff-neutral">{config.isEnabled ? 'Active' : 'Frozen'}</p>
                                </div>
                            </div>
                            <Button 
                                size="sm" 
                                variant={config.isEnabled ? 'danger' : 'primary'} 
                                onClick={() => toggleStatus(idx)}
                            >
                                {config.isEnabled ? <span className="flex items-center gap-2"><Lock size={14}/> Freeze</span> : <span className="flex items-center gap-2"><Unlock size={14}/> Resume</span>}
                            </Button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <Input 
                                label="Commission (%)" 
                                type="number" 
                                value={config.commissionPercent} 
                                onChange={e => updateField(idx, 'commissionPercent', parseFloat(e.target.value))} 
                            />
                            <Input 
                                label="Min Price" 
                                type="number" 
                                value={config.minPrice} 
                                onChange={e => updateField(idx, 'minPrice', parseFloat(e.target.value))} 
                            />
                            <Input 
                                label="Max Price" 
                                type="number" 
                                value={config.maxPrice} 
                                onChange={e => updateField(idx, 'maxPrice', parseFloat(e.target.value))} 
                            />
                            <div className="flex items-end">
                                <Button className="w-full" onClick={() => handleSave(config)} variant="secondary" isLoading={isSaving}>Update Rules</Button>
                            </div>
                        </div>
                    </Card>
                ))}
            </div>

            <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title="Add Vault Region">
                <div className="space-y-4">
                    <Input label="Country Code / Name" placeholder="e.g. GH (Ghana)" value={newCountry.country} onChange={e => setNewCountry({...newCountry, country: e.target.value.toUpperCase()})} />
                    <Input label="Commission (%)" type="number" value={newCountry.commissionPercent} onChange={e => setNewCountry({...newCountry, commissionPercent: parseFloat(e.target.value)})} />
                    <div className="grid grid-cols-2 gap-4">
                        <Input label="Min Price" type="number" value={newCountry.minPrice} onChange={e => setNewCountry({...newCountry, minPrice: parseFloat(e.target.value)})} />
                        <Input label="Max Price" type="number" value={newCountry.maxPrice} onChange={e => setNewCountry({...newCountry, maxPrice: parseFloat(e.target.value)})} />
                    </div>
                    <Button onClick={handleAddCountry} className="w-full">Create Region</Button>
                </div>
            </Modal>
        </div>
    );
};
