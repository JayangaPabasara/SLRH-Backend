import express from "express";
import {
  fetchPublicRaceResultByRaceId,
  saveRaceResults,
  updateRaceResult,
} from "../controllers/raceResultController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const raceResultRouter = express.Router();

raceResultRouter.put("/:id", authMiddleware, updateRaceResult);
raceResultRouter.get(
  "/fetch-public-race-result/:id",
  fetchPublicRaceResultByRaceId
);
raceResultRouter.post("/save", authMiddleware, saveRaceResults);

export default raceResultRouter;
