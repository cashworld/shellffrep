
import { Track } from '../types';

const DB_NAME = 'ShellffLocalContent';
const DB_VERSION = 1;
const STORE_NAME = 'imported_files';

export interface ImportedFile {
    id: string;
    name: string;
    file: Blob; // The file blob
    folder?: string;
    type: 'audio' | 'video';
    size: number;
    duration: number; // Added duration
    addedAt: number;
}

// --- IndexedDB Wrapper ---
const openDB = (): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
        if (typeof window === 'undefined' || !window.indexedDB) {
            reject("IndexedDB not supported");
            return;
        }
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('folder', 'folder', { unique: false });
                store.createIndex('type', 'type', { unique: false });
            }
        };
    });
};

// Helper to get duration with robust handling for Infinity/NaN
const getDuration = (file: File): Promise<number> => {
    return new Promise((resolve) => {
        if (!file) {
            resolve(0);
            return;
        }
        
        try {
            const url = URL.createObjectURL(file);
            const element = document.createElement(file.type.startsWith('video/') ? 'video' : 'audio');
            
            element.preload = 'metadata';
            element.muted = true;
            
            const cleanup = () => {
                try {
                    URL.revokeObjectURL(url);
                    element.remove();
                } catch(e) {}
            };

            const timeout = setTimeout(() => {
                cleanup();
                resolve(0); // Fail safe
            }, 3000);

            element.onloadedmetadata = () => {
                let duration = element.duration;
                
                // Fix for browsers reporting Infinity for some blobs (e.g. VBR MP3)
                if (duration === Infinity) {
                    element.currentTime = 1e101; // Fake seek to end
                    element.ontimeupdate = () => {
                        element.ontimeupdate = null;
                        duration = element.duration;
                        clearTimeout(timeout);
                        cleanup();
                        resolve(isFinite(duration) ? duration : 0);
                    }
                    return; 
                }

                clearTimeout(timeout);
                cleanup();
                resolve(isFinite(duration) ? duration : 0);
            };

            element.onerror = () => {
                clearTimeout(timeout);
                cleanup();
                resolve(0);
            };

            element.src = url;
        } catch (e) {
            console.warn("Duration extraction failed", e);
            resolve(0);
        }
    });
};

// Helper to guess type if browser mime is missing (common on Windows)
const getType = (file: File): 'audio' | 'video' | null => {
    if (!file) return null;
    if (file.type && file.type.startsWith('audio/')) return 'audio';
    if (file.type && file.type.startsWith('video/')) return 'video';
    
    // Extension Fallback
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'wma'].includes(ext || '')) return 'audio';
    if (['mp4', 'mkv', 'webm', 'mov', 'avi', 'm4v'].includes(ext || '')) return 'video';
    
    return null;
};

export const localContentService = {
    // Import files from input
    importFiles: async (fileList: FileList): Promise<number> => {
        if (!fileList || fileList.length === 0) return 0;
        
        // 1. Prepare data (Async operations MUST be done before opening transaction)
        const recordsToSave: ImportedFile[] = [];

        try {
            for (let i = 0; i < fileList.length; i++) {
                const file = fileList[i];
                const type = getType(file);
                
                if (type) {
                    // Get Duration (Async)
                    const duration = await getDuration(file);
                    
                    const folderPath = (file as any).webkitRelativePath || '';
                    // Extract folder name from path (e.g. "MyAlbum/song.mp3" -> "MyAlbum")
                    const folderName = folderPath.split('/')[0] || 'Unknown Album';
                    
                    recordsToSave.push({
                        id: `local-${Date.now()}-${i}`,
                        name: file.name.replace(/\.[^/.]+$/, ""), // remove extension
                        file: file,
                        folder: folderName,
                        type,
                        size: file.size,
                        duration: duration,
                        addedAt: Date.now()
                    });
                }
            }
        } catch (e) {
            console.error("Pre-processing failed", e);
            return 0;
        }

        if (recordsToSave.length === 0) return 0;

        // 2. Open Transaction and Write (Synchronous from IDB perspective)
        try {
            const db = await openDB();
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            
            recordsToSave.forEach(record => {
                store.put(record);
            });
            
            return new Promise((resolve) => {
                tx.oncomplete = () => resolve(recordsToSave.length);
                tx.onerror = () => resolve(recordsToSave.length); // Resolve even on error to unblock UI
            });
        } catch (e) {
            console.error("Import failed", e);
            return 0;
        }
    },

    getAllTracks: async (): Promise<Track[]> => {
        try {
            const db = await openDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const store = tx.objectStore(STORE_NAME);
                const request = store.getAll();
                
                request.onsuccess = () => {
                    const files: ImportedFile[] = request.result;
                    const tracks: Track[] = files.map(f => ({
                        id: f.id,
                        title: f.name,
                        artist: 'Local Device',
                        artistName: 'Local Device',
                        albumArt: '', 
                        duration: f.duration || 0, 
                        source: 'local_device',
                        localFile: f.file,
                        genre: 'Imported',
                        albumId: f.folder // Hijack albumId for folder grouping
                    }));
                    resolve(tracks);
                };
                request.onerror = () => reject(request.error);
            });
        } catch (e) {
            return [];
        }
    },

    // Lazy load the blob URL for playback
    getBlobUrl: async (trackId: string): Promise<string | null> => {
        try {
            const db = await openDB();
            return new Promise((resolve) => {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const store = tx.objectStore(STORE_NAME);
                const request = store.get(trackId);
                
                request.onsuccess = () => {
                    const record: ImportedFile = request.result;
                    if (record && record.file) {
                        resolve(URL.createObjectURL(record.file));
                    } else {
                        resolve(null);
                    }
                };
                request.onerror = () => resolve(null);
            });
        } catch (e) {
            return null;
        }
    },

    deleteTrack: async (trackId: string): Promise<void> => {
        const db = await openDB();
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(trackId);
        return new Promise((resolve) => {
            tx.oncomplete = () => resolve();
        });
    },

    clearAll: async (): Promise<void> => {
        const db = await openDB();
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        return new Promise((resolve) => {
            tx.oncomplete = () => resolve();
        });
    }
};
