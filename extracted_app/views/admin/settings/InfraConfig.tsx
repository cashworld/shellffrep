
import React from 'react';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { Mail, CreditCard, Briefcase, Globe } from 'lucide-react';
import { EmailConfig, PaymentProvider } from '../../../types';

interface InfraConfigProps {
    email: EmailConfig;
    setEmail: (config: EmailConfig) => void;
    onSaveEmail: () => void;

    payProvs: PaymentProvider[];
    setPayProvs: (providers: PaymentProvider[]) => void;
    onSavePayments: () => void;
}

export const InfraConfig: React.FC<InfraConfigProps> = ({ 
    email, setEmail, onSaveEmail,
    payProvs, setPayProvs, onSavePayments 
}) => {
    return (
        <>
            {/* Email Service */}
            <Card className="p-6">
                 <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><Mail size={20} className="text-white"/> Email SMTP Service</h3>
                    <Button size="sm" onClick={onSaveEmail}>Update SMTP</Button>
                 </div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <Input label="SMTP Host" value={email.smtpHost} onChange={e => setEmail({...email, smtpHost: e.target.value})} />
                     <Input label="SMTP Port" type="number" value={email.smtpPort} onChange={e => setEmail({...email, smtpPort: parseInt(e.target.value)})} />
                     <Input label="User / API Key" value={email.smtpUser} onChange={e => setEmail({...email, smtpUser: e.target.value})} />
                     <Input label="Password" type="password" value={email.smtpPass} onChange={e => setEmail({...email, smtpPass: e.target.value})} />
                     <Input label="Sender Address" value={email.fromEmail} onChange={e => setEmail({...email, fromEmail: e.target.value})} />
                     <div className="flex items-center justify-between p-3 bg-shellff-dark rounded-lg border border-shellff-gray">
                         <span className="text-sm text-white">Use SSL/TLS</span>
                         <input type="checkbox" checked={email.secure} onChange={e => setEmail({...email, secure: e.target.checked})} className="accent-shellff-purple"/>
                     </div>
                 </div>
            </Card>
            
            {/* Payment Gateways */}
            <Card className="p-6">
                 <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-white flex items-center gap-2"><CreditCard size={20} className="text-green-400"/> Payment Gateways</h3>
                    <Button size="sm" onClick={onSavePayments}>Update Gateways</Button>
                 </div>
                 <div className="space-y-4">
                    {payProvs.map((prov, idx) => (
                        <div key={prov.id} className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                            <div className="flex justify-between items-center mb-4">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-white">{prov.name}</span>
                                    <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded text-shellff-neutral uppercase">{prov.type}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-shellff-neutral">Enabled</span>
                                    <input 
                                        type="checkbox" 
                                        checked={prov.enabled} 
                                        onChange={(e) => {
                                            const next = [...payProvs];
                                            next[idx].enabled = e.target.checked;
                                            setPayProvs(next);
                                        }}
                                        className="accent-shellff-purple"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input 
                                    label="Public Key" 
                                    type="password" 
                                    value={prov.publicKey} 
                                    onChange={(e) => {
                                        const next = [...payProvs];
                                        next[idx].publicKey = e.target.value;
                                        setPayProvs(next);
                                    }} 
                                />
                                <Input 
                                    label="Secret Key" 
                                    type="password" 
                                    value={prov.secretKey || ''} 
                                    onChange={(e) => {
                                        const next = [...payProvs];
                                        next[idx].secretKey = e.target.value;
                                        setPayProvs(next);
                                    }} 
                                />
                                <div>
                                    <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Mode</label>
                                    <select 
                                        className="w-full bg-shellff-surface border border-shellff-gray text-white rounded-xl px-4 py-3 outline-none focus:border-shellff-teal"
                                        value={prov.mode}
                                        onChange={(e) => {
                                            const next = [...payProvs];
                                            next[idx].mode = e.target.value as 'test' | 'live';
                                            setPayProvs(next);
                                        }}
                                    >
                                        <option value="test">Test Mode</option>
                                        <option value="live">Live Production</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    ))}
                    {payProvs.length === 0 && <p className="text-center text-shellff-neutral py-4">No payment providers available.</p>}
                 </div>
            </Card>
        </>
    );
};
