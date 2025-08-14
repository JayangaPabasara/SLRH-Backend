import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  applyStandingsForRace,
  getStandings,
} from "../controllers/standingController.js";

const standingRouters = express.Router();

standingRouters.post("/apply/:raceId", authMiddleware, applyStandingsForRace);
standingRouters.get("/", authMiddleware, getStandings);

export default standingRouters;
