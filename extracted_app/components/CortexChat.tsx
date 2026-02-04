
import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, X, Sparkles, User, Loader2 } from 'lucide-react';
import { Button } from './Button';
import { apiClient } from '../services/api';
import { CortexLogo } from './CortexLogo';

interface CortexChatProps {
    isOpen: boolean;
    onClose: () => void;
}

export const CortexChat: React.FC<CortexChatProps> = ({ isOpen, onClose }) => {
    const [messages, setMessages] = useState<{role: 'user' | 'bot', text: string}[]>([
        { role: 'bot', text: "Hello! I am Shellff Cortex, your local AI guide. I run entirely on this server—no data ever leaves our infrastructure. How can I help you discover music today?" }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isLoading) return;

        const userMsg = input.trim();
        setInput('');
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setIsLoading(true);

        try {
            // Calls NestJS -> ai-service:8000/cortex/chat
            const res = await apiClient.post<any>('/ai/chat', { prompt: userMsg });
            setMessages(prev => [...prev, { role: 'bot', text: res.response }]);
        } catch (e) {
            setMessages(prev => [...prev, { role: 'bot', text: "Forgive me, my neural circuits are momentarily offline. Please check back soon." }]);
        } finally {
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed bottom-24 right-4 md:right-8 w-[calc(100vw-32px)] md:w-96 h-[500px] bg-shellff-dark border border-shellff-gray rounded-2xl shadow-2xl z-[100] flex flex-col overflow-hidden animate-slide-up">
            {/* Header */}
            <div className="p-4 bg-shellff-surface border-b border-shellff-gray flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-shellff-purple/20 text-shellff-purple rounded-lg">
                        <CortexLogo size={20} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-white">Shellff Cortex</h4>
                        <div className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                            <span className="text-[10px] text-shellff-neutral font-bold uppercase tracking-widest">Local Engine</span>
                        </div>
                    </div>
                </div>
                <button onClick={onClose} className="text-shellff-neutral hover:text-white transition-colors">
                    <X size={20} />
                </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-black/20">
                {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-shellff-purple text-white' : 'bg-shellff-surface border border-shellff-gray text-shellff-neutral'}`}>
                            {msg.text}
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-shellff-surface border border-shellff-gray p-3 rounded-2xl">
                            <Loader2 size={16} className="animate-spin text-shellff-purple" />
                        </div>
                    </div>
                )}
            </div>

            {/* Input */}
            <form onSubmit={handleSend} className="p-4 bg-shellff-surface border-t border-shellff-gray flex gap-2">
                <input 
                    className="flex-1 bg-shellff-dark border border-shellff-gray rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-shellff-purple"
                    placeholder="Ask Cortex..."
                    value={input}
                    onChange={e => setInput(e.target.value)}
                />
                <button type="submit" className="p-2 bg-shellff-purple text-white rounded-xl shadow-glow-purple disabled:opacity-50" disabled={!input.trim()}>
                    <Send size={18} />
                </button>
            </form>
        </div>
    );
};
