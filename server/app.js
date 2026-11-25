import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import QRCode from "qrcode";
import { z } from "zod";
import { User, Platform, Category, Package, Order, Transaction, AuditLog } from "./models.js";
import { auth, admin, audit } from "./middleware/auth.js";
import { connectDB } from "./config/db.js";

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CLIENT_URL?.split(",") || true }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const tokenFor = user => jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicUser = u => ({ id: u._id, username: u.username, email: u.email, role: u.role, balance: u.balance });
const minDeposit = Number(process.env.MIN_DEPOSIT || 50000);

app.get("/api/health", asyncRoute(async (_req,res) => { await connectDB(); res.json({ status: "ok", database: "connected" }); }));

app.post("/api/auth/register", asyncRoute(async (req,res) => {
  const data = z.object({ username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/), email: z.string().email(), password: z.string().min(8).max(72) }).parse(req.body);
  const username = data.username.toLowerCase(), email = data.email.toLowerCase();
  if (await User.exists({ $or: [{ username }, { email }] })) return res.status(409).json({ message: "Tên đăng nhập hoặc email đã được sử dụng." });
  const user = await User.create({ username, email, passwordHash: await bcrypt.hash(data.password, 12) });
  await audit({ ...req, user }, "register", String(user._id));
  res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
}));
app.post("/api/auth/login", asyncRoute(async (req,res) => {
  const identity = String(req.body.identity || "").toLowerCase().trim();
  const user = await User.findOne({ $or: [{ username: identity }, { email: identity }] }).select("+passwordHash");
  if (!user || user.status !== "active" || !(await bcrypt.compare(String(req.body.password || ""), user.passwordHash))) return res.status(401).json({ message: "Thông tin đăng nhập không chính xác." });
  res.json({ token: tokenFor(user), user: publicUser(user) });
}));
app.get("/api/auth/me", auth, (req,res) => res.json({ user: publicUser(req.user) }));

app.get("/api/catalog", asyncRoute(async (_req,res) => {
  const platforms = await Platform.find({ active: true }).lean();
  const categories = await Category.find({ active: true }).lean();
  const packages = await Package.find({ active: true }).lean();
  res.json({ platforms, categories, packages });
}));
app.get("/api/wallet", auth, asyncRoute(async (req,res) => {
  const transactions = await Transaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ balance: req.user.balance, transactions });
}));
app.post("/api/deposits", auth, asyncRoute(async (req,res) => {
  const amount = Math.floor(Number(req.body.amount));
  if (!Number.isSafeInteger(amount) || amount < minDeposit || amount > 100000000) return res.status(400).json({ message: `Số tiền nạp tối thiểu là ${minDeposit.toLocaleString("vi-VN")}đ.` });
  const reference = `SSP${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const addInfo = `${req.user.username} ${amount} ${reference}`;
  const tx = await Transaction.create({ user: req.user._id, type: "deposit", amount, status: "pending", reference, description: addInfo });
  const bankId = process.env.BANK_ID || "VCB", account = process.env.BANK_ACCOUNT || "9964911351";
  const accountName = process.env.BANK_ACCOUNT_NAME || "DINH SY HUY HOANG";
  const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(account)}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(addInfo)}&accountName=${encodeURIComponent(accountName)}`;
  res.status(201).json({ transaction: tx, qrUrl, amount, addInfo, bank: { bankId, account, accountName } });
}));

// Configure SePay to send successful incoming transactions to this URL.
// Validate its secret header and match the exact unique transfer reference.
app.post("/api/webhooks/sepay", asyncRoute(async (req,res) => {
  const expected = process.env.SEPAY_API_KEY;
  const supplied = req.headers["authorization"]?.replace(/^Apikey\s+/i, "") || req.headers["x-sepay-api-key"];
  if (!expected || !supplied) return res.status(401).json({ success: false });
  const suppliedBuffer = Buffer.from(String(supplied));
  const expectedBuffer = Buffer.from(String(expected));
  if (suppliedBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) return res.status(401).json({ success: false });
  const body = req.body || {};
  const direction = String(body.transferType || body.type || "").toLowerCase();
  const content = String(body.content || body.description || "");
  const amount = Number(body.transferAmount || body.amount || 0);
  const providerId = String(body.id || body.referenceCode || "");
  if (direction && !["in", "credit"].includes(direction)) return res.json({ success: true, ignored: true });
  const tx = await Transaction.findOne({ reference: { $exists: true, $ne: null }, description: content, type: "deposit", status: "pending" });
  if (!tx || amount < tx.amount || !providerId) return res.json({ success: true, matched: false });
  const session = await Transaction.startSession();
  try {
    await session.withTransaction(async () => {
      const claimed = await Transaction.findOneAndUpdate({ _id: tx._id, status: "pending" }, { $set: { status: "completed", providerTransactionId: providerId } }, { new: true, session });
      if (!claimed) return;
      await User.updateOne({ _id: tx.user }, { $inc: { balance: tx.amount } }, { session });
    });
  } finally { await session.endSession(); }
  res.json({ success: true });
}));

app.post("/api/orders", auth, asyncRoute(async (req,res) => {
  const data = z.object({ packageId: z.string(), targetUrl: z.string().url().max(2048), quantity: z.number().int().positive() }).parse(req.body);
  const pkg = await Package.findOne({ _id: data.packageId, active: true }).populate({ path: "category", populate: { path: "platform" } });
  if (!pkg) return res.status(404).json({ message: "Gói dịch vụ không tồn tại." });
  if (data.quantity < pkg.minQuantity || data.quantity > pkg.maxQuantity) return res.status(400).json({ message: `Số lượng hợp lệ: ${pkg.minQuantity}–${pkg.maxQuantity}.` });
  const total = Math.ceil(pkg.pricePer1000 * data.quantity / 1000);
  if (req.user.balance < total) return res.status(400).json({ message: "Số dư không đủ. Vui lòng nạp tiền." });
  const order = await Order.create({ user: req.user._id, package: pkg._id, packageName: pkg.name, targetUrl: data.targetUrl, quantity: data.quantity, unitPrice: pkg.pricePer1000, total, status: "pending" });
  const updated = await User.findOneAndUpdate({ _id: req.user._id, balance: { $gte: total } }, { $inc: { balance: -total } }, { new: true });
  if (!updated) { await Order.deleteOne({ _id: order._id }); return res.status(409).json({ message: "Số dư đã thay đổi, vui lòng thử lại." }); }
  await Transaction.create({ user: req.user._id, type: "order", amount: -total, status: "completed", reference: `ORDER-${order._id}`, description: `Đặt đơn ${pkg.name}` });
  await audit(req, "create_order", String(order._id), { total, quantity: data.quantity });
  res.status(201).json({ order, balance: updated.balance });
}));
app.get("/api/orders", auth, asyncRoute(async (req,res) => {
  const filter = req.user.role === "admin" ? {} : { user: req.user._id };
  res.json(await Order.find(filter).populate("user", "username").sort({ createdAt: -1 }).limit(200));
}));

app.get("/api/admin/overview", auth, admin, asyncRoute(async (_req,res) => {
  const [users, orders, pendingDeposits, revenue] = await Promise.all([
    User.countDocuments(), Order.countDocuments(), Transaction.countDocuments({ type: "deposit", status: "pending" }),
    Transaction.aggregate([{ $match: { type: "order", status: "completed" } }, { $group: { _id: null, total: { $sum: { $abs: "$amount" } } } }])
  ]);
  res.json({ users, orders, pendingDeposits, orderValue: revenue[0]?.total || 0 });
}));
app.post("/api/admin/platforms", auth, admin, asyncRoute(async (req,res) => {
  const slug = String(req.body.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const doc = await Platform.create({ name: String(req.body.name || "").trim(), slug });
  await audit(req, "create_platform", String(doc._id)); res.status(201).json(doc);
}));
app.post("/api/admin/categories", auth, admin, asyncRoute(async (req,res) => {
  const doc = await Category.create({ platform: req.body.platformId, name: String(req.body.name || "").trim() });
  await audit(req, "create_category", String(doc._id)); res.status(201).json(doc);
}));
app.post("/api/admin/packages", auth, admin, asyncRoute(async (req,res) => {
  const schema = z.object({ category: z.string(), name: z.string().min(2), pricePer1000: z.number().nonnegative(), minQuantity: z.number().int().positive(), maxQuantity: z.number().int().positive(), estimatedMinutes: z.number().int().positive(), warrantyDays: z.number().int().nonnegative(), description: z.string().optional() });
  const doc = await Package.create(schema.parse(req.body));
  await audit(req, "create_package", String(doc._id)); res.status(201).json(doc);
}));
app.patch("/api/admin/packages/:id", auth, admin, asyncRoute(async (req,res) => {
  const allowed = ["name","description","pricePer1000","minQuantity","maxQuantity","estimatedMinutes","warrantyDays","active"];
  const patch = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
  const doc = await Package.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true });
  if (!doc) return res.status(404).json({ message: "Không tìm thấy gói." });
  await audit(req, "update_package", String(doc._id), patch); res.json(doc);
}));
app.patch("/api/admin/orders/:id", auth, admin, asyncRoute(async (req,res) => {
  const allowed = ["pending","processing","completed","partial","canceled","refunded"];
  if (!allowed.includes(req.body.status)) return res.status(400).json({ message: "Trạng thái không hợp lệ." });
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: { $ne: "refunded" } },
    { $set: { status: req.body.status, ...(req.body.status === "refunded" ? { notes: "Đã hoàn tiền" } : {}) } },
    { new: false }
  );
  if (!order) return res.status(404).json({ message: "Không tìm thấy đơn hoặc đơn đã hoàn tiền." });
  if (req.body.status === "refunded") {
    await User.updateOne({ _id: order.user }, { $inc: { balance: order.total } });
    await Transaction.create({ user: order.user, type: "refund", amount: order.total, status: "completed", reference: `REFUND-${order._id}`, description: `Hoàn tiền đơn ${order._id}` });
  }
  const updatedOrder = await Order.findById(order._id);
  await audit(req, "update_order_status", String(order._id), { old: order.status, next: req.body.status }); res.json(updatedOrder);
}));
app.get("/api/admin/users", auth, admin, asyncRoute(async (_req,res) => res.json(await User.find().select("-passwordHash").sort({ createdAt: -1 }).limit(500))));
app.patch("/api/admin/users/:id", auth, admin, asyncRoute(async (req,res) => {
  const patch = {};
  if (["active","blocked"].includes(req.body.status)) patch.status = req.body.status;
  if (["member","admin"].includes(req.body.role)) patch.role = req.body.role;
  const user = await User.findByIdAndUpdate(req.params.id, patch, { new: true }).select("-passwordHash");
  if (!user) return res.status(404).json({ message: "Không tìm thấy thành viên." });
  await audit(req, "update_user", String(user._id), patch); res.json(publicUser(user));
}));
app.get("/api/admin/audit", auth, admin, asyncRoute(async (_req,res) => res.json(await AuditLog.find().sort({ createdAt: -1 }).limit(300))));

// Bootstrap one administrator from environment. No public admin registration endpoint.
export async function bootstrapAdmin() {
  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  const existing = await User.findOne({ role: "admin" });
  if (!existing) await User.create({ username: ADMIN_USERNAME.toLowerCase(), email: ADMIN_EMAIL.toLowerCase(), passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: "admin" });
}
app.use((err, _req, res, _next) => {
  console.error(err);
  if (err instanceof z.ZodError) return res.status(400).json({ message: err.issues[0]?.message || "Dữ liệu không hợp lệ." });
  if (err.code === 11000) return res.status(409).json({ message: "Dữ liệu đã tồn tại." });
  res.status(500).json({ message: "Đã xảy ra lỗi máy chủ." });
});
export default app;
