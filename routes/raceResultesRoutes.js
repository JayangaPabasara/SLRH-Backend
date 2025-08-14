import express from "express";
import {
  fetchRaceResultByRaceId,
  saveRaceResults,
  updateRaceResult,
} from "../controllers/raceResultController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const raceResultRouter = express.Router();

raceResultRouter.post("/save", authMiddleware, saveRaceResults);
raceResultRouter.get(
  "/fetch-race-result/:id",
  authMiddleware,
  fetchRaceResultByRaceId
);
raceResultRouter.put("/:id", authMiddleware, updateRaceResult);

export default raceResultRouter;
