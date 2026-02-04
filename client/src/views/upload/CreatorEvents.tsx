
import React, { useState, useEffect, useRef } from 'react';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Modal } from '../../components/Modal';
import { UploadField } from '../../components/UploadField';
import { LiveEvent } from '../../types';
import { eventService } from '../../services/eventService';
import { Radio, Monitor, Smartphone, Calendar, DollarSign, Video, Play, Square, Settings, Users, Key, Copy, Eye, Zap, Camera, MapPin, Clock } from 'lucide-react';
import { uploadService } from '../../services/uploadService';
import { DeviceStreamer } from '../../components/DeviceStreamer';

interface CreatorEventsProps {
    onNavigateUpload: () => void;
}

export const CreatorEvents: React.FC<CreatorEventsProps> = ({ onNavigateUpload }) => {
    const [events, setEvents] = useState<LiveEvent[]>([]);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [activeStream, setActiveStream] = useState<LiveEvent | null>(null);
    
    // Stream Mode (RTMP vs Web)
    const [streamMode, setStreamMode] = useState<'rtmp' | 'browser'>('browser');
    const [isBrowserStreaming, setIsBrowserStreaming] = useState(false);

    // Create Form
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        startTime: '',
        isVertical: false,
        monetization: 'ads' as 'ads' | 'ticket',
        ticketPrice: 0,
        currency: 'USD',
        eventType: 'VIRTUAL' as 'VIRTUAL' | 'PHYSICAL',
        location: '',
        venueCapacity: 0
    });
    const [coverFile, setCoverFile] = useState<File | null>(null);

    // Media Stream Cleanup
    const mediaStreamRef = useRef<MediaStream | null>(null);

    useEffect(() => {
        loadEvents();
    }, []);

    // Ensure cleanup on unmount
    useEffect(() => {
        return () => {
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getTracks().forEach(track => track.stop());
                mediaStreamRef.current = null;
            }
        };
    }, []);

    const loadEvents = async () => {
        const myEvents = await eventService.getMyEvents('me');
        setEvents(myEvents);
    };

    const handleCreate = async () => {
        if (!formData.title || !formData.startTime || !coverFile) return alert("Please fill all required fields");
        if (formData.eventType === 'PHYSICAL' && !formData.location) return alert("Location is required for physical events.");
        
        setIsCreating(true);
        try {
            const coverUrl = await uploadService.uploadLargeFile(coverFile, 'image');
            
            await eventService.createEvent({
                title: formData.title,
                description: formData.description,
                startTime: formData.startTime,
                coverImage: coverUrl,
                isVertical: formData.isVertical,
                isAdSupported: formData.monetization === 'ads',
                ticketPrice: formData.monetization === 'ticket' ? Number(formData.ticketPrice) : 0,
                currency: formData.currency,
                eventType: formData.eventType,
                location: formData.location,
                venueCapacity: Number(formData.venueCapacity)
            });
            
            setShowCreateModal(false);
            setFormData({ title: '', description: '', startTime: '', isVertical: false, monetization: 'ads', ticketPrice: 0, currency: 'USD', eventType: 'VIRTUAL', location: '', venueCapacity: 0 });
            setCoverFile(null);
            loadEvents();
        } catch (e) {
            alert("Failed to create event");
        } finally {
            setIsCreating(false);
        }
    };

    const handleGoLive = async (event: LiveEvent) => {
        if (event.eventType === 'PHYSICAL') {
            alert("Physical events do not use the Live Stream control panel. Check ticket sales in the dashboard.");
            return;
        }
        setActiveStream(event);
        // Default to browser if vertical (hype stream), else choice is available in panel
        if (event.isVertical) setStreamMode('browser');
    };

    const handleStartBrowserStream = async () => {
        if (!activeStream) return;
        
        try {
            // Get media stream to verify access and reserve
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            
            // Clean up old if any
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getTracks().forEach(track => track.stop());
            }
            mediaStreamRef.current = stream;
            
            await eventService.updateEventStatus(activeStream.id, 'LIVE');
            setIsBrowserStreaming(true);
        } catch (e: any) {
            console.error('Failed to start stream:', e);
            alert(`Failed to start stream: ${e.message}`);
        }
    };

    const handleEndStream = async (event: LiveEvent) => {
        if (confirm("End the stream? This cannot be undone.")) {
            // Cleanup stream
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getTracks().forEach(track => track.stop());
                mediaStreamRef.current = null;
            }

            await eventService.updateEventStatus(event.id, 'ENDED');
            setActiveStream(null);
            setIsBrowserStreaming(false);
            loadEvents();
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header / Dashboard */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h3 className="text-2xl font-display font-bold text-white flex items-center gap-2">
                        <Video size={28} className="text-shellff-purple" /> The Green Room
                    </h3>
                    <p className="text-shellff-neutral text-sm">Schedule streams, manage tickets, and go live.</p>
                </div>
                <Button onClick={() => setShowCreateModal(true)}>
                    <Calendar size={18} className="mr-2" /> Schedule Event
                </Button>
            </div>

            {/* Browser Streaming Interface Overlay */}
            {isBrowserStreaming && activeStream && (
                <DeviceStreamer 
                    eventTitle={activeStream.title} 
                    onClose={() => setIsBrowserStreaming(false)} // Hides UI
                    onStreamEnd={() => handleEndStream(activeStream)}
                />
            )}

            {/* Active Stream Control Panel */}
            {activeStream && !isBrowserStreaming && (
                <Card className="p-6 border-l-4 border-l-red-500 bg-gradient-to-r from-shellff-dark to-red-900/10 animate-fade-in">
                    <div className="flex justify-between items-start mb-6">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="bg-shellff-purple text-white text-[10px] font-bold px-2 py-1 rounded uppercase flex items-center gap-1">
                                    <Settings size={12} /> CONFIGURING
                                </span>
                                <h2 className="text-2xl font-bold text-white">{activeStream.title}</h2>
                            </div>
                            <p className="text-sm text-shellff-neutral">Ready to go live. Select your input source.</p>
                        </div>
                        <Button variant="danger" onClick={() => setActiveStream(null)}>
                            Cancel
                        </Button>
                    </div>

                    {/* Source Selection Tabs */}
                    <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-6 w-full md:w-96">
                        <button 
                            onClick={() => setStreamMode('browser')} 
                            className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-2 ${streamMode === 'browser' ? 'bg-shellff-surface text-white shadow-lg' : 'text-shellff-neutral hover:text-white'}`}
                        >
                            <Camera size={16} /> Device Camera
                        </button>
                        <button 
                            onClick={() => setStreamMode('rtmp')} 
                            className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors flex items-center justify-center gap-2 ${streamMode === 'rtmp' ? 'bg-shellff-surface text-white shadow-lg' : 'text-shellff-neutral hover:text-white'}`}
                        >
                            <Settings size={16} /> OBS / RTMP
                        </button>
                    </div>

                    {streamMode === 'browser' ? (
                        <div className="bg-black/30 p-8 rounded-xl border border-shellff-gray text-center flex flex-col items-center justify-center">
                            <div className="bg-shellff-teal/20 p-4 rounded-full text-shellff-teal mb-4">
                                <Camera size={48} />
                            </div>
                            <h4 className="text-xl font-bold text-white mb-2">Stream directly from browser</h4>
                            <p className="text-shellff-neutral max-w-md mb-6">
                                Perfect for "Hype Streams", Q&A, and backstage access. Works with your webcam or mobile phone camera. No external software required.
                            </p>
                            <Button size="lg" className="px-12 shadow-glow-purple" onClick={handleStartBrowserStream}>
                                <Radio size={20} className="mr-2 animate-pulse" /> Launch Studio & Go Live
                            </Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="bg-black/50 p-4 rounded-xl border border-shellff-gray col-span-2">
                                <p className="text-xs text-shellff-neutral uppercase tracking-widest mb-3">Stream Configuration</p>
                                <div className="space-y-4">
                                    <div>
                                        <label className="text-xs text-shellff-neutral block mb-1">Server URL</label>
                                        <div className="flex items-center gap-2 bg-shellff-dark p-2 rounded border border-shellff-gray/50">
                                            <code className="text-sm text-white flex-1 font-mono">rtmp://live.shellff.com/app</code>
                                            <Copy size={14} className="text-shellff-neutral cursor-pointer hover:text-white" onClick={() => navigator.clipboard.writeText('rtmp://live.shellff.com/app')} />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-xs text-shellff-neutral block mb-1">Stream Key</label>
                                        <div className="flex items-center gap-2 bg-shellff-dark p-2 rounded border border-shellff-gray/50">
                                            <code className="text-sm text-shellff-purple flex-1 font-mono truncate">sk_live_{activeStream.id}_892301</code>
                                            <Copy size={14} className="text-shellff-neutral cursor-pointer hover:text-white" onClick={() => navigator.clipboard.writeText(`sk_live_${activeStream.id}_892301`)} />
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex gap-3 items-center">
                                    <div className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse"></div>
                                    <span className="text-xs text-yellow-500">Waiting for RTMP signal... Start streaming in OBS to go live.</span>
                                </div>
                            </div>
                            <div className="bg-black/50 p-4 rounded-xl border border-shellff-gray flex flex-col justify-center text-center">
                                <p className="text-sm text-shellff-neutral mb-2">Recommended Settings</p>
                                <div className="text-xs text-white space-y-1 font-mono">
                                    <p>Bitrate: 4500 Kbps</p>
                                    <p>Keyframe: 2s</p>
                                    <p>Profile: high</p>
                                    <p>Audio: 128 Kbps</p>
                                </div>
                            </div>
                        </div>
                    )}
                </Card>
            )}

            {/* Event List */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {events.filter(e => e.status !== 'ENDED').map(event => (
                    <Card key={event.id} className={`p-0 overflow-hidden group ${activeStream?.id === event.id ? 'border-shellff-purple ring-1 ring-shellff-purple' : ''}`}>
                        <div className="relative aspect-video bg-shellff-gray">
                            <img src={event.coverImage} className="w-full h-full object-cover" />
                            <div className="absolute top-2 left-2 flex flex-col gap-1">
                                <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase w-fit ${event.status === 'LIVE' ? 'bg-red-600 text-white animate-pulse' : event.status === 'PENDING' ? 'bg-yellow-500 text-black' : 'bg-shellff-dark/80 text-white backdrop-blur'}`}>
                                    {event.status}
                                </span>
                                {event.eventType === 'PHYSICAL' ? (
                                    <span className="text-[10px] bg-blue-600/80 text-white px-2 py-1 rounded backdrop-blur flex items-center gap-1 w-fit"><MapPin size={10}/> In-Person</span>
                                ) : event.isVertical ? (
                                    <span className="text-[10px] bg-black/60 text-white px-2 py-1 rounded backdrop-blur flex items-center gap-1 w-fit"><Smartphone size={10}/> Hype Stream</span>
                                ) : (
                                    <span className="text-[10px] bg-black/60 text-white px-2 py-1 rounded backdrop-blur flex items-center gap-1 w-fit"><Monitor size={10}/> Main Stage</span>
                                )}
                            </div>
                        </div>
                        
                        <div className="p-4">
                            <h4 className="font-bold text-white text-lg truncate mb-1">{event.title}</h4>
                            <p className="text-xs text-shellff-neutral mb-4 flex items-center gap-1">
                                <Calendar size={12}/> {new Date(event.startTime).toLocaleString()}
                            </p>
                            
                            {event.eventType === 'PHYSICAL' ? (
                                <div className="text-xs text-shellff-neutral bg-shellff-dark p-2 rounded mb-2 flex items-center gap-2">
                                    <MapPin size={12} className="shrink-0 text-shellff-teal"/>
                                    <span className="truncate">{event.location}</span>
                                </div>
                            ) : (
                                event.status === 'SCHEDULED' && !activeStream && (
                                    <div className="flex gap-2">
                                        <Button className="flex-1" onClick={() => handleGoLive(event)}>
                                            <Play size={16} fill="currentColor" className="mr-2"/> Start
                                        </Button>
                                        <Button variant="secondary" className="px-3" title="Edit Settings"><Settings size={16}/></Button>
                                    </div>
                                )
                            )}

                            {activeStream?.id === event.id && (
                                <Button variant="secondary" className="w-full border-shellff-purple text-shellff-purple" onClick={() => {}}>
                                    Currently Configured
                                </Button>
                            )}

                            {event.status === 'PENDING' && (
                                <div className="p-2 bg-yellow-500/10 border border-yellow-500/30 rounded text-xs text-yellow-500 flex items-center gap-2">
                                    <Clock size={12} /> Waiting for Admin Approval
                                </div>
                            )}

                            {event.status === 'LIVE' && activeStream?.id !== event.id && event.eventType !== 'PHYSICAL' && (
                                <Button variant="danger" className="w-full" onClick={() => handleEndStream(event)}>
                                    End Stream
                                </Button>
                            )}
                        </div>
                    </Card>
                ))}
            </div>

            {/* Create Modal */}
            <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Schedule Event">
                <div className="space-y-6">
                    {/* Event Type Selection */}
                    <div>
                        <label className="block text-xs font-medium text-shellff-neutral mb-2">Event Type</label>
                        <div className="flex bg-shellff-dark p-1 rounded-xl border border-shellff-gray mb-4">
                            <button 
                                onClick={() => setFormData({...formData, eventType: 'VIRTUAL'})}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${formData.eventType === 'VIRTUAL' ? 'bg-shellff-surface text-white' : 'text-shellff-neutral'}`}
                            >
                                Virtual / Live Stream
                            </button>
                            <button 
                                onClick={() => setFormData({...formData, eventType: 'PHYSICAL'})}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors ${formData.eventType === 'PHYSICAL' ? 'bg-shellff-teal text-black' : 'text-shellff-neutral'}`}
                            >
                                <span className="flex items-center justify-center gap-1"><MapPin size={12}/> In-Person</span>
                            </button>
                        </div>
                    </div>

                    {/* Format Selection (Only for Virtual) */}
                    {formData.eventType === 'VIRTUAL' && (
                        <div>
                            <label className="block text-xs font-medium text-shellff-neutral mb-2">Stream Format</label>
                            <div className="grid grid-cols-2 gap-4">
                                <div 
                                    onClick={() => setFormData({...formData, isVertical: true})}
                                    className={`cursor-pointer p-4 rounded-xl border text-center transition-all ${formData.isVertical ? 'bg-shellff-purple/10 border-shellff-purple ring-1 ring-shellff-purple' : 'bg-shellff-dark border-shellff-gray hover:bg-shellff-surface'}`}
                                >
                                    <Smartphone size={24} className={`mx-auto mb-2 ${formData.isVertical ? 'text-shellff-purple' : 'text-shellff-neutral'}`} />
                                    <span className="block text-sm font-bold text-white">Hype Stream</span>
                                    <span className="text-[10px] text-shellff-neutral">Vertical (9:16). Best for engagement & mobile.</span>
                                </div>
                                <div 
                                    onClick={() => setFormData({...formData, isVertical: false})}
                                    className={`cursor-pointer p-4 rounded-xl border text-center transition-all ${!formData.isVertical ? 'bg-shellff-purple/10 border-shellff-purple ring-1 ring-shellff-purple' : 'bg-shellff-dark border-shellff-gray hover:bg-shellff-surface'}`}
                                >
                                    <Monitor size={24} className={`mx-auto mb-2 ${!formData.isVertical ? 'text-shellff-purple' : 'text-shellff-neutral'}`} />
                                    <span className="block text-sm font-bold text-white">Main Stage</span>
                                    <span className="text-[10px] text-shellff-neutral">Horizontal (16:9). Best for concerts & high production.</span>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="space-y-4">
                        <Input label="Event Title" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="e.g. Album Launch Party" />
                        
                        {/* Location Input for Physical */}
                        {formData.eventType === 'PHYSICAL' && (
                            <div className="animate-fade-in space-y-4">
                                <Input label="Venue / Location" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} placeholder="e.g. Eko Convention Center, Lagos" icon="search" />
                                <Input label="Venue Capacity (Optional)" type="number" value={formData.venueCapacity} onChange={e => setFormData({...formData, venueCapacity: Number(e.target.value)})} />
                            </div>
                        )}

                        <Input label="Start Time" type="datetime-local" value={formData.startTime} onChange={e => setFormData({...formData, startTime: e.target.value})} />
                    </div>

                    {/* Monetization */}
                    <div className="p-4 bg-shellff-dark rounded-xl border border-shellff-gray">
                        <label className="block text-xs font-medium text-shellff-neutral mb-3">Monetization Strategy</label>
                        <div className="flex gap-2 mb-4 bg-black p-1 rounded-lg">
                            <button 
                                onClick={() => setFormData({...formData, monetization: 'ads'})}
                                className={`flex-1 py-2 text-xs font-bold rounded transition-all ${formData.monetization === 'ads' ? 'bg-shellff-teal text-black' : 'text-shellff-neutral hover:text-white'}`}
                                disabled={formData.eventType === 'PHYSICAL'}
                                title={formData.eventType === 'PHYSICAL' ? "Not available for Physical Events" : ""}
                            >
                                Reach (Ad-Supported)
                            </button>
                            <button 
                                onClick={() => setFormData({...formData, monetization: 'ticket'})}
                                className={`flex-1 py-2 text-xs font-bold rounded transition-all ${formData.monetization === 'ticket' ? 'bg-shellff-purple text-white' : 'text-shellff-neutral hover:text-white'}`}
                            >
                                Premium (Ticketed)
                            </button>
                        </div>

                        {formData.monetization === 'ticket' ? (
                            <div className="animate-fade-in space-y-3">
                                <div className="flex gap-3">
                                    <div className="flex-1">
                                        <Input label="Ticket Price" type="number" value={formData.ticketPrice} onChange={e => setFormData({...formData, ticketPrice: Number(e.target.value)})} />
                                    </div>
                                    <div className="w-24">
                                        <label className="block text-xs font-medium text-shellff-neutral mb-1.5 ml-1">Currency</label>
                                        <select className="w-full bg-shellff-surface border border-shellff-gray rounded-xl px-2 py-3 text-white text-sm focus:outline-none" value={formData.currency} onChange={e => setFormData({...formData, currency: e.target.value})}>
                                            <option value="USD">USD</option>
                                            <option value="NGN">NGN</option>
                                        </select>
                                    </div>
                                </div>
                                <p className="text-xs text-shellff-neutral flex items-center gap-1">
                                    <DollarSign size={12} className="text-green-400"/> You keep <strong>90%</strong> of ticket sales.
                                </p>
                            </div>
                        ) : (
                            <div className="animate-fade-in">
                                <p className="text-xs text-shellff-neutral flex items-center gap-1">
                                    <Users size={12} className="text-shellff-teal"/> Free for everyone. You keep <strong>70%</strong> of Tips/Sparks.
                                </p>
                            </div>
                        )}
                    </div>

                    <UploadField label="Event Poster" accept="image/*" type="image" onChange={setCoverFile} />

                    <Button onClick={handleCreate} isLoading={isCreating} className="w-full">
                        Create Event
                    </Button>
                </div>
            </Modal>
        </div>
    );
};
