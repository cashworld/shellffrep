import { Controller, Get, Post, Param, Body, UseGuards, Request, UseInterceptors, UploadedFile } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CommentsService } from './comments.service';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody, ApiConsumes } from '@nestjs/swagger';
import { MulterFile } from '../storage/storage.service';

@ApiTags('Comments')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get(':trackId')
  @ApiOperation({ summary: 'Get comments for a track' })
  async getComments(@Param('trackId') trackId: string) {
    return this.commentsService.getComments(trackId);
  }

  @Post(':trackId')
  @ApiOperation({ summary: 'Add a comment (text or voice) to a track' })
  @ApiConsumes('application/json', 'multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async addComment(
      @Request() req, 
      @Param('trackId') trackId: string, 
      @Body() body: { text?: string, duration?: string },
      @UploadedFile() file?: MulterFile
  ) {
    return this.commentsService.addComment(req.user.userId, trackId, body.text, file, body.duration ? parseInt(body.duration) : undefined);
  }
}