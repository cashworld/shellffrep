
import React, { useState } from 'react';
import { Album, Track, Artist } from '../../types';
import { AlbumCard } from '../../components/AlbumCard';
import { MovieCard } from '../../components/MovieCard';
import { Disc, Film, BookOpen, Filter, Search, CheckCircle, ChevronLeft } from 'lucide-react';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';

interface OwnedViewProps {
    items: Album[];
    onViewAlbum: (album: Album) => void;
    onViewArtist?: (artist: Artist) => void;
    onRedeem: () => void;
    onBack?: () => void; // New prop for mobile navigation
}

export const OwnedView: React.FC<OwnedViewProps> = ({ items, onViewAlbum, onViewArtist, onRedeem, onBack }) => {
    const [filter, setFilter] = useState<'ALL' | 'MUSIC' | 'VIDEO' | 'BOOK'>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [showMobileSearch, setShowMobileSearch] = useState(false);

    const filteredItems = items.filter(item => {
        // Type Filter
        if (filter === 'MUSIC' && (item.type === 'MOVIE' || item.type === 'AUDIOBOOK')) return false;
        if (filter === 'VIDEO' && item.type !== 'MOVIE') return false;
        if (filter === 'BOOK' && item.type !== 'AUDIOBOOK') return false;

        // Text Search
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            return item.title.toLowerCase().includes(q) || item.artist.toLowerCase().includes(q);
        }
        return true;
    });

    const EmptyState = () => (
        <div className="flex flex-col items-center justify-center py-20 text-center border-2 border-dashed border-shellff-gray rounded-3xl bg-shellff-surface/20">
            <div className="bg-shellff-purple/20 p-4 rounded-full mb-4">
                <Disc size={48} className="text-shellff-purple" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Your collection is empty</h3>
            <p className="text-shellff-neutral mb-6 max-w-xs">
                Items you purchase or redeem will appear here forever.
            </p>
            <Button onClick={onRedeem}>
                Redeem Code or Visit Market
            </Button>
        </div>
    );

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header / Filter Bar */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-shellff-dark/50 md:p-1 rounded-2xl sticky top-0 z-20 backdrop-blur-md">
                
                {/* Mobile Header with Back Button */}
                {onBack && (
                    <div className="flex items-center gap-3 w-full md:hidden mb-2">
                        <button onClick={onBack} className="p-2 -ml-2 text-shellff-neutral hover:text-white">
                            <ChevronLeft size={24} />
                        </button>
                        <h2 className="text-xl font-bold text-white">Owned Content</h2>
                        <div className="ml-auto">
                            <button onClick={() => setShowMobileSearch(!showMobileSearch)} className="p-2 text-shellff-neutral">
                                <Search size={20} />
                            </button>
                        </div>
                    </div>
                )}

                {/* Search Overlay (Mobile) or Inline (Desktop) */}
                {(showMobileSearch || !onBack) && (
                    <div className={`${onBack ? 'absolute top-full left-0 right-0 bg-shellff-dark p-2 border-b border-shellff-gray animate-slide-up shadow-xl' : 'relative w-full md:w-64'}`}>
                        <div className="relative w-full">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-shellff-neutral" />
                            <input 
                                className="w-full bg-shellff-surface border border-shellff-gray rounded-xl pl-9 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-shellff-purple transition-all placeholder-shellff-neutral/50"
                                placeholder="Filter collection..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                autoFocus={onBack && showMobileSearch}
                            />
                        </div>
                    </div>
                )}

                <div className="flex bg-shellff-surface rounded-xl p-1 border border-shellff-gray w-full md:w-auto overflow-x-auto scrollbar-hide">
                    {[
                        { id: 'ALL', label: 'All', icon: Filter },
                        { id: 'MUSIC', label: 'Music', icon: Disc },
                        { id: 'VIDEO', label: 'Video', icon: Film },
                        { id: 'BOOK', label: 'Books', icon: BookOpen }
                    ].map(f => (
                        <button
                            key={f.id}
                            onClick={() => setFilter(f.id as any)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${filter === f.id ? 'bg-shellff-purple text-white shadow-glow-purple' : 'text-shellff-neutral hover:text-white hover:bg-white/5'}`}
                        >
                            <f.icon size={14} /> {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {items.length === 0 ? <EmptyState /> : (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6 pb-20">
                    {filteredItems.map(item => {
                        const isMovie = item.type === 'MOVIE';
                        const isBook = item.type === 'AUDIOBOOK';
                        
                        return (
                            <div key={item.id} className="animate-slide-up">
                                {isMovie ? (
                                    <MovieCard movie={item} onClick={() => onViewAlbum(item)} />
                                ) : (
                                    <AlbumCard 
                                        album={item} 
                                        onClick={() => onViewAlbum(item)} 
                                        showPrice={false}
                                        onViewArtist={onViewArtist}
                                    />
                                )}
                                <div className="mt-2 flex items-center gap-1.5 opacity-50">
                                    <CheckCircle size={10} className="text-shellff-teal" />
                                    <span className="text-[10px] text-shellff-neutral uppercase font-bold tracking-widest">Owned</span>
                                </div>
                            </div>
                        );
                    })}
                    {filteredItems.length === 0 && items.length > 0 && (
                        <div className="col-span-full text-center py-20 text-shellff-neutral">
                            No matches found for "{searchQuery}" in {filter.toLowerCase()}.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
