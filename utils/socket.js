import { Server } from "socket.io";

let io;

export const initSocket = (server) => {
  const allowedOrigins = [
    process.env.FRONTEND_FAN_URL,
    process.env.FRONTEND_ADMIN_URL
  ].filter(Boolean);

  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST", "PUT", "DELETE", "PAT"],
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization"]
    },
    transports: ["websocket", "polling"],
    allowEIO3: true, // Allow Engine.IO v3 clients
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Socket connection handling
  io.on("connection", (socket) => {
    console.log(`New client connected: ${socket.id} from origin: ${socket.handshake.headers.origin}`);

    // Handle leaderboard room joining (race-wise)
    socket.on("joinRace", (raceId) => {
      const roomId = String(raceId);
      socket.join(roomId);
      console.log(`Socket ${socket.id} joined race room: ${roomId}`);
      
      // Confirm room join
      socket.emit("roomJoined", { raceId: roomId, success: true });
      
      // Send current room members count for debugging
      const room = io.sockets.adapter.rooms.get(roomId);
      const memberCount = room ? room.size : 0;
      console.log(`Room ${roomId} now has ${memberCount} members`);
    });

    // Fallback event name
    socket.on("join", (raceId) => {
      const roomId = String(raceId);
      socket.join(roomId);
      console.log(`Socket ${socket.id} joined race room via 'join' event: ${roomId}`);
    });

    socket.on("leaveRace", (raceId) => {
      const roomId = String(raceId);
      socket.leave(roomId);
      console.log(`Socket ${socket.id} left race room: ${roomId}`);
    });

    // Test event for debugging connection
    socket.on("test", (data) => {
      console.log(`Test event received from ${socket.id}:`, data);
      socket.emit("testResponse", { 
        message: "Test successful", 
        timestamp: new Date().toISOString(),
        socketId: socket.id 
      });
    });

    // Handle connection errors
    socket.on("error", (error) => {
      console.error(`Socket error for ${socket.id}:`, error);
    });

    socket.on("disconnect", (reason) => {
      console.log(`Client disconnected: ${socket.id}, Reason: ${reason}`);
    });

    // Send ping to keep connection alive
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit("ping", { timestamp: Date.now() });
      } else {
        clearInterval(pingInterval);
      }
    }, 30000);

    socket.on("pong", (data) => {
      console.log(`Pong received from ${socket.id}:`, data);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};