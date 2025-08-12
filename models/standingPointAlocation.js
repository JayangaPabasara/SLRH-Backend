import mongoose from "mongoose";

const standingPointAllocationSchema = new mongoose.Schema({
  achievementOrPosition: {
    type: String,
    required: true,
    trim: true,
  },
  point: {
    type: Number,
    required: true,
    default: 0,
  },
});

const StandingPointAllocation = mongoose.model(
  "StandingPointAllocation",
  standingPointAllocationSchema
);

export default StandingPointAllocation;
