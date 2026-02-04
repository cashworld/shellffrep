
import { Track, Album } from '../types';

export const AM_TRACKS_DATA = [
    { id: 'am-1', title: 'Last Last', artist: 'Burna Boy', slug: 'burna-boy/last-last', duration: 180 },
    { id: 'am-2', title: 'Ye', artist: 'Burna Boy', slug: 'burna-boy/ye', duration: 200 },
    { id: 'am-3', title: 'On The Low', artist: 'Burna Boy', slug: 'burna-boy/on-the-low', duration: 195 },
    { id: 'am-4', title: 'Essence', artist: 'Wizkid', slug: 'wizkid/essence', duration: 240 },
    { id: 'am-5', title: 'Joro', artist: 'Wizkid', slug: 'wizkid/joro', duration: 210 },
    { id: 'am-6', title: 'Ojuelegba', artist: 'Wizkid', slug: 'wizkid/ojuelegba', duration: 205 },
    { id: 'am-7', title: 'Unavailable', artist: 'Davido', slug: 'davido/unavailable', duration: 175 },
    { id: 'am-8', title: 'Fall', artist: 'Davido', slug: 'davido/fall', duration: 200 },
    { id: 'am-9', title: 'If', artist: 'Davido', slug: 'davido/if', duration: 198 },
    { id: 'am-10', title: 'Calm Down', artist: 'Rema', slug: 'rema/calm-down', duration: 215 },
    { id: 'am-11', title: 'Dumebi', artist: 'Rema', slug: 'rema/dumebi', duration: 185 },
    { id: 'am-12', title: 'Soso', artist: 'Omah Lay', slug: 'omah-lay/soso', duration: 180 },
    { id: 'am-13', title: 'Understand', artist: 'Omah Lay', slug: 'omah-lay/understand', duration: 170 },
    { id: 'am-14', title: 'Buga', artist: 'Kizz Daniel', slug: 'kizz-daniel/buga', duration: 190 },
    { id: 'am-15', title: 'Finesse', artist: 'Pheelz', slug: 'pheelz/finesse', duration: 160 },
    { id: 'am-16', title: 'Sungba', artist: 'Asake', slug: 'asake/sungba', duration: 175 },
    { id: 'am-17', title: 'Terminator', artist: 'Asake', slug: 'asake/terminator', duration: 185 },
    { id: 'am-18', title: 'Bandana', artist: 'Fireboy DML', slug: 'fireboy-dml/bandana', duration: 195 },
    { id: 'am-19', title: 'Peru', artist: 'Fireboy DML', slug: 'fireboy-dml/peru', duration: 170 },
    { id: 'am-20', title: 'Ku Lo Sa', artist: 'Oxlade', slug: 'oxlade/ku-lo-sa', duration: 165 }
];

export const getAudiomackTracks = () => {
    return AM_TRACKS_DATA.map(t => ({
        id: t.id,
        title: t.title,
        artist: t.artist,
        albumArt: `https://ui-avatars.com/api/?name=${encodeURIComponent(t.title)}&background=FFA500&color=fff`,
        duration: t.duration,
        source: 'audiomack' as const,
        externalId: t.slug,
        genre: 'Afrobeats'
    }));
};

export const audiomackService = {
    search: async (query: string): Promise<{ tracks: Track[], albums: Album[] }> => {
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const lowerQ = query.toLowerCase();
        const tracks = getAudiomackTracks().filter(t => 
            t.title.toLowerCase().includes(lowerQ) || t.artist.toLowerCase().includes(lowerQ)
        );

        return { tracks, albums: [] };
    }
};
