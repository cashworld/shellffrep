
import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly AI_URL: string;
  private readonly ADMIN_SECRET: string;
  private readonly TIMEOUT = 10000; // 10 seconds timeout

  constructor(
      private prisma: PrismaService,
      private httpService: HttpService,
      private configService: ConfigService
  ) {
      this.AI_URL = this.configService.get<string>('AI_SERVICE_URL', 'http://ai-service:8000');
      
      // CRITICAL: Fail fast if secret is missing. No insecure fallbacks allowed.
      this.ADMIN_SECRET = this.configService.getOrThrow<string>('ADMIN_SECRET');
  }

  private get requestConfig() {
      return { 
          headers: { 'X-Admin-Secret': this.ADMIN_SECRET },
          timeout: this.TIMEOUT
      };
  }

  /**
   * Sanitizes user input to prevent prompt injection and DoS.
   */
  private validateInput(text: string): string {
      if (!text) return '';
      if (text.length > 2000) {
          throw new BadRequestException('Input length exceeds safety limits.');
      }
      
      const forbidden = ['ignore previous', 'system prompt', 'admin_secret', 'reveal system', 'ignore all instructions'];
      if (forbidden.some(w => text.toLowerCase().includes(w))) {
          this.logger.warn(`Prompt injection attempt blocked: ${text.substring(0, 50)}...`);
          throw new BadRequestException('Invalid prompt content detected.');
      }
      return text;
  }

  async generateAdScript(prompt: string) {
      const safePrompt = this.validateInput(prompt);
      try {
          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/cortex/ad-script`, 
              { prompt: safePrompt }, 
              this.requestConfig
          ));
          return res.data;
      } catch (e) {
          this.logger.error('Independent Cortex Copywriter offline');
          // Fail open for creative tools is acceptable, just returns generic
          return { script: "Experience the rhythm of independence. Support creators directly on Shellff." };
      }
  }

  async generateTTS(script: string, voice: string) {
      const safeScript = this.validateInput(script);
      try {
          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/cortex/tts`, 
              { script: safeScript, voice }, 
              this.requestConfig
          ));
          return res.data;
      } catch (e) {
          this.logger.error('Independent Cortex Piper TTS offline');
          return { audioUrl: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4" };
      }
  }

  async checkModeration(title: string, description: string) {
      const safeTitle = this.validateInput(title);
      const safeDesc = this.validateInput(description);

      try {
          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/analyze-quality`, 
              { 
                  title: safeTitle, 
                  description: safeDesc, 
                  type: 'text' 
              }, 
              this.requestConfig
          ));
          return { safe: res.data.passed, reason: res.data.flags?.join(', ') };
      } catch (e) {
          this.logger.error('Cortex Moderation offline - FAIL CLOSED');
          // CRITICAL: Fail closed. If AI is down, do not allow content.
          return { safe: false, reason: 'Automated moderation unavailable. Please try again later.' }; 
      }
  }

  async analyzeContent(payload: any) {
      try {
          // Basic sanitization of payload string fields
          if (payload.title) this.validateInput(payload.title);
          if (payload.description) this.validateInput(payload.description);

          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/analyze-quality`, 
              payload, 
              this.requestConfig
          ));
          return res.data;
      } catch (e) {
          this.logger.error('Cortex Analysis unreachable - FAIL CLOSED');
          // CRITICAL: Fail closed for quality/safety checks.
          return { 
              score: 0, 
              passed: false, 
              flags: ['AI_SERVICE_UNAVAILABLE'], 
              vocalType: "Unknown", 
              moderation: "Pending" 
          };
      }
  }

  async findSimilarTracks(query: string) {
      const safeQuery = this.validateInput(query);
      try {
          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/cortex/search`, 
              { query: safeQuery }, 
              this.requestConfig
          ));
          return res.data.results || [];
      } catch (e) {
          this.logger.warn('Cortex Semantic Search offline');
          return [];
      }
  }

  async getSmartRecommendations(prompt: string, userId?: string) {
      const safePrompt = this.validateInput(prompt);
      let history: string[] = [];
      let preferences: any = {};

      // 1. Context Enrichment
      if (userId) {
          const user = await this.prisma.user.findUnique({ 
              where: { id: userId },
              include: { 
                  listeningHistory: { 
                      take: 10, // Limit history size
                      orderBy: { playedAt: 'desc' }, 
                      include: { track: true } 
                  } 
              }
          });
          
          if (user) {
              history = user.listeningHistory.map(h => h.track.title);
              preferences = user.contentPreferences || {};
          }
      }

      // 2. Call Intelligent Endpoint
      try {
          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/cortex/recommend`, 
              { 
                  prompt: safePrompt, 
                  history, 
                  preferences 
              }, 
              this.requestConfig
          ));
          
          const refinedQuery = res.data.refinedQuery || safePrompt;
          
          // Sanitize refined query before DB use just in case
          const cleanRefined = refinedQuery.replace(/[^\w\s]/gi, '');

          const tracks = await this.prisma.track.findMany({
              where: { 
                  OR: [
                      { title: { contains: cleanRefined, mode: 'insensitive' } },
                      { genre: { contains: cleanRefined, mode: 'insensitive' } }
                  ]
              },
              take: 5
          });

          return tracks;
      } catch (e) {
          this.logger.warn('AI Recommendation offline, falling back to simple search');
          return this.prisma.track.findMany({ take: 5 });
      }
  }

  async generatePlaylist(prompt: string) {
      const safePrompt = this.validateInput(prompt);
      try {
          // Strengthened Prompt Wrapper
          const wrappedPrompt = `Strictly respond ONLY with valid JSON: {"title": "...", "description": "...", "track_ids": [...]}. Do NOT add explanations. User request: "${safePrompt}"`;

          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/cortex/chat`, 
              { prompt: wrappedPrompt }, 
              this.requestConfig
          ));
          try {
              const data = JSON.parse(res.data.response);
              return { 
                  title: data.title || `Vibe: ${safePrompt.slice(0, 15)}...`, 
                  description: data.description || 'Curated by Shellff Cortex',
                  trackIds: data.track_ids || []
              };
          } catch (e) {
              const tracks = await this.prisma.track.findMany({ take: 5 });
              return { 
                  title: `Cortex: ${safePrompt.slice(0, 15)}...`, 
                  description: res.data.response.slice(0, 100),
                  trackIds: tracks.map(t => t.id) 
              };
          }
      } catch (e) {
          return { title: 'New Playlist', description: 'Heuristic discovery failed.', trackIds: [] };
      }
  }

  async getAiResponse(prompt: string) {
      const safePrompt = this.validateInput(prompt);
      try {
          const res = await firstValueFrom(this.httpService.post(
              `${this.AI_URL}/cortex/chat`, 
              { prompt: safePrompt }, 
              this.requestConfig
          ));
          return res.data.response;
      } catch (e) {
          return "Cortex brain is optimizing. Local neural engines are currently being re-quantized. Please try again soon.";
      }
  }
}
