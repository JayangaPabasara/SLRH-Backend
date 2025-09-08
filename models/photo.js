import mongoose from "mongoose";
import slugify from "slugify";

const photoGallerySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: false,
    },
    pictures: [
      {
        url: {
          type: String,
          required: true,
        },
        filename: {
          type: String,
          required: false,
        },
        highlight: {
          type: Boolean,
          default: false,
        },
        uploadedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    category: {
      type: String,
      required: false,
      trim: true,
    },
    highlight: {
      type: Boolean,
      default: false,
    },
    visibility: {
      type: String,
      enum: ["Public", "LogedIn", "VIP"],
      default: "Public",
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

photoGallerySchema.index({ title: "text", description: "text" });

photoGallerySchema.add({ slug: { type: String, index: true } });

photoGallerySchema.pre('save', function(next) {
  if (this.isModified('name') || !this.slug) {
    const base = slugify(this.name || '', { lower: true, strict: true }).slice(0, 80);
    const suffix = this._id ? String(this._id).slice(-6) : Date.now().toString().slice(-6);
    this.slug = `${base}-${suffix}`;
  }
  next();
});

const PhotoGallery = mongoose.model("PhotoGallery", photoGallerySchema);
export default PhotoGallery;
