import { Server, Socket } from 'socket.io';

let io: Server;
const init = (server: Server) => {
  io = server;
  console.log('WebSocketService initialized');

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket.io] New client connected: ${socket.id}`);

    socket.on('disconnect', () => {
      console.log(`[Socket.io] Client disconnected: ${socket.id}`);
    });
  });
};

const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.io has not been initialized. Call init() first.');
  }
  return io;
};

export const webSocketService = {
  init,
  getIO,
};