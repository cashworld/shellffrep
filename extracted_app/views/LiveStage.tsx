
import React, { useState, useEffect, useRef } from 'react';
import { LiveEvent } from '../types';
import { eventService } from '../services/eventService';
import { X, Zap, Send, ShoppingBag, Users, Heart } from 'lucide-react';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

interface LiveStageProps {
    eventId: string;
    onClose: () => void;
    user: any;
}

export const LiveStage: React.FC<LiveStageProps> = ({ eventId, onClose, user }) => {
    const [event, setEvent] = useState<LiveEvent | null>(null);
    const [sparks, setSparks] = useState<{id: number, x: number, y: number, color: string}[]>([]);
    const [chatMessages, setChatMessages] = useState<{user: string, text: string}[]>([]);
    const [chatInput, setChatInput] = useState('');
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        eventService.getEventById(eventId).then(e => {
            if (e) setEvent(e);
        });

        // Mock Chat
        const interval = setInterval(() => {
            const msgs = ["Amazing!", "Let's gooo 🔥", "Shellff to the moon 🚀", "Sound is crisp 👌", "Anyone from Lagos here?"];
            const randomMsg = msgs[Math.floor(Math.random() * msgs.length)];
            const randomUser = `User${Math.floor(Math.random() * 1000)}`;
            setChatMessages(prev => [...prev.slice(-19), { user: randomUser, text: randomMsg }]);
        }, 3000);

        return () => clearInterval(interval);
    }, [eventId]);

    const handleThrowSpark = async () => {
        // Visuals
        const id = Date.now();
        const color = ['#9B5DE5', '#00F5D4', '#FFD700'][Math.floor(Math.random() * 3)];
        setSparks(prev => [...prev, { id, x: 50 + (Math.random() * 20 - 10), y: 80, color }]);
        setTimeout(() => setSparks(prev => prev.filter(s => s.id !== id)), 1000);

        // Logic
        try {
            await eventService.throwSpark(eventId, 'USD', 1);
        } catch {}
    };

    const handleSendChat = (e: React.FormEvent) => {
        e.preventDefault();
        if (!chatInput) return;
        setChatMessages(prev => [...prev.slice(-19), { user: user.name || 'Me', text: chatInput }]);
        setChatInput('');
    };

    if (!event) return null;

    return (
        <div className="fixed inset-0 z-[200] bg-black text-white flex flex-col md:flex-row">
            {/* Main Stage (Video) */}
            <div className="flex-1 relative bg-black flex items-center justify-center">
                <video 
                    ref={videoRef}
                    src={event.videoUrl} 
                    className="w-full h-full object-contain"
                    autoPlay 
                    loop 
                    controls={false}
                    playsInline
                />
                
                {/* Header Overlay */}
                <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/80 to-transparent flex justify-between items-start z-10">
                    <div className="flex items-center gap-3">
                        <img src={event.artist.avatar} className="w-10 h-10 rounded-full border border-white/20" />
                        <div>
                            <h3 className="font-bold text-white drop-shadow-md">{event.title}</h3>
                            <p className="text-xs text-white/80 flex items-center gap-1"><Users size={10} /> {event.viewCount.toLocaleString()} Watching</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-full backdrop-blur-md">
                        <X size={20} />
                    </button>
                </div>

                {/* Spark Animations */}
                {sparks.map(s => (
                    <div 
                        key={s.id} 
                        className="absolute w-4 h-4 rounded-full animate-ping pointer-events-none"
                        style={{ left: `${s.x}%`, top: `${s.y}%`, backgroundColor: s.color }}
                    ></div>
                ))}

                {/* Bottom Controls */}
                <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 to-transparent flex items-center justify-center gap-4 z-10">
                    <Button 
                        onClick={handleThrowSpark} 
                        className="rounded-full h-14 w-14 p-0 flex items-center justify-center shadow-[0_0_20px_rgba(155,93,229,0.6)] bg-shellff-purple border-2 border-white/20"
                    >
                        <Zap size={24} fill="currentColor" className="text-white" />
                    </Button>
                    <Button 
                        variant="secondary"
                        className="rounded-full h-12 w-12 p-0 flex items-center justify-center bg-black/50 border-white/20 text-white hover:bg-white/10"
                    >
                        <ShoppingBag size={20} />
                    </Button>
                </div>
            </div>

            {/* Side Panel (Chat) - Hidden on mobile portrait ideally, or overlaid */}
            <div className="w-full md:w-80 bg-[#121212] border-l border-white/10 flex flex-col h-1/3 md:h-full">
                <div className="p-4 border-b border-white/10 font-bold text-sm text-shellff-neutral">Live Chat</div>
                <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                    {chatMessages.map((msg, i) => (
                        <div key={i} className="text-sm">
                            <span className="font-bold text-shellff-teal mr-2">{msg.user}:</span>
                            <span className="text-white/90">{msg.text}</span>
                        </div>
                    ))}
                </div>
                <form onSubmit={handleSendChat} className="p-3 border-t border-white/10 flex gap-2">
                    <input 
                        className="flex-1 bg-white/5 border border-white/10 rounded-full px-4 py-2 text-sm text-white focus:outline-none focus:border-shellff-purple"
                        placeholder="Say something..."
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                    />
                    <button type="submit" className="p-2 bg-shellff-purple rounded-full text-white">
                        <Send size={16} />
                    </button>
                </form>
            </div>
        </div>
    );
};
