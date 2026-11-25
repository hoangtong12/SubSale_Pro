import "dotenv/config";
import app, { bootstrapAdmin } from "../server/app.js";
import { connectDB } from "../server/config/db.js";
let ready;
export default async function handler(req, res) {
  try {
    ready ||= connectDB();
    await ready;
    return app(req, res);
  } catch (error) {
    console.error("API startup error:", error);
    return res.status(500).json({ message: "Máy chủ chưa sẵn sàng. Kiểm tra cấu hình database." });
  }
}
if (process.env.NODE_ENV !== "production" && process.argv[1]?.replaceAll("\\", "/").endsWith("/api/index.js")) {
  const port = process.env.PORT || 5000;
  connectDB().then(bootstrapAdmin).then(() => app.listen(port, () => console.log(`SubSale.Pro API: http://localhost:${port}`)));
}