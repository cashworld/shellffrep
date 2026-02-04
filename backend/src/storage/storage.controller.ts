import { Controller, Post, Get, Query, UseInterceptors, UploadedFile, ParseFilePipeBuilder, HttpStatus, UseGuards, BadRequestException, Body } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { StorageService, MulterFile } from './storage.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiConsumes, ApiBody, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { promises as fs } from 'fs';
import * as path from 'path';
import * as FileType from 'file-type';
import { Buffer } from 'buffer';
import { Throttle } from '@nestjs/throttler';
import * as crypto from 'crypto';

@ApiTags('Storage')
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  private async validateFileSignature(buffer: Buffer, originalName: string): Promise<FileType.FileTypeResult | undefined> {
    const type = await FileType.fromBuffer(buffer);
    
    const allowedMimes = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'audio/mpeg', 'audio/wav', 'audio/flac', 'audio/x-m4a', 'audio/mp4', 'audio/ogg',
        'video/mp4', 'video/webm', 'video/quicktime'
    ];

    if (!type || !allowedMimes.includes(type.mime)) {
        const ext = path.extname(originalName).toLowerCase();
        if (ext === '.json' || ext === '.csv') {
             return undefined; 
        }
        throw new BadRequestException(`Invalid file signature. Detected: ${type?.mime || 'Unknown'}, File: ${originalName}`);
    }
    return type;
  }

  private sanitizeFileName(fileName: string): string {
    const baseName = path.basename(fileName);
    const sanitized = baseName
      .replace(/\.\./g, '')
      .replace(/[<>:"|?*\x00-\x1f]/g, '')
      .replace(/^\.+/, '')
      .trim();
    
    if (!sanitized || sanitized.length === 0) {
      return `file_${crypto.randomUUID().substring(0, 8)}`;
    }
    return sanitized.substring(0, 255);
  }

  @Post('upload')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Upload a file to S3' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({ fileType: /(jpg|jpeg|png|gif|webp|mp3|wav|flac|m4a|mp4|webm|mov)$/i })
        .addMaxSizeValidator({ maxSize: 50 * 1024 * 1024 })
        .build({ errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY }),
    ) file: MulterFile,
  ) {
    if (!file) throw new BadRequestException('File is required');
    await this.validateFileSignature(file.buffer, file.originalname);
    const url = await this.storageService.saveFile(file);
    return { url };
  }

  @Post('upload/chunk')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 100, ttl: 60000 } })
  @ApiOperation({ summary: 'Upload a file chunk' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('chunk'))
  async uploadChunk(
      @UploadedFile(
        new ParseFilePipeBuilder()
            .addMaxSizeValidator({ maxSize: 10 * 1024 * 1024 })
            .build({ errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY }),
      ) chunk: MulterFile,
      @Body() body: { uploadId: string; fileName: string; chunkIndex: number; totalChunks: number; type: string }
  ) {
      if (!chunk) throw new BadRequestException('Chunk is required');
      
      const chunkIndex = Number(body.chunkIndex);
      const totalChunks = Number(body.totalChunks);

      if (isNaN(chunkIndex) || isNaN(totalChunks)) throw new BadRequestException('Invalid chunk parameters');
      if (totalChunks > 10000) throw new BadRequestException('Too many chunks');
      if (chunkIndex >= totalChunks || chunkIndex < 0) throw new BadRequestException('Chunk index out of bounds');
      
      const safeFileName = this.sanitizeFileName(body.fileName);
      const safeUploadId = body.uploadId.replace(/[^a-zA-Z0-9-]/g, '');
      
      if (!/^[a-zA-Z0-9-]{8,64}$/.test(safeUploadId)) {
        throw new BadRequestException('Invalid upload ID format');
      }
      
      const uploadsRoot = path.resolve((process as any).cwd(), 'uploads');
      const tempDir = path.join(uploadsRoot, 'temp');
      
      try {
          await fs.mkdir(tempDir, { recursive: true });
      } catch (error) {
          throw new BadRequestException('Failed to create temporary directory');
      }

      const tempFilePath = path.join(tempDir, `${safeUploadId}_${safeFileName}`);
      const normalizedPath = path.normalize(tempFilePath);
      
      if (!normalizedPath.startsWith(tempDir)) {
        throw new BadRequestException('Invalid file path detected');
      }

      await fs.appendFile(tempFilePath, chunk.buffer);

      if (chunkIndex + 1 === totalChunks) {
          let fileBuffer: Buffer;
          try {
             fileBuffer = await fs.readFile(tempFilePath);
          } catch (e) {
             throw new BadRequestException('Failed to assemble file');
          }
          
          try {
             const typeInfo = await this.validateFileSignature(fileBuffer, safeFileName);
             const completedFile: MulterFile = {
                 fieldname: 'file',
                 originalname: safeFileName,
                 encoding: '7bit',
                 mimetype: typeInfo?.mime || 'application/octet-stream',
                 size: fileBuffer.length,
                 buffer: fileBuffer
             };

             const url = await this.storageService.saveFile(completedFile);
             await fs.unlink(tempFilePath);
             return { url, completed: true };

          } catch (e) {
             try { await fs.unlink(tempFilePath); } catch {}
             throw e;
          }
      }

      return { status: 'chunk_received', index: chunkIndex };
  }

  @Get('signed-url')
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Generate a presigned URL for private content' })
  @ApiQuery({ name: 'key', required: true, description: 'S3 Object Key' })
  async getSignedUrl(@Query('key') key: string) {
    if (!key) throw new BadRequestException('Key is required');
    if (key.includes('..') || key.includes('\0')) throw new BadRequestException('Invalid key format');
    const url = await this.storageService.getPresignedUrl(key);
    return { url };
  }
}