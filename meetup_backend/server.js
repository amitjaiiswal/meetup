
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const http = require("http");
const socketIO = require("socket.io");

const db = require("./db");
const { register, login, authRequired } = require("./auth");
const { recommendUsersFor } = require("./ai_service");

const app = express();
const server = http.createServer(app);
const io = socketIO(server, { cors: { origin: "*" } });

app.use(cors());
app.use(bodyParser.json());

// Register
app.post("/auth/register", async (req, res) => {
  try {
    const user = await register(req.body);
    res.json({ user });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Login
app.post("/auth/login", async (req, res) => {
  try {
    const data = await login(req.body);
    res.json(data);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Get Users by City
app.get("/users", async (req, res) => {
  const { city } = req.query;
  const result = await db.query(
    "SELECT id,name,city,interests FROM users WHERE LOWER(city)=LOWER($1)",
    [city]
  );
  res.json(result.rows);
});

// AI Recommendation
app.post("/recommend", authRequired, async (req, res) => {
  try {
    const userRes = await db.query("SELECT * FROM users WHERE id=$1", [req.user.id]);
    const user = userRes.rows[0];
    const recommendations = await recommendUsersFor(user);
    res.json({ recommendations });
  } catch (err) {
    res.status(500).json({ error: "AI recommendation failed" });
  }
});

// Chat WebSocket
io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  socket.on("join_chat", async ({ chatId }) => {
    socket.join(chatId);
    const msgs = await db.query(
      "SELECT * FROM messages WHERE chat_id=$1 ORDER BY created_at",
      [chatId]
    );
    socket.emit("chat_history", msgs.rows);
  });

  socket.on("send_message", async ({ chatId, senderId, content }) => {
    const msg = await db.query(
      "INSERT INTO messages (chat_id, sender_id, content) VALUES ($1,$2,$3) RETURNING *",
      [chatId, senderId, content]
    );
    io.to(chatId).emit("new_message", msg.rows[0]);
  });
});

server.listen(process.env.PORT, () =>
  console.log("Server running on PORT", process.env.PORT)
);
