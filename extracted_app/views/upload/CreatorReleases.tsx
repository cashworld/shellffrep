
import React, { useState } from 'react';
import { UploadCloud, QrCode, Megaphone } from 'lucide-react';
import { Button } from '../../components/Button';
import { Album } from '../../types';
import { PromotionWizard } from './PromotionWizard';

interface CreatorReleasesProps {
    releases: Album[];
    onSelectForCodes: (albumId: string) => void;
    onNavigateUpload: () => void;
}

export const CreatorReleases: React.FC<CreatorReleasesProps> = ({ releases, onSelectForCodes, onNavigateUpload }) => {
    const [promotingAlbum, setPromotingAlbum] = useState<Album | null>(null);

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
            {releases.map(album => (
                <div key={album.id} className="bg-shellff-surface rounded-xl p-4 border border-shellff-gray flex gap-4">
                    <img src={album.coverArt} className={`w-24 h-24 object-cover shadow-lg ${album.type === 'MOVIE' ? 'aspect-[2/3] rounded-lg' : 'rounded-lg aspect-square'}`} />
                    <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-white truncate">{album.title}</h4>
                        <p className="text-xs text-shellff-neutral mb-2">
                            {album.type === 'MOVIE' ? 'Video' : `${album.tracks.length} ${album.type === 'AUDIOBOOK' ? 'Chapters' : 'Tracks'}`} • {album.year}
                        </p>
                        <div className="flex gap-2 mb-3">
                            <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider ${album.status === 'approved' ? 'bg-green-500/20 text-green-500' : 'bg-yellow-500/20 text-yellow-500'}`}>{album.status}</span>
                            <span className="text-[10px] font-bold px-2 py-1 rounded uppercase bg-shellff-gray text-shellff-neutral border border-shellff-gray">{album.type === 'MOVIE' ? 'VIDEO' : album.type}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button 
                                size="sm" 
                                variant="secondary" 
                                className="text-xs py-1 h-auto flex-1" 
                                disabled={album.status !== 'approved'}
                                onClick={() => onSelectForCodes(album.id)}
                            >
                                <QrCode size={12} className="mr-1"/> Codes
                            </Button>
                            <Button 
                                size="sm" 
                                variant="primary" 
                                className="text-xs py-1 h-auto flex-1 shadow-glow-purple" 
                                disabled={album.status !== 'approved'}
                                onClick={() => setPromotingAlbum(album)}
                            >
                                <Megaphone size={12} className="mr-1"/> Promote
                            </Button>
                        </div>
                    </div>
                </div>
            ))}
            
            <div onClick={onNavigateUpload} className="border-2 border-dashed border-shellff-gray rounded-xl flex flex-col items-center justify-center p-8 cursor-pointer hover:border-shellff-purple hover:bg-white/5 transition-all text-shellff-neutral hover:text-white">
                <UploadCloud size={32} className="mb-2" />
                <span className="font-bold">Upload New Content</span>
            </div>

            {promotingAlbum && (
                <PromotionWizard 
                    album={promotingAlbum} 
                    isOpen={!!promotingAlbum} 
                    onClose={() => setPromotingAlbum(null)} 
                />
            )}
        </div>
    );
};
