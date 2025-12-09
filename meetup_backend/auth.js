
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("./db");

async function register({ name, email, password, city, interests }) {
  const hash = await bcrypt.hash(password, 10);
  const result = await db.query(
    "INSERT INTO users (name,email,city,interests,password_hash) VALUES ($1,$2,$3,$4,$5) RETURNING id,name,email,city,interests",
    [name, email, city, interests, hash]
  );
  return result.rows[0];
}

async function login({ email, password }) {
  const res = await db.query("SELECT * FROM users WHERE email=$1", [email]);
  if (res.rows.length === 0) throw new Error("Invalid credentials");
  const user = res.rows[0];

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new Error("Invalid credentials");

  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: "7d"
  });

  return { user, token };
}

function authRequired(req, res, next) {
  const header = req.headers.authorization;
  if (!header) return res.status(401).json({ error: "Missing token" });
  try {
    const token = header.split(" ")[1];
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

module.exports = { register, login, authRequired };
