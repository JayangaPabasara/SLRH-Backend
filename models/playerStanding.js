import mongoose from "mongoose";

const playerStandingSchema = new mongoose.Schema(
  {
    player: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      required: true,
      unique: true,
    },
    playerName: {
      type: String,
      required: true,
      trim: true,
    },
    points: {
      type: Number,
      required: true,
      default: 0,
      min: 0, 
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

playerStandingSchema.index({ player: 1 }, { unique: true });

playerStandingSchema.index({ points: -1, createdAt: 1 });

playerStandingSchema.virtual("playerData", {
  ref: "Player",
  localField: "player",
  foreignField: "_id",
  justOne: true,
});

playerStandingSchema.statics.getStandingsWithPlayerData = async function () {
  const standings = await this.aggregate([
    {
      $lookup: {
        from: "players",
        localField: "player",
        foreignField: "_id",
        as: "playerDoc",
      },
    },
    { $unwind: { path: "$playerDoc", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        player: 1,
        playerName: { $ifNull: ["$playerDoc.name", "$playerName"] },
        points: 1,
        createdAt: 1,
        updatedAt: 1,
        playerDoc: {
          _id: "$playerDoc._id",
          name: "$playerDoc.name",
          teamName: "$playerDoc.teamName",
          profilePicture: "$playerDoc.profilePicture",
          bestAchievement: { $arrayElemAt: ["$playerDoc.bestAchievements", 0] },
          numberOfTrophies: "$playerDoc.numberOfTrophies",
          raceCategory: "$playerDoc.raceCategory",
        },
      },
    },
    { $sort: { points: -1, createdAt: 1 } },
  ]);

  // Assign rank manually
  let rank = 1;
  let lastPoints = null;
  standings.forEach((s, idx) => {
    if (lastPoints !== null && s.points < lastPoints) {
      rank = idx + 1; 
    }
    s.rank = rank;
    lastPoints = s.points;
  });

  return standings;
};

// Static method to update or create player standing
playerStandingSchema.statics.updatePlayerStanding = async function (
  playerId,
  playerName,
  pointsToAdd,
  session = null
) {
  const options = {
    upsert: true,
    new: true,
    setDefaultsOnInsert: true,
  };

  if (session) {
    options.session = session;
  }

  return this.findOneAndUpdate(
    { player: playerId },
    {
      $inc: { points: pointsToAdd },
      $setOnInsert: {
        player: playerId,
        playerName: playerName,
      },
    },
    options
  );
};

playerStandingSchema.methods.addPoints = async function (pointsToAdd) {
  this.points += pointsToAdd;
  return this.save();
};

playerStandingSchema.pre("save", function (next) {
  if (this.points < 0) {
    this.points = 0;
  }
  next();
});

const PlayerStanding = mongoose.model("PlayerStanding", playerStandingSchema);

export default PlayerStanding;
