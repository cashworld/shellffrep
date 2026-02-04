
import React from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { Coins, ToggleRight, ToggleLeft, DollarSign } from 'lucide-react';
import { S2EConfig, TippingConfig } from '../../../types';

interface EconomyConfigProps {
    s2e: S2EConfig;
    setS2e: (config: S2EConfig) => void;
    onSaveS2e: () => void;
    
    tipping: TippingConfig;
    setTipping: (config: TippingConfig) => void;
    onSaveTipping: () => void;
}

export const EconomyConfig: React.FC<EconomyConfigProps> = ({ 
    s2e, setS2e, onSaveS2e,
    tipping, setTipping, onSaveTipping
}) => {
    return (
        <>
            {/* S2E Economics */}
            <Card className="p-6">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Coins size={20} className="text-yellow-500"/> Stream-to-Earn Economics</h3>
                    <Button size="sm" onClick={onSaveS2e}>Update Rates</Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="md:col-span-3 bg-shellff-dark p-4 rounded-xl border border-shellff-gray flex items-center justify-between">
                        <div>
                            <span className="text-white font-bold block">S2E Mining Active</span>
                            <span className="text-xs text-shellff-neutral">Master switch for token mining</span>
                        </div>
                        <button onClick={() => setS2e({...s2e, enabled: !s2e.enabled})}>
                             {s2e.enabled ? <ToggleRight size={32} className="text-green-500"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                        </button>
                    </div>
                    <Input label="Rate Per Stream (SHC)" type="number" step="0.0001" value={s2e.ratePerStream} onChange={e => setS2e({...s2e, ratePerStream: parseFloat(e.target.value)})} />
                    <Input label="Creator Rate (SHC)" type="number" step="0.0001" value={s2e.creatorRatePerStream} onChange={e => setS2e({...s2e, creatorRatePerStream: parseFloat(e.target.value)})} />
                    <Input label="Daily Mining Cap" type="number" value={s2e.dailyCap} onChange={e => setS2e({...s2e, dailyCap: parseFloat(e.target.value)})} />
                    <Input label="Min Stream Duration (sec)" type="number" value={s2e.minDuration} onChange={e => setS2e({...s2e, minDuration: parseFloat(e.target.value)})} />
                    <Input label="Platform Fee (%)" type="number" value={s2e.adminFeePercent} onChange={e => setS2e({...s2e, adminFeePercent: parseFloat(e.target.value)})} />
                    
                    <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4 mt-2">
                         <Input label="Album Upload Fee ($)" type="number" value={s2e.albumFee} onChange={e => setS2e({...s2e, albumFee: parseFloat(e.target.value)})} />
                         <Input label="Single Upload Fee ($)" type="number" value={s2e.singleFee} onChange={e => setS2e({...s2e, singleFee: parseFloat(e.target.value)})} />
                         <Input label="Audiobook Fee ($)" type="number" value={s2e.audiobookFee} onChange={e => setS2e({...s2e, audiobookFee: parseFloat(e.target.value)})} />
                         <Input label="Movie Fee ($)" type="number" value={s2e.movieFee} onChange={e => setS2e({...s2e, movieFee: parseFloat(e.target.value)})} />
                    </div>
                </div>
            </Card>

            {/* Tipping Config */}
            <Card className="p-6">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><DollarSign size={20} className="text-green-400"/> Social Tipping Logic</h3>
                    <Button size="sm" onClick={onSaveTipping}>Update Tipping Rules</Button>
                </div>
                <div className="bg-shellff-dark p-6 rounded-2xl border border-shellff-gray space-y-4">
                    <div className="flex items-center justify-between">
                         <span className="text-white font-bold">Enable Tipping System</span>
                         <button onClick={() => setTipping({...tipping, enabled: !tipping.enabled})}>
                             {tipping.enabled ? <ToggleRight size={32} className="text-green-400"/> : <ToggleLeft size={32} className="text-shellff-neutral"/>}
                         </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/5">
                         <div className="flex items-center justify-between p-3 bg-shellff-surface rounded-lg">
                             <span className="text-sm text-white">Allow SHC Tips</span>
                             <input type="checkbox" checked={tipping.allowShc} onChange={e => setTipping({...tipping, allowShc: e.target.checked})} className="accent-shellff-purple"/>
                         </div>
                         <div className="flex items-center justify-between p-3 bg-shellff-surface rounded-lg">
                             <span className="text-sm text-white">Allow Fiat Tips (USD/Local)</span>
                             <input type="checkbox" checked={tipping.allowFiat} onChange={e => setTipping({...tipping, allowFiat: e.target.checked})} className="accent-shellff-purple"/>
                         </div>
                         <div className="flex items-center justify-between p-3 bg-shellff-surface rounded-lg">
                             <span className="text-sm text-white">Allow Cross-Border (NGN→USD)</span>
                             <input type="checkbox" checked={tipping.allowCrossBorder} onChange={e => setTipping({...tipping, allowCrossBorder: e.target.checked})} className="accent-shellff-purple"/>
                         </div>
                         <div className="p-3 bg-shellff-surface rounded-lg">
                             <Input label="Fiat Platform Fee (%)" type="number" value={tipping.fiatFeePercent} onChange={e => setTipping({...tipping, fiatFeePercent: parseFloat(e.target.value)})} className="h-8"/>
                         </div>
                    </div>
                </div>
            </Card>
        </>
    );
};
