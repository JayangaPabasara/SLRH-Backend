import express from "express";
import {
  uploadGallery,
  getAllGalleries,
  deleteGallery,
  updateGallery,
  deleteImageFromGallery,
  replaceImageInGallery,
  addSinglePhotoToGallery,
} from "../controllers/photoController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const photoRouter = express.Router();

photoRouter.post(
  "/upload",
  authMiddleware,
  upload.array("pictures"),
  uploadGallery
);
photoRouter.post(
  "/one-photo/:galleryId/image",
  authMiddleware,
  upload.single("image"),
  addSinglePhotoToGallery
);
photoRouter.get("/", authMiddleware, getAllGalleries);
photoRouter.delete("/:id", authMiddleware, deleteGallery);
photoRouter.put("/:id", authMiddleware, updateGallery);
photoRouter.delete(
  "/:galleryId/image/:filename",
  authMiddleware,
  deleteImageFromGallery
);
photoRouter.put(
  "/replace/:galleryId/:filename",
  authMiddleware,
  upload.single("image"),
  replaceImageInGallery
);

export default photoRouter;
