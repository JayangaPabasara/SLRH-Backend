import mongoose from "mongoose";

const VideoSchema = mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    youtubeEmbedUrl: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      default: "",
    },
    isHighlight: {
      type: Boolean,
      default: false,
    },
    visibility: {
      type: String,
      enum: ["Public", "LogedIn", "VIP"],
      default: "Public",
    },
    videoCreator: {
      type: String,
      default: "",
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

const Video = mongoose.model("Video", VideoSchema);
export default Video;
