
import React from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Activity, ToggleRight, ToggleLeft } from 'lucide-react';
import { FeatureFlags } from '../../../types';

interface SystemFlagsProps {
    flags: FeatureFlags;
    setFlags: (flags: FeatureFlags) => void;
    onSave: () => void;
}

export const SystemFlags: React.FC<SystemFlagsProps> = ({ flags, setFlags, onSave }) => {
    const toggleFlag = (key: keyof FeatureFlags) => {
        setFlags({ ...flags, [key]: !flags[key] });
    };

    return (
        <Card className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Activity size={20} className="text-blue-400"/> System Feature Flags
                </h3>
                <Button size="sm" onClick={onSave}>Update Flags</Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.keys(flags).map((key) => {
                     if (key === 'promotion_payment_source') return null; // Handled in Promotion section
                     return (
                         <div key={key} className="flex items-center justify-between p-3 bg-shellff-dark rounded-xl border border-shellff-gray">
                             <span className="text-xs text-white font-medium capitalize truncate pr-2" title={key.replace(/_/g, ' ')}>{key.replace(/_/g, ' ')}</span>
                             <button onClick={() => toggleFlag(key as keyof FeatureFlags)}>
                                 {flags[key as keyof FeatureFlags] ? <ToggleRight size={24} className="text-green-500"/> : <ToggleLeft size={24} className="text-shellff-neutral"/>}
                             </button>
                         </div>
                     );
                })}
            </div>
        </Card>
    );
};
