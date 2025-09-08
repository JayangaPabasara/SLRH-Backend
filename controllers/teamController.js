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
      return res.status(400).json({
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
      return res.status(400).json({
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

      // remove player's name from player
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

//public functions
// Fetch all teams for public (no auth required)
const fetchPublicTeams = async (req, res) => {
  try {
    const {
      category,
      search,
      limit = 50,
      page = 1,
      sort = "createdAt",
    } = req.query;

    // Build query
    let query = {};

    // Category filter
    if (category) {
      query.raceCategories = { $in: [category] };
    }

    // Search filter
    if (search) {
      const searchRegex = new RegExp(search, "i");
      query.$or = [
        { teamName: searchRegex },
        { driversRiders: { $in: [searchRegex] } },
        { otherMembers: { $in: [searchRegex] } },
      ];
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Sort options
    let sortOption = {};
    switch (sort) {
      case "name":
        sortOption = { teamName: 1 };
        break;
      case "trophies":
        sortOption = { numberOfTrofie: -1 };
        break;
      case "rating":
        sortOption = { averageRating: -1 };
        break;
      default:
        sortOption = { createdAt: -1 };
    }

    const teams = await Team.find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit))
      .populate("fanRatings.fan", "name email");

    const total = await Team.countDocuments(query);

    return res.status(200).json({
      success: true,
      message: "Public teams fetched successfully.",
      data: teams,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / parseInt(limit)),
        count: teams.length,
        totalItems: total,
      },
    });
  } catch (error) {
    console.error("Fetch public teams error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching teams.",
      error: error.message,
    });
  }
};

// Fetch single team by ID for public (no auth required)
const fetchPublicTeamById = async (req, res) => {
  try {
    const { id } = req.params;

    const team = await Team.findById(id).populate(
      "fanRatings.fan",
      "fullName email profilePicture"
    );

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Team fetched successfully.",
      data: team,
    });
  } catch (error) {
    console.error("Fetch public team by id error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching team.",
      error: error.message,
    });
  }
};

// Get public filters for teams
const getPublicTeamFilters = async (req, res) => {
  try {
    // Get all unique categories
    const categories = await Team.distinct("raceCategories");

    // Get stats
    const stats = await Team.aggregate([
      {
        $group: {
          _id: null,
          totalTeams: { $sum: 1 },
          totalTrophies: { $sum: "$numberOfTrofie" },
          totalRaces: { $sum: "$numberOfRaceParticipated" },
          avgRating: { $avg: { $avg: "$fanRatings.rating" } },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      message: "Filters fetched successfully.",
      data: {
        categories: categories.filter(Boolean).sort(),
        stats: stats[0] || {
          totalTeams: 0,
          totalTrophies: 0,
          totalRaces: 0,
          avgRating: 0,
        },
      },
    });
  } catch (error) {
    console.error("Get public team filters error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching filters.",
      error: error.message,
    });
  }
};

// Public - Add rating to team
const publicAddTeamRating = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment, fan } = req.body;

    // Validation
    if (!rating || rating < 1 || rating > 5) {
      return res
        .status(400)
        .json({ message: "Rating must be between 1 and 5." });
    }

    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    // Initialize fanRatings if undefined
    team.fanRatings = team.fanRatings || [];

    // Add new rating (fan or anonymous)
    team.fanRatings.push({
      fan: fan || null,
      rating: Number(rating),
      comment: comment || "",
      createdAt: new Date(),
    });

    await team.save();

    // Optionally, calculate rating summary
    const ratingCount = team.fanRatings.length;
    const ratingAvg =
      ratingCount > 0
        ? (
            team.fanRatings.reduce((sum, r) => sum + r.rating, 0) / ratingCount
          ).toFixed(1)
        : 0;

    return res.status(200).json({
      message: "Rating added successfully.",
      data: { ratingAvg, ratingCount },
    });
  } catch (error) {
    console.error("publicAddTeamRating error:", error);
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

// Get team ratings (public)
const getTeamRatings = async (req, res) => {
  try {
    const { id } = req.params;
    const { limit = 10, page = 1 } = req.query;

    const team = await Team.findById(id).populate("fanRatings.fan", "name");

    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found.",
      });
    }

    // Sort ratings by date (newest first)
    const sortedRatings = team.fanRatings
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice((page - 1) * limit, page * limit);

    // Calculate statistics
    const totalRatings = team.fanRatings.length;
    const averageRating =
      totalRatings > 0
        ? team.fanRatings.reduce((sum, r) => sum + r.rating, 0) / totalRatings
        : 0;

    const ratingDistribution = [1, 2, 3, 4, 5].map((star) => ({
      star,
      count: team.fanRatings.filter((r) => r.rating === star).length,
      percentage:
        totalRatings > 0
          ? (
              (team.fanRatings.filter((r) => r.rating === star).length /
                totalRatings) *
              100
            ).toFixed(1)
          : 0,
    }));

    return res.status(200).json({
      success: true,
      message: "Team ratings fetched successfully.",
      data: {
        ratings: sortedRatings,
        statistics: {
          totalRatings,
          averageRating: parseFloat(averageRating.toFixed(1)),
          distribution: ratingDistribution,
        },
        pagination: {
          current: parseInt(page),
          total: Math.ceil(totalRatings / parseInt(limit)),
          count: sortedRatings.length,
          totalItems: totalRatings,
        },
      },
    });
  } catch (error) {
    console.error("Get team ratings error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching ratings.",
      error: error.message,
    });
  }
};

// Delete team rating (only by the fan who created it or admin)
const deleteTeamRating = async (req, res) => {
  try {
    const { id, ratingId } = req.params;

    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found.",
      });
    }

    const ratingIndex = team.fanRatings.findIndex(
      (r) => r._id.toString() === ratingId
    );

    if (ratingIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Rating not found.",
      });
    }

    const rating = team.fanRatings[ratingIndex];

    // Check authorization
    if (req.user) {
      const isAdmin = req.user.role === "Admin";
      const isOwner = rating.fan && rating.fan.toString() === req.user.id;

      if (!isAdmin && !isOwner) {
        return res.status(403).json({
          success: false,
          message: "You can only delete your own ratings.",
        });
      }
    } else {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Remove the rating
    team.fanRatings.splice(ratingIndex, 1);
    const updatedTeam = await team.save();

    return res.status(200).json({
      success: true,
      message: "Rating deleted successfully.",
      data: updatedTeam,
    });
  } catch (error) {
    console.error("Delete team rating error:", error);
    return res.status(500).json({
      success: false,
      message: "Error deleting rating.",
      error: error.message,
    });
  }
};

// Get team statistics (public)
const getTeamStatistics = async (req, res) => {
  try {
    const stats = await Team.aggregate([
      {
        $group: {
          _id: null,
          totalTeams: { $sum: 1 },
          totalTrophies: { $sum: "$numberOfTrofie" },
          totalFirstPlaces: { $sum: "$numberOfFirstPlaces" },
          totalRaces: { $sum: "$numberOfRaceParticipated" },
          totalPrizeAmount: { $sum: "$totalWinningPrizeAmount" },
          avgRating: { $avg: { $avg: "$fanRatings.rating" } },
        },
      },
    ]);

    // Get top teams by different metrics
    const topByTrophies = await Team.find()
      .sort({ numberOfTrofie: -1 })
      .limit(5)
      .select("teamName numberOfTrofie teamLogo");

    const topByRating = await Team.aggregate([
      {
        $addFields: {
          averageRating: { $avg: "$fanRatings.rating" },
          ratingCount: { $size: "$fanRatings" },
        },
      },
      {
        $match: { ratingCount: { $gte: 3 } },
      },
      {
        $sort: { averageRating: -1 },
      },
      {
        $limit: 5,
      },
      {
        $project: {
          teamName: 1,
          teamLogo: 1,
          averageRating: 1,
          ratingCount: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      message: "Team statistics fetched successfully.",
      data: {
        overview: stats[0] || {
          totalTeams: 0,
          totalTrophies: 0,
          totalFirstPlaces: 0,
          totalRaces: 0,
          totalPrizeAmount: 0,
          avgRating: 0,
        },
        topTeams: {
          byTrophies: topByTrophies,
          byRating: topByRating,
        },
      },
    });
  } catch (error) {
    console.error("Get team statistics error:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching statistics.",
      error: error.message,
    });
  }
};

// Search teams with advanced filtering (public)
const searchTeams = async (req, res) => {
  try {
    const {
      q,
      category,
      minRating,
      maxRating,
      minTrophies,
      hasAchievements,
      sortBy = "relevance",
      limit = 20,
      page = 1,
    } = req.query;

    let query = {};
    let sortOption = {};

    // General search
    if (q) {
      const searchRegex = new RegExp(q, "i");
      query.$or = [
        { teamName: searchRegex },
        { driversRiders: { $in: [searchRegex] } },
        { otherMembers: { $in: [searchRegex] } },
        { raceCategories: { $in: [searchRegex] } },
        { bestAchievements: { $in: [searchRegex] } },
      ];
    }

    // Category filter
    if (category) {
      query.raceCategories = { $in: [category] };
    }

    // Trophy filter
    if (minTrophies) {
      query.numberOfTrofie = { $gte: parseInt(minTrophies) };
    }

    // Has achievements filter
    if (hasAchievements === "true") {
      query.bestAchievements = { $exists: true, $ne: [] };
    }

    let pipeline = [{ $match: query }];

    // Add average rating calculation
    pipeline.push({
      $addFields: {
        averageRating: {
          $cond: {
            if: { $gt: [{ $size: "$fanRatings" }, 0] },
            then: { $avg: "$fanRatings.rating" },
            else: 0,
          },
        },
        ratingCount: { $size: "$fanRatings" },
      },
    });

    // Rating filters
    if (minRating) {
      pipeline.push({
        $match: { averageRating: { $gte: parseFloat(minRating) } },
      });
    }

    if (maxRating) {
      pipeline.push({
        $match: { averageRating: { $lte: parseFloat(maxRating) } },
      });
    }

    // Sorting
    switch (sortBy) {
      case "name":
        sortOption = { teamName: 1 };
        break;
      case "rating":
        sortOption = { averageRating: -1, ratingCount: -1 };
        break;
      case "trophies":
        sortOption = { numberOfTrofie: -1 };
        break;
      case "races":
        sortOption = { numberOfRaceParticipated: -1 };
        break;
      case "newest":
        sortOption = { createdAt: -1 };
        break;
      default:
        if (q) {
          // For search relevance, prioritize name matches
          pipeline.push({
            $addFields: {
              relevanceScore: {
                $cond: {
                  if: {
                    $regexMatch: { input: "$teamName", regex: q, options: "i" },
                  },
                  then: 10,
                  else: 1,
                },
              },
            },
          });
          sortOption = { relevanceScore: -1, averageRating: -1 };
        } else {
          sortOption = { averageRating: -1, numberOfTrofie: -1 };
        }
    }

    pipeline.push({ $sort: sortOption });

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    pipeline.push({ $skip: skip });
    pipeline.push({ $limit: parseInt(limit) });

    // Populate fan details
    pipeline.push({
      $lookup: {
        from: "fans",
        localField: "fanRatings.fan",
        foreignField: "_id",
        as: "fanDetails",
      },
    });

    const teams = await Team.aggregate(pipeline);

    // Get total count for pagination
    const countPipeline = [
      { $match: query },
      {
        $addFields: {
          averageRating: {
            $cond: {
              if: { $gt: [{ $size: "$fanRatings" }, 0] },
              then: { $avg: "$fanRatings.rating" },
              else: 0,
            },
          },
        },
      },
    ];

    if (minRating) {
      countPipeline.push({
        $match: { averageRating: { $gte: parseFloat(minRating) } },
      });
    }

    if (maxRating) {
      countPipeline.push({
        $match: { averageRating: { $lte: parseFloat(maxRating) } },
      });
    }

    countPipeline.push({ $count: "total" });

    const countResult = await Team.aggregate(countPipeline);
    const total = countResult[0]?.total || 0;

    return res.status(200).json({
      success: true,
      message: "Teams search completed successfully.",
      data: teams,
      pagination: {
        current: parseInt(page),
        total: Math.ceil(total / parseInt(limit)),
        count: teams.length,
        totalItems: total,
      },
      filters: {
        query: q,
        category,
        minRating,
        maxRating,
        minTrophies,
        hasAchievements,
        sortBy,
      },
    });
  } catch (error) {
    console.error("Search teams error:", error);
    return res.status(500).json({
      success: false,
      message: "Error searching teams.",
      error: error.message,
    });
  }
};

// Toggle vote for a team
const toggleTeamVote = async (req, res) => {
  try {
    const { id: teamId } = req.params;
    const userIdFromReq = req.user?.id || req.user?._id || req.user?.userId;
    const userId = userIdFromReq;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required to vote.",
      });
    }

    if (!mongoose.isValidObjectId(teamId)) {
      return res.status(400).json({ message: "Invalid team id." });
    }

    // Find the team
    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    // Check if user already voted
    const existingVoteIndex = team.votes
      ? team.votes.findIndex((vote) => String(vote.userId) === String(userId))
      : -1;

    let userVoted = false;
    let voteCount = team.votes ? team.votes.length : 0;

    if (existingVoteIndex > -1) {
      // Remove existing vote
      team.votes.splice(existingVoteIndex, 1);
      voteCount--;
    } else {
      // Add new vote
      if (!team.votes) team.votes = [];
      team.votes.push({
        userId: new mongoose.Types.ObjectId(userId),
        createdAt: new Date(),
      });
      voteCount++;
      userVoted = true;
    }

    await team.save();

    return res.status(200).json({
      message: userVoted
        ? "Vote added successfully."
        : "Vote removed successfully.",
      data: {
        userVoted,
        voteCount,
      },
    });
  } catch (error) {
    console.error("Toggle team vote error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Get team votes
const getTeamVotes = async (req, res) => {
  try {
    const { id: teamId } = req.params;

    if (!mongoose.isValidObjectId(teamId)) {
      return res.status(400).json({ message: "Invalid team id." });
    }

    const team = await Team.findById(teamId)
      .populate("votes.userId", "fullName profilePicture")
      .select("votes");

    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    return res.status(200).json({
      message: "Team votes fetched successfully.",
      data: {
        voteCount: team.votes ? team.votes.length : 0,
        votes: team.votes || [],
      },
    });
  } catch (error) {
    console.error("Get team votes error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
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
  fetchPublicTeams,
  fetchPublicTeamById,
  getPublicTeamFilters,
  publicAddTeamRating,
  getTeamRatings,
  deleteTeamRating,
  getTeamStatistics,
  searchTeams,
  toggleTeamVote,
  getTeamVotes,
};
