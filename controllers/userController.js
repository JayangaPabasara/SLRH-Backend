import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import AdminPanelUser from "../models/adminPanelUser.js";
import crypto from "crypto";
import sendEmail from "../utils/sendEmail.js";
import Fan from "../models/fan.js";

/** Fan's Functionality **/
// Fan registration
const registerUser = async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      phoneNumber,
      addressLineOne,
      addressLineTwo,
      city,
      zipCode,
    } = req.body;

    // Hash password
    const hashedPassword = bcrypt.hashSync(password, 10);

    // Check if user already exists
    const existingUser = await Fan.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists." });
    }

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
    res.status(200).json({ message: "Login successful.", token });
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

    // Check for admin role
    if (req.user.role !== "Admin") {
      return res
        .status(403)
        .json({ message: "Only admin can register members" });
    }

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
      return res
        .status(403)
        .json({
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
};
