import express from "express";
import {
  createLeaderBoard,
  getLeaderboardByRace,
  updateLeaderboardEntry,
} from "../controllers/leaderBoardController.js";
import authMiddleware from "../middleware/authMiddleWare.js";

const leaderboardRouter = express.Router();

leaderboardRouter.post("/", authMiddleware, createLeaderBoard);
leaderboardRouter.get("/:raceId", getLeaderboardByRace);
leaderboardRouter.put("/:id", authMiddleware, updateLeaderboardEntry);

export default leaderboardRouter;
