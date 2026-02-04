
import { Track, Album } from '../types';

export const SC_TRACKS_DATA = [
    { id: '379307777', title: "God's Plan", artist: 'Drake', duration: 198, genre: 'Hip-Hop' }, // Real ID
    { id: '257523324', title: 'One Dance', artist: 'Drake', duration: 173, genre: 'Pop' },
    { id: '217277123', title: 'Hotline Bling', artist: 'Drake', duration: 267, genre: 'R&B' },
    { id: '464522922', title: 'In My Feelings', artist: 'Drake', duration: 217, genre: 'Hip-Hop' },
    { id: '77309998', title: 'Started From The Bottom', artist: 'Drake', duration: 173, genre: 'Hip-Hop' },
    { id: '264908082', title: 'Alone', artist: 'Marshmello', duration: 200, genre: 'Trap' },
    { id: '193836266', title: 'Lean On', artist: 'Major Lazer', duration: 180, genre: 'Electronic' },
    { id: '204938638', title: 'Invincible', artist: 'DEAF KEV', duration: 210, genre: 'House' },
    { id: '172986427', title: 'Fade', artist: 'Alan Walker', duration: 240, genre: 'Electronic' },
    { id: '326569097', title: 'On & On', artist: 'Cartoon', duration: 195, genre: 'Pop' },
    { id: '309767792', title: 'XO Tour Llif3', artist: 'Lil Uzi Vert', duration: 182, genre: 'Hip-Hop' },
    { id: '298765432', title: 'Lucid Dreams', artist: 'Juice WRLD', duration: 238, genre: 'Hip-Hop' },
    { id: '256489123', title: 'SAD!', artist: 'XXXTENTACION', duration: 166, genre: 'Emo Rap' },
    { id: '287654321', title: 'Moonlight', artist: 'XXXTENTACION', duration: 135, genre: 'Hip-Hop' },
    { id: '223344556', title: 'Faded', artist: 'Alan Walker', duration: 212, genre: 'Electronic' },
    { id: '334455667', title: 'Spectre', artist: 'Alan Walker', duration: 205, genre: 'Electronic' },
    { id: '445566778', title: 'Alone', artist: 'Alan Walker', duration: 198, genre: 'Electronic' },
    { id: '556677889', title: 'Symbolism', artist: 'Electro-Light', duration: 230, genre: 'House' },
    { id: '667788990', title: 'My Heart', artist: 'Different Heaven & EH!DE', duration: 215, genre: 'Dubstep' },
    { id: '778899001', title: 'Blank', artist: 'Disfigure', duration: 200, genre: 'House' }
];

export const getSoundcloudTracks = () => {
    return SC_TRACKS_DATA.map(t => ({
        id: t.id, 
        title: t.title,
        artist: t.artist,
        albumArt: `https://ui-avatars.com/api/?name=${encodeURIComponent(t.title)}+${encodeURIComponent(t.artist)}&background=FF5500&color=fff&size=500`, // SC Brand Color
        duration: t.duration,
        source: 'soundcloud' as const,
        externalId: t.id,
        audioUrl: `https://api.soundcloud.com/tracks/${t.id}`,
        genre: t.genre
    }));
};

export const soundcloudService = {
    search: async (query: string): Promise<{ tracks: Track[], albums: Album[] }> => {
        await new Promise(resolve => setTimeout(resolve, 400));
        
        const lowerQ = query.toLowerCase();
        const tracks = getSoundcloudTracks().filter(t => 
            t.title.toLowerCase().includes(lowerQ) || t.artist.toLowerCase().includes(lowerQ)
        );

        return { tracks, albums: [] };
    }
};
