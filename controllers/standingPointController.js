import StandingPointAllocation from "../models/standingPointAlocation.js";
import Player from "../models/player.js";

//  Get all point criteria
const fetchAllPointAllocations = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const points = await StandingPointAllocation.find().sort({ point: -1 });
    res.status(200).json({
      message: "Point allocations fetched successfully",
      data: points,
    });
  } catch (error) {
    res.status(500).json({ message: "Error fetching criteria", error });
  }
};

//  Add new criteria
const createPointAllocation = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { achievementOrPosition, point } = req.body;

    const newCriteria = new StandingPointAllocation({
      achievementOrPosition,
      point,
    });

    await newCriteria.save();

    res
      .status(201)
      .json({ message: "Criteria added successfully", data: newCriteria });
  } catch (error) {
    res.status(500).json({ message: "Error creating criteria", error });
  }
};

//  Update existing criteria
const editPointAllocation = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { id } = req.params;
    const { achievementOrPosition, point } = req.body;

    const updatedCriteria = await StandingPointAllocation.findByIdAndUpdate(
      id,
      { achievementOrPosition, point },
      { new: true, runValidators: true }
    );

    if (!updatedCriteria) {
      return res.status(404).json({ message: "Criteria not found" });
    }

    res
      .status(200)
      .json({ message: "Criteria updated", data: updatedCriteria });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error updating criteria", error: error.message });
  }
};

//  Delete a criteria
const deletePointAllocation = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { id } = req.params;

    const deleted = await StandingPointAllocation.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ message: "Criteria not found" });
    }

    res.status(200).json({ message: "Criteria deleted successfully" });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error deleting criteria", error: error.message });
  }
};

//create championshipboard
const createChampionshipBoard = async (req, res) => {
  try {
    // check for admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    // Fetch all players with their team info
    const players = await Player.find({
      championshipNames: { $exists: true, $ne: [] },
    }).populate("team", "name");

    let results = [];

    players.forEach((player) => {
      player.championshipNames.forEach((champName) => {
        const categoryMatch = champName.match(/\(([^)]+)\)/);
        const category = categoryMatch ? categoryMatch[1] : null;

        const yearMatch = champName.match(/(\d{4})/);
        const year = yearMatch ? parseInt(yearMatch[1], 10) : null;

        results.push({
          championshipName: champName,
          playerName: player.name,
          raceCategory: category,
          team: player.team ? player.team.name : null,
          date: year ? new Date(year, 0, 1) : null,
        });
      });
    });

    // Sort by descending year
    results.sort((a, b) => {
      if (!a.date && !b.date) return 0;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return b.date - a.date;
    });

    res.status(200).json({
      message: "Championship board created successfully",
      data: results,
    });
  } catch (error) {
    console.error("Error creating championship board:", error);
    res.status(500).json({
      message: "Error creating championship board",
      error: error.message,
    });
  }
};

export {
  fetchAllPointAllocations,
  createPointAllocation,
  editPointAllocation,
  deletePointAllocation,
  createChampionshipBoard,
};
