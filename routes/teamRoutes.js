import express from "express";
import authMiddleware from "../middleware/authMiddleWare.js";
import {
  addSinglePlayer,
  addSingleTeamMember,
  addTeam,
  deleteSinglePlayer,
  deleteSingleTeamMember,
  deleteTeam,
  editTeam,
  fetchTeamById,
  fetchTeams,
} from "../controllers/teamController.js";
import upload from "../middleware/uploadMiddleware.js";

const teamRouter = express.Router();

teamRouter.post(
  "/add",
  authMiddleware,
  upload.fields([
    { name: "bannerPoster", maxCount: 1 },
    { name: "teamLogo", maxCount: 1 },
  ]),
  addTeam
);
teamRouter.get("/fetch", authMiddleware, fetchTeams);
teamRouter.get("/fetch/:id", authMiddleware, fetchTeamById);
teamRouter.put(
  "/edit/:id",
  authMiddleware,
  upload.fields([
    { name: "bannerPoster", maxCount: 1 },
    { name: "teamLogo", maxCount: 1 },
  ]),
  editTeam
);
teamRouter.delete("/delete/:id", authMiddleware, deleteTeam);
teamRouter.put("/add-player/:id", authMiddleware, addSinglePlayer);
teamRouter.put("/delete-player/:id", authMiddleware, deleteSinglePlayer);
teamRouter.put("/add-member/:id", authMiddleware, addSingleTeamMember);
teamRouter.put("/delete-member/:id", authMiddleware, deleteSingleTeamMember);

export default teamRouter;
