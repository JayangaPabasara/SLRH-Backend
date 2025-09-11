import { getIO } from "../utils/socket.js";
import LeaderBoard from "../models/leaderBoard.js";
import Race from "../models/race.js";
import redis from "../utils/redisClient.js";

// Create initial leaderboard for a race
const createLeaderBoard = async (req, res) => {
  try {
    const { raceId } = req.body;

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

    // Try to invalidate Redis cache if possible
    try {
      if (redis && redis.isOpen) {
        await redis.del(`leaderboard:${raceId}`);
      }
    } catch (redisErr) {
      console.warn("Failed to clear Redis cache:", redisErr.message);
    }

    const responseData = createdEntries.map((entry) => ({
      _id: entry._id,
      driverName: entry.driverName,
      team: entry.team,
      lap: entry.lap,
      status: entry.status,
      position: entry.position,
    }));

    // Emit new leaderboard to socket clients (if socket available)
    try {
      const io = getIO();
      io.to(String(race._id)).emit("leaderboardInitialized", responseData);
    } catch (e) {
      console.warn("Socket emit failed:", e.message);
    }

    res.status(201).json({
      message: "Leaderboard initialized from race participants.",
      data: responseData,
    });
  } catch (err) {
    console.error("createLeaderBoard err:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// Get leaderboard by race (with Redis cache)
const getLeaderboardByRace = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied." });
    }

    const { raceId } = req.params;
    const cacheKey = `leaderboard:${raceId}`;

    // Try reading from redis, but if it fails use DB fallback
    let cachedData = null;
    try {
      if (redis && redis.isOpen) {
        cachedData = await redis.get(cacheKey);
      }
    } catch (redisErr) {
      console.warn("Redis GET failed:", redisErr.message);
      cachedData = null;
    }

    if (cachedData) {
      return res.status(200).json(JSON.parse(cachedData));
    }

    const leaderboard = await LeaderBoard.find({ raceId }).sort("position");

    try {
      if (redis && redis.isOpen) {
        // node-redis v4 syntax: set(key, value, { EX: seconds })
        await redis.set(cacheKey, JSON.stringify(leaderboard), { EX: 60 });
      }
    } catch (redisErr) {
      console.warn("Redis SET failed:", redisErr.message);
    }

    res.status(200).json(leaderboard);
  } catch (err) {
    console.error("getLeaderboardByRace err:", err);
    res
      .status(500)
      .json({ message: "Error fetching leaderboard", error: err.message });
  }
};

// Update leaderboard entry
const updateLeaderboardEntry = async (req, res) => {
  try {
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
    try {
      if (redis && redis.isOpen) {
        await redis.del(`leaderboard:${updated.raceId}`);
      }
    } catch (redisErr) {
      console.warn("Redis DEL failed:", redisErr.message);
    }

    // Emit update to socket clients
    try {
      const io = getIO();
      io.to(String(updated.raceId)).emit("leaderboardUpdated", updated);
    } catch (e) {
      console.warn("Socket emit failed:", e.message);
    }

    res.status(200).json(updated);
  } catch (err) {
    console.error("updateLeaderboardEntry err:", err);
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
      return res.status(200).json({ message: "OK", data: JSON.parse(cachedData) });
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


export { createLeaderBoard, getLeaderboardByRace, updateLeaderboardEntry, getPublicLeaderboardByRace };
