import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthPayload } from '../middleware/auth';
import { Notification } from '../models';

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Unauthorized'));
      const payload = jwt.verify(token, env.jwtAccessSecret) as AuthPayload;
      socket.data.user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthPayload;
    socket.join(`user:${user.userId}`);
    if (user.companyId) {
      socket.join(`company:${user.companyId}`);
    }
  });

  return io;
}

export async function sendNotification(params: {
  companyId?: string;
  userId: string;
  type:
    | 'lead_assigned'
    | 'lead_reassigned'
    | 'followup_reminder'
    | 'followup_overdue'
    | 'target_achieved'
    | 'announcement'
    | 'account_update';
  title: string;
  message: string;
  link?: string;
}): Promise<void> {
  const notif = await Notification.create(params);
  if (io) {
    io.to(`user:${params.userId}`).emit('notification', notif.toObject());
  }
}

export function getIO(): SocketIOServer | null {
  return io;
}
