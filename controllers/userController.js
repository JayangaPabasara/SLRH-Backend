import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import AdminPanelUser from "../models/adminPanelUser.js";
import crypto from "crypto";
import sendEmail from "../utils/sendEmail.js";
import Fan from "../models/fan.js";
import s3 from "../utils/s3.js";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";
import { PutObjectCommand } from "@aws-sdk/client-s3";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = "https://d1e47042byy34l.cloudfront.net";

/** Fan's Functionality **/
// helper to validate password
const isStrongPassword = (pw) => {
  if (!pw || typeof pw !== "string") return false;
  const lengthOk = pw.length >= 8;
  const hasUpper = /[A-Z]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const hasNumber = /\d/.test(pw);
  const hasSpecial = /[^A-Za-z0-9]/.test(pw);
  return lengthOk && hasUpper && hasLower && hasNumber && hasSpecial;
};

// register a fan
const registerUser = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      phoneNumber,
      addressLineOne,
      addressLineTwo,
      city,
      zipCode,
    } = req.body;

    // basic presence checks
    if (!fullName || !email || !password) {
      return res
        .status(400)
        .json({ message: "Full name, email and password are required." });
    }

    // Check password == confirmPassword
    if (password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match." });
    }

    // Validate password strength
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number and special character.",
      });
    }

    // Check if user already exists
    const existingUser = await Fan.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists." });
    }

    // Hash password
    const hashedPassword = bcrypt.hashSync(password, 10);

    // Create new user
    const newUser = new Fan({
      fullName,
      email,
      password: hashedPassword,
      phoneNumber,
      addressLineOne,
      addressLineTwo,
      city,
      zipCode,
    });
    await newUser.save();

    res.status(201).json({ message: "User registered successfully." });
  } catch (error) {
    console.error("registerUser error:", error);
    res
      .status(500)
      .json({ message: "Registration failed.", error: error.message });
  }
};

// Fan login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await Fan.findOne({ email }).select("+password");
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password." });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);

    if (!isPasswordValid) {
      return res.status(400).json({ message: "Invalid email or password." });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user._id,
        email: user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
      },
      process.env.JWT_SECRET
    );

    // Login successful
    res.status(200).json({
      message: "Login successful.",
      token,
      fullName: user.fullName,
      userId: user._id,
      profilePicture: user.profilePicture,
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed.", error: error.message });
  }
};

// Fetch Fan Profile
const fetchFanProfile = async (req, res) => {
  try {
    const { userId } = req.user;

    // Find user by ID
    const user = await Fan.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    res
      .status(200)
      .json({ message: "User profile fetched successfully.", user });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch user profile.", error: error.message });
  }
};

// Fan Profile Update
const updateFanProfile = async (req, res) => {
  try {
    const { userId } = req.user;
    const updates = req.body;

    // Find user by ID and update
    const updatedUser = await Fan.findByIdAndUpdate(userId, updates, {
      new: true,
    });

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found." });
    }

    res.status(200).json({
      message: "User profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update user profile.",
      error: error.message,
    });
  }
};

// Forgot Password Email Sending
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await Fan.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "User not found." });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.passwordResetToken = tokenHash;
    user.passwordResetExpires = Date.now() + 60 * 60 * 1000;
    await user.save();

    // Reset URL
    const resetUrl = `http://localhost:3000/api/user/reset-password/${resetToken}`;

    const message = `
      Hi ${user.fullName},
      You requested a password reset. Click the link below to reset it:
      ${resetUrl}
      If you didn't request this, please ignore this email.
    `;

    await sendEmail({
      to: user.email,
      subject: "Password Reset | SLRH",
      text: message,
    });

    res.status(200).json({ message: "Password reset email sent." });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Error sending reset email", error: error.message });
  }
};

// Reset Password
const resetPassword = async (req, res) => {
  try {
    const tokenHash = crypto
      .createHash("sha256")
      .update(req.params.token)
      .digest("hex");

    const user = await Fan.findOne({
      passwordResetToken: tokenHash,
      passwordResetExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ message: "Token is invalid or expired" });
    }

    user.password = await bcrypt.hash(req.body.password, 10);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await user.save();

    res.status(200).json({ message: "Password reset successful" });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to reset password", error: error.message });
  }
};

// Get all fans
const getAllFans = async (req, res) => {
  try {
    const fans = await Fan.find().select(
      "-password -passwordResetToken -passwordResetExpires"
    );
    res.status(200).json({ users: fans });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch fans", error: err.message });
  }
};

// Delete fan
const deleteFan = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Fan.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ message: "Fan not found" });
    res.status(200).json({ message: "Fan deleted successfully" });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to delete fan", error: err.message });
  }
};

// Update fan status (only admin)
const updateFanStatus = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only admin can update status" });
    }

    const { id } = req.params;
    const { status } = req.body;

    if (!["Active", "Inactive", "Suspended"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const fan = await Fan.findByIdAndUpdate(id, { status }, { new: true });
    if (!fan) return res.status(404).json({ message: "Fan not found" });

    res.status(200).json({ message: "Status updated successfully", fan });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to update status", error: err.message });
  }
};

// Fetch Fan Profile by ID (Admin only)
const fetchFanProfileById = async (req, res) => {
  try {
    // Check for admin role
    if (req.user.role !== "Admin") {
      return res
        .status(403)
        .json({ message: "Only admin can view fan profiles" });
    }

    const { id } = req.params;

    console.log("Fetching", id);

    // Find fan by ID and exclude sensitive fields
    const fan = await Fan.findById(id).select(
      "-password -passwordResetToken -passwordResetExpires"
    );
    if (!fan) {
      return res.status(404).json({ message: "Fan not found" });
    }

    res.status(200).json({ message: "Fan profile fetched successfully", fan });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch fan profile", error: error.message });
  }
};

/** Admin Panel's Functionality **/
// Admin Panel Member Registration
const registerAdminPanelMember = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Hash password
    const hashedPassword = bcrypt.hashSync(password, 10);

    // Check if member already exists
    const existingMember = await AdminPanelUser.findOne({ email });
    if (existingMember) {
      return res.status(400).json({ message: "Member already exists." });
    }

    // Create new member
    const newMember = new AdminPanelUser({
      fullName: name,
      email,
      password: hashedPassword,
      role,
    });
    await newMember.save();

    res.status(201).json({ message: "Member registered successfully." });
  } catch (error) {
    console.log(error);
    res
      .status(500)
      .json({ message: "Registration failed.", error: error.message });
  }
};

// Admin Panel Member Login
const loginAdminPanelMember = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find member by email
    const member = await AdminPanelUser.findOne({ email }).select("+password");
    if (!member) {
      return res.status(400).json({ message: "Invalid email or password." });
    }

    if (!member.isActive) {
      return res.status(403).json({
        message: "Your account is inactive. Please contact administrator.",
      });
    }

    const isPasswordValid = bcrypt.compareSync(password, member.password);

    if (!isPasswordValid) {
      return res.status(400).json({ message: "Invalid email or password." });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: member._id,
        email: member.email,
        fullName: member.fullName,
        role: member.role,
      },
      process.env.JWT_SECRET
    );

    // Login successful
    res.status(200).json({
      message: "Login successful.",
      token,
      memberName: member.fullName,
      role: member.role,
      email: member.email,
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed.", error: error.message });
  }
};

// Fetch all admin panel members (only Admin)
const fetchAllMembers = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res
        .status(403)
        .json({ message: "Only admin can access members list" });
    }

    // Find all admin panel users, exclude password and sensitive fields
    const members = await AdminPanelUser.find().select(
      "-password -passwordResetToken -passwordResetExpires"
    );

    res.status(200).json({ members });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to fetch members", error: error.message });
  }
};

// Delete admin panel member (only Admin access)
const deleteAMember = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only admin can delete members" });
    }

    const { id } = req.params;
    const deleted = await AdminPanelUser.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ message: "Member not found" });
    }

    res.status(200).json({ message: "Member deleted successfully" });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to delete member", error: error.message });
  }
};

// Toggle the status of the user
const toggleMemberStatus = async (req, res) => {
  try {
    if (req.user.role !== "Admin") {
      return res.status(403).json({ message: "Only admin can update status" });
    }
    const { id } = req.params;
    const { isActive } = req.body;
    const member = await AdminPanelUser.findByIdAndUpdate(
      id,
      { isActive },
      { new: true }
    );
    if (!member) return res.status(404).json({ message: "Member not found" });
    res.status(200).json({ message: "Status updated", member });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Failed to update status", error: error.message });
  }
};

const uploadProfilePicture = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // Build filename
    const filename = `${uuidv4()}_${req.file.originalname.replace(
      /\s+/g,
      "_"
    )}`;

    // Optimize image using sharp
    const optimizedBuffer = await sharp(req.file.buffer)
      .resize(1024, null, { fit: "cover" })
      .jpeg({ quality: 80 })
      .toBuffer();

    // Upload to S3
    const params = {
      Bucket: BUCKET_NAME,
      Key: filename,
      Body: optimizedBuffer,
      ContentType: "image/jpeg",
    };

    await s3.send(new PutObjectCommand(params));

    const imageUrl = `${CDN_URL}/${filename}`;

    // Update Fan model
    const updated = await Fan.findByIdAndUpdate(
      req.user.userId,
      { profilePicture: imageUrl },
      {
        new: true,
        select: "-password -passwordResetToken -passwordResetExpires",
      }
    );

    if (!updated) return res.status(404).json({ message: "Fan not found" });

    return res.status(200).json({
      message: "Profile picture uploaded",
      profilePicture: imageUrl,
      user: updated,
    });
  } catch (err) {
    console.error("uploadProfilePicture error:", err);
    return res
      .status(500)
      .json({ message: "Upload failed", error: err.message });
  }
};

const verifyPassword = async (req, res) => {
  try {
    const { password } = req.body;
    if (!password)
      return res.status(400).json({ message: "Password required" });

    const user = await Fan.findById(req.user.userId).select("+password");
    if (!user) return res.status(404).json({ message: "User not found" });

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) return res.status(401).json({ message: "Invalid password" });

    return res.status(200).json({ message: "Password verified" });
  } catch (err) {
    console.error("verifyPassword error:", err);
    return res
      .status(500)
      .json({ message: "Verification failed", error: err.message });
  }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ message: "New passwords do not match" });
    }
    const isStrongPassword = (pw) => {
      if (!pw || typeof pw !== "string") return false;
      const lengthOk = pw.length >= 8;
      const hasUpper = /[A-Z]/.test(pw);
      const hasLower = /[a-z]/.test(pw);
      const hasNumber = /\d/.test(pw);
      const hasSpecial = /[^A-Za-z0-9]/.test(pw);
      return lengthOk && hasUpper && hasLower && hasNumber && hasSpecial;
    };
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, number and special character.",
      });
    }

    const user = await Fan.findById(req.user.userId).select("+password");
    if (!user) return res.status(404).json({ message: "User not found" });

    const currentValid = bcrypt.compareSync(currentPassword, user.password);
    if (!currentValid)
      return res.status(401).json({ message: "Current password is incorrect" });

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    return res.status(200).json({ message: "Password changed successfully" });
  } catch (err) {
    console.error("changePassword error:", err);
    return res
      .status(500)
      .json({ message: "Failed to change password", error: err.message });
  }
};

export {
  registerUser,
  loginUser,
  fetchFanProfile,
  updateFanProfile,
  forgotPassword,
  resetPassword,
  getAllFans,
  deleteFan,
  updateFanStatus,
  fetchFanProfileById,
  registerAdminPanelMember,
  loginAdminPanelMember,
  fetchAllMembers,
  deleteAMember,
  toggleMemberStatus,
  uploadProfilePicture,
  verifyPassword,
  changePassword,
};
