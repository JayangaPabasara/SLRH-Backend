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
    },
  },
  { timestamps: true }
);

playerStandingSchema.index({ player: 1 }, { unique: true });

const PlayerStanding = mongoose.model("PlayerStanding", playerStandingSchema);
export default PlayerStanding;
