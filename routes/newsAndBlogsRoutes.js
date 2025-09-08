import express from "express";
import {
  createNewsOrBlog,
  getAllNewsAndBlogs,
  getSingleEntry,
  updateNewsOrBlog,
  deleteNewsOrBlog,
  approveBlog,
  getApprovedBlogs,
  getAllNewsAndBlogsPublic,
  getSingleEntryPublic,
  getPublicBlogs,
  getPublicNews,
  addCommentPublic,
  subscribePublic,
  getLatestNews,
} from "../controllers/newsAndBlogsController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const newsAndBlogsRouter = express.Router();

newsAndBlogsRouter.post("/", authMiddleware, upload.single("bannerImage") ,createNewsOrBlog);
newsAndBlogsRouter.get("/", authMiddleware, getAllNewsAndBlogs);
newsAndBlogsRouter.get("/approved/blogs", authMiddleware, getApprovedBlogs);
newsAndBlogsRouter.get("/:id", authMiddleware, getSingleEntry);
newsAndBlogsRouter.put("/:id", authMiddleware, upload.single("bannerImage"), updateNewsOrBlog);
newsAndBlogsRouter.delete("/:id", authMiddleware, deleteNewsOrBlog);
newsAndBlogsRouter.put("/approve/:id", authMiddleware, approveBlog);

//hero section routes
newsAndBlogsRouter.get("/public/fetch", getAllNewsAndBlogsPublic);
newsAndBlogsRouter.get("/public/fetch/latest", getLatestNews);
newsAndBlogsRouter.get("/public/fetch/:id", getSingleEntryPublic);

// public routes for blogs and news
newsAndBlogsRouter.get("/public/blogs", getPublicBlogs);
newsAndBlogsRouter.get("/public/news", getPublicNews);
newsAndBlogsRouter.post("/public/:id/comment",  addCommentPublic);
newsAndBlogsRouter.post("/public/subscribe", subscribePublic);

export default newsAndBlogsRouter;
