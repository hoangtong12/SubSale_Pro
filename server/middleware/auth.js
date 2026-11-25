import jwt from "jsonwebtoken";
import { User, AuditLog } from "../models.js";
export async function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!token) return res.status(401).json({ message: "Vui lòng đăng nhập." });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user || user.status !== "active") return res.status(401).json({ message: "Tài khoản không hợp lệ hoặc đã bị khóa." });
    req.user = user; next();
  } catch { return res.status(401).json({ message: "Phiên đăng nhập không hợp lệ." }); }
}
export function admin(req, res, next) {
  if (req.user?.role !== "admin") return res.status(403).json({ message: "Bạn không có quyền quản trị." });
  next();
}
export async function audit(req, action, target, detail = {}) {
  await AuditLog.create({ actor: String(req.user?._id || "system"), action, target, detail, ip: req.headers["x-forwarded-for"] || req.socket.remoteAddress });
}