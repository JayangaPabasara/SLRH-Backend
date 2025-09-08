import mongoose from "mongoose";
import slugify from "slugify";
import sendEmail from "../utils/sendEmail.js";
import Subscriber from "./subscriber.js";

const commentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Fan",
      required: true,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const newsAndBlogsSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["News", "Blog"],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    header: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    bannerImage: {
      type: String,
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
      default: function () {
        return this.type === "News" ? true : false;
      },
    },
    comments: {
      type: [commentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

newsAndBlogsSchema.index({
  title: "text",
  header: "text",
  description: "text",
  author: "text",
});

newsAndBlogsSchema.add({ slug: { type: String, index: true } });

newsAndBlogsSchema.pre("save", function (next) {
  if (this.isModified("name") || !this.slug) {
    const base = slugify(this.name || "", { lower: true, strict: true }).slice(
      0,
      80
    );
    const suffix = this._id
      ? String(this._id).slice(-6)
      : Date.now().toString().slice(-6);
    this.slug = `${base}-${suffix}`;
  }
  next();
});

newsAndBlogsSchema.post("save", async function (doc) {
  try {
    // Only notify for approved News
    if (doc.type !== "News" || !doc.adminApproval) return;

    // Fetch all subscribers
    const subscribers = await Subscriber.find({});

    // Prepare email content
    const subject = `New News: ${doc.title}`;
    const text = `
      Hello,

      A new news item has been published: "${doc.title}"

      ${doc.header}

      Read more at: ${process.env.FRONTEND_URL}/media/news-insights/news/${doc._id}

      Thank you,
      Sri Lankan Racing
    `;

    // Send email to all subscribers
    for (const sub of subscribers) {
      await sendEmail({ to: sub.email, subject, text });
    }
  } catch (err) {
    console.error("Failed to send news notifications:", err);
  }
});

const NewsAndBlog = mongoose.model("NewsAndModel", newsAndBlogsSchema);
export default NewsAndBlog;
