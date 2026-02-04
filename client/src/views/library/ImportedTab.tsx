
import React, { useRef } from 'react';
import { HardDrive, FolderOpen } from 'lucide-react';
import { Button } from '../../components/Button';
import { Track } from '../../types';
import { localContentService } from '../../services/localContentService';
import { TrackRow } from './TrackRow';

interface ImportedTabProps {
    tracks: Track[];
    onRefresh: () => void;
    searchQuery: string;
    onPlay: (track: Track, queue: Track[]) => void;
    likedTrackIds: string[];
    onToggleLike: (track: Track) => void;
    onAddToPlaylist: (track: Track) => void;
    isPlaying: boolean;
    currentTrackId?: string;
    isImporting: boolean;
    setIsImporting: (val: boolean) => void;
}

export const ImportedTab: React.FC<ImportedTabProps> = ({ 
    tracks, onRefresh, searchQuery, onPlay, likedTrackIds, onToggleLike, onAddToPlaylist, isPlaying, currentTrackId, isImporting, setIsImporting
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setIsImporting(true);
            try {
                const count = await localContentService.importFiles(e.target.files);
                await onRefresh();
                alert(`Successfully imported ${count} files.`);
            } catch (err) {
                alert("Failed to import files.");
            } finally {
                setIsImporting(false);
                if (fileInputRef.current) fileInputRef.current.value = '';
            }
        }
    };

    const handleClearLocal = async () => {
        if(confirm("Remove all imported files from Shellff? This does not delete files from your device.")) {
            await localContentService.clearAll();
            onRefresh();
        }
    };

    const getGroupedTracks = () => {
        const groups: Record<string, Track[]> = {};
        const ungrouped: Track[] = [];

        tracks.forEach(t => {
            const folder = t.albumId; 
            if (folder && folder !== 'Unknown Album') {
                if (!groups[folder]) groups[folder] = [];
                groups[folder].push(t);
            } else {
                ungrouped.push(t);
            }
        });
        return { groups, ungrouped };
    };

    if (tracks.length === 0) {
        return (
            <div className="animate-fade-in flex-1 w-full lg:flex lg:flex-col lg:items-center lg:justify-center lg:h-full lg:overflow-hidden">
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleImport} webkitdirectory="" directory="" multiple />
                <div 
                    className="w-full py-20 lg:py-6 text-center flex flex-col items-center justify-center border border-dashed border-shellff-gray rounded-xl bg-shellff-surface/50 lg:border-none lg:bg-transparent lg:rounded-none cursor-pointer lg:cursor-default" 
                    onClick={() => { if(window.innerWidth < 1024) fileInputRef.current?.click() }}
                >
                    <HardDrive size={48} className="mb-4 text-shellff-neutral opacity-20" />
                    <p className="text-lg lg:text-base text-white lg:text-shellff-neutral font-medium lg:font-normal leading-relaxed">Your device library is empty.</p>
                    <p className="text-sm text-shellff-neutral mt-1 lg:hidden">Click to scan a folder on your device.</p>
                    
                    {/* Desktop Button */}
                    <div className="hidden lg:block mt-4">
                         <Button variant="secondary" onClick={() => fileInputRef.current?.click()} isLoading={isImporting}>Scan Folders</Button>
                    </div>
                     {/* Mobile Indicator (hidden on desktop) */}
                     <Button variant="ghost" className="mt-4 text-shellff-teal pointer-events-none lg:hidden" isLoading={isImporting}>Scan Folders</Button>
                </div>
            </div>
        );
    }

    const { groups, ungrouped } = getGroupedTracks();

    return (
        <div className={`animate-fade-in space-y-8 h-full ${tracks.length === 0 ? 'lg:flex lg:flex-col lg:items-center lg:justify-center lg:overflow-hidden' : 'lg:overflow-y-auto custom-scrollbar pr-2'}`}>
            <input type="file" ref={fileInputRef} className="hidden" onChange={handleImport} webkitdirectory="" directory="" multiple />
            
            <div className="flex justify-between items-center bg-shellff-dark p-4 rounded-xl border border-shellff-gray">
                <p className="text-sm text-shellff-neutral">{tracks.length} files available offline.</p>
                <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()} isLoading={isImporting}>Import More</Button>
                    <Button size="sm" variant="danger" onClick={handleClearLocal}>Clear All</Button>
                </div>
            </div>

            <div className="space-y-8">
                {Object.entries(groups).map(([folder, folderTracks]) => {
                    const visibleTracks = folderTracks.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()));
                    if (visibleTracks.length === 0) return null;

                    return (
                        <div key={folder} className="space-y-2">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2"><FolderOpen size={20} className="text-shellff-purple"/> {folder}</h3>
                            <div className="bg-shellff-surface/30 rounded-xl overflow-hidden border border-shellff-gray/50">
                                {visibleTracks.map((track, idx) => (
                                    <TrackRow 
                                        key={track.id} 
                                        track={track} 
                                        idx={idx} 
                                        onPlay={() => onPlay(track, visibleTracks)} 
                                        isLiked={likedTrackIds.includes(track.id)}
                                        onToggleLike={() => onToggleLike(track)}
                                        onAddToPlaylist={() => onAddToPlaylist(track)} 
                                        isPlaying={isPlaying && currentTrackId === track.id}
                                        isCurrent={currentTrackId === track.id}
                                    />
                                ))}
                            </div>
                        </div>
                    );
                })}

                {ungrouped.length > 0 && (
                    <div className="space-y-2">
                        <h3 className="text-lg font-bold text-white">Ungrouped Files</h3>
                        <div className="bg-shellff-surface/30 rounded-xl overflow-hidden border border-shellff-gray/50">
                            {ungrouped.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase())).map((track, idx) => (
                                <TrackRow 
                                    key={track.id} 
                                    track={track} 
                                    idx={idx} 
                                    onPlay={() => onPlay(track, ungrouped)} 
                                    isLiked={likedTrackIds.includes(track.id)}
                                    onToggleLike={() => onToggleLike(track)}
                                    onAddToPlaylist={() => onAddToPlaylist(track)} 
                                    isPlaying={isPlaying && currentTrackId === track.id}
                                    isCurrent={currentTrackId === track.id}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
