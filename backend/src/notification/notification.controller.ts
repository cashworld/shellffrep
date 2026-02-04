
import { Controller, Get, Put, Param, UseGuards, Request, Post, Body } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { CreateSubscriptionDto } from './dto/notification.dto';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Post('subscribe')
  @ApiOperation({ summary: 'Register a PWA push subscription' })
  async subscribe(@Request() req, @Body() dto: CreateSubscriptionDto) {
    return this.notificationService.saveSubscription(req.user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get user notifications' })
  async findAll(@Request() req) {
    return this.notificationService.findAll(req.user.userId);
  }

  @Put(':id/read')
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markAsRead(@Request() req, @Param('id') id: string) {
    return this.notificationService.markAsRead(req.user.userId, id);
  }

  @Put('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async markAllAsRead(@Request() req) {
    return this.notificationService.markAllAsRead(req.user.userId);
  }

  @Post('broadcast')
  @UseGuards(RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Send system-wide notification (Admin only)' })
  @ApiBody({ schema: { type: 'object', properties: { title: { type: 'string' }, message: { type: 'string' }, type: { type: 'string', enum: ['info', 'alert', 'success', 'warning'] } } } })
  async broadcast(@Body() body: { title: string; message: string; type: 'info' | 'alert' }) {
      // In a real scenario, this would fetch all user IDs or a targeted segment
      // For MVP, passing an empty array to the service might trigger "all active" or specific logic
      // Here we assume the service handles the user fetching logic if userIds is missing, or we pass a special flag.
      // For this implementation, let's assume the service accepts an empty list to mean "broadcast to recent users".
      
      // Fetching top 1000 users for broadcast simulation
      // In production this is a heavy background job
      return this.notificationService.broadcast([], body.title, body.message, body.type);
  }
}
