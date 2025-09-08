import Player from "../models/player.js";
import Team from "../models/team.js";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";
import sharp from "sharp";
import s3 from "../utils/s3.js";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = "https://d1e47042byy34l.cloudfront.net";

const uploadToS3 = async (file, folder = "") => {
  const extension = file.mimetype.split("/")[1];
  const filename = `${folder}${uuidv4()}.${extension}`;

  let buffer = file.buffer;

  // Optimize images
  if (file.mimetype.startsWith("image/")) {
    buffer = await sharp(file.buffer)
      .resize(1280)
      .jpeg({ quality: 80 })
      .toBuffer();
  }

  const params = {
    Bucket: BUCKET_NAME,
    Key: filename,
    Body: buffer,
    ContentType: file.mimetype,
  };

  const command = new PutObjectCommand(params);
  await s3.send(command);

  return `${CDN_URL}/${filename}`;
};

const addPlayer = async (req, res) => {
  try {
    // Authorization check
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const playerData = { ...req.body }; 

    if (!playerData.team) {
      return res.status(409).json({
        message: "Please Select A Team.",
      });
    }

    // If team id provided, fetch team and set teamName
    if (playerData.team) {
      const teamDoc = await Team.findById(playerData.team).lean();
      if (!teamDoc) {
        return res.status(404).json({ message: "Selected team not found." });
      }
      playerData.teamName = teamDoc.teamName;
    }

    // Duplicate license check
    const existingPlayer = await Player.findOne({
      licenseSerialNumber: playerData.licenseSerialNumber,
    });

    if (existingPlayer) {
      return res.status(409).json({
        message: "A player with this license serial number already exists.",
      });
    }

    // Handle file uploads
    if (req.files) {
      if (req.files.profilePicture) {
        playerData.profilePicture = await uploadToS3(
          req.files.profilePicture[0],
          "players/"
        );
      }

      if (req.files.licenseCardImage) {
        playerData.licenseCardImage = await uploadToS3(
          req.files.licenseCardImage[0],
          "licenses/"
        );
      }

      if (req.files.medicalReportImage) {
        playerData.medicalReportImage = await uploadToS3(
          req.files.medicalReportImage[0],
          "medical/"
        );
      }

      if (req.files.highlightPhotos) {
        const photos = await Promise.all(
          req.files.highlightPhotos.map((file) =>
            uploadToS3(file, "highlight/photos/")
          )
        );
        playerData.highlightPhotos = photos;
      }

      if (req.files.highlightVideos) {
        const videos = await Promise.all(
          req.files.highlightVideos.map((file) =>
            uploadToS3(file, "highlight/videos/")
          )
        );
        playerData.highlightVideos = videos;
      }
    }

    // Create and save
    const newPlayer = new Player(playerData);
    const savedPlayer = await newPlayer.save();

    return res.status(201).json({
      message: "Player added successfully.",
      data: savedPlayer,
    });
  } catch (error) {
    console.error("Upload error:", error);

    if (error.name === "ValidationError") {
      const errors = Object.keys(error.errors).reduce((acc, key) => {
        acc[key] = error.errors[key].message;
        return acc;
      }, {});
      return res.status(400).json({
        message: "Player validation failed",
        errors,
      });
    }

    return res.status(500).json({
      message: "Error adding player.",
      error: error.message,
    });
  }
};

// Fetch all players (Admin only)
const fetchPlayers = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const players = await Player.find()
      .populate({ path: "team", select: "teamName" })
      .lean();
    res.status(200).json({
      message: "Players fetched successfully.",
      data: players,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching players.",
      error: error.message,
    });
  }
};

// Fetch a single player by ID (Admin only)
const fetchPlayerById = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const playerId = req.params.id;
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({
        message: "Player not found.",
      });
    }

    res.status(200).json({
      message: "Player fetched successfully.",
      data: player,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching player.",
      error: error.message,
    });
  }
};

const deleteFromS3 = async (cdnUrl) => {
  if (!cdnUrl) return;

  // Extract the S3 key from the full CDN URL
  const key = cdnUrl.replace(`${CDN_URL}/`, "");
  if (!key) return;

  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await s3.send(command);
};

// EditPlayer
const editPlayer = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const playerId = req.params.id;
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ message: "Player not found." });
    }

    const playerData = req.body;

    // Handle file updates
    if (req.files) {
      // profilePicture
      if (req.files.profilePicture) {
        if (player.profilePicture) await deleteFromS3(player.profilePicture);

        playerData.profilePicture = await uploadToS3(
          req.files.profilePicture[0],
          "players/"
        );
      }

      // licenseCardImage
      if (req.files.licenseCardImage) {
        if (player.licenseCardImage)
          await deleteFromS3(player.licenseCardImage);
        playerData.licenseCardImage = await uploadToS3(
          req.files.licenseCardImage[0],
          "licenses/"
        );
      }

      // medicalReportImage
      if (req.files.medicalReportImage) {
        if (player.medicalReportImage)
          await deleteFromS3(player.medicalReportImage);
        playerData.medicalReportImage = await uploadToS3(
          req.files.medicalReportImage[0],
          "medical/"
        );
      }

      // highlightPhotos
      if (req.files.highlightPhotos) {
        if (player.highlightPhotos && player.highlightPhotos.length > 0) {
          const deletePhotos = player.highlightPhotos.map((photoUrl) =>
            deleteFromS3(photoUrl)
          );
          await Promise.all(deletePhotos);
        }

        const photos = await Promise.all(
          req.files.highlightPhotos.map((file) =>
            uploadToS3(file, "highlight/photos/")
          )
        );
        playerData.highlightPhotos = photos;
      }

      // highlightVideos
      if (req.files.highlightVideos) {
        if (player.highlightVideos && player.highlightVideos.length > 0) {
          const deleteVideos = player.highlightVideos.map((videoUrl) =>
            deleteFromS3(videoUrl)
          );
          await Promise.all(deleteVideos);
        }

        const videos = await Promise.all(
          req.files.highlightVideos.map((file) =>
            uploadToS3(file, "highlight/videos/")
          )
        );
        playerData.highlightVideos = videos;
      }
    }

    Object.assign(player, playerData);
    const updatedPlayer = await player.save();

    res.status(200).json({
      message: "Player updated successfully.",
      data: updatedPlayer,
    });
  } catch (error) {
    console.error("Error updating player:", error);
    res.status(500).json({
      message: "Error updating player.",
      error: error.message,
    });
  }
};

// deletePlayer
const deletePlayer = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const playerId = req.params.id;
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ message: "Player not found." });
    }

    const deletePromises = [];

    if (player.profilePicture)
      deletePromises.push(deleteFromS3(player.profilePicture));
    if (player.licenseCardImage)
      deletePromises.push(deleteFromS3(player.licenseCardImage));
    if (player.medicalReportImage)
      deletePromises.push(deleteFromS3(player.medicalReportImage));

    if (player.highlightPhotos && player.highlightPhotos.length > 0) {
      player.highlightPhotos.forEach((url) =>
        deletePromises.push(deleteFromS3(url))
      );
    }

    if (player.highlightVideos && player.highlightVideos.length > 0) {
      player.highlightVideos.forEach((url) =>
        deletePromises.push(deleteFromS3(url))
      );
    }

    await Promise.all(deletePromises);

    await player.deleteOne();

    res.status(200).json({ message: "Player deleted successfully." });
  } catch (error) {
    console.error("Error deleting player:", error);
    res.status(500).json({
      message: "Error deleting player.",
      error: error.message,
    });
  }
};

// Highlight photo helpers
// Add single photo
const addHighlightPhoto = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(req.params.playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    if (!req.file)
      return res.status(400).json({ message: "No file uploaded." });

    const photoUrl = await uploadToS3(req.file, "highlight/photos/");
    player.highlightPhotos = player.highlightPhotos || [];
    player.highlightPhotos.push(photoUrl);

    await player.save();
    res
      .status(200)
      .json({ message: "Photo added.", data: player.highlightPhotos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Edit single photo by index
const editHighlightPhoto = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    if (!req.file)
      return res.status(400).json({ message: "No file uploaded." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightPhotos.length)
      return res.status(400).json({ message: "Invalid index." });

    await deleteFromS3(player.highlightPhotos[idx]);
    player.highlightPhotos[idx] = await uploadToS3(
      req.file,
      "highlight/photos/"
    );
    await player.save();

    res
      .status(200)
      .json({ message: "Photo updated.", data: player.highlightPhotos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete single photo by index
const deleteHighlightPhoto = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightPhotos.length)
      return res.status(400).json({ message: "Invalid index." });

    await deleteFromS3(player.highlightPhotos[idx]);
    player.highlightPhotos.splice(idx, 1);
    await player.save();

    res
      .status(200)
      .json({ message: "Photo deleted.", data: player.highlightPhotos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Add single video
const addHighlightVideo = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(req.params.playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const { url } = req.body;
    if (!url)
      return res.status(400).json({ message: "Video URL is required." });

    player.highlightVideos = player.highlightVideos || [];
    player.highlightVideos.push(url);
    await player.save();

    res
      .status(200)
      .json({ message: "Video added.", data: player.highlightVideos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Edit single video by index
const editHighlightVideo = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightVideos.length)
      return res.status(400).json({ message: "Invalid index." });

    const { url } = req.body;
    if (!url)
      return res.status(400).json({ message: "Video URL is required." });

    player.highlightVideos[idx] = url;
    await player.save();

    res
      .status(200)
      .json({ message: "Video updated.", data: player.highlightVideos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete single video by index
const deleteHighlightVideo = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightVideos.length)
      return res.status(400).json({ message: "Invalid index." });

    player.highlightVideos.splice(idx, 1);
    await player.save();

    res
      .status(200)
      .json({ message: "Video deleted.", data: player.highlightVideos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper to compute rating summary
const computeRatingSummary = (player) => {
  const ratings = (player.fanRatings || [])
    .map((r) => r.rating)
    .filter(Boolean);
  const ratingCount = ratings.length;
  const ratingAvg = ratingCount
    ? ratings.reduce((a, b) => a + b, 0) / ratingCount
    : 0;
  return {
    ratingAvg: Number(ratingAvg.toFixed(2)),
    ratingCount,
  };
};

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Public functions - No authentications for frontend data feching
// Publicaly fetch players
const publicFetchPlayers = async (req, res) => {
  try {
    const { page = 1, limit = 12, team, category, search, sort } = req.query;
    const query = {};

    if (team) query.team = team;
    if (search) query.name = { $regex: escapeRegex(search), $options: "i" };

    if (category) {
      const esc = escapeRegex(category.trim());
      const csvRegex = new RegExp(`(^|\\s*,\\s*)${esc}(\\s*,|$)`, "i");
      query.$or = [
        { raceCategory: category },
        { raceCategory: { $regex: csvRegex } },
      ];
    }

    let sortObj = {};
    if (sort === "ratingDesc") sortObj = { "ratingSummary.ratingAvg": -1 };
    else if (sort === "nameAsc") sortObj = { name: 1 };
    else if (sort === "nameDesc") sortObj = { name: -1 };
    else if (sort === "newest") sortObj = { createdAt: -1 };
    else sortObj = { isFeatured: -1, "ratingSummary.ratingAvg": -1 };

    const skip = (Number(page) - 1) * Number(limit);
    const players = await Player.find(query)
      .sort(sortObj)
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const playersWithRatings = players.map((p) => {
      const ratingSummary = computeRatingSummary(p);
      return {
        ...p,
        ratingSummary,
      };
    });

    const total = await Player.countDocuments(query);

    return res.status(200).json({
      message: "Players fetched",
      data: playersWithRatings,
      meta: { total, page: Number(page), limit: Number(limit) },
    });
  } catch (err) {
    console.error("publicFetchPlayers error", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

const processEmptyArrayField = (field) => {
  if (!field) return [];
  if (Array.isArray(field)) {
    return field
      .map((f) => {
        try {
          const parsed = JSON.parse(f);
          if (Array.isArray(parsed)) return parsed;
          return f;
        } catch {
          return f;
        }
      })
      .flat()
      .filter((f) => f && f !== "[]");
  }
  return [];
};

// fetch player by id publicaly
const publicFetchPlayerById = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ObjectId format first
    if (
      !id ||
      id === "[]" ||
      id === "" ||
      id === "undefined" ||
      id === "null"
    ) {
      return res.status(400).json({
        message: "Invalid player ID provided",
        error: "Player ID is required and must be a valid ObjectId",
      });
    }

    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({
        message: "Invalid player ID format",
        error: "Player ID must be a valid 24-character hexadecimal ObjectId",
      });
    }

    const player = await Player.findById(id)
      .populate({ path: "team", select: "teamName" })
      .populate({
        path: "fanRatings.fan",
        select: "fullName profilePicture",
      })
      .lean();

    if (!player) {
      return res.status(404).json({ message: "Player not found" });
    }

    const processCommaSeparatedField = (field) => {
      if (!field) return [];
      if (Array.isArray(field)) return field;
      if (typeof field === "string") {
        if (field.startsWith("[") && field.endsWith("]")) {
          try {
            const parsed = JSON.parse(field);
            return Array.isArray(parsed) ? parsed : [field];
          } catch {
            return field
              .split(",")
              .map((item) => item.trim())
              .filter((item) => item);
          }
        }
        return field
          .split(",")
          .map((item) => item.trim())
          .filter((item) => item);
      }
      return [field.toString()];
    };

    // Process the comma-separated fields
    const processedPlayer = {
      ...player,
      bestAchievements: processCommaSeparatedField(player.bestAchievements),
      sponsors: processCommaSeparatedField(player.sponsors),
      championshipNames: processCommaSeparatedField(player.championshipNames),
      highlightPhotos: processEmptyArrayField(player.highlightPhotos),
      highlightVideos: processEmptyArrayField(player.highlightVideos),
    };

    // Map ratings with fan details
    const ratings = (processedPlayer.fanRatings || []).map((r) => ({
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      fan: r.fan
        ? {
            _id: r.fan._id,
            name: r.fan.fullName,
            profilePicture: r.fan.profilePicture,
          }
        : null,
    }));

    const ratingSummary = computeRatingSummary(processedPlayer);

    return res.status(200).json({
      message: "Player fetched successfully",
      data: {
        ...processedPlayer,
        ratingSummary,
        ratings,
      },
    });
  } catch (error) {
    console.error("publicFetchPlayerById Error:", error);

    // Handle specific MongoDB casting errors
    if (error.name === "CastError" && error.kind === "ObjectId") {
      return res.status(400).json({
        message: "Invalid player ID format",
        error: "The provided ID is not a valid ObjectId format",
      });
    }

    return res.status(500).json({
      message: "Server error while fetching player data",
      error: error.message,
    });
  }
};

// get filters
const publicFetchFilters = async (req, res) => {
  try {
    // Teams: return id + name
    const teams = await Team.find({}, { teamName: 1 }).lean();

    // Categories: fetch distinct strings and split comma-separated values
    const rawCategories = await Player.distinct("raceCategory"); 

    // Split comma-separated entries, trim whitespace and remove empty items
    const splitCategories = rawCategories.flatMap((c) => {
      if (!c && c !== "") return []; 
      return String(c)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    });

    // Remove duplicates 
    const uniqueCategories = [...new Set(splitCategories)];

    const featured = await Player.find({ isFeatured: true })
      .limit(6)
      .select("name profilePicture teamName raceCategory")
      .lean();

    return res.status(200).json({
      message: "Filters fetched (public).",
      data: {
        teams: teams.map((t) => ({ _id: t._id, teamName: t.teamName })),
        categories: uniqueCategories,
        featured,
      },
    });
  } catch (error) {
    console.error("publicFetchFilters", error);
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

// add rating
const publicAddRating = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, comment, fan } = req.body;

    if (!rating || rating < 1 || rating > 5)
      return res.status(400).json({ message: "Rating must be 1-5" });

    const player = await Player.findById(id);
    if (!player) return res.status(404).json({ message: "Player not found" });

    player.fanRatings = player.fanRatings || [];
    player.fanRatings.push({
      fan: fan || null,
      rating: Number(rating),
      comment: comment || "",
      createdAt: new Date(),
    });

    await player.save();

    const { ratingAvg, ratingCount } = computeRatingSummary(player.toObject());

    return res.status(200).json({
      message: "Rating added.",
      data: { ratingAvg, ratingCount },
    });
  } catch (error) {
    console.error("publicAddRating", error);
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

// Toggle vote for a player (add/remove vote)
const togglePlayerVote = async (req, res) => {
  try {
    const { id: playerId } = req.params;
    const userIdFromReq = req.user?.id || req.user?._id || req.user?.userId;
    const userId = userIdFromReq;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required to vote.",
      });
    }

    if (!mongoose.isValidObjectId(playerId)) {
      return res.status(400).json({ message: "Invalid player id." });
    }

    // Find the player
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ message: "Player not found." });
    }

    // Check if user already voted
    const existingVoteIndex = player.votes
      ? player.votes.findIndex((vote) => String(vote.userId) === String(userId))
      : -1;

    let userVoted = false;
    let voteCount = player.votes ? player.votes.length : 0;

    if (existingVoteIndex > -1) {
      // Remove existing vote
      player.votes.splice(existingVoteIndex, 1);
      voteCount--;
    } else {
      // Add new vote
      if (!player.votes) player.votes = [];
      player.votes.push({
        userId: new mongoose.Types.ObjectId(userId),
        createdAt: new Date(),
      });
      voteCount++;
      userVoted = true;
    }

    await player.save();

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
    console.error("Toggle player vote error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Get player votes
const getPlayerVotes = async (req, res) => {
  try {
    const { id: playerId } = req.params;

    if (!mongoose.isValidObjectId(playerId)) {
      return res.status(400).json({ message: "Invalid player id." });
    }

    const player = await Player.findById(playerId)
      .populate("votes.userId", "fullName profilePicture")
      .select("votes");

    if (!player) {
      return res.status(404).json({ message: "Player not found." });
    }

    return res.status(200).json({
      message: "Player votes fetched successfully.",
      data: {
        voteCount: player.votes ? player.votes.length : 0,
        votes: player.votes || [],
      },
    });
  } catch (error) {
    console.error("Get player votes error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export {
  addPlayer,
  fetchPlayers,
  fetchPlayerById,
  editPlayer,
  deletePlayer,
  addHighlightPhoto,
  editHighlightPhoto,
  deleteHighlightPhoto,
  addHighlightVideo,
  editHighlightVideo,
  deleteHighlightVideo,
  publicFetchPlayers,
  publicFetchPlayerById,
  publicFetchFilters,
  publicAddRating,
  togglePlayerVote,
  getPlayerVotes,
};
