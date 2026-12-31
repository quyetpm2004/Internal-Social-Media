import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import authRoutes from "@/modules/auth/auth.routes";
import userRoutes from "@/modules/user/user.routes";
import departmentRoutes from "@/modules/department/department.routes";
import positionRoutes from "@/modules/position/position.routes";
import holidayRoutes from "@/modules/holiday/holiday.routes";
import dotenv from "dotenv";
import postRoutes from "@/modules/post/post.routes";
import commentRoutes from "@/modules/comment/comment.routes";
import uploadRoutes from "@/modules/upload/upload.routes";
import fileRoutes from "@/modules/file/file.routes";
import groupRoutes from "@/modules/group/group.routes";
import searchRoutes from "@/modules/search/search.routes";
import chatRoutes from "@/modules/chat/chat.routes";
import notificationRoutes from "@/modules/notification/notification.routes";
import adminRoutes from "@/modules/admin/admin.routes";
import pollRoutes from "@/modules/poll/poll.routes";
import eventRoutes from "@/modules/event/event.routes";
import projectTemplateRoutes from "@/modules/project-template/project-template.routes";
import { errorMiddleware } from "@/shared/middlewares/error.middleware";
import projectRoutes from "@/modules/project/project.routes";
import workRoutes from "@/modules/work/work.routes";
import kpiRoutes from "@/modules/kpi/kpi.routes";
import { auditContextMiddleware } from "@/shared/audit";

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.URL_FRONTEND,
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(auditContextMiddleware);
app.use(express.static("public"));

app.get("/", (_req, res) => {
  res.json({ message: "API is running version 1.0.0" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/positions", positionRoutes);
app.use("/api/holidays", holidayRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/file-url", fileRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/polls", pollRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/project-templates", projectTemplateRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/work", workRoutes);
app.use("/api/kpi", kpiRoutes);

app.use(errorMiddleware);

export default app;
