import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  addSinglePlayer,
  addSingleTeamMember,
  addTeam,
  deleteSinglePlayer,
  deleteSingleTeamMember,
  deleteTeam,
  deleteTeamRating,
  editTeam,
  fetchPublicTeamById,
  fetchPublicTeams,
  fetchTeamById,
  fetchTeams,
  getPublicTeamFilters,
  getTeamRatings,
  getTeamStatistics,
  getTeamVotes,
  publicAddTeamRating,
  searchTeams,
  toggleTeamVote,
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

// Public team fetching
teamRouter.get("/public/fetch", fetchPublicTeams);
teamRouter.get("/public/fetch/:id", fetchPublicTeamById);
teamRouter.get("/public/filters", getPublicTeamFilters);
teamRouter.get("/public/statistics", getTeamStatistics);
teamRouter.get("/public/search", searchTeams);

// Team ratings
teamRouter.post("/rate/:id", publicAddTeamRating);
teamRouter.get("/ratings/:id", getTeamRatings);
teamRouter.delete("/ratings/:id/:ratingId", authMiddleware, deleteTeamRating);

//voting
teamRouter.post("/:id/vote", authMiddleware, toggleTeamVote);
teamRouter.get("/:id/votes", getTeamVotes);

export default teamRouter;
