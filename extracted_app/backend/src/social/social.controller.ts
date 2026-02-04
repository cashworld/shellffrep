
import { Controller, Get, Post, Body, UseGuards, Request, Param, Query } from '@nestjs/common';
import { SocialService } from './social.service';
import { CreatePostDto, RepostDto } from './dto/social.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';

@ApiTags('Social')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('social')
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  @Post('post')
  @ApiOperation({ summary: 'Create a new micro-blog post or reply' })
  async createPost(@Request() req, @Body() dto: CreatePostDto) {
    return this.socialService.createPost(req.user.userId, dto);
  }

  @Post('repost')
  @ApiOperation({ summary: 'Repost or Quote an existing post' })
  async repost(@Request() req, @Body() dto: RepostDto) {
    return this.socialService.repost(req.user.userId, dto);
  }

  @Get('feed')
  @ApiOperation({ summary: 'Get the user timeline (Pulse Feed)' })
  @ApiQuery({ name: 'type', required: false, enum: ['foryou', 'following', 'communities'] })
  async getFeed(@Request() req, @Query('type') type: string = 'foryou') {
    return this.socialService.getFeed(req.user.userId, type);
  }

  @Get('post/:id')
  @ApiOperation({ summary: 'Get post details with threading (parent context and replies)' })
  async getPost(@Param('id') id: string) {
      return this.socialService.getPostDetails(id);
  }

  @Post('view/:id')
  @ApiOperation({ summary: 'Track an impression (View)' })
  async trackView(@Param('id') id: string) {
    return this.socialService.trackView(id);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search within social feed' })
  @ApiQuery({ name: 'q', required: true })
  async search(@Query('q') query: string) {
      return this.socialService.search(query);
  }

  @Get('sidebar/who-to-follow')
  @ApiOperation({ summary: 'Get suggestions for who to follow' })
  async getWhoToFollow(@Request() req) {
      return this.socialService.getWhoToFollow(req.user.userId);
  }
}
