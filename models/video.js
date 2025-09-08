import mongoose from "mongoose";
import slugify from "slugify";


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

VideoSchema.index({ title: "text", description: "text", videoCreator: "text" });

VideoSchema.add({ slug: { type: String, index: true } });

VideoSchema.pre('save', function(next) {
  if (this.isModified('name') || !this.slug) {
    const base = slugify(this.name || '', { lower: true, strict: true }).slice(0, 80);
    const suffix = this._id ? String(this._id).slice(-6) : Date.now().toString().slice(-6);
    this.slug = `${base}-${suffix}`;
  }
  next();
});

const Video = mongoose.model("Video", VideoSchema);
export default Video;
