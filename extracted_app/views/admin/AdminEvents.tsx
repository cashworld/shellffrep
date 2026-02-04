
import React, { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { EventConfig, LiveEvent, RevenueType } from '../../types';
import { Ticket, Radio, MapPin, Edit2, RotateCcw, Download, Calendar, Ban, Check } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { exportToCSV } from '../../services/exportService';

// HARDCODED MOCK DATA
const STATIC_CONFIG: EventConfig = {
    adminCommissionAdSupported: 30,
    adminCommissionAdFree: 50,
    sparkValueUsd: 0.10,
    sparkValueLocal: 150,
    physicalFlatFee: 2.00,
    autoApprovePhysical: false
};

const STATIC_EVENTS: LiveEvent[] = [
    { id: 'evt-1', title: 'Neon Nights Live', artist: { id: 'a1', name: 'Cyberwave', avatar: '' }, description: 'Stream', coverImage: 'https://picsum.photos/300/200?random=1', videoUrl: '', startTime: new Date().toISOString(), status: 'LIVE', ticketPrice: 5, currency: 'USD', isAdSupported: false, viewCount: 1240, isVertical: false, eventType: 'VIRTUAL', ticketsSold: 1200 },
    { id: 'evt-2', title: 'Backstage Pass', artist: { id: 'a2', name: 'The Shells', avatar: '' }, description: 'Hype', coverImage: 'https://picsum.photos/300/200?random=2', videoUrl: '', startTime: new Date().toISOString(), status: 'LIVE', ticketPrice: 0, currency: 'USD', isAdSupported: true, viewCount: 450, isVertical: true, eventType: 'VIRTUAL', ticketsSold: 0 },
    { id: 'evt-3', title: 'Lagos Fest 2025', artist: { id: 'a3', name: 'Lagos Records', avatar: '' }, description: 'Physical', coverImage: 'https://picsum.photos/300/200?random=3', videoUrl: '', startTime: new Date(Date.now() + 86400000).toISOString(), status: 'SCHEDULED', ticketPrice: 5000, currency: 'NGN', isAdSupported: false, viewCount: 0, isVertical: false, eventType: 'PHYSICAL', location: 'Eko Hotel, Lagos', venueCapacity: 2000, ticketsSold: 1540 },
    { id: 'evt-4', title: 'Underground Rave', artist: { id: 'a4', name: 'Unknown', avatar: '' }, description: 'Pending', coverImage: 'https://picsum.photos/300/200?random=4', videoUrl: '', startTime: new Date(Date.now() + 172800000).toISOString(), status: 'PENDING', ticketPrice: 20, currency: 'USD', isAdSupported: false, viewCount: 0, isVertical: false, eventType: 'PHYSICAL', location: 'Warehouse 9, London', venueCapacity: 500, ticketsSold: 0 }
];

const STATIC_REVENUE = { physical: 15400.00, virtual: 3200.50 };

interface AdminEventsProps {
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminEvents: React.FC<AdminEventsProps> = ({ onNotify }) => {
    const [config, setConfig] = useState<EventConfig>(STATIC_CONFIG);
    const [activeEvents, setActiveEvents] = useState<LiveEvent[]>([]);
    const [physicalEvents, setPhysicalEvents] = useState<LiveEvent[]>([]);
    const [pendingEvents, setPendingEvents] = useState<LiveEvent[]>([]);
    const [revenueStats, setRevenueStats] = useState(STATIC_REVENUE);
    const [isLoading, setIsLoading] = useState(false);
    
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<{type: RevenueType, label: string, currentValue: number} | null>(null);
    const [newValue, setNewValue] = useState('');

    useEffect(() => {
        // Initialize with static data instead of fetching
        setActiveEvents(STATIC_EVENTS.filter(e => e.status === 'LIVE' && e.eventType !== 'PHYSICAL'));
        setPhysicalEvents(STATIC_EVENTS.filter(e => e.eventType === 'PHYSICAL' && e.status !== 'PENDING'));
        setPendingEvents(STATIC_EVENTS.filter(e => e.eventType === 'PHYSICAL' && e.status === 'PENDING'));
    }, []);

    const handleSaveConfig = async () => {
        onNotify('success', 'Event settings updated (Simulation).');
    };

    const openEdit = (type: RevenueType, label: string, val: number) => {
        setEditTarget({ type, label, currentValue: val });
        setNewValue(val.toString());
        setEditModalOpen(true);
    };

    const confirmEdit = () => {
        if (!editTarget) return;
        setRevenueStats(prev => ({ ...prev, [editTarget.type === 'in_live_commission' ? 'physical' : 'virtual']: parseFloat(newValue) }));
        onNotify('success', `${editTarget.label} updated locally.`);
        setEditModalOpen(false);
    };

    const handleExportAudit = (type: RevenueType, filename: string) => {
        exportToCSV([{ id: 1, action: 'RESET', amount: 0, date: new Date().toISOString() }], filename);
        onNotify('success', 'Audit log downloaded.');
    };

    const handleKillStream = (id: string) => {
        setActiveEvents(prev => prev.filter(e => e.id !== id));
        onNotify('success', 'Stream terminated.');
    };

    const handleApproveEvent = (id: string) => {
        const evt = pendingEvents.find(e => e.id === id);
        if (evt) {
            setPendingEvents(prev => prev.filter(e => e.id !== id));
            setPhysicalEvents(prev => [...prev, { ...evt, status: 'SCHEDULED' }]);
            onNotify('success', 'Event approved.');
        }
    };

    const displayPhysical = (revenueStats.physical ?? 0).toLocaleString(undefined, {minimumFractionDigits: 2});
    const displayVirtual = (revenueStats.virtual ?? 0).toLocaleString(undefined, {minimumFractionDigits: 2});

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-xl font-bold text-white flex items-center gap-2">
                        <Ticket size={24} className="text-shellff-purple" /> Live Events Control
                    </h3>
                    <p className="text-shellff-neutral text-sm">Manage commissions, sparks, and active streams.</p>
                </div>
                <Button onClick={handleSaveConfig} size="sm">Save Config</Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 border-l-4 border-l-blue-500 relative group">
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit('in_live_commission', 'In-Live Commission', revenueStats.physical)} className="p-1 text-shellff-neutral hover:text-white bg-black/50 rounded"><Edit2 size={12}/></button>
                        <button onClick={() => handleExportAudit('in_live_commission', 'in_live_audit')} className="p-1 text-shellff-neutral hover:text-shellff-teal bg-black/50 rounded"><Download size={12}/></button>
                    </div>
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">In-Live Ticket Commission</p>
                    <p className="text-3xl font-bold text-white">${displayPhysical}</p>
                    <p className="text-xs text-shellff-neutral mt-2">Generated from flat fees on physical events.</p>
                </Card>

                <Card className="p-6 border-l-4 border-l-purple-500 relative group">
                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit('virtual_stream_commission', 'Virtual Stream Commission', revenueStats.virtual)} className="p-1 text-shellff-neutral hover:text-white bg-black/50 rounded"><Edit2 size={12}/></button>
                        <button onClick={() => handleExportAudit('virtual_stream_commission', 'virtual_stream_audit')} className="p-1 text-shellff-neutral hover:text-shellff-teal bg-black/50 rounded"><Download size={12}/></button>
                    </div>
                    <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-1">Virtual Stream Commission</p>
                    <p className="text-3xl font-bold text-white">${displayVirtual}</p>
                    <p className="text-xs text-shellff-neutral mt-2">Generated from % fees on virtual tickets.</p>
                </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <Card className="p-6">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Radio size={18} className="text-red-500" /> Virtual Commissions</h4>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <Input label="Ad-Supported (%)" type="number" value={config.adminCommissionAdSupported} onChange={e => setConfig({...config, adminCommissionAdSupported: parseFloat(e.target.value)})} />
                            <Input label="Premium / Ad-Free (%)" type="number" value={config.adminCommissionAdFree} onChange={e => setConfig({...config, adminCommissionAdFree: parseFloat(e.target.value)})} />
                        </div>
                    </div>
                </Card>

                <Card className="p-6">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><MapPin size={18} className="text-blue-500" /> Physical Event Config</h4>
                    <div className="space-y-4">
                        <div className="bg-shellff-dark p-3 rounded-xl border border-shellff-gray">
                            <Input label="Flat Commission Fee ($ per ticket)" type="number" step="0.01" value={config.physicalFlatFee} onChange={e => setConfig({...config, physicalFlatFee: parseFloat(e.target.value)})} />
                        </div>
                    </div>
                </Card>
            </div>

            {pendingEvents.length > 0 && (
                <Card className="p-6 border-yellow-500/30 bg-yellow-500/5">
                    <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Calendar size={18} className="text-yellow-500"/> Pending Approval ({pendingEvents.length})</h4>
                    <div className="space-y-3">
                        {pendingEvents.map(event => (
                            <div key={event.id} className="flex items-center justify-between p-3 bg-shellff-dark rounded-xl border border-shellff-gray">
                                <div className="flex items-center gap-4">
                                    <img src={event.coverImage} className="w-12 h-12 rounded object-cover" />
                                    <div>
                                        <p className="font-bold text-white">{event.title}</p>
                                        <p className="text-xs text-shellff-neutral">{event.artist.name} • {event.location}</p>
                                        <p className="text-xs text-shellff-neutral">{new Date(event.startTime).toLocaleString()}</p>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <Button size="sm" onClick={() => handleApproveEvent(event.id)}>Approve</Button>
                                    <Button size="sm" variant="danger">Reject</Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            <Card className="p-6">
                <h4 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Radio size={18} className="text-red-500 animate-pulse" /> Active Virtual Streams</h4>
                <div className="space-y-2">
                    {activeEvents.map(event => (
                        <div key={event.id} className="flex items-center justify-between p-3 bg-shellff-dark rounded-xl border border-shellff-gray">
                            <div className="flex items-center gap-4">
                                <img src={event.coverImage} className="w-12 h-12 rounded object-cover" />
                                <div>
                                    <p className="font-bold text-white">{event.title}</p>
                                    <p className="text-xs text-shellff-neutral">{event.artist.name} • {event.viewCount} Watching</p>
                                </div>
                            </div>
                            <Button size="sm" variant="danger" onClick={() => handleKillStream(event.id)}>Kill Stream</Button>
                        </div>
                    ))}
                </div>
            </Card>

            <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title={`Adjust ${editTarget?.label}`}>
                <div className="space-y-4">
                    <div className="bg-yellow-500/10 border border-yellow-500 p-3 rounded-lg text-xs text-yellow-500">
                        Simulation Mode: Value changes here are local to this session.
                    </div>
                    <input type="number" value={newValue} onChange={e => setNewValue(e.target.value)} className="w-full bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-3 text-white focus:outline-none" />
                    <Button onClick={confirmEdit} className="w-full">Confirm Adjustment</Button>
                </div>
            </Modal>
        </div>
    );
};
