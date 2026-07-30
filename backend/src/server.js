import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import http from "http";
import { Server } from "socket.io";

import busRoutes from "./routes/bus.routes.js";
import trajetRoutes from "./routes/trajet.routes.js";
import reservationRoutes from "./routes/reservation.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import { initTrackingSocket } from "./sockets/tracking.socket.js";
import routingRoutes from "./routes/routing.routes.js";
import authRoutes from "./routes/auth.routes.js";
import { creerAdminParDefaut } from "./seed/admin.seed.js";
import { protegerRoute } from "./middlewares/auth.middleware.js";
import clientAuthRoutes from "./routes/client.auth.routes.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"]
  }
});

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/client-auth", clientAuthRoutes);

app.use("/api/bus", protegerRoute, busRoutes);
app.use("/api/trajets", protegerRoute, trajetRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/dashboard", protegerRoute, dashboardRoutes);
app.use("/api/routing", protegerRoute, routingRoutes);

app.get("/", (req, res) => {
  res.send("API Transport MEVN fonctionne");
});

initTrackingSocket(io);

mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connecté");

    await creerAdminParDefaut();

    server.listen(process.env.PORT, () => {
      console.log(`Serveur lancé sur le port ${process.env.PORT}`);
    });
  })
  .catch((error) => {
    console.error("Erreur MongoDB :", error.message);
  });