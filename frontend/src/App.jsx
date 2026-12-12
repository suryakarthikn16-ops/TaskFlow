import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  CheckCircle,
  Clock,
  Plus,
  Pencil,
  Trash2,
  Search,
  CalendarDays,
  X,
  Eye,
  Flag,
  LogOut,
} from "lucide-react";
import "./App.css";

const authInputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  marginBottom: "18px",
  border: "1px solid #cbd5e1",
  borderRadius: "9px",
  outline: "none",
  fontSize: "14px",
};

function App() {
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
  const API_URL = `${API_BASE_URL}/tasks`;
  const AUTH_URL = API_BASE_URL;

  // Authentication state
  const [authUser, setAuthUser] = useState(() => {
  try {
    const savedUser = localStorage.getItem("taskflow_user");
    const savedToken = localStorage.getItem("taskflow_token");

    return savedUser && savedToken
      ? JSON.parse(savedUser)
      : null;
  } catch {
    localStorage.removeItem("taskflow_user");
    localStorage.removeItem("taskflow_token");
    return null;
  }
});

const getAuthHeaders = () => {
  const token = localStorage.getItem("taskflow_token");

  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
};
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "",
    password: "",
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authMessage, setAuthMessage] = useState("");

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthMessage("");
    setAuthLoading(true);

    const endpoint = authMode === "register" ? "/register" : "/login";
    const payload =
      authMode === "register"
        ? authForm
        : { email: authForm.email, password: authForm.password };

    try {
      const response = await fetch(`${AUTH_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Authentication failed");
      }

      if (authMode === "register") {
        setAuthMessage("Registration successful! Please log in.");
        setAuthMode("login");
        setAuthForm((current) => ({
          ...current,
          name: "",
          password: "",
        }));
      } else {
        localStorage.setItem("taskflow_token", data.token);
        localStorage.setItem("taskflow_user", JSON.stringify(data.user));
        setAuthUser(data.user);
      }
    } catch (error) {
      setAuthError(error.message || "Unable to connect to the server.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("taskflow_token");
    localStorage.removeItem("taskflow_user");
    setAuthUser(null);
    setTasks([]);
    setLoadingTasks(false);
    setSelectedTask(null);
    setAuthForm({ name: "", email: "", password: "" });
    setAuthMode("login");
  };

  // Load only the signed-in user's tasks from the protected backend API.
  useEffect(() => {
    if (!authUser) {
      setTasks([]);
      setLoadingTasks(false);
      return;
    }

    let cancelled = false;

    const loadTasks = async () => {
      setLoadingTasks(true);

      try {
        const response = await fetch(API_URL, {
          headers: getAuthHeaders(),
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("taskflow_token");
          localStorage.removeItem("taskflow_user");
          if (!cancelled) {
            setAuthUser(null);
            setTasks([]);
            setAuthError(data.message || "Your session has expired. Please log in again.");
          }
          return;
        }

        if (!response.ok) {
          throw new Error(data.message || "Unable to fetch tasks from the server.");
        }

        const backendTasks = Array.isArray(data) ? data : [];
        const normalizedTasks = backendTasks.map((task) => ({
          ...task,
          description: task.description || "",
          priority: task.priority || "Medium",
          dueDate: task.dueDate ? String(task.dueDate).slice(0, 10) : "",
        }));

        if (!cancelled) setTasks(normalizedTasks);
      } catch (error) {
        console.error("TaskFlow API error:", error);
        if (!cancelled) {
          setTasks([]);
          alert(error.message || "Could not connect to the backend server.");
        }
      } finally {
        if (!cancelled) setLoadingTasks(false);
      }
    };

    loadTasks();

    return () => {
      cancelled = true;
    };
  }, [authUser]);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("newest");

  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    category: "Development",
    status: "Pending",
    priority: "Medium",
    dueDate: "",
  });

  // Dashboard Statistics
  const totalTasks = tasks.length;

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const pendingTasks = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  // Completion Percentage
  const completionPercentage =
    totalTasks === 0
      ? 0
      : Math.round((completedTasks / totalTasks) * 100);

  // Overdue Tasks
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const overdueTasks = tasks.filter((task) => {
    if (!task.dueDate || task.status === "Completed") {
      return false;
    }

    const dueDate = new Date(`${task.dueDate}T00:00:00`);

    return dueDate < today;
  }).length;

  // Search, Filter and Sort
  const filteredTasks = tasks
    .filter((task) =>
      task.title.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .filter(
      (task) =>
        categoryFilter === "All" || task.category === categoryFilter
    )
    .filter(
      (task) => statusFilter === "All" || task.status === statusFilter
    )
    .sort((a, b) => {
      if (sortOrder === "newest") {
        return new Date(b.dueDate) - new Date(a.dueDate);
      }

      return new Date(a.dueDate) - new Date(b.dueDate);
    });

  // Open Add Task Form
  const openAddForm = () => {
    setEditingId(null);

    setNewTask({
      title: "",
      description: "",
      category: "Development",
      status: "Pending",
      priority: "Medium",
      dueDate: "",
    });

    setShowForm(true);
  };

  // Add or Update Task through the backend API
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId !== null) {
        const response = await fetch(`${API_URL}/${editingId}`, {
          method: "PUT",
          headers: getAuthHeaders(),
          body: JSON.stringify(newTask),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || "Failed to update task");
        }

        const updatedTask = await response.json();
        setTasks((currentTasks) =>
          currentTasks.map((task) =>
            String(task.id) === String(editingId) ? updatedTask : task
          )
        );

        if (selectedTask && String(selectedTask.id) === String(editingId)) {
          setSelectedTask(updatedTask);
        }
      } else {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify(newTask),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || "Failed to create task");
        }

        const createdTask = await response.json();
        setTasks((currentTasks) => [...currentTasks, createdTask]);
      }

      setShowForm(false);
      setEditingId(null);
    } catch (error) {
      console.error("TaskFlow API error:", error);
      alert(error.message || "Task could not be saved. Please check that the backend server is running.");
    }
  };

  // Edit Task
  const handleEdit = (task) => {
    setEditingId(task.id);

    setNewTask({
      title: task.title,
      description: task.description || "",
      category: task.category,
      status: task.status,
      priority: task.priority || "Medium",
      dueDate: task.dueDate,
    });

    setShowForm(true);
  };

  // Delete Task through the backend API
  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this task?")) {
      try {
        const response = await fetch(`${API_URL}/${id}`, {
          method: "DELETE",
          headers: getAuthHeaders(),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.message || "Failed to delete task");
        }

        setTasks((currentTasks) =>
          currentTasks.filter((task) => String(task.id) !== String(id))
        );

        if (selectedTask && String(selectedTask.id) === String(id)) {
          setSelectedTask(null);
        }
      } catch (error) {
        console.error("TaskFlow API error:", error);
        alert(error.message || "Task could not be deleted. Please check that the backend server is running.");
      }
    }
  };

  // Close Form
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
  };

  // Priority CSS Class
  const getPriorityClass = (priority) => {
    return (priority || "Medium").toLowerCase();
  };

  // Show Login / Register before rendering the dashboard.
  if (!authUser) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f1f5f9", padding: "20px", fontFamily: "Arial, sans-serif" }}>
        <div style={{ width: "100%", maxWidth: "420px", background: "white", padding: "32px", borderRadius: "16px", boxShadow: "0 12px 35px rgba(15, 23, 42, 0.10)" }}>
          <h1 style={{ textAlign: "center", margin: "0 0 8px", color: "#2563eb" }}>TaskFlow</h1>
          <p style={{ textAlign: "center", color: "#64748b", marginBottom: "28px" }}>
            {authMode === "login" ? "Welcome back! Please log in." : "Create your TaskFlow account."}
          </p>

          <form onSubmit={handleAuthSubmit}>
            {authMode === "register" && (
              <>
                <label style={{ display: "block", marginBottom: "7px", fontWeight: 600 }}>Full Name</label>
                <input style={authInputStyle} type="text" placeholder="Enter your name" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} required />
              </>
            )}

            <label style={{ display: "block", marginBottom: "7px", fontWeight: 600 }}>Email</label>
            <input style={authInputStyle} type="email" placeholder="Enter your email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} required />

            <label style={{ display: "block", marginBottom: "7px", fontWeight: 600 }}>Password</label>
            <input style={authInputStyle} type="password" placeholder="Enter your password (minimum 6 characters)" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} minLength={6} required />

            {authError && <p style={{ color: "#dc2626", background: "#fef2f2", padding: "10px", borderRadius: "8px", fontSize: "14px" }}>{authError}</p>}
            {authMessage && <p style={{ color: "#15803d", background: "#f0fdf4", padding: "10px", borderRadius: "8px", fontSize: "14px" }}>{authMessage}</p>}

            <button type="submit" disabled={authLoading} style={{ width: "100%", padding: "13px", border: 0, borderRadius: "9px", background: "#2563eb", color: "white", fontWeight: 700, cursor: "pointer", marginTop: "8px" }}>
              {authLoading ? "Please wait..." : authMode === "login" ? "Login" : "Create Account"}
            </button>
          </form>

          <p style={{ textAlign: "center", margin: "22px 0 0", color: "#64748b", fontSize: "14px" }}>
            {authMode === "login" ? "Don't have an account? " : "Already have an account? "}
            <button type="button" onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setAuthError(""); setAuthMessage(""); }} style={{ border: 0, background: "none", color: "#2563eb", fontWeight: 700, cursor: "pointer" }}>
              {authMode === "login" ? "Register" : "Login"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">

      {/* Sidebar */}
      <aside className="sidebar">
        <h2 className="logo">TaskFlow</h2>

        <nav>
          <a className="nav-item active">
            <LayoutDashboard size={20} />
            Dashboard
          </a>

          <a className="nav-item">
            <ClipboardList size={20} />
            My Tasks
          </a>

          <a className="nav-item">
            <CheckCircle size={20} />
            Completed
          </a>

          <a className="nav-item">
            <Clock size={20} />
            Pending
          </a>
        </nav>

        <div className="profile">
          <div className="avatar">S</div>

          <div>
            <h4>{authUser.name}</h4>
            <p>Student</p>
            <button onClick={handleLogout} title="Logout" style={{ marginTop: "6px", border: 0, background: "transparent", color: "#64748b", cursor: "pointer", display: "flex", alignItems: "center", gap: "5px", padding: 0 }}><LogOut size={14} /> Logout</button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">

        <header className="topbar">
          <h2>Dashboard</h2>

          <button className="add-btn" onClick={openAddForm}>
            <Plus size={18} />
            Add New Task
          </button>
        </header>

        {/* Welcome Section */}
        <section className="welcome-section">
          <h1>Welcome Back!</h1>
          <p>Manage your work efficiently.</p>
        </section>

        {/* Statistics */}
        <section className="stats-grid">

          <div className="stat-card">
            <div className="stat-icon blue">
              <ClipboardList />
            </div>
            <h3>{totalTasks}</h3>
            <p>Total Tasks</p>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">
              <CheckCircle />
            </div>
            <h3>{completedTasks}</h3>
            <p>Completed</p>
          </div>

          <div className="stat-card">
            <div className="stat-icon orange">
              <Clock />
            </div>
            <h3>{inProgressTasks}</h3>
            <p>In Progress</p>
          </div>

          <div className="stat-card">
            <div className="stat-icon red">
              <ClipboardList />
            </div>
            <h3>{pendingTasks}</h3>
            <p>Pending</p>
          </div>

        </section>

        {/* Overall Progress */}
        <section className="dashboard-progress">

          <div className="progress-header">
            <div>
              <h2>Overall Progress</h2>
              <p>Track your task completion journey</p>
            </div>

            <h2>{completionPercentage}%</h2>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${completionPercentage}%` }}
            ></div>
          </div>

          <div className="progress-footer">
            <span>{completedTasks} Tasks Completed</span>
            <span>{totalTasks - completedTasks} Remaining</span>
          </div>

        </section>

        {/* Overdue Tasks */}
        <section className="overdue-card">
          <div>
            <h3>Overdue Tasks</h3>
            <p>Tasks that have passed their due date</p>
          </div>

          <h2>{overdueTasks}</h2>
        </section>

        {/* Tasks Section */}
        <section className="tasks-section">

          <div className="section-header">
            <h2>Recent Tasks</h2>
          </div>

          {/* Search and Filters */}
          <div className="filter-container">

            <div className="search-box">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Development">Development</option>
              <option value="Learning">Learning</option>
              <option value="Personal">Personal</option>
              <option value="Work">Work</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            >
              <option value="newest">Latest Due Date</option>
              <option value="oldest">Earliest Due Date</option>
            </select>

          </div>

          {/* Task List */}
          <div className="task-list">

            {loadingTasks ? (
              <p className="empty-message">Loading tasks...</p>
            ) : filteredTasks.length === 0 ? (
              <p className="empty-message">
                No matching tasks found.
              </p>
            ) : (
              filteredTasks.map((task) => (

                <div className="task-row" key={task.id}>

                  <div className="task-info">
                    <h4>{task.title}</h4>
                    <p>{task.category}</p>
                  </div>

                  <span
                    className={`priority-badge ${getPriorityClass(task.priority)}`}
                  >
                    <Flag size={14} />
                    {task.priority || "Medium"}
                  </span>

                  <span
                    className={`status ${task.status
                      .toLowerCase()
                      .replace(" ", "-")}`}
                  >
                    {task.status}
                  </span>

                  <div className="task-date">
                    <CalendarDays size={16} />
                    {task.dueDate}
                  </div>

                  <div className="task-actions">

                    <button
                      className="view-btn"
                      onClick={() => setSelectedTask(task)}
                      title="View Details"
                    >
                      <Eye size={17} />
                    </button>

                    <button
                      className="edit-btn"
                      onClick={() => handleEdit(task)}
                      title="Edit Task"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      className="delete-btn"
                      onClick={() => handleDelete(task.id)}
                      title="Delete Task"
                    >
                      <Trash2 size={17} />
                    </button>

                  </div>

                </div>

              ))
            )}

          </div>
        </section>

      </main>

      {/* Add / Edit Task Modal */}
      {showForm && (
        <div className="modal-overlay">

          <div className="modal">

            <div className="modal-header">
              <h2>{editingId !== null ? "Edit Task" : "Create New Task"}</h2>

              <button className="close-btn" onClick={closeForm}>
                <X />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <label>Task Title</label>

              <input
                type="text"
                placeholder="Enter task title"
                value={newTask.title}
                onChange={(e) =>
                  setNewTask({
                    ...newTask,
                    title: e.target.value,
                  })
                }
                required
              />

              <label>Description</label>

              <textarea
                placeholder="Describe your task..."
                value={newTask.description}
                onChange={(e) =>
                  setNewTask({
                    ...newTask,
                    description: e.target.value,
                  })
                }
                rows="4"
              />

              <label>Category</label>

              <select
                value={newTask.category}
                onChange={(e) =>
                  setNewTask({
                    ...newTask,
                    category: e.target.value,
                  })
                }
              >
                <option>Development</option>
                <option>Learning</option>
                <option>Personal</option>
                <option>Work</option>
              </select>

              <label>Status</label>

              <select
                value={newTask.status}
                onChange={(e) =>
                  setNewTask({
                    ...newTask,
                    status: e.target.value,
                  })
                }
              >
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>

              <label>Priority</label>

              <select
                value={newTask.priority}
                onChange={(e) =>
                  setNewTask({
                    ...newTask,
                    priority: e.target.value,
                  })
                }
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>

              <label>Due Date</label>

              <input
                type="date"
                value={newTask.dueDate}
                onChange={(e) =>
                  setNewTask({
                    ...newTask,
                    dueDate: e.target.value,
                  })
                }
                required
              />

              <button type="submit" className="submit-btn">
                {editingId !== null ? "Update Task" : "Create Task"}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* Task Details Modal */}
      {selectedTask && (
        <div className="modal-overlay">

          <div className="modal task-details-modal">

            <div className="modal-header">
              <h2>Task Details</h2>

              <button
                className="close-btn"
                onClick={() => setSelectedTask(null)}
              >
                <X />
              </button>
            </div>

            <div className="task-details-content">

              <h3>{selectedTask.title}</h3>

              <p className="details-description">
                {selectedTask.description ||
                  "No description available for this task."}
              </p>

              <div className="details-item">
                <strong>Category:</strong>
                <span>{selectedTask.category}</span>
              </div>

              <div className="details-item">
                <strong>Status:</strong>
                <span>{selectedTask.status}</span>
              </div>

              <div className="details-item">
                <strong>Priority:</strong>

                <span
                  className={`priority-badge ${getPriorityClass(selectedTask.priority)}`}
                >
                  <Flag size={14} />
                  {selectedTask.priority || "Medium"}
                </span>
              </div>

              <div className="details-item">
                <strong>Due Date:</strong>
                <span>{selectedTask.dueDate}</span>
              </div>

              <button
                className="submit-btn"
                onClick={() => {
                  setSelectedTask(null);
                  handleEdit(selectedTask);
                }}
              >
                Edit Task
              </button>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;