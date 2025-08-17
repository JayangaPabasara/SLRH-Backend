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
      min: 0, // Points cannot be negative
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Ensure unique constraint on player field
playerStandingSchema.index({ player: 1 }, { unique: true });

// Add a compound index for efficient sorting by points
playerStandingSchema.index({ points: -1, createdAt: 1 });

// Virtual for populated player data
playerStandingSchema.virtual("playerData", {
  ref: "Player",
  localField: "player",
  foreignField: "_id",
  justOne: true,
});

// Static method to get standings with player data
playerStandingSchema.statics.getStandingsWithPlayerData = async function () {
  return this.aggregate([
    {
      $lookup: {
        from: "players",
        localField: "player",
        foreignField: "_id",
        as: "playerDoc",
      },
    },
    {
      $unwind: {
        path: "$playerDoc",
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        player: "$player",
        playerName: {
          $ifNull: ["$playerDoc.name", "$playerName"],
        },
        points: 1,
        createdAt: 1,
        updatedAt: 1,
        playerDoc: {
          _id: "$playerDoc._id",
          name: "$playerDoc.name",
          teamName: "$playerDoc.teamName",
          profilePicture: "$playerDoc.profilePicture",
        },
      },
    },
    { $sort: { points: -1, createdAt: 1 } },
  ]);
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
