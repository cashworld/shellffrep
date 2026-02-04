
import { LiveEvent, EventConfig } from '../types';
import { apiClient } from './api';

const MOCK_EVENTS: LiveEvent[] = [
    {
        id: 'evt-1',
        title: 'Neon Nights: Live from Tokyo',
        artist: { id: 'art1', name: 'Cyberwave', avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=100&q=80' },
        description: 'An immersive synthwave experience. Join us for the album launch party.',
        coverImage: 'https://images.unsplash.com/photo-1493225255756-d9584f8606e9?auto=format&fit=crop&w=800&q=80',
        videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
        startTime: new Date().toISOString(),
        status: 'LIVE',
        ticketPrice: 5.00,
        currency: 'USD',
        isAdSupported: false,
        viewCount: 1240,
        isVertical: false,
        eventType: 'VIRTUAL',
        ticketsSold: 1240
    },
    {
        id: 'evt-2',
        title: 'Backstage Rehearsal',
        artist: { id: 'art3', name: 'The Shells', avatar: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=100&q=80' },
        description: 'Casual jam session before the big show.',
        coverImage: 'https://images.unsplash.com/photo-1514525253440-b393452e8d26?auto=format&fit=crop&w=400&q=80',
        videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        startTime: new Date().toISOString(),
        status: 'LIVE',
        ticketPrice: 0, // Free
        currency: 'USD',
        isAdSupported: true,
        viewCount: 450,
        isVertical: true,
        eventType: 'VIRTUAL',
        ticketsSold: 0
    },
    {
        id: 'evt-3',
        title: 'Lagos Vibes Festival',
        artist: { id: 'art4', name: 'Lagos Records', avatar: 'https://ui-avatars.com/api/?name=Lagos+Records&background=008000&color=fff' },
        description: 'Streaming live from the heart of Lagos.',
        coverImage: 'https://images.unsplash.com/photo-1533174072545-e8d4aa97edf9?auto=format&fit=crop&w=800&q=80',
        videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        startTime: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
        status: 'SCHEDULED',
        ticketPrice: 2000,
        currency: 'NGN',
        isAdSupported: true,
        viewCount: 0,
        isVertical: false,
        eventType: 'VIRTUAL',
        ticketsSold: 120
    },
    {
        id: 'evt-4',
        title: 'Shellff Meetup NYC',
        artist: { id: 'u-admin', name: 'Shellff Team', avatar: 'https://ui-avatars.com/api/?name=Shellff&background=9B5DE5&color=fff' },
        description: 'Exclusive mixer for creators and patrons in New York.',
        coverImage: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80',
        videoUrl: '', // No stream
        startTime: new Date(Date.now() + 172800000).toISOString(), // 2 days
        status: 'SCHEDULED',
        ticketPrice: 50,
        currency: 'USD',
        isAdSupported: false,
        viewCount: 0,
        isVertical: false,
        eventType: 'PHYSICAL',
        location: 'Brooklyn Mirage, New York, NY',
        venueCapacity: 500,
        ticketsSold: 342
    }
];

let LOCAL_CONFIG: EventConfig = {
    adminCommissionAdSupported: 30,
    adminCommissionAdFree: 50,
    sparkValueUsd: 0.10,
    sparkValueLocal: 150,
    physicalFlatFee: 2.00,
    autoApprovePhysical: false
};

export const eventService = {
    getEvents: async (): Promise<LiveEvent[]> => {
        try {
            // In a real app: await apiClient.get('/events')
            return MOCK_EVENTS;
        } catch { return []; }
    },

    getMyEvents: async (creatorId: string): Promise<LiveEvent[]> => {
        // Mock filter. In real app, this is an API call.
        // Assuming current user is "Cyberwave" (art1) or similar for demo
        return MOCK_EVENTS; // Returning all for demo visibility, filter in component if needed
    },

    createEvent: async (eventData: Partial<LiveEvent>): Promise<LiveEvent> => {
        const isPhysical = eventData.eventType === 'PHYSICAL';
        
        let initialStatus: 'SCHEDULED' | 'PENDING' = 'SCHEDULED';
        
        if (isPhysical && !LOCAL_CONFIG.autoApprovePhysical) {
            initialStatus = 'PENDING';
        }

        const newEvent: LiveEvent = {
            id: `evt-${Date.now()}`,
            title: eventData.title || 'Untitled Event',
            artist: { id: 'u-me', name: 'Me', avatar: '' }, // Replaced by backend
            description: eventData.description || '',
            coverImage: eventData.coverImage || '',
            videoUrl: eventData.videoUrl || 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            startTime: eventData.startTime || new Date().toISOString(),
            status: initialStatus,
            ticketPrice: eventData.ticketPrice || 0,
            currency: eventData.currency || 'USD',
            isAdSupported: !!eventData.isAdSupported,
            viewCount: 0,
            isVertical: !!eventData.isVertical,
            eventType: eventData.eventType || 'VIRTUAL',
            location: eventData.location,
            venueCapacity: eventData.venueCapacity,
            ticketsSold: 0
        };
        MOCK_EVENTS.push(newEvent);
        return newEvent;
    },

    updateEventStatus: async (eventId: string, status: 'LIVE' | 'ENDED' | 'CANCELLED' | 'SCHEDULED' | 'PENDING'): Promise<void> => {
        const evt = MOCK_EVENTS.find(e => e.id === eventId);
        if (evt) evt.status = status;
    },

    getEventById: async (id: string): Promise<LiveEvent | undefined> => {
        return MOCK_EVENTS.find(e => e.id === id);
    },

    getEventConfig: async (): Promise<EventConfig> => {
        try {
            // Mock backend call
            return LOCAL_CONFIG;
        } catch {
            return LOCAL_CONFIG;
        }
    },

    updateEventConfig: async (config: EventConfig) => {
        LOCAL_CONFIG = config;
        // In real app: return apiClient.put('/admin/events/config', config);
    },

    // Transaction Logic
    purchaseTicket: async (eventId: string, currency: string) => {
        // Mock increment
        const evt = MOCK_EVENTS.find(e => e.id === eventId);
        if (evt) {
            evt.ticketsSold = (evt.ticketsSold || 0) + 1;
        }
        return apiClient.post(`/events/${eventId}/purchase`, { currency });
    },

    throwSpark: async (eventId: string, currency: string, count: number) => {
        return apiClient.post(`/events/${eventId}/spark`, { currency, count });
    }
};
