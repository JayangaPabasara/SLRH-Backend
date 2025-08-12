import mongoose from "mongoose";

const liveCoverageSchema = mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
    },
    // --- Basic Details ---
    title: {
      type: String,
      required: true,
      trim: true,
    },
    platform: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      trim: true,
    },
    urlOrVideoId: {
      type: String,
    },
    sourceName: {
      type: String,
    },
    privacy: {
      type: String,
      enum: ["Public", "LogedIn", "VIP"],
    },
    scheduledStart: {
      type: Date,
    },
    streamStatus: {
      type: String,
      enum: ["Scheduled", "Live", "Ended"],
    },
    // --- Media Files ---
    thumbnail: {
      type: String,
    },
    mobileCover: {
      type: String,
    },
    // --- Player Setting ---
    autoplay: {
      type: Boolean,
      default: false,
    },
    mute: {
      type: Boolean,
      default: false,
    },
    showControls: {
      type: Boolean,
      default: true,
    },
    startOffset: {
      type: Number,
      default: 0,
    },
    aspectRatio: {
      type: String,
      enum: ["16:9", "4:3", "21:9", "1:1"],
      default: "16:9",
    },
    // --- Chat Setting ---
    chatPosition: {
      type: String,
      enum: ["right", "bottom", "none"],
      default: "right",
    },
    embedChat: {
      type: Boolean,
      default: true,
    },
    hideChatForReplay: {
      type: Boolean,
      default: false,
    },
    // --- SEO Related Data ---
    metaTitle: {
      type: String,
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    ageRestriction: {
      type: String,
      enum: ["None", "13+", "18+"],
      default: "None",
    },
    visibilityRoles: {
      guest: { type: Boolean, default: true },
      loggedIn: { type: Boolean, default: true },
      vip: { type: Boolean, default: true },
    },
    // --- This Field For Only Blog ---
    adminApproval: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  { timestamps: true }
);

const LiveCoverage = mongoose.model("LiveCoverage", liveCoverageSchema);

export default LiveCoverage;
