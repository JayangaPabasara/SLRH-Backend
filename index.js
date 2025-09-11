// index.js
import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import http from "http";
import cors from "cors";
import { initSocket } from "./utils/socket.js";

// Utilities
import checkScheduledNotifications from "./utils/scheduler.js";
import { publishScheduledNotifications } from "./controllers/notificationController.js";

// Routes
import userRouter from "./routes/userRoute.js";
import driversAndRidersRouter from "./routes/driversAndRidersRoutes.js";
import raceRouter from "./routes/raceRoutes.js";
import standingPointAlocationRouter from "./routes/standingPointAlocationRoutes.js";
import videoRoutes from "./routes/videoRoutes.js";
import liveCoverageRoutes from "./routes/liveCoverageRoutes.js";
import teamRouter from "./routes/teamRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import photoRouter from "./routes/photoRoutes.js";
import leaderboardRouter from "./routes/leaderBoardRoutes.js";
import newsAndBlogsRouter from "./routes/newsAndBlogsRoutes.js";
import raceResultRouter from "./routes/raceResultesRoutes.js";
import standingRouters from "./routes/standingRoutes.js";
import searchRouter from "./routes/searchRoutes.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

// declare HOST and PORT before using them
const PORT = process.env.PORT || 8080;
const HOST = "0.0.0.0";

const io = initSocket(server);

// Middleware
app.use(bodyParser.json());
app.use(
  cors({
    origin: [
      "https://slrh-admin-frontend.vercel.app",
      "https://slrh-fan-frontend.vercel.app",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.get("/", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Socket.IO status endpoint
app.get('/socket-status', (req, res) => {
  const rooms = [];
  io.sockets.adapter.rooms.forEach((sockets, room) => {
    rooms.push({
      room: room,
      connections: sockets.size
    });
  });
  
  res.status(200).json({
    totalConnections: io.engine.clientsCount,
    rooms: rooms,
    timestamp: new Date().toISOString()
  });
});

// Routes
app.use("/api/user", userRouter);
app.use("/api/player", driversAndRidersRouter);
app.use("/api/race", raceRouter);
app.use("/api/standing-point", standingPointAlocationRouter);
app.use("/api/live-coverage", liveCoverageRoutes);
app.use("/api/team", teamRouter);
app.use("/api/video", videoRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/photo", photoRouter);
app.use("/api/leaderboard", leaderboardRouter);
app.use("/api/news-and-blogs", newsAndBlogsRouter);
app.use("/api/race-results", raceResultRouter);
app.use("/api/standing", standingRouters);
app.use("/api/search", searchRouter);

// Schedule
publishScheduledNotifications();
setInterval(() => {
  publishScheduledNotifications();
  checkScheduledNotifications(io);
}, 60 * 1000);

// Start listening first (fast) so Fly health checks see a bound socket quickly
server.listen(PORT, HOST, () => {
  console.log(`Server running on ${HOST}:${PORT}`);
});

// Connect to DB asynchronously
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => {
    console.error("MongoDB connection error:", err);
  });
