
import { Injectable, Logger } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';
import * as ffmpeg from 'fluent-ffmpeg';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export interface ProcessedMedia {
  optimizedKey: string;
  duration: number;
  waveformUrl: string;
  format: string;
  bitrate: number;
  isHls: boolean;
}

@Injectable()
export class ProcessingService {
  private readonly logger = new Logger(ProcessingService.name);

  constructor(private storageService: StorageService) {}

  async processAudio(key: string): Promise<ProcessedMedia> {
    this.logger.log(`Starting media processing for key: ${key}`);
    const tempId = Date.now().toString();
    const inputPath = path.join(os.tmpdir(), `${tempId}_input`);
    
    // HLS Output Paths
    const outputDir = path.join(os.tmpdir(), `${tempId}_hls`);
    const outputPlaylist = path.join(outputDir, 'index.m3u8');
    
    const waveformPath = path.join(os.tmpdir(), `${tempId}_waveform.png`);

    try {
      if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

      // 1. Download File
      const fileBuffer = await this.storageService.getFile(key);
      fs.writeFileSync(inputPath, fileBuffer);

      // 2. Extract Metadata
      const metadata = await this.getMetadata(inputPath);
      
      // 3. Transcode to HLS (Segmented)
      // This creates index.m3u8 and multiple .ts segment files
      await this.transcodeHls(inputPath, outputPlaylist);

      // 4. Generate Waveform
      await this.generateWaveform(inputPath, waveformPath);

      // 5. Upload HLS Artifacts
      // We need to upload all files in the output directory
      const hlsFiles = fs.readdirSync(outputDir);
      let masterPlaylistKey = '';

      for (const file of hlsFiles) {
          const filePath = path.join(outputDir, file);
          const fileBuffer = fs.readFileSync(filePath);
          const s3Key = await this.storageService.saveFile({
              fieldname: 'file',
              originalname: file, // Keep original name for segment linking
              encoding: '7bit',
              mimetype: file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t',
              size: fileBuffer.length,
              buffer: fileBuffer
          }, `audio/${tempId}`); // Save in a subdirectory

          if (file === 'index.m3u8') {
              masterPlaylistKey = s3Key;
          }
      }

      // 6. Upload Waveform
      const waveformBuffer = fs.readFileSync(waveformPath);
      const waveformUrl = await this.storageService.saveFile({
        fieldname: 'file',
        originalname: 'waveform.png',
        encoding: '7bit',
        mimetype: 'image/png',
        size: waveformBuffer.length,
        buffer: waveformBuffer,
      });

      return {
        optimizedKey: masterPlaylistKey, // Points to .m3u8
        duration: metadata.duration,
        bitrate: 192,
        format: 'hls',
        waveformUrl: waveformUrl,
        isHls: true
      };

    } catch (error) {
      this.logger.error('Media processing failed', error);
      throw error;
    } finally {
      // Cleanup
      if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
      if (fs.existsSync(waveformPath)) fs.unlinkSync(waveformPath);
      if (fs.existsSync(outputDir)) {
          fs.rmSync(outputDir, { recursive: true, force: true });
      }
    }
  }

  private getMetadata(filePath: string): Promise<{ duration: number }> {
    return new Promise((resolve, reject) => {
      ffmpeg(filePath).ffprobe((err, metadata) => {
        if (err) return reject(err);
        resolve({
          duration: metadata.format.duration || 0,
        });
      });
    });
  }

  private transcodeHls(input: string, output: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(input)
        .audioBitrate(192)
        .outputOptions([
            '-hls_time 10', // 10 second segments
            '-hls_list_size 0', // Include all segments in playlist
            '-f hls'
        ])
        .on('end', () => resolve())
        .on('error', (err) => reject(err))
        .save(output);
    });
  }

  private generateWaveform(input: string, output: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ffmpeg(input)
        .complexFilter([
            'aformat=channel_layouts=mono',
            'showwavespic=s=1200x200:colors=#9B5DE5:split_channels=0'
        ])
        .frames(1)
        .on('end', () => resolve())
        .on('error', (err) => reject(err))
        .save(output);
    });
  }
}
