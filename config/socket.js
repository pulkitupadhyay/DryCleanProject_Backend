const { Server } = require('socket.io');

let io = null;

/**
 * Initialize Socket.IO with the HTTP server
 */
const initializeSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    // Join a room based on user role (for targeted notifications)
    socket.on('join:staff', () => {
      socket.join('staff');
      console.log(`[Socket] ${socket.id} joined staff room`);
    });

    // Join customer-specific room (for customer app in future)
    socket.on('join:customer', (customerId) => {
      socket.join(`customer:${customerId}`);
      console.log(`[Socket] ${socket.id} joined customer room: ${customerId}`);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Client disconnected: ${socket.id}`);
    });
  });

  console.log('[Socket] Socket.IO initialized');
  return io;
};

/**
 * Get the Socket.IO instance
 */
const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};

/**
 * Emit event to all staff members
 */
const emitToStaff = (event, data) => {
  if (io) {
    io.to('staff').emit(event, data);
  }
};

/**
 * Emit event to a specific customer
 */
const emitToCustomer = (customerId, event, data) => {
  if (io) {
    io.to(`customer:${customerId}`).emit(event, data);
  }
};

module.exports = {
  initializeSocket,
  getIO,
  emitToStaff,
  emitToCustomer
};
