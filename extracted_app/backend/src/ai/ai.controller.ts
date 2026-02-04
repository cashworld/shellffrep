
import { Controller, Post, Body, UseGuards, HttpException, HttpStatus, UsePipes, ValidationPipe } from '@nestjs/common';
import { AiService } from './ai.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ChatDto, ModerationDto, AnalyzeQualityDto } from './dto/ai.dto';

@ApiTags('AI')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  private sanitize(input: string): string {
    if (!input) return '';
    // Basic sanitization against prompt injection keywords to prevent jailbreaking the local LLM
    return input.replace(/ignore|system:|forget|admin_secret|reveal|execute/gi, '[REDACTED]');
  }

  @Post('chat')
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute
  @ApiOperation({ summary: 'Real-time guide chat with Shellff Cortex' })
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async chat(@Body() dto: ChatDto) {
      try {
        const safePrompt = this.sanitize(dto.prompt);
        const response = await this.aiService.getAiResponse(safePrompt);
        return { response };
      } catch (error) {
        throw new HttpException('AI Service unavailable', HttpStatus.SERVICE_UNAVAILABLE);
      }
  }

  @Post('moderation')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async checkModeration(@Body() dto: ModerationDto) {
    try {
        return await this.aiService.checkModeration(dto.title, dto.description);
    } catch (error) {
        throw new HttpException('Moderation check failed', HttpStatus.BAD_GATEWAY);
    }
  }

  @Post('analyze-quality')
  @Throttle({ default: { limit: 10, ttl: 3600000 } }) // 10 per hour (Heavy compute)
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async analyzeQuality(@Body() dto: AnalyzeQualityDto) {
    try {
        return await this.aiService.analyzeContent(dto);
    } catch (error) {
        throw new HttpException('Quality analysis failed', HttpStatus.BAD_GATEWAY);
    }
  }

  @Post('playlist')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async generatePlaylist(@Body() dto: ChatDto) { // Reusing ChatDto for simple prompt input
    try {
        const safePrompt = this.sanitize(dto.prompt);
        return await this.aiService.generatePlaylist(safePrompt);
    } catch (error) {
        throw new HttpException('Playlist generation failed', HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  @Post('smart-match')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async smartMatch(@Body() dto: ChatDto) {
      try {
        const safePrompt = this.sanitize(dto.prompt);
        return await this.aiService.getSmartRecommendations(safePrompt);
      } catch (error) {
         throw new HttpException('Recommendation engine offline', HttpStatus.SERVICE_UNAVAILABLE);
      }
  }
}
