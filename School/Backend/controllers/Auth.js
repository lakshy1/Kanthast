import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { JWT_OPTIONS } from "../config/app.js";
import OTP from "../models/OTP.js";
import { checkOtp, newOtpCode } from "../utils/otp.js";
import Profile from "../models/Profile.js";
import User from "../models/User.js";
import AdminAudit from "../models/AdminAudit.js";
import { planEnd } from "../services/plans.js";
import { isPaid } from "../services/doubtQuota.js";
import { deleteAccountData } from "../services/accountDeletion.js";
import { isValidName, NAME_MESSAGE, NAME_REFUSED_MESSAGE } from "../services/doubtModeration.js";
import { nameAllowed } from "../services/nameCheck.js";
import {
  buildSessionPayload,
  createSession,
  newSessionId,
  revokeAllActiveSessions,
  revokeSessionById,
} from "../utils/sessionManager.js";

// Admin credentials live in this app's .env, never in code, and differ per product.
const ADMIN_LOGIN_ID = process.env.ADMIN_LOGIN_ID || "";
const ADMIN_LOGIN_PASSWORD = process.env.ADMIN_LOGIN_PASSWORD || "";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@kanthast-school.local";

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

const defaultSettings = {
  language: "English",
  appearance: "Light",
  defaultPlaybackSpeed: "1x",
  profileVisibility: "enrolled",
  emailUpdates: true,
  learningReminders: true,
  courseAnnouncements: true,
  subscriptionReminders: true,
  productTips: false,
  reduceMotion: false,
  compactLayout: false,
  analyticsSharing: true,
  autoplayNextLecture: true,
  showProgressPercent: true,
  leaderboardVisible: false,
};

const normalizeSettings = (settings = {}) => ({
  ...defaultSettings,
  // A saved user's settings are a Mongoose subdocument, whose values only come out through toObject().
  ...(settings?.toObject?.() ?? settings ?? {}),
});

const validSchoolClasses = new Set(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);

const normalizeSchoolClass = (schoolClass) => {
  const value = String(schoolClass || "").trim();
  return validSchoolClasses.has(value) ? value : "";
};

export const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "User already registered" });
    }

    // Keep only the newest OTP relevant for verification.
    await OTP.deleteMany({ email: normalizedEmail });

    const otp = newOtpCode();
    await OTP.create({ email: normalizedEmail, otp });

    return res.status(200).json({ success: true, message: "OTP sent successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const signUp = async (req, res) => {
  try {
    // Signup now uses a single password input from the client.
    // `confirmPassword` is intentionally removed from required flow.
    const { firstName, lastName, email, contactNumber, password, accountType, otp, schoolClass } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();
    const normalizedOtp = String(otp || "").trim();
    const normalizedSchoolClass = normalizeSchoolClass(schoolClass);

    if (
      !firstName ||
      !lastName ||
      !normalizedEmail ||
      !password ||
      !accountType ||
      !normalizedOtp
    ) {
      return res.status(400).json({ success: false, message: "All required fields must be provided" });
    }

    if (!["Student", "Instructor"].includes(accountType)) {
      return res.status(400).json({ success: false, message: "Invalid account type" });
    }

    if (!normalizedSchoolClass) {
      return res.status(400).json({ success: false, message: "Please select a valid class from I-X" });
    }

    if (!isValidName(firstName)) {
      return res.status(400).json({ success: false, message: NAME_MESSAGE });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "User already registered" });
    }

    if (!(await checkOtp(normalizedEmail, normalizedOtp))) {
      return res.status(400).json({ success: false, message: "Invalid or expired OTP" });
    }

    // After the code check, so only someone with a real inbox can use the AI call.
    if (!(await nameAllowed(firstName))) {
      return res.status(400).json({ success: false, message: NAME_REFUSED_MESSAGE });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const profileDetails = await Profile.findOneAndUpdate(
      { email: normalizedEmail },
      {
        email: normalizedEmail,
        gender: null,
        dateOfBirth: null,
        about: null,
        contactNumber: contactNumber || "",
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const user = await User.create({
      firstName,
      lastName,
      email: normalizedEmail,
      contactNumber: contactNumber || "",
      password: hashedPassword,
      accountType,
      additionalDetails: profileDetails._id,
      image: `https://api.dicebear.com/5.x/initials/svg?seed=${encodeURIComponent(
        `${firstName} ${lastName}`
      )}`,
      schoolClass: normalizedSchoolClass,
    });

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        accountType: user.accountType,
        schoolClass: user.schoolClass,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    const user = await User.findOne({ email: normalizedEmail }).populate("additionalDetails");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const sessionId = newSessionId();

    await revokeAllActiveSessions(user._id, "new_login");

    const session = await createSession({
      userId: user._id,
      tokenId: sessionId,
      request: req,
      session: req.body?.deviceSession || {},
    });

    const token = jwt.sign(
      { id: user._id, accountType: user.accountType },
      process.env.JWT_SECRET,
      {
        ...JWT_OPTIONS,
        expiresIn: "1d",
        jwtid: sessionId,
      }
    );

    const sanitizedUser = user.toObject();
    delete sanitizedUser.password;
    sanitizedUser.settings = normalizeSettings(sanitizedUser.settings);
    sanitizedUser.schoolClass = normalizeSchoolClass(sanitizedUser.schoolClass);
    sanitizedUser.subscriptionPlan = sanitizedUser.subscriptionPlan || "";
    sanitizedUser.subscriptionAmount = Number(sanitizedUser.subscriptionAmount || 0);
    sanitizedUser.subscriptionCurrency = sanitizedUser.subscriptionCurrency || "";
    sanitizedUser.subscriptionPaymentId = sanitizedUser.subscriptionPaymentId || "";

    return res.status(200).json({
      success: true,
      token,
      user: sanitizedUser,
      session: buildSessionPayload(session, sessionId),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const changePassword = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const { oldPassword, newPassword, confirmNewPassword } = req.body;

    if (!userId || !oldPassword || !newPassword || !confirmNewPassword) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }

    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ success: false, message: "New password and confirm password do not match" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid old password" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.status(200).json({ success: true, message: "Password changed successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deactivateUserSubscription = async (req, res) => {
  try {
    const { email, userId } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail && !userId) {
      return res.status(400).json({
        success: false,
        message: "Provide either email or userId",
      });
    }

    const query = normalizedEmail ? { email: normalizedEmail } : { _id: userId };

    const user = await User.findOneAndUpdate(
      query,
      {
        subscriptionPurchased: false,
        subscriptionPurchasedOn: null,
        subscriptionValidTill: null,
        subscriptionPlan: "",
        subscriptionAmount: 0,
        subscriptionCurrency: "",
        subscriptionPaymentId: "",
      },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Subscription deactivated successfully",
      user: {
        _id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        subscriptionPurchased: isPaid(user),
        subscriptionPurchasedOn: user.subscriptionPurchasedOn,
        subscriptionValidTill: user.subscriptionValidTill,
        schoolClass: normalizeSchoolClass(user.schoolClass),
        subscriptionPlan: user.subscriptionPlan || "",
        subscriptionAmount: Number(user.subscriptionAmount || 0),
        subscriptionCurrency: user.subscriptionCurrency || "",
        subscriptionPaymentId: user.subscriptionPaymentId || "",
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const buildSanitizedUser = (user) => ({
  _id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  contactNumber: user.contactNumber || "",
  accountType: user.accountType,
  image: user.image,
  settings: normalizeSettings(user.settings),
  subscriptionPurchased: Boolean(user.subscriptionPurchased),
  subscriptionPurchasedOn: user.subscriptionPurchasedOn || null,
  subscriptionValidTill: user.subscriptionValidTill || null,
  schoolClass: normalizeSchoolClass(user.schoolClass),
  subscriptionPlan: user.subscriptionPlan || "",
  subscriptionAmount: Number(user.subscriptionAmount || 0),
  subscriptionCurrency: user.subscriptionCurrency || "",
  subscriptionPaymentId: user.subscriptionPaymentId || "",
  joinedAt: user.createdAt,
});

const ensureAdminUser = async () => {
  let adminUser = await User.findOne({ email: ADMIN_EMAIL });
  if (adminUser) return adminUser;

  const adminProfile = await Profile.findOneAndUpdate(
    { email: ADMIN_EMAIL },
    {
      email: ADMIN_EMAIL,
      gender: null,
      dateOfBirth: null,
      about: "System administrator account",
      contactNumber: "",
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const randomPassword = await bcrypt.hash(`admin-${Date.now()}`, 10);

  adminUser = await User.create({
    firstName: "Admin",
    lastName: "Account",
    email: ADMIN_EMAIL,
    contactNumber: "",
    password: randomPassword,
    accountType: "Admin",
    additionalDetails: adminProfile._id,
    image: `https://api.dicebear.com/5.x/initials/svg?seed=${encodeURIComponent("Admin Account")}`,
  });

  return adminUser;
};

export const adminLogin = async (req, res) => {
  try {
    const { adminId, password } = req.body;

    if (!ADMIN_LOGIN_ID || !ADMIN_LOGIN_PASSWORD) {
      return res.status(503).json({ success: false, message: "Admin login is not configured" });
    }

    if (!safeEqual(adminId || "", ADMIN_LOGIN_ID) || !safeEqual(password || "", ADMIN_LOGIN_PASSWORD)) {
      return res.status(401).json({ success: false, message: "Invalid admin credentials" });
    }

    const adminUser = await ensureAdminUser();
    // A session row with the token's id, so an admin token can be revoked (logout, or when the row is removed).
    const sessionId = newSessionId();
    await createSession({ userId: adminUser._id, tokenId: sessionId, request: req, session: { deviceName: "Admin panel" } });
    const token = jwt.sign(
      { id: adminUser._id, accountType: "Admin" },
      process.env.JWT_SECRET,
      { ...JWT_OPTIONS, expiresIn: "1d", jwtid: sessionId }
    );

    return res.status(200).json({
      success: true,
      token,
      user: buildSanitizedUser(adminUser),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Best effort: a failed log write never blocks the change that was made.
const audit = (req, action, target, details = "") =>
  AdminAudit.create({ actor: req.user?.email || "admin", action, target, details, ip: req.ip || "" }).catch(() => {});

export const getAdminAudit = async (_req, res) => {
  try {
    const logs = await AdminAudit.find({}).sort({ at: -1 }).limit(200).lean();
    return res.status(200).json({ success: true, logs });
  } catch {
    return res.status(500).json({ success: false, message: "Could not load the audit log" });
  }
};

export const getAllUsersForAdmin = async (req, res) => {
  try {
    const users = await User.find({})
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      users: users.map(buildSanitizedUser),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateUserByAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    const {
      firstName,
      lastName,
      email,
      contactNumber,
      accountType,
      subscriptionPurchased,
      subscriptionPurchasedOn,
      subscriptionValidTill,
      schoolClass,
      subscriptionPlan,
      subscriptionAmount,
      subscriptionCurrency,
      subscriptionPaymentId,
    } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, message: "userId is required" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.accountType === "Admin" && String(user._id) === String(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot modify your own admin role through this endpoint",
      });
    }

    const before = { accountType: user.accountType, subscriptionPurchased: Boolean(user.subscriptionPurchased) };
    const nextEmail = email?.trim().toLowerCase();
    if (nextEmail && nextEmail !== user.email) {
      const existing = await User.findOne({ email: nextEmail, _id: { $ne: user._id } });
      if (existing) {
        return res.status(409).json({ success: false, message: "Email already in use" });
      }
      user.email = nextEmail;
    }

    if (firstName !== undefined) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    if (contactNumber !== undefined) user.contactNumber = contactNumber;

    if (accountType && ["Admin", "Student", "Instructor"].includes(accountType)) {
      user.accountType = accountType;
    }

    if (schoolClass !== undefined) {
      const normalizedSchoolClass = normalizeSchoolClass(schoolClass);
      if (!normalizedSchoolClass) {
        return res.status(400).json({ success: false, message: "Please select a valid class from I-X" });
      }
      user.schoolClass = normalizedSchoolClass;
    }

    if (subscriptionPurchased !== undefined) {
      const purchased = Boolean(subscriptionPurchased);
      user.subscriptionPurchased = purchased;

      if (!purchased) {
        user.subscriptionPurchasedOn = null;
        user.subscriptionValidTill = null;
        user.subscriptionPlan = "";
        user.subscriptionAmount = 0;
        user.subscriptionCurrency = "";
        user.subscriptionPaymentId = "";
      } else {
        user.subscriptionPurchasedOn = subscriptionPurchasedOn || user.subscriptionPurchasedOn || new Date();
        const validTill = planEnd(subscriptionValidTill, user.subscriptionValidTill);
        if (!validTill) {
          return res.status(400).json({ success: false, message: "Enter a valid plan end date." });
        }
        user.subscriptionValidTill = validTill;
      }
    }

    if (subscriptionPlan !== undefined) user.subscriptionPlan = subscriptionPlan || "";
    if (subscriptionAmount !== undefined) user.subscriptionAmount = Number(subscriptionAmount || 0);
    if (subscriptionCurrency !== undefined) user.subscriptionCurrency = subscriptionCurrency || "";
    if (subscriptionPaymentId !== undefined) user.subscriptionPaymentId = subscriptionPaymentId || "";

    const roleChanged = before.accountType !== user.accountType;
    const planChanged = before.subscriptionPurchased !== Boolean(user.subscriptionPurchased);
    await user.save();
    await audit(
      req,
      roleChanged ? "user.role_changed" : "user.updated",
      user.email,
      [roleChanged ? `Role ${before.accountType} to ${user.accountType}` : "", planChanged ? (user.subscriptionPurchased ? "Plan activated" : "Plan set to Free") : ""]
        .filter(Boolean)
        .join(", ")
    );

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      user: buildSanitizedUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteUserByAdmin = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId) {
      return res.status(400).json({ success: false, message: "userId is required" });
    }

    if (String(userId) === String(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: "Admin cannot delete own account",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const deletedEmail = user.email;
    await deleteAccountData(user);
    await audit(req, "user.deleted", deletedEmail);

    return res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ====================== LOGOUT (current session) ======================
export const logout = async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const sessionId = req.authTokenId || req.session?.sessionId || req.session?.tokenId;
    if (userId && sessionId) {
      await revokeSessionById(userId, sessionId, "logout");
    }
    return res.status(200).json({ success: true, message: "Logged out" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
