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

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = initSocket(server); 

// Middleware
app.use(bodyParser.json());
app.use(cors());

// Add this route
app.get("/", (req, res) => {
  res.send("API is working!");
});

// DB
mongoose.connect(process.env.MONGODB_URI);
mongoose.connection.once("open", () => {
  console.log("MongoDB Connected");
});

// Socket events
io.on("connection", (socket) => {
  console.log("New client connected");
  socket.on("joinRace", (raceId) => {
    socket.join(raceId);
  });
  socket.on("disconnect", () => {
    console.log("Client disconnected");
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

// Schedule
publishScheduledNotifications();
setInterval(() => {
  publishScheduledNotifications();
  checkScheduledNotifications(io);
}, 60 * 1000);

// Start server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
