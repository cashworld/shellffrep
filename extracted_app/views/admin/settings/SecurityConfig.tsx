
import React from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { ShieldAlert, Cpu, Clock } from 'lucide-react';
import { AntiFraudConfig } from '../../../types';

interface SecurityConfigProps {
    antiFraud: AntiFraudConfig;
    setAntiFraud: (config: AntiFraudConfig) => void;
    onSave: () => void;
}

export const SecurityConfig: React.FC<SecurityConfigProps> = ({ antiFraud, setAntiFraud, onSave }) => {
    return (
        <Card className="p-6">
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2"><ShieldAlert size={20}/> Anti-Fraud & Security</h3>
                <Button size="sm" onClick={onSave}>Save Config</Button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <Input label="Min Stream Duration (sec)" type="number" value={antiFraud.minStreamDuration || 30} onChange={e => setAntiFraud({...antiFraud, minStreamDuration: parseFloat(e.target.value)})} />
                <Input label="Max Velocity (plays/hour)" type="number" value={antiFraud.maxSameTrackVelocity || 50} onChange={e => setAntiFraud({...antiFraud, maxSameTrackVelocity: parseFloat(e.target.value)})} />
                <Input label="Max Concurrent Streams" type="number" value={antiFraud.maxConcurrentStreams || 1} onChange={e => setAntiFraud({...antiFraud, maxConcurrentStreams: parseFloat(e.target.value)})} />
            </div>

            <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray space-y-4">
                 <h4 className="text-sm font-bold text-white flex items-center gap-2"><Cpu size={14} className="text-shellff-purple"/> Phase 2: Integrity Engine</h4>
                 
                 <div>
                     <div className="flex justify-between text-xs mb-2">
                         <span className="text-shellff-neutral">Entropy Threshold (Jitter Sensitivity)</span>
                         <span className="text-white font-bold">{antiFraud.entropyThreshold || 0.8}</span>
                     </div>
                     <input 
                        type="range" 
                        min="0.1" 
                        max="1.0" 
                        step="0.05"
                        value={antiFraud.entropyThreshold || 0.8} 
                        onChange={e => setAntiFraud({...antiFraud, entropyThreshold: parseFloat(e.target.value)})} 
                        className="w-full accent-shellff-purple h-2 rounded-lg cursor-pointer"
                    />
                    <p className="text-[10px] text-shellff-neutral mt-1">Lower values allow more mechanical behavior. Higher values require more human-like jitter.</p>
                 </div>

                 <div className="flex items-center gap-4">
                      <div className="flex-1">
                          <Input 
                            label="Proof of Life Interval (Minutes)" 
                            type="number" 
                            value={antiFraud.proofIntervalMinutes || 60} 
                            onChange={e => setAntiFraud({...antiFraud, proofIntervalMinutes: parseInt(e.target.value)})} 
                          />
                      </div>
                      <div className="text-[10px] text-shellff-neutral w-1/2 pt-4">
                          <Clock size={12} className="inline mr-1"/> Frequency of CAPTCHA/Password challenges for active listeners to verify presence.
                      </div>
                 </div>
            </div>
        </Card>
    );
};
