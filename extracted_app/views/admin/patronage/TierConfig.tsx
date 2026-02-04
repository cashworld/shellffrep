
import React, { useState } from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { PatronConfig } from '../../../types';

interface TierConfigProps {
    config: PatronConfig;
    onSave: (config: PatronConfig) => void;
}

export const TierConfig: React.FC<TierConfigProps> = ({ config, onSave }) => {
    const [localConfig, setLocalConfig] = useState<PatronConfig>(config);

    return (
        <div className="space-y-6 animate-fade-in">
            <Card className="p-6">
                <h4 className="text-lg font-bold text-white mb-4">Post-Expiry Ad Grace</h4>
                <div className="grid grid-cols-2 gap-4">
                     <Input 
                        label="Grace Period (Hours)" 
                        type="number" 
                        value={localConfig.gracePeriodHours} 
                        onChange={e => setLocalConfig({...localConfig, gracePeriodHours: parseInt(e.target.value)})} 
                     />
                     <div className="p-3 bg-shellff-dark rounded-xl border border-shellff-gray text-xs text-shellff-neutral flex items-center">
                         Users see reduced ads during this window after subscription expires.
                     </div>
                </div>
            </Card>

            <div className="flex justify-end">
                <Button onClick={() => onSave(localConfig)}>Save Global Config</Button>
            </div>
        </div>
    );
};
