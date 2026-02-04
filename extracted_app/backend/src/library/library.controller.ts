
import { Controller, Get, Post, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { LibraryService } from './library.service';
import { CreatePlaylistDto, AddTrackDto, ToggleLikeDto, AddHistoryDto } from './dto/library.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';

@ApiTags('Library')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('library')
export class LibraryController {
  constructor(private readonly libraryService: LibraryService) {}

  // --- Collection ---
  @Get('collection')
  @ApiOperation({ summary: 'Get IDs of albums owned by the user' })
  async getCollection(@Request() req) {
      return this.libraryService.getCollection(req.user.userId);
  }

  // --- Playlists ---

  @Get('playlists')
  @ApiOperation({ summary: 'Get user created playlists' })
  async getPlaylists(@Request() req) {
    return this.libraryService.getPlaylists(req.user.userId);
  }

  @Get('playlists/followed')
  @ApiOperation({ summary: 'Get playlists followed by user' })
  async getFollowedPlaylists(@Request() req) {
      return this.libraryService.getFollowedPlaylists(req.user.userId);
  }

  @Post('playlists/:id/follow')
  @ApiOperation({ summary: 'Follow a playlist' })
  async followPlaylist(@Request() req, @Param('id') id: string) {
      return this.libraryService.followPlaylist(req.user.userId, id);
  }

  @Delete('playlists/:id/follow')
  @ApiOperation({ summary: 'Unfollow a playlist' })
  async unfollowPlaylist(@Request() req, @Param('id') id: string) {
      return this.libraryService.unfollowPlaylist(req.user.userId, id);
  }

  @Post('playlists')
  @ApiOperation({ summary: 'Create a new playlist' })
  async createPlaylist(@Request() req, @Body() dto: CreatePlaylistDto) {
    return this.libraryService.createPlaylist(req.user.userId, dto);
  }

  @Post('playlists/:id/tracks')
  @ApiOperation({ summary: 'Add a track to a playlist' })
  async addTrack(@Request() req, @Param('id') id: string, @Body() dto: AddTrackDto) {
    return this.libraryService.addTrackToPlaylist(req.user.userId, id, dto);
  }

  @Delete('playlists/:id/tracks/:trackId')
  @ApiOperation({ summary: 'Remove a track from a playlist' })
  async removeTrack(@Request() req, @Param('id') id: string, @Param('trackId') trackId: string) {
      return this.libraryService.removeTrackFromPlaylist(req.user.userId, id, trackId);
  }

  @Delete('playlists/:id')
  @ApiOperation({ summary: 'Delete a playlist' })
  async deletePlaylist(@Request() req, @Param('id') id: string) {
    return this.libraryService.deletePlaylist(req.user.userId, id);
  }

  // --- Collaborators ---
  @Post('playlists/:id/collaborators')
  @ApiOperation({ summary: 'Add a collaborator' })
  @ApiBody({ schema: { type: 'object', properties: { userId: { type: 'string' } } } })
  async addCollaborator(@Request() req, @Param('id') id: string, @Body() body: { userId: string }) {
      return this.libraryService.addCollaborator(req.user.userId, id, body.userId);
  }

  @Delete('playlists/:id/collaborators/:userId')
  @ApiOperation({ summary: 'Remove a collaborator' })
  async removeCollaborator(@Request() req, @Param('id') id: string, @Param('userId') collaboratorId: string) {
      return this.libraryService.removeCollaborator(req.user.userId, id, collaboratorId);
  }

  // --- Likes ---

  @Get('likes')
  @ApiOperation({ summary: 'Get IDs of user liked items' })
  async getLikes(@Request() req) {
    return this.libraryService.getLikes(req.user.userId);
  }

  @Post('likes')
  @ApiOperation({ summary: 'Toggle like status for track/album' })
  async toggleLike(@Request() req, @Body() dto: ToggleLikeDto) {
    return this.libraryService.toggleLike(req.user.userId, dto);
  }

  // --- History ---

  @Get('history')
  @ApiOperation({ summary: 'Get listening history tracks' })
  async getHistory(@Request() req) {
    return this.libraryService.getHistory(req.user.userId);
  }

  @Post('history')
  @ApiOperation({ summary: 'Manually add to listening history' })
  async addToHistory(@Request() req, @Body() dto: AddHistoryDto) {
    return this.libraryService.addToHistory(req.user.userId, dto);
  }
}
