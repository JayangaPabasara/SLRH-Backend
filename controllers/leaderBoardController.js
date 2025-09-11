import { getIO } from "../utils/socket.js";
import LeaderBoard from "../models/leaderBoard.js";
import Race from "../models/race.js";
import redis from "../utils/redisClient.js";

// Create initial leaderboard for a race
const createLeaderBoard = async (req, res) => {
  try {
    const { raceId } = req.body;

    // access role check
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied." });
    }

    const existingEntries = await LeaderBoard.find({ raceId });
    if (existingEntries.length > 0) {
      return res.status(400).json({
        message: "Leaderboard already initialized for this race.",
      });
    }

    const race = await Race.findById(raceId);
    if (!race) {
      return res.status(404).json({ message: "Race not found." });
    }

    if (!race.participants || race.participants.length === 0) {
      return res
        .status(400)
        .json({ message: "No participants found in this race." });
    }

    const leaderboardEntries = race.participants.map((participant) => ({
      raceId: race._id,
      playerId: participant.playerId,
      driverName: participant.playerName,
      team: participant.teamName || "Unknown",
      lap: "0",
      status: "In Track",
      position: participant.startingPosition,
    }));

    const createdEntries = await LeaderBoard.insertMany(leaderboardEntries);

    // Invalidate Redis cache for this race
    await redis.del(`leaderboard:${raceId}`);

    // Emit full leaderboard to all clients in race room
    const fullLeaderboard = await LeaderBoard.find({ raceId })
      .sort("position")
      .lean();
    getIO.to(String(raceId)).emit("leaderboardFull", fullLeaderboard);

    const responseData = createdEntries.map((entry) => ({
      driverName: entry.driverName,
      team: entry.team,
      lap: entry.lap,
      status: entry.status,
      position: entry.position,
    }));

    res.status(201).json({
      message: "Leaderboard initialized from race participants.",
      data: responseData,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// Get leaderboard by race (with Redis cache)
const getLeaderboardByRace = async (req, res) => {
  try {
    // access role check
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied." });
    }

    const { raceId } = req.params;
    const cacheKey = `leaderboard:${raceId}`;

    const cachedData = await redis.get(cacheKey);
    if (cachedData) {
      return res.status(200).json(JSON.parse(cachedData));
    }

    const leaderboard = await LeaderBoard.find({ raceId }).sort("position");

    await redis.set(cacheKey, JSON.stringify(leaderboard), "EX", 60);

    res.status(200).json(leaderboard);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error fetching leaderboard", error: err.message });
  }
};

// Update leaderboard entry
const updateLeaderboardEntry = async (req, res) => {
  try {
    // access role check
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied." });
    }

    const { id } = req.params;
    const updateData = req.body;

    const updated = await LeaderBoard.findByIdAndUpdate(id, updateData, {
      new: true,
    });

    if (!updated) {
      return res.status(404).json({ message: "Leaderboard entry not found." });
    }

    // Invalidate cache on update
    await redis.del(`leaderboard:${updated.raceId}`);

    // Convert ObjectId to string for consistent room naming
    const raceRoomId = String(updated.raceId);

    // Emit individual entry update to socket clients
    getIO.to(raceRoomId).emit("leaderboardUpdated", updated);

    // Also emit the full updated leaderboard
    const fullLeaderboard = await LeaderBoard.find({ raceId: updated.raceId })
      .sort("position")
      .lean();
    getIO.to(raceRoomId).emit("leaderboardFull", fullLeaderboard);

    console.log(`Emitted leaderboard update to room: ${raceRoomId}`);

    res.status(200).json(updated);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error updating leaderboard", error: err.message });
  }
};

// public end point for fetching leaderboard
const getPublicLeaderboardByRace = async (req, res) => {
  try {
    const { raceId } = req.params;
    const cacheKey = `leaderboard:${raceId}`;

    // try Redis
    const cachedData = await redis.get(cacheKey);
    if (cachedData) {
      return res
        .status(200)
        .json({ message: "OK", data: JSON.parse(cachedData) });
    }

    // fallback: get from DB
    const leaderboard = await LeaderBoard.find({ raceId })
      .select("driverName team lap status position")
      .sort({ position: 1 })
      .lean();

    // cache short TTL
    await redis.set(cacheKey, JSON.stringify(leaderboard), "EX", 5);

    return res.status(200).json({ message: "OK", data: leaderboard });
  } catch (err) {
    console.error("getPublicLeaderboardByRace error:", err);
    return res
      .status(500)
      .json({ message: "Error fetching leaderboard", error: err.message });
  }
};

export {
  createLeaderBoard,
  getLeaderboardByRace,
  updateLeaderboardEntry,
  getPublicLeaderboardByRace,
};
