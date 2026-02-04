
import { io, Socket } from "socket.io-client";
import type { Notification, Reaction } from '../types';
import { API_BASE_URL } from './api';

type NotificationCallback = (notification: Notification) => void;
type PlaybackCallback = (event: { type: 'force_pause', originDeviceId: string }) => void;
type PartySyncCallback = (state: { timestamp: number, isPlaying: boolean, trackId: string }) => void;
type ReactionCallback = (reaction: Reaction) => void;

class NotificationService {
  private socket: Socket | null = null;
  private listeners: NotificationCallback[] = [];
  private playbackListeners: PlaybackCallback[] = [];
  private partyListeners: PartySyncCallback[] = [];
  private reactionListeners: ReactionCallback[] = [];

  connect() {
    if (this.socket) return;

    const token = localStorage.getItem('access_token');
    const socketUrl = API_BASE_URL.replace('/api/v1', ''); 

    this.socket = io(socketUrl, {
        auth: { token },
        transports: ['websocket']
    });

    this.socket.on('connect', () => {
        console.log('[WS] Connected');
    });

    this.socket.on('notification', (data: any) => {
        // Map backend payload to frontend Notification interface
        const notification: Notification = {
            id: data.id || `notif-${Date.now()}`,
            type: data.type || 'info', // 'LIKE', 'REPOST', etc.
            title: data.title,
            message: data.message,
            timestamp: new Date().toLocaleTimeString(),
            read: false,
            actors: data.actors || [], // Array of {id, name, avatar}
            targetId: data.targetId,
            targetType: data.targetType
        };
        this.emit(notification);
    });

    this.socket.on('force_pause', (data: any) => {
        this.emitPlaybackControl({ type: 'force_pause', originDeviceId: data.originDeviceId });
    });

    // Party Sync Listener
    this.socket.on('party_update', (data: any) => {
        this.partyListeners.forEach(cb => cb(data));
    });

    // Reaction Listener
    this.socket.on('reaction_received', (data: { trackId: string, reaction: Reaction }) => {
        this.reactionListeners.forEach(cb => cb(data.reaction));
    });
  }

  disconnect() {
    if (this.socket) {
        this.socket.disconnect();
        this.socket = null;
    }
  }

  subscribe(callback: NotificationCallback) {
    this.listeners.push(callback);
    return () => {
        this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  onPlaybackControl(callback: PlaybackCallback) {
      this.playbackListeners.push(callback);
      return () => {
          this.playbackListeners = this.playbackListeners.filter(cb => cb !== callback);
      };
  }

  onPartySync(callback: PartySyncCallback) {
      this.partyListeners.push(callback);
      return () => {
          this.partyListeners = this.partyListeners.filter(cb => cb !== callback);
      };
  }

  onReactionReceived(callback: ReactionCallback) {
      this.reactionListeners.push(callback);
      return () => {
          this.reactionListeners = this.reactionListeners.filter(cb => cb !== callback);
      };
  }

  emit(notification: Notification) {
      this.listeners.forEach(cb => cb(notification));
  }

  emitPlaybackControl(event: { type: 'force_pause', originDeviceId: string }) {
      this.playbackListeners.forEach(cb => cb(event));
  }

  emitPlaybackActivity(data: { userId: string, deviceId: string, action: 'start', trackId: string }) {
      if (this.socket && this.socket.connected) {
          this.socket.emit('playback_activity', data);
      }
      const bc = new BroadcastChannel('shellff_sync');
      bc.postMessage({ type: 'force_pause', originDeviceId: data.deviceId });
  }

  // --- Party & Reaction Emitters ---

  joinParty(partyId: string) {
      if (this.socket) this.socket.emit('join_party', { partyId });
  }

  leaveParty(partyId: string) {
      if (this.socket) this.socket.emit('leave_party', { partyId });
  }

  syncParty(partyId: string, state: { timestamp: number, isPlaying: boolean, trackId: string }) {
      if (this.socket) this.socket.emit('party_sync', { partyId, ...state });
  }

  joinTrackRoom(trackId: string) {
      if (this.socket) this.socket.emit('join_track_room', { trackId });
  }

  leaveTrackRoom(trackId: string) {
      if (this.socket) this.socket.emit('leave_track_room', { trackId });
  }

  emitReaction(trackId: string, reaction: Reaction) {
      if (this.socket) this.socket.emit('reaction_sent', { trackId, reaction });
  }
  
  async requestPermission(): Promise<boolean> {
      if (!('Notification' in window)) return false;
      const result = await Notification.requestPermission();
      return result === 'granted';
  }

  constructor() {
      const bc = new BroadcastChannel('shellff_sync');
      bc.onmessage = (event) => {
          if (event.data.type === 'force_pause') {
              this.emitPlaybackControl({ type: 'force_pause', originDeviceId: event.data.originDeviceId });
          }
      };
  }
}

export const notificationService = new NotificationService();
