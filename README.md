# HRMS — Human Resource Management System

A full-stack **MERN** (MongoDB, Express, React, Node.js) application for managing employees, departments, leave, attendance, payroll, and more.

---

## Prerequisites

Make sure you have the following installed on your machine:

| Tool | Version | Download |
|------|---------|----------|
| **Node.js** | v18 or later | https://nodejs.org |
| **npm** | comes with Node.js | — |
| **MongoDB** | v6 or later | https://www.mongodb.com/try/download/community |

> After installing MongoDB, make sure the MongoDB service is **running**. On Windows it usually starts automatically as a service. You can verify by opening a terminal and running: `mongosh` — if it connects, you're good.

---

## Getting Started

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd HRMS
```

### 2. Set up the Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend/` folder (if it doesn't already exist):

```env
MONGODB_URI=mongodb://localhost:27017/hrms
PORT=5000
```

> For **MongoDB Atlas** (cloud), replace the URI with your Atlas connection string:
> `MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/hrms?retryWrites=true&w=majority`

### 3. Set up the Frontend

```bash
cd ../frontend
npm install
```

### 4. Run the Application

Open **two terminals**:

**Terminal 1 — Start Backend:**
```bash
cd backend
npm start
```
You should see:
```
MongoDB connected: hrms
Seeding MongoDB with initial data...
HRMS Backend running on http://localhost:5000
```

> On first run, the database is automatically seeded with sample data (employees, departments, leave types, etc.). No manual seeding needed.

**Terminal 2 — Start Frontend:**
```bash
cd frontend
npm start
```
The React app opens at **http://localhost:3000**.

---

## Default Login Credentials

| Username | Password | Role |
|----------|----------|------|
| `rajesh.kumar` | `password123` | Admin (CEO) |
| `priya.sharma` | `password123` | Manager (CTO) |
| `sneha.reddy` | `password123` | Admin (HR Manager) |
| `vikram.singh` | `password123` | Employee |

---

## Project Structure

```
HRMS/
├── backend/
│   ├── server.js          # Express API server
│   ├── dataStore.js       # MongoDB data layer
│   ├── package.json
│   └── .env               # MongoDB URI & port config
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/    # Header, Sidebar
│   │   ├── pages/         # Dashboard, Employees, Leave, etc.
│   │   ├── context/       # Auth & Theme context
│   │   ├── services/      # API service layer
│   │   └── App.js         # Main app with routing
│   └── package.json
└── README.md
```

---

## Tech Stack

- **Frontend:** React 18, React Router, Lucide Icons
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (local or Atlas)

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `ECONNREFUSED` on backend start | MongoDB is not running. Start the MongoDB service. |
| Port 5000 already in use | Change `PORT` in `.env` or kill the process using port 5000. |
| Frontend can't reach backend | Make sure backend is running on port 5000. If using a different port, set `REACT_APP_API_URL` in the frontend. |
| Data looks empty | Delete the `hrms` database in MongoDB and restart backend — it will re-seed automatically. |
