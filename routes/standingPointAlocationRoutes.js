import express from "express";
import authMiddleware from "../middleware/authMiddleWare.js";
import {
  createChampionshipBoard,
  createPointAllocation,
  deletePointAllocation,
  editPointAllocation,
  fetchAllPointAllocations,
} from "../controllers/standingPointController.js";

const standingPointAlocationRouter = express.Router();

standingPointAlocationRouter.get(
  "/fetch",
  authMiddleware,
  fetchAllPointAllocations
);
standingPointAlocationRouter.post(
  "/add",
  authMiddleware,
  createPointAllocation
);
standingPointAlocationRouter.put(
  "/update/:id",
  authMiddleware,
  editPointAllocation
);
standingPointAlocationRouter.delete(
  "/delete/:id",
  authMiddleware,
  deletePointAllocation
);
standingPointAlocationRouter.get(
  "/create-championship-board",
  authMiddleware,
  createChampionshipBoard
);

export default standingPointAlocationRouter;
