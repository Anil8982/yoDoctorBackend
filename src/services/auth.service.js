import db from "../config/db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const validateUser = async (email, password) => {
  // 1. Fetch user by email
  const [rows] = await db.promise().query(
    "SELECT * FROM users WHERE email = ? LIMIT 1",
    [email]
  );

  if (rows.length === 0) {
    return { status: false, message: "Invalid email or password" };
  }

  const user = rows[0];

  // 2. Check if Google provider user
  if (user.provider && user.provider.toLowerCase() === "google") {
    return {
      status: false,
      message:
        "This account is registered with Google. Login using Google or reset your password.",
    };
  }

  // 3. Validate password
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return { status: false, message: "Invalid email or password" };
  }

  return { status: true, user };
};

export const checkUserStatus = async (email) => {
  const [rows] = await db
    .promise()
    .query(
      `SELECT * FROM users WHERE email = ? AND status = "Enable" LIMIT 1`,
      [email]
    );

  return rows.length ? rows[0] : null;
};

export const loginUser = async (email, password) => {
  try {
    // 1. Validate user
    const validation = await validateUser(email, password);

    if (!validation.status) {
      return { status: false, message: validation.message };
    }

    const user = validation.user;

    // 2. Check account status (Enable/Disable)
    const statusUser = await checkUserStatus(email);

    if (!statusUser) {
      return {
        status: false,
        message: "Your account is blocked. Contact admin to activate.",
      };
    }

    // 3. Create Access Token
    const accessToken = jwt.sign(
      { id: user.id, roleId: user.roleId },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
    );

    // 4. Create Refresh Token
    const refreshToken = jwt.sign(
      { id: user.id },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
    );

    // 5. Save tokens inside DB
    await db
      .promise()
      .query(
        "UPDATE users SET accessToken = ?, resetToken = ? WHERE id = ?",
        [accessToken, refreshToken, user.id]
      );

    // 6. Remove password
    delete user.password;

    return {
      status: true,
      message: "Login successful. Welcome back!",
      data: { ...user, accessToken, refreshToken },
    };
  } catch (err) {
    return {
      status: false,
      message: "An error occurred during login. Please try again.",
      error: err.message,
    };
  }
};
