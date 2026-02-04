
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { WsAuthMiddleware, AuthSocket } from './ws-auth.middleware';
import { JoinPartyDto, PartySyncDto, PlaybackActivityDto, ReactionSentDto, TrackRoomDto } from './dto/ws.dto';

const allowedOrigins = process.env.NODE_ENV === 'production' 
    ? ['https://shellff.com', 'https://www.shellff.com'] 
    : ['http://localhost:3000', 'http://127.0.0.1:3000'];

@WebSocketGateway({
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
  transports: ['websocket'],
  pingInterval: 25000,
  pingTimeout: 20000,
})
export class NotificationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;
  
  private readonly logger = new Logger(NotificationGateway.name);
  private userSockets = new Map<string, Set<string>>();
  private readonly MAX_CONNECTIONS_PER_USER = 5;

  constructor(
      private jwtService: JwtService,
      private configService: ConfigService
  ) {}

  async afterInit(server: Server) {
    const authMiddleware = WsAuthMiddleware(this.jwtService, this.configService);
    server.use(authMiddleware as any);

    const redisHost = this.configService.get('REDIS_HOST');
    const redisPort = this.configService.get('REDIS_PORT');
    const redisPass = this.configService.get('REDIS_PASSWORD');

    if (redisHost && redisPort) {
        try {
            const url = redisPass 
                ? `redis://:${redisPass}@${redisHost}:${redisPort}`
                : `redis://${redisHost}:${redisPort}`;

            const pubClient = createClient({ url });
            const subClient = pubClient.duplicate();

            pubClient.on('error', (err) => {
                this.logger.error('Redis Pub Client Error:', err);
            });
            subClient.on('error', (err) => {
                this.logger.error('Redis Sub Client Error:', err);
            });

            await Promise.all([
                pubClient.connect().catch(err => {
                    this.logger.error('Failed to connect Redis pub client', err);
                    throw err;
                }),
                subClient.connect().catch(err => {
                    this.logger.error('Failed to connect Redis sub client', err);
                    throw err;
                })
            ]);
            
            server.adapter(createAdapter(pubClient, subClient));
            this.logger.log('WebSocket Redis Adapter initialized successfully');
        } catch (e) {
            this.logger.error('Failed to initialize Redis Adapter - falling back to memory mode', e);
            this.logger.warn('WebSocket events will NOT be synchronized across multiple server instances');
        }
    } else {
        this.logger.warn('Redis credentials missing. WebSockets running in local memory mode (non-scalable).');
    }
  }

  async handleConnection(client: AuthSocket) {
     const userId = client.userId;

     if (!userId) {
         this.logger.warn(`Connection attempt without userId - disconnecting socket ${client.id}`);
         client.disconnect();
         return;
     }

     if (!this.userSockets.has(userId)) {
         this.userSockets.set(userId, new Set());
     }
     
     const sockets = this.userSockets.get(userId)!;
     if (sockets.size >= this.MAX_CONNECTIONS_PER_USER) {
         this.logger.warn(`User ${userId} exceeded max connections (${this.MAX_CONNECTIONS_PER_USER}). Disconnecting socket ${client.id}.`);
         client.emit('error', 'Too many active connections');
         client.disconnect();
         return;
     }

     sockets.add(client.id);
     client.join(`user:${userId}`);
     this.logger.debug(`User ${userId} connected on socket ${client.id} (Total: ${sockets.size})`);
  }

  handleDisconnect(client: AuthSocket) {
    const userId = client.userId;
    
    if (userId && this.userSockets.has(userId)) {
        const sockets = this.userSockets.get(userId)!;
        sockets.delete(client.id);
        
        if (sockets.size === 0) {
            this.userSockets.delete(userId);
            this.logger.debug(`User ${userId} fully disconnected - cleaned up from memory`);
        } else {
            this.logger.debug(`User ${userId} disconnected socket ${client.id} (Remaining: ${sockets.size})`);
        }
    }
  }

  @SubscribeMessage('playback_activity')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handlePlaybackActivity(
      @ConnectedSocket() client: AuthSocket, 
      @MessageBody() payload: PlaybackActivityDto
  ) {
      const userId = client.userId;
      client.to(`user:${userId}`).emit('force_pause', { 
          originDeviceId: payload.deviceId 
      });
      this.logger.debug(`Playback started by ${userId} on device ${payload.deviceId}`);
  }

  @SubscribeMessage('join_party')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handleJoinParty(@ConnectedSocket() client: AuthSocket, @MessageBody() payload: JoinPartyDto) {
      client.join(`party:${payload.partyId}`);
      this.logger.debug(`User ${client.userId} joined party ${payload.partyId}`);
  }

  @SubscribeMessage('leave_party')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handleLeaveParty(@ConnectedSocket() client: AuthSocket, @MessageBody() payload: JoinPartyDto) {
      client.leave(`party:${payload.partyId}`);
  }

  @SubscribeMessage('party_sync')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handlePartySync(@ConnectedSocket() client: AuthSocket, @MessageBody() payload: PartySyncDto) {
      client.to(`party:${payload.partyId}`).emit('party_update', payload);
  }

  @SubscribeMessage('reaction_sent')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handleReaction(@ConnectedSocket() client: AuthSocket, @MessageBody() payload: ReactionSentDto) {
      this.server.to(`track:${payload.trackId}`).emit('reaction_received', payload);
  }

  @SubscribeMessage('join_track_room')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handleJoinTrack(@ConnectedSocket() client: AuthSocket, @MessageBody() payload: TrackRoomDto) {
      client.join(`track:${payload.trackId}`);
  }

  @SubscribeMessage('leave_track_room')
  @UsePipes(new ValidationPipe({ whitelist: true }))
  handleLeaveTrack(@ConnectedSocket() client: AuthSocket, @MessageBody() payload: TrackRoomDto) {
      client.leave(`track:${payload.trackId}`);
  }

  sendToUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  getConnectionStats() {
    return {
      totalUsers: this.userSockets.size,
      totalConnections: Array.from(this.userSockets.values()).reduce((sum, sockets) => sum + sockets.size, 0)
    };
  }
}
