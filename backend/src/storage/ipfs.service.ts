
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import FormData from 'form-data';
import { Buffer } from 'buffer';

@Injectable()
export class IpfsService {
  private readonly logger = new Logger(IpfsService.name);
  private pinataJwt: string;

  constructor(private configService: ConfigService) {
    this.pinataJwt = this.configService.get<string>('PINATA_JWT');
  }

  async uploadFile(fileBuffer: Buffer, fileName: string): Promise<string | null> {
    if (!this.pinataJwt) {
        this.logger.warn('PINATA_JWT not set. IPFS upload skipped.');
        return null;
    }

    const formData = new FormData();
    formData.append('file', fileBuffer, { filename: fileName });

    try {
      const res = await axios.post('https://api.pinata.cloud/pinning/pinFileToIPFS', formData, {
        maxBodyLength: Infinity,
        headers: {
          'Authorization': `Bearer ${this.pinataJwt}`,
          ...formData.getHeaders()
        }
      });
      this.logger.log(`File pinned to IPFS: ${res.data.IpfsHash}`);
      return res.data.IpfsHash;
    } catch (e) {
      this.logger.error('IPFS Upload failed', e.response?.data || e.message);
      return null;
    }
  }
}
