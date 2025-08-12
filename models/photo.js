import mongoose from "mongoose";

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

const PhotoGallery = mongoose.model("PhotoGallery", photoGallerySchema);
export default PhotoGallery;
