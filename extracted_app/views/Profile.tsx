




import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { userService } from '../services/userService';
import { ArtistDetail } from './ArtistDetail';
import { UserProfile } from './UserProfile';
import { Track, Album } from '../types';

interface ProfileProps {
    userId?: string;
    handle?: string; // New prop for handle-based lookup
    onBack: () => void;
    onPlay: (track: Track, queue?: Track[]) => void;
    onViewAlbum: (album: Album) => void;
    currentTrackId?: string;
    isPlaying?: boolean;
}

export const Profile: React.FC<ProfileProps> = ({ userId, handle, onBack, onPlay, onViewAlbum, currentTrackId, isPlaying }) => {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            // Use handle if available, otherwise ID
            const identifier = handle || userId;
            if (!identifier) {
                setLoading(false);
                return;
            }
            
            // Assume getPublicProfile handles both ID and Handle (e.g. via intelligent query param or unified route)
            // If unified route: '/users/:identifier/public' where identifier can be ID or handle
            const data = await userService.getPublicProfile(identifier);
            setUser(data);
            setLoading(false);
        };
        load();
    }, [userId, handle]);

    if (loading) {
        return (
            <div className="flex justify-center p-20">
                <div className="w-8 h-8 border-4 border-shellff-purple border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!user) {
        return <div className="p-20 text-center text-shellff-neutral">User not found.</div>;
    }

    if (user.role === 'creator') {
        // Map User to Artist type for the ArtistDetail view
        const artist = {
            id: user.id,
            name: user.name,
            avatar: user.avatar,
            bio: (user as any).bio || 'Artist on Shellff',
            verified: (user as any).verified,
            coverImage: (user as any).coverImage,
            genres: (user as any).genres || []
        };
        return (
            <ArtistDetail 
                artist={artist} 
                onBack={onBack} 
                onPlay={onPlay} 
                onViewAlbum={onViewAlbum}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
            />
        );
    }

    return <UserProfile user={user} onBack={onBack} />;
};
