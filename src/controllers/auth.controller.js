
import db from "../config/db.js";
import bcrypt from "bcryptjs";
import { loginUser, validateUser } from "../services/auth.service.js";

import jwt from "jsonwebtoken";

// ---------------- Signup Controller ----------------

export const signup = async (req, res) => {
  const { fullName, email, mobileNo, password, roleId } = req.body;

  try {
    // Check if user already exists
    const [existing] = await db
      .promise()
      .query(
        "SELECT * FROM users WHERE email = ? OR mobileNo = ? LIMIT 1",
        [email, mobileNo]
      );

    if (existing.length > 0) {
      return res.status(400).json({
        status: false,
        message: "Email or Mobile already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    await db.promise().query(
      "INSERT INTO users (fullName, email, mobileNo, password, roleId, provider, status) VALUES (?, ?, ?, ?, ?, 'local', 'Enable')",
      [fullName, email, mobileNo, hashedPassword, roleId]
    );

    return res.status(201).json({
      status: true,
      message: "Signup successful",
    });
  } catch (err) {
    return res.status(500).json({
      status: false,
      message: "Server error",
      error: err.message,
    });
  }
};



// ----------------------- LOGIN CONTROLLER -----------------------

export const login = async (req, res) => {
  const { emailOrMobile, password } = req.body;

  try {
    let finalEmail = null;

    // 1️⃣ If email is provided
    if (emailOrMobile.includes("@")) {
      finalEmail = emailOrMobile;
    } 
    else {
      // 2️⃣ If mobile number → find its email
      const [rows] = await db
        .promise()
        .query("SELECT email FROM users WHERE mobileNo = ? LIMIT 1", [
          emailOrMobile,
        ]);

      if (rows.length === 0) {
        return res.status(400).json({
          status: false,
          message: "Invalid email or mobile number",
        });
      }

      finalEmail = rows[0].email;
    }

    // 3️⃣ Fetch user by finalEmail
    const [userRows] = await db
      .promise()
      .query("SELECT * FROM users WHERE email = ? LIMIT 1", [finalEmail]);

    if (userRows.length === 0) {
      return res.status(400).json({
        status: false,
        message: "Invalid email or password",
      });
    }

    const user = userRows[0];

    // 4️⃣ Provider Check (Google Login Restriction)
    if (user.provider && user.provider.toLowerCase() === "google") {
      return res.status(400).json({
        status: false,
        message:
          "This account is registered with Google. Please use Google login or reset password.",
      });
    }

    // 5️⃣ Status Check (Enable/Disable)
    if (user.status === "Disable") {
      return res.status(403).json({
        status: false,
        message: "Your account is disabled. Contact admin.",
      });
    }

    // 6️⃣ Compare Password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        status: false,
        message: "Invalid email or password",
      });
    }

    // 7️⃣ Generate Access Token
    const accessToken = jwt.sign(
      { id: user.id, roleId: user.roleId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
    );

    // 8️⃣ Generate Refresh Token
    const refreshToken = jwt.sign(
      { id: user.id },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
    );

    // 9️⃣ Save tokens in DB
    await db
      .promise()
      .query(
        "UPDATE users SET accessToken = ?, resetToken = ? WHERE id = ?",
        [accessToken, refreshToken, user.id]
      );

    // Remove password for safety
    delete user.password;

    // 🔟 Send response
    return res.status(200).json({
      status: true,
      message: "Login successful",
      data: {
        ...user,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: "Server error",
      error: error.message,
    });
  }
};
