import Team from "../models/team.js";
import Player from "../models/player.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../utils/s3.js";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = process.env.CDN_URL || "https://d1e47042byy34l.cloudfront.net";

// Upload image buffer to S3
async function uploadImageToS3(fileBuffer, originalName) {
  if (!BUCKET_NAME) {
    throw new Error("S3_BUCKET_NAME not configured in environment");
  }

  const filename = `${uuidv4()}_${originalName.replace(/\s+/g, "_")}`;

  const optimizedBuffer = await sharp(fileBuffer)
    .resize({ width: 1280, withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();

  const params = {
    Bucket: BUCKET_NAME,
    Key: filename,
    Body: optimizedBuffer,
    ContentType: "image/jpeg",
  };

  const command = new PutObjectCommand(params);
  await s3.send(command);

  return `${CDN_URL}/${filename}`;
}

function parseArray(field) {
  if (field === undefined || field === null) return [];
  if (Array.isArray(field))
    return field
      .map((i) => (typeof i === "string" ? i.trim() : i))
      .filter(Boolean);
  if (typeof field === "string") {
    return field
      .split(",")
      .map((i) => i.trim())
      .filter(Boolean);
  }
  return [];
}

// add teams to the system
const addTeam = async (req, res) => {
  try {
    // Authorization
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const {
      teamName,
      raceCategories,
      bestAchievements,
      sponsors,
      driversRiders,
      otherMembers,
      numberOfRaceParticipated,
      numberOfTrofie,
      numberOfFirstPlaces,
      totalWinningPrizeAmount,
      teamHighlightPhotos,
      teamHighlightVideos,
    } = req.body;

    // Basic validation
    if (!teamName || !teamName.toString().trim()) {
      return res.status(400).json({ message: "teamName is required." });
    }
    const parsedRaceCategories = parseArray(raceCategories);
    if (!parsedRaceCategories.length) {
      return res
        .status(400)
        .json({
          message: "raceCategories is required (comma-separated or array).",
        });
    }

    let bannerPosterUrl;
    let teamLogoUrl;

    if (req.files) {
      if (req.files.bannerPoster && req.files.bannerPoster[0]) {
        bannerPosterUrl = await uploadImageToS3(
          req.files.bannerPoster[0].buffer,
          req.files.bannerPoster[0].originalname
        );
      }
      if (req.files.teamLogo && req.files.teamLogo[0]) {
        teamLogoUrl = await uploadImageToS3(
          req.files.teamLogo[0].buffer,
          req.files.teamLogo[0].originalname
        );
      }
    }

    const newTeam = new Team({
      bannerPoster: bannerPosterUrl || undefined,
      teamLogo: teamLogoUrl || undefined,
      teamName: teamName.toString().trim(),
      raceCategories: parsedRaceCategories,
      bestAchievements: parseArray(bestAchievements),
      sponsors: parseArray(sponsors),
      driversRiders: parseArray(driversRiders),
      otherMembers: parseArray(otherMembers),
      numberOfRaceParticipated: Number(numberOfRaceParticipated) || 0,
      numberOfTrofie: Number(numberOfTrofie) || 0,
      numberOfFirstPlaces: Number(numberOfFirstPlaces) || 0,
      totalWinningPrizeAmount: Number(totalWinningPrizeAmount) || 0,
      teamHighlightPhotos: parseArray(teamHighlightPhotos),
      teamHighlightVideos: parseArray(teamHighlightVideos),
    });

    const savedTeam = await newTeam.save();

    return res
      .status(201)
      .json({ message: "Team added successfully.", data: savedTeam });
  } catch (error) {
    console.error("Add team error:", error);
    return res
      .status(500)
      .json({ message: "Error adding team.", error: error.message });
  }
};

// Fetch all teams (Admin only)
const fetchTeams = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const teams = await Team.find().sort({ createdAt: -1 });
    return res
      .status(200)
      .json({ message: "Teams fetched successfully.", data: teams });
  } catch (error) {
    console.error("Fetch teams error:", error);
    return res
      .status(500)
      .json({ message: "Error fetching teams.", error: error.message });
  }
};

// Fetch team by id (Admin only)
const fetchTeamById = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: "Team not found." });

    return res
      .status(200)
      .json({ message: "Team fetched successfully.", data: team });
  } catch (error) {
    console.error("Fetch team by id error:", error);
    return res
      .status(500)
      .json({ message: "Error fetching team.", error: error.message });
  }
};

// Edit team by id (Admin only)
const editTeam = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: "Team not found." });

    if (req.files) {
      if (req.files.bannerPoster && req.files.bannerPoster[0]) {
        team.bannerPoster = await uploadImageToS3(
          req.files.bannerPoster[0].buffer,
          req.files.bannerPoster[0].originalname
        );
      }
      if (req.files.teamLogo && req.files.teamLogo[0]) {
        team.teamLogo = await uploadImageToS3(
          req.files.teamLogo[0].buffer,
          req.files.teamLogo[0].originalname
        );
      }
    }

    const {
      teamName,
      raceCategories,
      bestAchievements,
      sponsors,
      driversRiders,
      otherMembers,
      numberOfRaceParticipated,
      numberOfTrofie,
      numberOfFirstPlaces,
      totalWinningPrizeAmount,
      teamHighlightPhotos,
      teamHighlightVideos,
    } = req.body;

    if (teamName !== undefined && teamName !== null)
      team.teamName = teamName.toString().trim();
    if (raceCategories !== undefined)
      team.raceCategories = parseArray(raceCategories);
    if (bestAchievements !== undefined)
      team.bestAchievements = parseArray(bestAchievements);
    if (sponsors !== undefined) team.sponsors = parseArray(sponsors);
    if (driversRiders !== undefined)
      team.driversRiders = parseArray(driversRiders);
    if (otherMembers !== undefined)
      team.otherMembers = parseArray(otherMembers);
    if (numberOfRaceParticipated !== undefined)
      team.numberOfRaceParticipated = Number(numberOfRaceParticipated) || 0;
    if (numberOfTrofie !== undefined)
      team.numberOfTrofie = Number(numberOfTrofie) || 0;
    if (numberOfFirstPlaces !== undefined)
      team.numberOfFirstPlaces = Number(numberOfFirstPlaces) || 0;
    if (totalWinningPrizeAmount !== undefined)
      team.totalWinningPrizeAmount = Number(totalWinningPrizeAmount) || 0;
    if (teamHighlightPhotos !== undefined)
      team.teamHighlightPhotos = parseArray(teamHighlightPhotos);
    if (teamHighlightVideos !== undefined)
      team.teamHighlightVideos = parseArray(teamHighlightVideos);

    const updatedTeam = await team.save();
    return res
      .status(200)
      .json({ message: "Team updated successfully.", data: updatedTeam });
  } catch (error) {
    console.error("Edit team error:", error);
    return res
      .status(500)
      .json({ message: "Error updating team.", error: error.message });
  }
};

// Delete team by id (Admin only)
const deleteTeam = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const deletedTeam = await Team.findByIdAndDelete(id);
    if (!deletedTeam)
      return res.status(404).json({ message: "Team not found." });

    return res
      .status(200)
      .json({ message: "Team deleted successfully.", data: deletedTeam });
  } catch (error) {
    console.error("Delete team error:", error);
    return res
      .status(500)
      .json({ message: "Error deleting team.", error: error.message });
  }
};

const addSinglePlayer = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Access denied. Admins only." });

    const { id } = req.params;
    const { name, playerId } = req.body;

    if (!name && !playerId) {
      return res
        .status(400)
        .json({
          message: "Provide either 'name' or 'playerId' in request body.",
        });
    }

    // Ensure team exists
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: "Team not found." });

    if (playerId) {
      const player = await Player.findById(playerId);
      if (!player)
        return res.status(404).json({ message: "Player not found." });

      player.team = team._id;
      await player.save();

      const updatedTeam = await Team.findByIdAndUpdate(
        id,
        { $addToSet: { driversRiders: player.name } },
        { new: true }
      );

      return res.status(200).json({
        message: "Player assigned to team and added to driversRiders.",
        data: { team: updatedTeam, player },
      });
    }

    const trimmedName = String(name).trim();
    if (!trimmedName) return res.status(400).json({ message: "Invalid name." });

    const updatedTeam = await Team.findByIdAndUpdate(
      id,
      { $addToSet: { driversRiders: trimmedName } },
      { new: true }
    );

    return res.status(200).json({
      message: "Driver/Rider added to team.",
      data: updatedTeam,
    });
  } catch (error) {
    console.error("addSinglePlayer error:", error);
    return res
      .status(500)
      .json({ message: "Error adding player.", error: error.message });
  }
};

// delete a player form the database
const deleteSinglePlayer = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Access denied. Admins only." });

    const { id } = req.params;
    const { name, playerId } = req.body;

    if (!name && !playerId) {
      return res
        .status(400)
        .json({
          message: "Provide either 'name' or 'playerId' in request body.",
        });
    }

    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: "Team not found." });

    let removedName = null;
    if (playerId) {
      // Find player and clear team
      const player = await Player.findById(playerId);
      if (!player)
        return res.status(404).json({ message: "Player not found." });

      // store name for removal
      removedName = player.name;

      player.team = null;
      await player.save();

      // remove player's name from driversRiders
      const updatedTeam = await Team.findByIdAndUpdate(
        id,
        { $pull: { driversRiders: removedName } },
        { new: true }
      );

      return res.status(200).json({
        message: "Player unassigned from team and removed from driversRiders.",
        data: { team: updatedTeam, player },
      });
    }

    // remove by name
    const trimmedName = String(name).trim();
    if (!trimmedName) return res.status(400).json({ message: "Invalid name." });

    const updatedTeam = await Team.findByIdAndUpdate(
      id,
      { $pull: { driversRiders: trimmedName } },
      { new: true }
    );

    return res.status(200).json({
      message: "Driver/Rider removed from team.",
      data: updatedTeam,
    });
  } catch (error) {
    console.error("deleteSinglePlayer error:", error);
    return res
      .status(500)
      .json({ message: "Error deleting player.", error: error.message });
  }
};

// add single member to the system
const addSingleTeamMember = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Access denied. Admins only." });

    const { id } = req.params;
    const { name } = req.body;
    if (!name || !String(name).trim())
      return res.status(400).json({ message: "name is required." });

    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: "Team not found." });

    const trimmed = String(name).trim();
    const updatedTeam = await Team.findByIdAndUpdate(
      id,
      { $addToSet: { otherMembers: trimmed } },
      { new: true }
    );

    return res
      .status(200)
      .json({ message: "Other member added.", data: updatedTeam });
  } catch (error) {
    console.error("addSingleTeamMember error:", error);
    return res
      .status(500)
      .json({ message: "Error adding team member.", error: error.message });
  }
};

// delete single team member form database
const deleteSingleTeamMember = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Access denied. Admins only." });

    const { id } = req.params;
    const { name } = req.body;
    if (!name || !String(name).trim())
      return res.status(400).json({ message: "name is required." });

    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: "Team not found." });

    const trimmed = String(name).trim();
    const updatedTeam = await Team.findByIdAndUpdate(
      id,
      { $pull: { otherMembers: trimmed } },
      { new: true }
    );

    return res
      .status(200)
      .json({ message: "Other member removed.", data: updatedTeam });
  } catch (error) {
    console.error("deleteSingleTeamMember error:", error);
    return res
      .status(500)
      .json({ message: "Error deleting team member.", error: error.message });
  }
};

export {
  addTeam,
  fetchTeams,
  fetchTeamById,
  editTeam,
  deleteTeam,
  addSinglePlayer,
  deleteSinglePlayer,
  addSingleTeamMember,
  deleteSingleTeamMember,
};
