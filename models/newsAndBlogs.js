import mongoose from "mongoose";

const newsAndBlogsSchema = mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["News", "Blog"],
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    header: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    bannerImage: {
      type: String,
      required: false,
    },
    bannerVideo: {
      type: String,
      required: false,
    },
    tags: {
      type: [String],
      default: [],
    },
    author: {
      type: String,
      required: function () {
        return this.type === "Blog";
      },
    },
    adminApproval: {
      type: Boolean,
      default: false,
      required: function () {
        return this.type === "Blog";
      },
    },
  },
  {
    timestamps: true,
  }
);

const NewsAndBlog = mongoose.model("NewsAndModel", newsAndBlogsSchema);

export default NewsAndBlog;
