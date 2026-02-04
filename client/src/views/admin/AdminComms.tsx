
import React, { useState } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { RichTextEditor } from '../../components/RichTextEditor';
import { Megaphone, Send } from 'lucide-react';
import { adminService } from '../../services/adminService';

interface AdminCommsProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminComms: React.FC<AdminCommsProps> = ({ onNotify }) => {
    const [broadcastForm, setBroadcastForm] = useState<{title: string, message: string, htmlContent: string, target: 'all' | 'listeners' | 'creators', type: 'info' | 'alert', channel: 'broadcast' | 'email'}>({ title: '', message: '', htmlContent: '', target: 'all', type: 'info', channel: 'broadcast' });

    const handleBroadcast = async () => {
        try {
            await adminService.sendBroadcast(
                broadcastForm.title, 
                broadcastForm.channel === 'email' ? broadcastForm.htmlContent : broadcastForm.message, 
                broadcastForm.type
            );
            setBroadcastForm({ ...broadcastForm, title: '', message: '', htmlContent: '' });
            onNotify('success', `Sent ${broadcastForm.channel} to ${broadcastForm.target}`);
        } catch(e) {
            onNotify('error', 'Broadcast failed.');
        }
    };

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <Card className="p-6">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2"><Megaphone size={20}/> Global Broadcast</h3>
                <div className="space-y-4">
                    <Input label="Title" value={broadcastForm.title} onChange={e => setBroadcastForm({...broadcastForm, title: e.target.value})} placeholder="Announcement Title" />
                    
                    {broadcastForm.channel === 'email' ? (
                        <div className="space-y-2">
                            <label className="block text-xs font-medium text-shellff-neutral ml-1">HTML Content</label>
                            <RichTextEditor value={broadcastForm.htmlContent} onChange={(html) => setBroadcastForm({...broadcastForm, htmlContent: html})} placeholder="Write your email here..." />
                        </div>
                    ) : (
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Message</label>
                            <textarea className="w-full bg-shellff-dark border border-shellff-gray rounded-xl p-3 text-white focus:border-shellff-purple outline-none h-32 resize-none" value={broadcastForm.message} onChange={e => setBroadcastForm({...broadcastForm, message: e.target.value})} placeholder="Type your message..." />
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Target Audience</label>
                            <select className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-3 text-white focus:border-shellff-purple outline-none" value={broadcastForm.target} onChange={e => setBroadcastForm({...broadcastForm, target: e.target.value as any})}>
                                <option value="all">All Users</option>
                                <option value="listeners">Listeners Only</option>
                                <option value="creators">Creators Only</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Type</label>
                            <select className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-3 py-3 text-white focus:border-shellff-purple outline-none" value={broadcastForm.type} onChange={e => setBroadcastForm({...broadcastForm, type: e.target.value as any})}>
                                <option value="info">Info</option>
                                <option value="alert">Alert (High Priority)</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Channel</label>
                        <div className="flex gap-2">
                            <button onClick={() => setBroadcastForm({...broadcastForm, channel: 'broadcast'})} className={`flex-1 py-2 rounded-lg text-sm border ${broadcastForm.channel === 'broadcast' ? 'bg-shellff-purple text-white border-shellff-purple' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}>In-App Notification</button>
                            <button onClick={() => setBroadcastForm({...broadcastForm, channel: 'email'})} className={`flex-1 py-2 rounded-lg text-sm border ${broadcastForm.channel === 'email' ? 'bg-shellff-teal text-white border-shellff-teal' : 'bg-shellff-dark border-shellff-gray text-shellff-neutral'}`}>Email Blast</button>
                        </div>
                    </div>

                    <Button className="w-full" onClick={handleBroadcast} disabled={!broadcastForm.title || (!broadcastForm.message && !broadcastForm.htmlContent)}>
                        <Send size={16} className="mr-2"/> Send Broadcast
                    </Button>
                </div>
            </Card>
        </div>
    );
};
