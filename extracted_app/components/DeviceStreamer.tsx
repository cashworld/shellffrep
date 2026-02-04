
import React, { useRef, useState, useEffect } from 'react';
import { Mic, MicOff, Video, VideoOff, X, Zap, MessageSquare, RotateCcw, Send, Users, Wifi } from 'lucide-react';
import { Button } from './Button';

interface DeviceStreamerProps {
    onClose: () => void;
    onStreamEnd: () => void;
    eventTitle: string;
}

export const DeviceStreamer: React.FC<DeviceStreamerProps> = ({ onClose, onStreamEnd, eventTitle }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [hasPermission, setHasPermission] = useState<boolean | null>(null);
    const [error, setError] = useState('');
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
    
    // Simulation State
    const [viewers, setViewers] = useState(0);
    const [chatMessages, setChatMessages] = useState<{user: string, text: string}[]>([]);
    const [sparks, setSparks] = useState<{id: number, x: number, y: number, color: string}[]>([]);

    useEffect(() => {
        startCamera();
        
        // Simulate Live Engagement
        const viewerInterval = setInterval(() => {
            setViewers(prev => Math.min(prev + Math.floor(Math.random() * 5), 1500));
        }, 2000);

        const chatInterval = setInterval(() => {
            const msgs = ["Sound is good!", "Hype!! 🔥", "Love from Brazil 🇧🇷", "Shellff taking over", "Can you play the new track?"];
            const randomMsg = msgs[Math.floor(Math.random() * msgs.length)];
            const randomUser = `User${Math.floor(Math.random() * 1000)}`;
            setChatMessages(prev => [...prev.slice(-9), { user: randomUser, text: randomMsg }]);
            
            // Random Spark
            if (Math.random() > 0.7) {
                const id = Date.now();
                const color = ['#9B5DE5', '#00F5D4', '#FFD700'][Math.floor(Math.random() * 3)];
                setSparks(prev => [...prev, { id, x: 50 + (Math.random() * 60 - 30), y: 80, color }]);
                setTimeout(() => setSparks(prev => prev.filter(s => s.id !== id)), 1000);
            }
        }, 2500);

        return () => {
            stopCamera();
            clearInterval(viewerInterval);
            clearInterval(chatInterval);
        };
    }, [facingMode]);

    const startCamera = async () => {
        try {
            stopCamera(); // Stop existing if switching cameras
            const mediaStream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode }, 
                audio: true 
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }
            setHasPermission(true);
            setError('');
        } catch (err) {
            console.error(err);
            setHasPermission(false);
            setError('Camera/Microphone permission denied. Please check your browser settings.');
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    const toggleMute = () => {
        if (stream) {
            stream.getAudioTracks().forEach(track => track.enabled = !track.enabled);
            setIsMuted(!isMuted);
        }
    };

    const toggleVideo = () => {
        if (stream) {
            stream.getVideoTracks().forEach(track => track.enabled = !track.enabled);
            setIsVideoOff(!isVideoOff);
        }
    };

    const switchCamera = () => {
        setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
    };

    const handleEnd = () => {
        stopCamera();
        onStreamEnd();
    };

    if (hasPermission === false) {
        return (
            <div className="fixed inset-0 z-[200] bg-black flex items-center justify-center p-8">
                <div className="text-center text-white">
                    <VideoOff size={48} className="mx-auto mb-4 text-red-500" />
                    <h2 className="text-2xl font-bold mb-2">Access Denied</h2>
                    <p className="text-shellff-neutral mb-6">{error}</p>
                    <div className="flex gap-4 justify-center">
                        <Button variant="secondary" onClick={startCamera}>Retry Permission</Button>
                        <Button variant="ghost" onClick={onClose}>Close</Button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[200] bg-black flex flex-col relative overflow-hidden group">
            {/* Main Video Feed */}
            <video 
                ref={videoRef}
                autoPlay 
                playsInline 
                muted // Mute local echo
                className="absolute inset-0 w-full h-full object-cover"
                style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
            />

            {/* Header */}
            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start bg-gradient-to-b from-black/80 to-transparent z-10">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded animate-pulse flex items-center gap-1">
                            <Wifi size={10} /> LIVE
                        </span>
                        <span className="text-white text-sm font-mono shadow-sm bg-black/30 px-2 rounded">00:12:45</span>
                    </div>
                    <h3 className="text-white font-bold drop-shadow-md text-lg">{eventTitle}</h3>
                </div>
                <div className="flex gap-2">
                     <div className="bg-black/40 backdrop-blur px-3 py-1 rounded-full text-white text-sm font-bold flex items-center gap-2">
                        <Users size={14} /> {viewers.toLocaleString()}
                    </div>
                    <button onClick={onClose} className="p-2 bg-black/40 hover:bg-black/60 text-white rounded-full backdrop-blur transition-colors">
                        <X size={20} />
                    </button>
                </div>
            </div>

            {/* Chat Overlay */}
            <div className="absolute bottom-24 left-4 w-64 max-h-48 overflow-y-auto custom-scrollbar z-10 mask-image-linear-to-t">
                <div className="space-y-2 flex flex-col justify-end min-h-full">
                    {chatMessages.map((msg, i) => (
                        <div key={i} className="bg-black/40 backdrop-blur-md p-2 rounded-lg text-xs border border-white/5 animate-slide-left self-start">
                            <span className="font-bold text-shellff-teal">{msg.user}:</span> <span className="text-white">{msg.text}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Sparks Animation */}
            {sparks.map(s => (
                <div 
                    key={s.id} 
                    className="absolute z-0"
                    style={{ left: `${s.x}%`, top: `${s.y}%`, transition: 'all 1s ease-out', transform: 'translateY(-100px)', opacity: 0 }}
                >
                    <Zap size={24} fill={s.color} className="text-white animate-bounce" />
                </div>
            ))}

            {/* Control Bar */}
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/90 to-transparent flex justify-center items-center gap-6 z-20">
                <button 
                    onClick={toggleMute}
                    className={`p-4 rounded-full backdrop-blur-md border transition-all ${isMuted ? 'bg-red-500/80 border-red-500 text-white' : 'bg-white/10 border-white/20 text-white hover:bg-white/20'}`}
                >
                    {isMuted ? <MicOff size={24} /> : <Mic size={24} />}
                </button>

                <button 
                    onClick={handleEnd}
                    className="px-8 py-4 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-600/30 active:scale-95 transition-all uppercase tracking-widest"
                >
                    End Stream
                </button>

                <button 
                    onClick={toggleVideo}
                    className={`p-4 rounded-full backdrop-blur-md border transition-all ${isVideoOff ? 'bg-red-500/80 border-red-500 text-white' : 'bg-white/10 border-white/20 text-white hover:bg-white/20'}`}
                >
                    {isVideoOff ? <VideoOff size={24} /> : <Video size={24} />}
                </button>

                <button 
                    onClick={switchCamera}
                    className="absolute right-6 bottom-6 p-3 rounded-full bg-white/10 border border-white/20 text-white hover:bg-white/20 backdrop-blur-md md:static"
                >
                    <RotateCcw size={20} />
                </button>
            </div>
        </div>
    );
};
