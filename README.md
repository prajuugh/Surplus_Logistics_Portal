# Surplus Food Recovery & Logistics Portal

A full-stack **Three-Tier Monolithic Web Application** connecting food donors (university messes, restaurants, event organizers) with verified NGOs and volunteers to recover surplus edible food before spoilage.

Aligned with **UN SDG 2 (Zero Hunger)** and **SDG 12 (Responsible Consumption and Production)**.

---

## Technology Stack

- **Presentation Layer**: React 19, Vite, Tailwind CSS, Lucide Icons, Leaflet + OpenStreetMap
- **Application Layer**: Node.js, Express.js, JWT Authentication, `bcryptjs` Password Hashing
- **Data Layer**: MySQL (`mysql2` connection pooling, parameterized queries, InnoDB transactions with row locking)

---

## Project Structure

```text
c:\se+wt pro\
├── database/
│   └── schema.sql               # Complete 10-table relational MySQL schema
├── backend/
│   ├── .env                     # Local DB & JWT configuration
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── config/db.js         # MySQL pool, transaction helper, expiry sync
│       ├── middleware/auth.js   # JWT verification & role/NGO verification guards
│       ├── services/            # Notification service
│       ├── routes/              # public, auth, listings, claims, volunteer, admin, notifications
│       ├── scripts/initDb.js    # Auto-creates schema & seeds demo accounts/listings
│       └── server.js            # Express entry point (port 5000)
└── frontend/
    ├── package.json
    ├── vite.config.js           # Vite dev server (port 5173) + /api proxy
    └── src/
        ├── context/AuthContext.jsx
        ├── components/          # Navbar, PickupMap, StatusBadge, WorkflowStepper
        └── pages/               # Home, Login, Register, Profile, Donor/NGO/Volunteer/Admin Dashboards
```

---

## How to Install & Run MySQL (Windows)

### Option A: Official MySQL Community Server (Recommended)
1. Open PowerShell and run:
   ```powershell
   winget install Oracle.MySQL
   ```
   *(Or download **MySQL Installer for Windows** from https://dev.mysql.com/downloads/installer/ and install **MySQL Server 8.x** + optionally **MySQL Workbench**.)*
2. During setup (or via MySQL Configurator), set a root password (or leave blank for local dev) and ensure the **MySQL80** Windows service is running:
   ```powershell
   Get-Service *mysql*
   Start-Service MySQL80
   ```
3. Update `backend/.env` with your MySQL credentials:
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_root_password
   DB_NAME=surplus_food_portal
   ```

### Option B: XAMPP (Alternative)
1. Install XAMPP (https://www.apachefriends.org/).
2. Open **XAMPP Control Panel** and click **Start** next to **MySQL** (runs on port `3306`, user `root`, empty password `DB_PASSWORD=` by default).

---

## Running the Application

### 1. Initialize the MySQL Database & Seed Demo Data
Once MySQL is running and `backend/.env` is configured:
```powershell
cd backend
npm run init-db
```
This executes `database/schema.sql`, creates all 10 tables, and seeds food categories, demo users, organizations, sample listings, claims, logistics, and notifications.

### 2. Start the Backend API Server
```powershell
cd backend
npm run dev
```
The API runs at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

### 3. Start the React Frontend
Open a second terminal:
```powershell
cd frontend
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## Seeded Demo Accounts

All seeded demo accounts use the password: **`Password@123`**

| Role | Email | Notes |
| --- | --- | --- |
| **Donor** | `donor@kle.edu` | KLE Central Hostel Mess |
| **Donor** | `donor2@hubballi.org` | Spice Courtyard & Events |
| **Verified NGO** | `ngo@akshaya.org` | Akshaya Food Relief Foundation (can claim food) |
| **Pending NGO** | `ngo.pending@seva.org` | Seva Care Community Shelter (blocked until Admin approves) |
| **Volunteer** | `volunteer@portal.org` | Aarav Patil (has an active assigned pickup) |
| **Volunteer** | `volunteer2@portal.org` | Meera Kulkarni (available for assignment) |
| **Admin** | `admin@portal.org` | Portal Coordinator (NGO verification, assignments, reports) |
