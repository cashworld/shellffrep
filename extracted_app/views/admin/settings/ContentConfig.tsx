


import React from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { Megaphone, CreditCard, Wallet, Barcode, Ghost } from 'lucide-react';
import { FeatureFlags } from '../../../types';
import { adminService } from '../../../services/adminService';

interface ContentConfigProps {
    flags: FeatureFlags;
    setFlags: (flags: FeatureFlags) => void;
    onSaveFlags: () => void;

    codeConf: { permittedChars: string };
    setCodeConf: (conf: { permittedChars: string }) => void;
    onSaveCode: () => void;
}

export const ContentConfig: React.FC<ContentConfigProps> = ({
    flags, setFlags, onSaveFlags,
    codeConf, setCodeConf, onSaveCode
}) => {
    // Local state for Ghost Config
    const [ghostConfig, setGhostConfig] = React.useState({ maxPerUser: 2, allowGhostComments: true });

    React.useEffect(() => {
        adminService.getSystemConfig().then(c => {
            if (c.ghostConfig) setGhostConfig(c.ghostConfig);
        });
    }, []);

    const saveGhost = async () => {
        await adminService.updateSystemConfig({ ghostConfig });
        alert('Ghost Settings Saved');
    };

    return (
        <>
            {/* Promotion Governance */}
            <Card className="p-6">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Megaphone size={20} className="text-shellff-purple"/> Promotion Governance</h3>
                    <Button size="sm" onClick={onSaveFlags}>Apply Changes</Button>
                </div>
                <div className="bg-shellff-dark p-6 rounded-2xl border border-shellff-gray space-y-6">
                    <div>
                        <label className="block text-xs font-bold text-shellff-neutral uppercase tracking-widest mb-3">Native Promotion Payment Source</label>
                        <div className="flex bg-shellff-surface p-1 rounded-xl border border-white/5">
                            <button 
                                onClick={() => setFlags({...flags, promotion_payment_source: 'purchases'})}
                                className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${flags.promotion_payment_source === 'purchases' ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral hover:text-white'}`}
                            >
                                <CreditCard size={16}/> Purchases Wallet
                            </button>
                            <button 
                                onClick={() => setFlags({...flags, promotion_payment_source: 'earnings'})}
                                className={`flex-1 py-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${flags.promotion_payment_source === 'earnings' ? 'bg-shellff-teal text-black' : 'text-shellff-neutral hover:text-white'}`}
                            >
                                <Wallet size={16}/> SHC Earnings (Mining)
                            </button>
                        </div>
                        <p className="mt-3 text-[10px] text-shellff-neutral italic">Define which wallet creators use to fund native "Promote" campaigns. Default is Purchases Wallet.</p>
                    </div>
                </div>
            </Card>

            {/* Ghost Identity Governance */}
            <Card className="p-6 border-shellff-teal/20">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Ghost size={20} className="text-shellff-teal"/> Ghost Identities</h3>
                    <Button size="sm" onClick={saveGhost}>Update Ghost Rules</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Input 
                        label="Max Ghost Handles Per Patron" 
                        type="number" 
                        value={ghostConfig.maxPerUser} 
                        onChange={e => setGhostConfig({...ghostConfig, maxPerUser: parseInt(e.target.value)})} 
                    />
                    <div className="flex items-center justify-between p-3 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <span className="text-sm text-white font-bold">Allow Comments</span>
                        <input 
                            type="checkbox" 
                            checked={ghostConfig.allowGhostComments} 
                            onChange={e => setGhostConfig({...ghostConfig, allowGhostComments: e.target.checked})} 
                            className="accent-shellff-teal w-5 h-5"
                        />
                    </div>
                </div>
                <p className="text-[10px] text-shellff-neutral mt-2">Ghosts allow Patrons to engage pseudonymously. Admins can always see real identity mapping.</p>
            </Card>

            {/* Barcodes */}
            <Card className="p-6">
                 <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Barcode size={20} className="text-shellff-teal"/> Barcode & PCID Config</h3>
                    <Button size="sm" onClick={onSaveCode}>Save Settings</Button>
                 </div>
                 <div className="space-y-4">
                     <Input label="Permitted Character Set" value={codeConf.permittedChars} onChange={e => setCodeConf({...codeConf, permittedChars: e.target.value})} />
                     <p className="text-[10px] text-shellff-neutral">Characters allowed in random generation of physical codes. Exclude ambiguous chars like I, O, 1, 0.</p>
                 </div>
            </Card>
        </>
    );
};
