import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import authRoutes from "./routes/auth.routes";
import productRoutes from "./routes/product.routes";
import invoiceRoutes from "./routes/invoice.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import reportsRoutes from "./routes/reports.routes";
import catalogRoutes from "./routes/catalog.routes";
import userRoutes from "./routes/user.routes";
import purchaseRoutes from "./routes/purchase.routes";
import notificationRoutes from "./routes/notification.routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
      credentials: true,
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  // Rate limit auth endpoints more strictly (brute-force protection)
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use("/api/auth", authLimiter, authRoutes);

  // General API rate limit
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
  });
  app.use("/api", apiLimiter);

  app.use("/api/products", productRoutes);
  app.use("/api/invoices", invoiceRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/reports", reportsRoutes);
  app.use("/api/catalog", catalogRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/purchases", purchaseRoutes);
  app.use("/api/notifications", notificationRoutes);

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}