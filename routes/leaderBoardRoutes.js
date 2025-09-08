import express from "express";
import {
  createLeaderBoard,
  getLeaderboardByRace,
  updateLeaderboardEntry,
  getPublicLeaderboardByRace,
} from "../controllers/leaderBoardController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const leaderboardRouter = express.Router();

leaderboardRouter.post("/", authMiddleware, createLeaderBoard);
leaderboardRouter.get("/:raceId", authMiddleware, getLeaderboardByRace);
leaderboardRouter.put("/:id", authMiddleware, updateLeaderboardEntry);
leaderboardRouter.get("/public/:raceId", getPublicLeaderboardByRace);

export default leaderboardRouter;
