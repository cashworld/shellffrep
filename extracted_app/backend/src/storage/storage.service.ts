
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';
import * as path from 'path';
import { Buffer } from 'buffer';
import * as crypto from 'crypto';

export interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
  destination?: string;
  filename?: string;
  path?: string;
}

@Injectable()
export class StorageService implements OnModuleInit {
  private s3Client: S3Client;
  private bucket: string;
  private readonly logger = new Logger(StorageService.name);

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const region = this.configService.get<string>('AWS_REGION');
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY');
    this.bucket = this.configService.get<string>('AWS_S3_BUCKET');

    if (region && this.bucket) {
      const config: any = { region };
      // Use IAM roles if keys are not provided
      if (accessKeyId && secretAccessKey) {
        config.credentials = { accessKeyId, secretAccessKey };
      }
      this.s3Client = new S3Client(config);
      this.logger.log(`S3 Storage initialized for bucket: ${this.bucket}`);
    } else {
      this.logger.warn('AWS S3 Credentials/Config missing. StorageService uploads will fail.');
    }
  }

  /**
   * Generates a Presigned URL for direct client-to-S3 upload.
   * Reduces server load for large files.
   */
  async generatePresignedUploadUrl(fileName: string, contentType: string, userId: string, expiresIn = 900): Promise<{ url: string; key: string }> {
    if (!this.s3Client) throw new Error('S3 Client not initialized');

    const fileExt = path.extname(fileName);
    const randomName = crypto.randomUUID();
    // Key Structure: uploads/{userId}/direct/{timestamp}-{uuid}.ext
    const key = `uploads/${userId}/direct/${Date.now()}-${randomName}${fileExt}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      ServerSideEncryption: 'AES256', // Enforce Encryption
      Metadata: {
        originalName: fileName,
        uploadedBy: userId,
      },
      // ACL: 'private', // Optional: Depends on bucket ownership settings
    });

    const url = await getSignedUrl(this.s3Client, command, { expiresIn });
    this.logger.log(`Generated presigned PUT URL for user ${userId}, key: ${key}`);

    return { url, key };
  }

  /**
   * Server-side upload (Legacy support or for small files/processing).
   * Now enforces encryption and better pathing.
   */
  async saveFile(file: MulterFile, folder?: string, userId?: string): Promise<string> {
    if (!this.s3Client) {
      throw new Error('S3 Client not initialized');
    }

    const fileExt = path.extname(file.originalname);
    const randomName = crypto.randomUUID();
    let key: string;

    if (userId) {
      const subFolder = folder ? `${folder}/` : '';
      key = `uploads/${userId}/${subFolder}${randomName}${fileExt}`;
    } else if (folder) {
      key = `${folder}/${randomName}${fileExt}`;
    } else {
      const isImage = file.mimetype.startsWith('image/');
      const autoFolder = isImage ? 'images' : 'audio';
      key = `${autoFolder}/${randomName}${fileExt}`;
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ServerSideEncryption: 'AES256',
      Metadata: {
        originalName: file.originalname,
        uploadedBy: userId || 'system',
      },
    });

    await this.s3Client.send(command);

    // Return public URL for images if feasible, else key
    if (file.mimetype.startsWith('image/')) {
      const region = await this.s3Client.config.region();
      return `https://${this.bucket}.s3.${region}.amazonaws.com/${key}`;
    } else {
      return key;
    }
  }

  async getFile(key: string): Promise<Buffer> {
    if (!this.s3Client) throw new Error('S3 Client not initialized');
    
    let objectKey = key;
    if (key.startsWith('http')) {
        try {
            const urlObj = new URL(key);
            objectKey = urlObj.pathname.substring(1); 
        } catch (e) {
            const parts = key.split('.com/');
            if (parts.length > 1) objectKey = parts[1];
        }
    }

    const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
    });

    const response = await this.s3Client.send(command);
    const stream = response.Body as Readable;
    
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        stream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
        stream.on('error', (err) => reject(err));
        stream.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  async getPresignedUrl(key: string, expiresIn = 3600): Promise<string> {
    if (!this.s3Client) {
      throw new Error('S3 Client not initialized');
    }

    let objectKey = key;
    if (key.startsWith('http')) {
       try {
            const urlObj = new URL(key);
            objectKey = urlObj.pathname.substring(1);
        } catch {
            const parts = key.split('.com/');
            if (parts.length > 1) objectKey = parts[1];
        }
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ResponseCacheControl: 'private, max-age=31536000', // Cache heavily
      ResponseContentDisposition: 'attachment', // Force download/secure handling
    });

    return getSignedUrl(this.s3Client, command, { expiresIn });
  }
}
