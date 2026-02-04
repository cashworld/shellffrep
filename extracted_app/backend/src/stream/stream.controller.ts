
import { Controller, Post, Body, UseGuards, Request, Get, Ip, Headers, Param, Query } from '@nestjs/common';
import { StreamService } from './stream.service';
import { TrackStreamDto, CreateReactionDto } from './dto/stream.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Stream')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('stream')
export class StreamController {
  constructor(private readonly streamService: StreamService) {}

  @Post('track')
  @ApiOperation({ summary: 'Log a stream event (Start/End) and trigger S2E' })
  async trackStream(
    @Request() req, 
    @Body() dto: TrackStreamDto, 
    @Ip() ip: string,
    @Headers('x-device-id') deviceId: string
  ) {
    return this.streamService.logStream(req.user.userId, dto, ip, deviceId || 'unknown-device');
  }

  @Post('heartbeat')
  @ApiOperation({ summary: 'Session entropy check' })
  async heartbeat(
      @Request() req, 
      @Body() body: { trackId: string, deviceId: string, entropy: any },
      @Ip() ip: string
  ) {
      return this.streamService.logStream(req.user.userId, { trackId: body.trackId, event: 'heartbeat' as any, entropy: body.entropy } as any, ip, body.deviceId);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get listening stats for the user' })
  async getStats(@Request() req) {
    return this.streamService.getStats(req.user.userId);
  }

  @Post('reaction')
  @ApiOperation({ summary: 'Post a Vibe Reaction' })
  async postReaction(@Request() req, @Body() dto: CreateReactionDto) {
      return this.streamService.postReaction(req.user.userId, dto);
  }

  @Get('reactions/:trackId')
  @ApiOperation({ summary: 'Get reactions for a track' })
  async getReactions(@Param('trackId') trackId: string) {
      return this.streamService.getReactions(trackId);
  }

  @Post('party/create')
  @ApiOperation({ summary: 'Start a Listening Party' })
  async createParty(@Request() req, @Body() body: { trackId: string }) {
      return this.streamService.createParty(req.user.userId, body.trackId);
  }

  @Get('party/:id')
  async getParty(@Param('id') id: string) {
      return this.streamService.getParty(id);
  }
}
