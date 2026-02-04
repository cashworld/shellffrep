
import React, { useRef } from 'react';
import { HardDrive, FolderOpen, Upload, Trash2, Smartphone } from 'lucide-react';
import { Button } from '../../components/Button';
import { Track, Artist } from '../../types';
import { localContentService } from '../../services/localContentService';
import { TrackRow } from './TrackRow';
import { Input } from '../../components/Input';

interface ImportedViewProps {
    tracks: Track[];
    onRefresh: () => void;
    onPlay: (track: Track, queue: Track[]) => void;
    likedTrackIds: string[];
    onToggleLike: (track: Track) => void;
    onAddToPlaylist: (track: Track) => void;
    isPlaying: boolean;
    currentTrackId?: string;
    onViewArtist?: (artist: Artist) => void;
}

export const ImportedView: React.FC<ImportedViewProps> = ({ 
    tracks, onRefresh, onPlay, likedTrackIds, onToggleLike, onAddToPlaylist, isPlaying, currentTrackId, onViewArtist
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [searchQuery, setSearchQuery] = React.useState('');
    const [isImporting, setIsImporting] = React.useState(false);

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
            <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in border-2 border-dashed border-shellff-gray rounded-3xl bg-shellff-surface/20">
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleImport} webkitdirectory="" directory="" multiple />
                <div className="bg-shellff-teal/10 p-5 rounded-full mb-4">
                    <HardDrive size={48} className="text-shellff-teal" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Local File Shelf</h3>
                <p className="text-shellff-neutral mb-6 max-w-sm">
                    Play files stored on this device without uploading them to the cloud. Perfect for unreleased demos or offline archives.
                </p>
                <div className="flex flex-col md:flex-row gap-3 w-full max-w-xs">
                     <Button className="w-full" onClick={() => fileInputRef.current?.click()} isLoading={isImporting}>
                         <Upload size={18} className="mr-2"/> Scan Folders
                     </Button>
                </div>
                <p className="text-[10px] text-shellff-neutral mt-4 flex items-center gap-1">
                    <Smartphone size={12}/> Files remain on your device
                </p>
            </div>
        );
    }

    const { groups, ungrouped } = getGroupedTracks();

    return (
        <div className="space-y-6 animate-fade-in pb-20">
            <input type="file" ref={fileInputRef} className="hidden" onChange={handleImport} webkitdirectory="" directory="" multiple />
            
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-shellff-dark p-4 rounded-2xl border border-shellff-gray sticky top-0 z-20 backdrop-blur-xl">
                <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-2"><HardDrive size={20} className="text-shellff-teal"/> On This Device</h3>
                    <p className="text-xs text-shellff-neutral">{tracks.length} files indexed</p>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <div className="flex-1 md:w-64">
                         <Input 
                            placeholder="Filter local files..." 
                            value={searchQuery} 
                            onChange={e => setSearchQuery(e.target.value)} 
                            className="h-10 text-sm"
                        />
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()} isLoading={isImporting} className="h-10 w-10 p-0 flex items-center justify-center">
                        <Upload size={16} />
                    </Button>
                    <Button size="sm" variant="danger" onClick={handleClearLocal} className="h-10 w-10 p-0 flex items-center justify-center">
                        <Trash2 size={16} />
                    </Button>
                </div>
            </div>

            <div className="space-y-8">
                {Object.entries(groups).map(([folder, folderTracks]) => {
                    const visibleTracks = folderTracks.filter(t => t.title.toLowerCase().includes(searchQuery.toLowerCase()));
                    if (visibleTracks.length === 0) return null;

                    return (
                        <div key={folder} className="space-y-2">
                            <h3 className="text-sm font-bold text-shellff-neutral uppercase tracking-widest flex items-center gap-2 px-2">
                                <FolderOpen size={14}/> {folder}
                            </h3>
                            <div className="bg-shellff-surface/30 rounded-2xl overflow-hidden border border-shellff-gray/50">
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
                                        onViewArtist={onViewArtist}
                                    />
                                ))}
                            </div>
                        </div>
                    );
                })}

                {ungrouped.length > 0 && (
                    <div className="space-y-2">
                        <h3 className="text-sm font-bold text-shellff-neutral uppercase tracking-widest px-2">Ungrouped</h3>
                        <div className="bg-shellff-surface/30 rounded-2xl overflow-hidden border border-shellff-gray/50">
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
                                    onViewArtist={onViewArtist}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
