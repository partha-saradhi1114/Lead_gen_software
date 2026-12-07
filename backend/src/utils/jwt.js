import jwt from "jsonwebtoken";

const DEV_FALLBACK_SECRET = "leadgen_pro_jwt_secret_key_change_me";

export function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || "").trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be configured in production.");
  }
  return DEV_FALLBACK_SECRET;
}

export const generateToken = (userId, role, name = "", email = "") => {
  return jwt.sign(
    {
      id: userId,
      role,
      ...(name ? { name } : {}),
      ...(email ? { email } : {}),
    },
    getJwtSecret(),
    {
      expiresIn: "7d",
    },
  );
};

export const verifyToken = (token) => {
  return jwt.verify(token, getJwtSecret());
};
