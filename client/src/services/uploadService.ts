import { apiClient, API_BASE_URL } from './api';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB Chunks

interface UploadProgressCallback {
    (progress: number, status: string): void;
}

export const uploadService = {
    uploadLargeFile: async (file: File, type: 'audio' | 'image' | 'video', onProgress?: UploadProgressCallback): Promise<string> => {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        const fileName = `${Date.now()}_${file.name.replace(/\s/g, '_')}`;
        // Use self.crypto for browser compatibility
        const uploadId = self.crypto.randomUUID();

        console.log(`[Upload] Starting ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB) in ${totalChunks} chunks.`);

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
            const start = chunkIndex * CHUNK_SIZE;
            const end = Math.min(start + CHUNK_SIZE, file.size);
            const chunk = file.slice(start, end);

            const formData = new FormData();
            formData.append('chunk', chunk);
            formData.append('uploadId', uploadId);
            formData.append('fileName', fileName);
            formData.append('chunkIndex', chunkIndex.toString());
            formData.append('totalChunks', totalChunks.toString());
            formData.append('type', type);

            try {
                const endpoint = '/storage/upload/chunk';
                await apiClient.post(endpoint, formData, {
                    headers: { 'Content-Type': undefined as any } 
                });

                const percent = Math.round(((chunkIndex + 1) / totalChunks) * 100);
                if (onProgress) {
                    const status = totalChunks > 1 
                        ? `Transferring segment ${chunkIndex + 1} of ${totalChunks}...`
                        : `Uploading ${file.name}...`;
                    onProgress(percent, status);
                }

            } catch (error) {
                console.error(`[Upload] Failed at chunk ${chunkIndex}`, error);
                throw new Error(`Upload failed at segment ${chunkIndex + 1}. Please check your connection.`);
            }
        }

        if (onProgress) onProgress(100, `Finalizing ${type} upload...`);

        return type === 'image' 
            ? `${API_BASE_URL.replace('/api/v1', '')}/uploads/images/${fileName}`
            : type === 'video'
                ? `video/${fileName}`
                : `audio/${fileName}`;
    }
};