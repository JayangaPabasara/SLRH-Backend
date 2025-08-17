import express from "express";
import {
  addMedicalMember,
  addParticipant,
  addRace,
  deleteRace,
  editRaceById,
  fetchRaceById,
  fetchRaces,
  removeMedicalMember,
  removeParticipant,
} from "../controllers/raceController.js";
import authMiddleWare from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const raceRouter = express.Router();

raceRouter.post("/add", authMiddleWare, upload.single("banner"), addRace);
raceRouter.get("/fetch", authMiddleWare, fetchRaces);
raceRouter.get("/fetch/:id", authMiddleWare, fetchRaceById);
raceRouter.put(
  "/update/:id",
  authMiddleWare,
  upload.single("banner"),
  editRaceById
);
raceRouter.delete("/delete/:id", authMiddleWare, deleteRace);
raceRouter.post("/:id/medical/add", authMiddleWare, addMedicalMember);
raceRouter.delete("/:id/medical/:index", authMiddleWare, removeMedicalMember);
raceRouter.delete("/:id/medical", authMiddleWare, removeMedicalMember);
raceRouter.post("/:id/participant/add", authMiddleWare, addParticipant);
raceRouter.delete(
  "/:id/participant/:playerId",
  authMiddleWare,
  removeParticipant
);

export default raceRouter;
