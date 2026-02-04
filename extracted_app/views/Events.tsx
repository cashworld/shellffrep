
import React, { useState, useEffect } from 'react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { LiveEvent } from '../types';
import { eventService } from '../services/eventService';
import { Play, Ticket, Zap, Radio, Users, Calendar, MapPin, Search, QrCode } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Input } from '../components/Input';
import QRCode from 'qrcode';

interface EventsProps {
    onNavigate: (view: any, params?: any) => void;
    user: any;
}

export const Events: React.FC<EventsProps> = ({ onNavigate, user }) => {
    const [events, setEvents] = useState<LiveEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [purchaseModal, setPurchaseModal] = useState<LiveEvent | null>(null);
    const [ticketModal, setTicketModal] = useState<LiveEvent | null>(null);
    const [ticketQr, setTicketQr] = useState<string>('');
    const [isPurchasing, setIsPurchasing] = useState(false);

    useEffect(() => {
        eventService.getEvents().then(data => {
            setEvents(data);
            setLoading(false);
        });
    }, []);

    const handleEnterEvent = async (event: LiveEvent) => {
        // Mock ownership check (in real app, check ticket wallet)
        const hasTicket = event.ticketPrice === 0 || user?.ticketWallet?.history?.some((h: any) => h.source.includes(event.title));
        
        if (hasTicket || event.ticketPrice === 0) {
            if (event.eventType === 'PHYSICAL') {
                // Show Ticket QR Code
                try {
                    const qr = await QRCode.toDataURL(`TICKET:${event.id}:${user.id}:${Date.now()}`);
                    setTicketQr(qr);
                    setTicketModal(event);
                } catch(e) { console.error(e); }
            } else {
                // Enter Virtual Stage
                if (event.status === 'SCHEDULED') {
                    alert('This stream has not started yet.');
                    return;
                }
                onNavigate('live_stage', { eventId: event.id });
            }
        } else {
            setPurchaseModal(event);
        }
    };

    const handlePurchaseTicket = async () => {
        if (!purchaseModal) return;
        setIsPurchasing(true);
        try {
            await eventService.purchaseTicket(purchaseModal.id, purchaseModal.currency);
            alert(`Ticket purchased!`);
            
            if (purchaseModal.eventType === 'PHYSICAL') {
                // Auto show ticket after purchase for physical
                const qr = await QRCode.toDataURL(`TICKET:${purchaseModal.id}:${user.id}:${Date.now()}`);
                setTicketQr(qr);
                setTicketModal(purchaseModal);
                setPurchaseModal(null);
            } else {
                // For virtual, enter stage immediately or close if scheduled
                const wasScheduled = purchaseModal.status === 'SCHEDULED';
                const eventId = purchaseModal.id;
                setPurchaseModal(null);
                if (!wasScheduled) {
                    onNavigate('live_stage', { eventId });
                }
            }
        } catch (e: any) {
            alert(e.message || "Purchase failed.");
        } finally {
            setIsPurchasing(false);
        }
    };

    if (loading) return <div className="p-20 text-center animate-pulse text-shellff-neutral">Loading Arena...</div>;

    const liveEvents = events.filter(e => e.status === 'LIVE' && e.eventType !== 'PHYSICAL'); // Only virtual events can be 'LIVE' status in the context of streaming
    
    // Sort upcoming events: Physical events mixed with Scheduled Virtual
    const mainList = events.filter(e => !(e.status === 'LIVE' && e.eventType !== 'PHYSICAL'));

    return (
        <div className="space-y-12 animate-fade-in pb-20">
            {/* Hype Stream (Vertical) */}
            {liveEvents.some(e => e.isVertical) && (
                <section>
                    <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                        <Radio size={20} className="text-red-500 animate-pulse" /> Live Now (Hype Stream)
                    </h3>
                    <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory">
                        {liveEvents.filter(e => e.isVertical).map(event => (
                            <div 
                                key={event.id} 
                                onClick={() => handleEnterEvent(event)}
                                className="snap-start shrink-0 w-[200px] h-[350px] relative rounded-2xl overflow-hidden border border-shellff-gray cursor-pointer group hover:scale-105 transition-transform"
                            >
                                <img src={event.coverImage} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent p-4 flex flex-col justify-end">
                                    <div className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2 py-0.5 rounded font-bold uppercase animate-pulse">LIVE</div>
                                    <h4 className="font-bold text-white">{event.title}</h4>
                                    <p className="text-xs text-shellff-neutral">{event.artist.name}</p>
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded text-white flex items-center gap-1">
                                            <Users size={8} /> {event.viewCount}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Main Events List (Physical + Virtual) */}
            <section>
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Ticket size={20} className="text-shellff-purple" /> Upcoming & Physical Events
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {mainList.map(event => (
                        <Card 
                            key={event.id} 
                            onClick={() => handleEnterEvent(event)}
                            className="p-0 overflow-hidden cursor-pointer group border-shellff-gray hover:border-shellff-purple transition-all"
                        >
                            <div className="relative aspect-video">
                                <img src={event.coverImage} className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    {event.eventType === 'PHYSICAL' ? (
                                        <div className="bg-white text-black px-4 py-2 rounded-full font-bold flex items-center gap-2 transform scale-90 group-hover:scale-100 transition-transform">
                                            <QrCode size={20}/> View Ticket
                                        </div>
                                    ) : (
                                        <Play size={48} className="text-white drop-shadow-lg" fill="currentColor" />
                                    )}
                                </div>
                                <div className="absolute top-2 left-2 flex gap-2">
                                    {event.status === 'LIVE' && event.eventType === 'VIRTUAL' && <span className="bg-red-600 text-white text-[10px] px-2 py-1 rounded font-bold uppercase animate-pulse">Live Now</span>}
                                    {event.ticketPrice > 0 && <span className="bg-shellff-teal text-black text-[10px] px-2 py-1 rounded font-bold uppercase flex items-center gap-1"><Ticket size={8}/> Ticketed</span>}
                                    {event.eventType === 'PHYSICAL' && <span className="bg-blue-600 text-white text-[10px] px-2 py-1 rounded font-bold uppercase flex items-center gap-1"><MapPin size={8}/> In-Person</span>}
                                </div>
                            </div>
                            <div className="p-4">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <h4 className="font-bold text-white text-lg">{event.title}</h4>
                                        <p className="text-sm text-shellff-neutral">{event.artist.name}</p>
                                    </div>
                                    <img src={event.artist.avatar} className="w-8 h-8 rounded-full border border-shellff-gray" />
                                </div>
                                
                                {event.eventType === 'PHYSICAL' ? (
                                     <div className="text-xs text-shellff-neutral mt-3 bg-shellff-dark p-2 rounded flex items-center gap-2">
                                        <MapPin size={12} className="shrink-0 text-shellff-teal"/>
                                        <span className="truncate">{event.location}</span>
                                     </div>
                                ) : (
                                    <div className="text-xs text-shellff-neutral mt-3 flex items-center gap-2">
                                        <Radio size={12} className="text-shellff-purple"/> Virtual Live Stream
                                    </div>
                                )}

                                <div className="flex items-center justify-between text-xs text-shellff-neutral mt-3 pt-3 border-t border-shellff-gray/30">
                                    <span className="flex items-center gap-1"><Calendar size={12}/> {new Date(event.startTime).toLocaleString()}</span>
                                    <span className="flex items-center gap-1 font-bold text-white">
                                        {event.ticketPrice === 0 ? 'Free Entry' : `${event.ticketPrice} ${event.currency}`}
                                    </span>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            </section>

            {/* Purchase Modal */}
            <Modal isOpen={!!purchaseModal} onClose={() => setPurchaseModal(null)} title="Purchase Ticket">
                <div className="text-center space-y-4">
                    <img src={purchaseModal?.coverImage} className="w-full h-32 object-cover rounded-lg mb-2" />
                    <h3 className="text-xl font-bold text-white">{purchaseModal?.title}</h3>
                    
                    {purchaseModal?.eventType === 'PHYSICAL' ? (
                        <div className="bg-blue-900/20 text-blue-300 p-3 rounded-lg text-sm mb-2 flex items-center justify-center gap-2">
                            <MapPin size={16}/> {purchaseModal.location}
                        </div>
                    ) : (
                        <p className="text-shellff-neutral text-sm">Access to live stream + chat + exclusive merch drops.</p>
                    )}
                    
                    <div className="bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                        <p className="text-xs text-shellff-neutral uppercase">Price</p>
                        <p className="text-2xl font-bold text-shellff-teal">{purchaseModal?.ticketPrice} {purchaseModal?.currency}</p>
                    </div>

                    <Button onClick={handlePurchaseTicket} isLoading={isPurchasing} className="w-full">
                        Confirm Purchase
                    </Button>
                </div>
            </Modal>

            {/* Ticket QR Modal */}
            <Modal isOpen={!!ticketModal} onClose={() => setTicketModal(null)} title="Your Ticket">
                <div className="text-center space-y-6 py-4">
                    <div className="bg-white p-4 rounded-xl inline-block">
                        <img src={ticketQr} className="w-48 h-48" />
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-white">{ticketModal?.title}</h3>
                        <p className="text-shellff-neutral text-sm mt-1">{new Date(ticketModal?.startTime || '').toLocaleString()}</p>
                        {ticketModal?.eventType === 'PHYSICAL' && (
                            <p className="text-shellff-teal text-sm font-bold mt-2 flex items-center justify-center gap-1">
                                <MapPin size={14}/> {ticketModal.location}
                            </p>
                        )}
                    </div>
                    <div className="p-4 bg-shellff-dark border border-shellff-gray rounded-xl text-xs text-shellff-neutral">
                        <p>Scan this code at the venue entrance for admission.</p>
                        <p className="mt-1 opacity-50">Ticket ID: {ticketModal?.id}-{user?.id?.substring(0,6)}</p>
                    </div>
                    <Button variant="secondary" onClick={() => setTicketModal(null)} className="w-full">Close Ticket</Button>
                </div>
            </Modal>
        </div>
    );
};
