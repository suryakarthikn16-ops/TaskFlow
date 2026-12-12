const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in backend/.env");
  process.exit(1);
}

console.log("DB_USER loaded:", process.env.DB_USER ? "YES" : "NO");
console.log(
  "DB_USER prefix present:",
  process.env.DB_USER?.includes(".") ? "YES" : "NO"
);

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 4000,
  ssl: {
    rejectUnauthorized: false,
  },
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
});

app.get("/", (req, res) => {
  res.send("TaskFlow Backend Server is Running!");
});

// Verify the JWT sent by the frontend before allowing task access.
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({
      message: "Access denied. Please log in.",
    });
  }

  jwt.verify(token, process.env.JWT_SECRET, (error, decoded) => {
    if (error) {
      return res.status(403).json({
        message: "Invalid or expired token. Please log in again.",
      });
    }

    req.user = decoded;
    next();
  });
}

// Register a new user.
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters",
      });
    }

    const cleanName = String(name).trim();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (!cleanName || !normalizedEmail) {
      return res.status(400).json({
        message: "Name and email cannot be empty",
      });
    }

    const [existingUsers] = await db.query(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [cleanName, normalizedEmail, hashedPassword]
    );

    return res.status(201).json({
      message: "Registration successful",
      user: {
        id: result.insertId,
        name: cleanName,
        email: normalizedEmail,
      },
    });
  } catch (error) {
    console.error("Registration Error:", error);
    return res.status(500).json({
      message: "Registration failed",
    });
  }
});

// Log in and issue a signed JWT.
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const [users] = await db.query(
      "SELECT id, name, email, password FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const user = users[0];
    const passwordMatch = await bcrypt.compare(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({
      message: "Login failed",
    });
  }
});

// All task routes below this line require a valid JWT.
app.use("/api/tasks", authenticateToken);

// Get only the signed-in user's tasks.
app.get("/api/tasks", async (req, res) => {
  try {
    const [tasks] = await db.query(
      "SELECT * FROM tasks WHERE user_id = ? ORDER BY id ASC",
      [req.user.id]
    );
    return res.json(tasks);
  } catch (error) {
    console.error("Fetch Error:", error);
    return res.status(500).json({
      message: "Failed to fetch tasks",
    });
  }
});

// Add a task for the signed-in user.
app.post("/api/tasks", async (req, res) => {
  try {
    const { title, description, category, status, priority, dueDate } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        message: "Task title is required",
      });
    }

    const [result] = await db.query(
      `INSERT INTO tasks
        (user_id, title, description, category, status, priority, dueDate)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        String(title).trim(),
        description || "",
        category || "Development",
        status || "Pending",
        priority || "Medium",
        dueDate || null,
      ]
    );

    const [newTasks] = await db.query(
      "SELECT * FROM tasks WHERE id = ? AND user_id = ?",
      [result.insertId, req.user.id]
    );

    return res.status(201).json(newTasks[0]);
  } catch (error) {
    console.error("Insert Error:", error);
    return res.status(500).json({
      message: "Failed to add task",
    });
  }
});

// Update only a task owned by the signed-in user.
app.put("/api/tasks/:id", async (req, res) => {
  try {
    const { title, description, category, status, priority, dueDate } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        message: "Task title is required",
      });
    }

    const [result] = await db.query(
      `UPDATE tasks
       SET title = ?, description = ?, category = ?,
           status = ?, priority = ?, dueDate = ?
       WHERE id = ? AND user_id = ?`,
      [
        String(title).trim(),
        description || "",
        category || "Development",
        status || "Pending",
        priority || "Medium",
        dueDate || null,
        req.params.id,
        req.user.id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const [updatedTasks] = await db.query(
      "SELECT * FROM tasks WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );

    return res.json(updatedTasks[0]);
  } catch (error) {
    console.error("Update Error:", error);
    return res.status(500).json({
      message: "Failed to update task",
    });
  }
});

// Delete only a task owned by the signed-in user.
app.delete("/api/tasks/:id", async (req, res) => {
  try {
    const [result] = await db.query(
      "DELETE FROM tasks WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    return res.json({
      message: "Task deleted successfully",
    });
  } catch (error) {
    console.error("Delete Error:", error);
    return res.status(500).json({
      message: "Failed to delete task",
    });
  }
});

db.getConnection()
  .then((connection) => {
    console.log("TiDB Cloud MySQL Connected Successfully!");
    connection.release();
  })
  .catch((error) => {
    console.error("Database Connection Failed:", error.message);
  });


app.listen(PORT, () => {
  console.log(`TaskFlow Backend running at http://localhost:${PORT}`);
});
