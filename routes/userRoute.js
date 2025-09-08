import Router from "express";
import {
  loginUser,
  registerUser,
  fetchFanProfile,
  updateFanProfile,
  forgotPassword,
  resetPassword,
  registerAdminPanelMember,
  loginAdminPanelMember,
  getAllFans,
  deleteFan,
  updateFanStatus,
  fetchFanProfileById,
  fetchAllMembers,
  deleteAMember,
  toggleMemberStatus,
  uploadProfilePicture,
  verifyPassword,
  changePassword,
} from "../controllers/userController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const userRouter = Router();

// Admin Panel routes
userRouter.post("/admin/register", registerAdminPanelMember);
userRouter.post("/admin/login", loginAdminPanelMember);
userRouter.get("/admin/fetch-all", authMiddleware, fetchAllMembers);
userRouter.delete("/admin/delte-member/:id", authMiddleware, deleteAMember);
userRouter.patch(
  "/admin/toggle-status/:id",
  authMiddleware,
  toggleMemberStatus
);

// Fan routes
userRouter.post("/register", registerUser);
userRouter.post("/login", loginUser);
userRouter.get("/profile", authMiddleware, fetchFanProfile);
userRouter.put("/profile-update", authMiddleware, updateFanProfile);
userRouter.post("/forgot-password", forgotPassword);
userRouter.post("/reset-password/:token", resetPassword);
userRouter.get("/fetch-all/profile", authMiddleware, getAllFans);
userRouter.delete("/profile/delete/:id", authMiddleware, deleteFan);
userRouter.put("/status/update/:id", authMiddleware, updateFanStatus);
userRouter.get("/fan/profile/:id", authMiddleware, fetchFanProfileById);

userRouter.post(
  "/upload-profile-photo",
  authMiddleware,
  upload.single("photo"),
  uploadProfilePicture
);
userRouter.post("/verify-password", authMiddleware, verifyPassword);
userRouter.post("/change-password", authMiddleware, changePassword);

export default userRouter;
