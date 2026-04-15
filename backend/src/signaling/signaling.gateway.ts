import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  nickname?: string;
  isGuest?: boolean;
}

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
  },
  namespace: '/signaling',
})
export class SignalingGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(SignalingGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (token) {
        const payload = this.jwtService.verify(token, {
          secret: this.configService.get<string>('JWT_SECRET'),
        });
        client.userId = payload.sub;
        client.nickname = payload.nickname;
        client.isGuest = payload.isGuest;
      }

      this.logger.log(
        `Client connected: ${client.id} (${client.nickname ?? 'anonymous'})`,
      );
    } catch {
      this.logger.warn(`Client ${client.id} failed auth, disconnecting`);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    // 클라이언트가 속한 모든 방에 퇴장 알림
    const rooms = Array.from(client.rooms).filter((r) => r !== client.id);
    rooms.forEach((roomId) => {
      client.to(roomId).emit('peer-left', {
        peerId: client.id,
        userId: client.userId,
        nickname: client.nickname,
      });
    });
  }

  @SubscribeMessage('join-room')
  async handleJoinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { roomId: string },
  ) {
    client.join(data.roomId);

    // 기존 참여자들에게 새 피어 알림
    client.to(data.roomId).emit('peer-joined', {
      peerId: client.id,
      userId: client.userId,
      nickname: client.nickname,
    });

    // 현재 방에 있는 다른 피어 목록 반환
    const sockets = this.server.in(data.roomId).fetchSockets();
    const peers: string[] = [];
    (await sockets).forEach((s) => {
      if (s.id !== client.id) {
        peers.push(s.id);
      }
    });

    return { peers };
  }

  @SubscribeMessage('leave-room')
  handleLeaveRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() data: { roomId: string },
  ) {
    client.to(data.roomId).emit('peer-left', {
      peerId: client.id,
      userId: client.userId,
      nickname: client.nickname,
    });

    client.leave(data.roomId);
    return { left: true };
  }

  @SubscribeMessage('offer')
  handleOffer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: { targetPeerId: string; sdp: RTCSessionDescriptionInit },
  ) {
    this.server.to(data.targetPeerId).emit('offer', {
      peerId: client.id,
      sdp: data.sdp,
    });
  }

  @SubscribeMessage('answer')
  handleAnswer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: { targetPeerId: string; sdp: RTCSessionDescriptionInit },
  ) {
    this.server.to(data.targetPeerId).emit('answer', {
      peerId: client.id,
      sdp: data.sdp,
    });
  }

  @SubscribeMessage('ice-candidate')
  handleIceCandidate(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: { targetPeerId: string; candidate: RTCIceCandidateInit },
  ) {
    this.server.to(data.targetPeerId).emit('ice-candidate', {
      peerId: client.id,
      candidate: data.candidate,
    });
  }

  @SubscribeMessage('media-toggle')
  handleMediaToggle(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    data: { roomId: string; audio?: boolean; video?: boolean },
  ) {
    client.to(data.roomId).emit('media-toggle', {
      peerId: client.id,
      audio: data.audio,
      video: data.video,
    });
  }
}
