# Surplus Food Recovery & Logistics Portal — Complete Project Context

> Comprehensive technical, functional, architectural, database, API, UI/UX, and deployment reference for the **Surplus Food Recovery & Logistics Portal** (Software Engineering & Web Technologies Project).

---

## 1. Project Overview & Academic Alignment

### 1.1 Problem Statement
University messes, event organizers, hotels, and local restaurants frequently generate edible surplus food at the end of service periods, while shelters and underserved communities experience food insecurity. Without a centralized coordination platform, surplus food cannot be discovered, claimed, or picked up before spoiling.

### 1.2 Solution Summary
A centralized, responsive, role-based **Three-Tier Monolithic Web Application** that connects:
1. **Donors** (messes, restaurants, event organizers) — publish surplus food listings with quantity, preparation time, collection deadline, storage notes, and GPS/map pickup pins.
2. **Verified NGOs** (recipient shelters & trusts) — browse, search, filter, atomically claim available food, and confirm delivery receipt.
3. **Volunteers** — manage availability, inspect pickup/drop-off routes and contacts, and update transit milestones (`Picked Up` → `Delivered`).
4. **Administrators** — verify NGO organizations (with audit logs), assign available volunteers to claimed donations, monitor users/listings, handle issue reports, and review listed-vs-delivered impact analytics.

### 1.3 UN Sustainable Development Goals (SDGs)
- **SDG 2 — Zero Hunger:** Improves timely access to surplus edible food for food-insecure communities through verified NGOs.
- **SDG 12 — Responsible Consumption and Production:** Reduces avoidable food waste through traceable recovery and deadline enforcement.

### 1.4 Source Documents in Workspace
- `Surplus_Food_Recovery_Logistics_Portal_Revised_Without_System_Modelling_and_Testing (1).pdf` — 23-page Software Engineering & Web Technologies Project Report (Chapters 1–6, FR-01–FR-17, US-01–US-10, 10-table DB design, Implementation Evidence IE-01–IE-11).
- `Surplus_Food_Recovery_Logistics_Portal_42_Slides_Enhanced_KLE.pptx` — 42-slide KLE Technological University (CSE) presentation covering epics, sprints, use cases, ER model, UI layouts, and Scrum validation plan.

---

## 2. System Architecture

### 2.1 Three-Tier Monolithic Architecture

```mermaid
flowchart LR
  Users["Donors, NGOs, Volunteers, Admins"] --> FE["Presentation Layer\nReact 19 + Vite + Tailwind CSS 4 + Leaflet"]
  FE -->|"HTTP/JSON + JWT (/api/*)"| BE["Application Layer\nNode.js + Express 4 REST API"]
  BE -->|"mysql2 Pool + InnoDB Transactions"| DB[("Data Layer\nMySQL 8.0\nsurplus_food_portal")]
  FE -.->|"Map Tiles & Reverse Geocode"| OSM["OpenStreetMap / Nominatim"]
```

### 2.2 Local Development vs. Unified Production Serving
- **Local Development:**
  - Frontend runs on Vite dev server (`http://localhost:5173`) and proxies `/api/*` requests to `http://localhost:5000` (configured in `frontend/vite.config.js`).
  - Backend runs on Node.js/Express (`http://localhost:5000`) and connects to local `MySQL80` (`localhost:3306`, database `surplus_food_portal`).
- **Unified Production (Railway):**
  - Root `package.json` builds `frontend/dist/` and installs `backend/` dependencies.
  - `backend/src/server.js` detects `frontend/dist/index.html`, serves static frontend assets directly via `express.static`, handles all `/api/*` endpoints, and falls back non-API routes to `index.html` for React Router SPA navigation.
  - `backend/src/server.js` automatically runs `initDatabase({ reset: false })` on boot (unless `AUTO_INIT_DB=false`), creating tables and seeding initial data if the cloud MySQL database is empty.

---

## 3. Technology Stack

### 3.1 Frontend (`frontend/package.json`)
| Technology | Version | Purpose |
| --- | --- | --- |
| React | `^19.0.0` | Component UI & role-based dashboards (`react`, `react-dom`) |
| Vite | `^6.0.11` | Fast dev server, API proxy, and production bundling |
| React Router DOM | `^7.1.3` | Client-side routing & role-protected route guards |
| Tailwind CSS | `^4.0.0` (`@tailwindcss/vite`) | Responsive styling + class-based Light/Dark theming (`@custom-variant dark`) |
| Lucide React | `^0.469.0` | Vector icon set across nav, dashboards, and status indicators |
| Leaflet | `^1.9.4` | Interactive OpenStreetMap display & clickable coordinate pin picker |
| Browser Geolocation + Nominatim | Native Web API + OpenStreetMap | One-click **Take Live Location** GPS capture & reverse geocoding |

### 3.2 Backend (`backend/package.json`)
| Technology | Version | Purpose |
| --- | --- | --- |
| Node.js | `>=20.0.0` (`v26.8.2` local) | Server-side JavaScript runtime |
| Express.js | `^4.21.2` | REST API routing, middleware, SPA static serving, error handling |
| mysql2 | `^3.12.0` | MySQL connection pooling, parameterized queries, InnoDB transactions |
| jsonwebtoken | `^9.0.2` | Stateless JWT token generation & verification |
| bcryptjs | `^2.4.3` | Salted password hashing (cost factor 10) |
| cors | `^2.8.5` | Cross-Origin Resource Sharing policy |
| dotenv | `^16.4.7` | Environment configuration loading |

### 3.3 Database & Tooling
- **Database:** MySQL 8.0 (InnoDB storage engine, `utf8mb4_unicode_ci` charset).
- **Local DB Viewers:** MySQL Workbench 8.0 (`localhost:3306`), `mysql.exe` CLI, and WAMP phpMyAdmin (`http://localhost/phpmyadmin5.2.3/`).
- **Deployment & VCS:** GitHub (`https://github.com/prajuugh/Surplus_Logistics_Portal.git`, `main` branch) + Railway (`railway.json`).

---

## 4. Complete File & Directory Structure

```text
c:\se+wt pro\
├── .gitignore                        # Excludes node_modules/, .env, frontend/dist/, IDE/OS files
├── package.json                      # Root build/start/db scripts for unified & Railway deploy
├── railway.json                      # Railway buildCommand, startCommand, and /api/health check
├── README.md                         # Quickstart, local MySQL setup, and seeded demo accounts
├── PROJECT_COMPLETE_CONTEXT.md       # This complete reference document
├── Surplus_Food_Recovery_Logistics_Portal_42_Slides_Enhanced_KLE.pptx
├── Surplus_Food_Recovery_Logistics_Portal_Revised_Without_System_Modelling_and_Testing (1).pdf
│
├── database/
│   └── schema.sql                    # 10-table relational MySQL schema with FKs, checks & indexes
│
├── backend/
│   ├── .env                          # Local runtime secrets & MySQL credentials (gitignored)
│   ├── .env.example                  # Template environment variables
│   ├── package.json                  # Backend scripts: start, dev, init-db, reset-db
│   └── src/
│       ├── config/
│       │   └── db.js                 # MySQL pool (DB_* / MYSQL_* / MYSQL_URL), withTransaction(), syncExpiredListings()
│       ├── middleware/
│       │   └── auth.js               # signToken(), loadUserContext(), authenticate, optionalAuth, requireRole(), requireVerifiedNgo
│       ├── services/
│       │   └── notificationService.js# createNotification(), notifyRole()
│       ├── routes/
│       │   ├── publicRoutes.js       # /api/public/stats, /categories, /listings
│       │   ├── authRoutes.js         # /api/auth/register, /login, /me, /profile
│       │   ├── listingRoutes.js      # /api/listings CRUD, search/filter, cancel, report
│       │   ├── claimRoutes.js        # /api/claims atomic claim, /my, /:id/confirm-delivery
│       │   ├── volunteerRoutes.js    # /api/volunteer/tasks, /availability, /tasks/:pickupId/status
│       │   ├── adminRoutes.js        # /api/admin/ngos, /verify, /assignments, /users, /analytics, /reports
│       │   └── notificationRoutes.js # /api/notifications list, mark read, mark all read
│       ├── scripts/
│       │   └── initDb.js             # Idempotent schema initializer + demo seeder + --reset support
│       └── server.js                 # Express app, routes, SPA static server, auto-init DB, listen on 0.0.0.0:PORT
│
└── frontend/
    ├── index.html                    # Loads Google Fonts (Inter + Plus Jakarta Sans) & mounts #root
    ├── package.json                  # Frontend dependencies & Vite scripts
    ├── vite.config.js                # Vite + Tailwind v4 plugin + /api proxy -> localhost:5000
    └── src/
        ├── main.jsx                  # React root mount
        ├── App.jsx                   # Providers (Theme, Toast, Auth) + BrowserRouter + ProtectedRoute / PublicOnlyRoute
        ├── index.css                 # Tailwind v4 import, Leaflet CSS, custom dark variant, theme tokens, animations
        ├── lib/
        │   └── api.js                # apiRequest() with Bearer JWT, formatDateTime(), getTimeRemaining(), toLocalDateTimeInput()
        ├── context/
        │   ├── AuthContext.jsx       # Auth state (localStorage sfrp_token & sfrp_user), login(), register(), logout(), refreshUser()
        │   ├── ThemeContext.jsx      # Light ('Harvest') / Dark ('Midnight') theme state (localStorage sfrp_theme)
        │   └── ToastContext.jsx      # Floating toast notifications (showToast, dismissToast)
        ├── components/
        │   ├── Navbar.jsx            # Sticky navbar, theme toggle, polling notification bell, profile pill, mobile drawer
        │   ├── PickupMap.jsx         # Leaflet OpenStreetMap wrapper (display pins + interactive pickerMode)
        │   ├── StatusBadge.jsx       # Color-coded status pills for listings, verifications, availability, reports
        │   ├── UrgencyBar.jsx        # Time-remaining shelf-life progress bar & deadline countdown
        │   └── WorkflowStepper.jsx   # 5-stage visual progress bar (Available -> Claimed -> Assigned -> Picked Up -> Delivered)
        └── pages/
            ├── HomePage.jsx          # Hero, live impact counters, workflow steps, category filter + search, live listings + map, SDG footer
            ├── LoginPage.jsx         # Credential login form + 5 one-click demo credential quick-fill buttons
            ├── RegisterPage.jsx      # Role-tailored registration (Donor, NGO, Volunteer)
            ├── ProfilePage.jsx       # Profile & organization settings editor
            ├── DonorDashboard.jsx    # KPI cards, Post/Edit listing form with GPS 'Take Live Location' + map picker, active/history tabs
            ├── NgoDashboard.jsx      # Verification banner, search/filters, split map/list, Claim & Report modals, delivery confirmation
            ├── VolunteerDashboard.jsx# Availability toggle, assigned donor->NGO cards, Picked Up / Delivered actions, map, history
            └── AdminDashboard.jsx    # NGO verification + audit log, volunteer dispatch, all listings, user suspend/activate, analytics & reports
```

*(Note: `frontend/src/components/ui/` contains 4 empty 0-byte placeholder files left unused; all active pages use inline styled components and the 5 active components in `frontend/src/components/`.)*

---

## 5. Database Design (`database/schema.sql`)

Database name (local): `surplus_food_portal` (or `MYSQLDATABASE`, e.g., `railway` on Railway).  
Charset: `utf8mb4` / `utf8mb4_unicode_ci`. Engine: `InnoDB`.

### 5.1 Entity-Relationship Summary
- `users (1)` ─── `(0..1) organizations` (via `organizations.user_id`)
- `users (1)` ─── `(N) food_listings` (via `food_listings.donor_id`)
- `food_categories (1)` ─── `(N) food_listings` (via `food_listings.category_id`)
- `food_listings (1)` ─── `(N) food_images` (via `food_images.listing_id`)
- `food_listings (1)` ─── `(N) claim_requests` (at most 1 `Active` claim enforced via row locking + status check)
- `users (1)` & `organizations (1)` ─── `(N) claim_requests`
- `claim_requests (1)` ─── `(0..1) pickup_logistics` (unique `claim_id`)
- `users (volunteer / admin)` ─── `(N) pickup_logistics`
- `organizations (1)` ─── `(N) verification_logs`
- `users (1)` ─── `(N) notifications`
- `users (1)` & `food_listings (1)` ─── `(N) reports`

### 5.2 Complete 10-Table Schema

#### 1. `users`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | User ID |
| `name` | `VARCHAR(120)` | `NOT NULL` | Full name |
| `email` | `VARCHAR(160)` | `NOT NULL UNIQUE` | Lowercased email |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | bcrypt hash |
| `role` | `ENUM('donor','ngo','volunteer','admin')` | `NOT NULL` | RBAC role (`idx_users_role`) |
| `phone` | `VARCHAR(30)` | `DEFAULT NULL` | Contact phone |
| `address` | `VARCHAR(255)` | `DEFAULT NULL` | Street / area address |
| `availability_status` | `ENUM('available','busy','offline')` | `NOT NULL DEFAULT 'available'` | Used primarily by volunteers |
| `account_status` | `ENUM('active','inactive','suspended')` | `NOT NULL DEFAULT 'active'` | Admin moderation (`idx_users_status`) |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |
| `updated_at` | `TIMESTAMP` | `ON UPDATE CURRENT_TIMESTAMP` | |

#### 2. `organizations`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `user_id` | `INT` | `NOT NULL UNIQUE`, FK → `users(id) ON DELETE CASCADE` | Owner account |
| `organization_name` | `VARCHAR(180)` | `NOT NULL` | NGO or institutional donor name |
| `org_type` | `ENUM('ngo','donor_institution')` | `NOT NULL DEFAULT 'ngo'` | |
| `registration_number` | `VARCHAR(100)` | `DEFAULT NULL` | Trust / FSSAI / NGO reg no. |
| `address` | `VARCHAR(255)` | `NOT NULL` | |
| `contact_phone` | `VARCHAR(30)` | `NOT NULL` | |
| `contact_email` | `VARCHAR(160)` | `DEFAULT NULL` | |
| `document_notes` | `TEXT` | `DEFAULT NULL` | Verification supporting notes |
| `verification_status` | `ENUM('pending','verified','rejected')` | `NOT NULL DEFAULT 'pending'` | Only `verified` NGOs can claim (`idx_org_verification`) |
| `created_at`, `updated_at` | `TIMESTAMP` | Auto timestamps | |

#### 3. `food_categories`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `name` | `VARCHAR(100)` | `NOT NULL UNIQUE` | 6 seeded categories |
| `description` | `VARCHAR(255)` | `DEFAULT NULL` | |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |

Seeded categories: `Vegetarian Meals`, `Non-Vegetarian Meals`, `Bakery & Snacks`, `Packaged / Dry Ration`, `Fruits & Produce`, `Dairy & Beverages`.

#### 4. `food_listings`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `donor_id` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | `idx_listing_donor` |
| `category_id` | `INT` | `NOT NULL`, FK → `food_categories(id) ON DELETE RESTRICT` | |
| `food_name` | `VARCHAR(160)` | `NOT NULL` | |
| `description` | `TEXT` | `DEFAULT NULL` | |
| `quantity` | `DECIMAL(10,2)` | `NOT NULL`, `CHECK (quantity > 0)` | Positive quantity enforced at DB & API |
| `unit` | `VARCHAR(40)` | `NOT NULL DEFAULT 'meal portions'` | e.g., `meal portions`, `kg`, `packs`, `packets`, `trays`, `liters` |
| `prepared_at` | `DATETIME` | `NOT NULL` | |
| `collection_deadline` | `DATETIME` | `NOT NULL` | Must be `> prepared_at` & `> NOW()` on create (`idx_listing_deadline`) |
| `pickup_location` | `VARCHAR(255)` | `NOT NULL` | Address text |
| `latitude` | `DECIMAL(10,7)` | `DEFAULT NULL` | Defaults to `15.3692` (Hubballi/KLE) if omitted |
| `longitude` | `DECIMAL(10,7)` | `DEFAULT NULL` | Defaults to `75.1217` if omitted |
| `storage_notes` | `VARCHAR(255)` | `DEFAULT NULL` | Handling/temperature notes |
| `status` | `ENUM('Available','Claimed','Assigned','Picked Up','Delivered','Cancelled','Expired')` | `NOT NULL DEFAULT 'Available'` | `idx_listing_status` |
| `created_at`, `updated_at` | `TIMESTAMP` | Auto timestamps | |

#### 5. `food_images`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `listing_id` | `INT` | `NOT NULL`, FK → `food_listings(id) ON DELETE CASCADE` | |
| `image_url` | `VARCHAR(500)` | `NOT NULL` | |
| `caption` | `VARCHAR(160)` | `DEFAULT NULL` | |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |

#### 6. `claim_requests`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `listing_id` | `INT` | `NOT NULL`, FK → `food_listings(id) ON DELETE CASCADE` | `idx_claim_listing` |
| `ngo_id` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | `idx_claim_ngo` |
| `organization_id` | `INT` | `NOT NULL`, FK → `organizations(id) ON DELETE CASCADE` | |
| `claim_time` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |
| `claim_status` | `ENUM('Active','Completed','Cancelled')` | `NOT NULL DEFAULT 'Active'` | `idx_claim_status` |
| `notes` | `VARCHAR(255)` | `DEFAULT NULL` | |
| `confirmed_at` | `DATETIME` | `DEFAULT NULL` | Set when NGO confirms receipt |

#### 7. `pickup_logistics`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `claim_id` | `INT` | `NOT NULL UNIQUE`, FK → `claim_requests(id) ON DELETE CASCADE` | 1 logistics record per claim |
| `volunteer_id` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | `idx_logistics_volunteer` |
| `assigned_by` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | Admin user ID |
| `assignment_time` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |
| `pickup_time` | `DATETIME` | `DEFAULT NULL` | Set on `Picked Up` |
| `delivery_time` | `DATETIME` | `DEFAULT NULL` | Set on `Delivered` |
| `pickup_notes` | `TEXT` | `DEFAULT NULL` | |
| `status` | `ENUM('Assigned','Picked Up','Delivered','Cancelled')` | `NOT NULL DEFAULT 'Assigned'` | `idx_logistics_status` |

#### 8. `verification_logs`
| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `organization_id` | `INT` | `NOT NULL`, FK → `organizations(id) ON DELETE CASCADE` | `idx_verif_org` |
| `reviewer_id` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | Admin ID |
| `decision` | `ENUM('verified','rejected','pending')` | `NOT NULL` | |
| `remarks` | `VARCHAR(255)` | `DEFAULT NULL` | |
| `decision_time` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Audit timestamp |

#### 9. `notifications`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `recipient_id` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | `idx_notif_recipient_read` |
| `title` | `VARCHAR(160)` | `NOT NULL` | |
| `message` | `TEXT` | `NOT NULL` | |
| `type` | `ENUM('claim','assignment','pickup','delivery','verification','listing','system')` | `NOT NULL DEFAULT 'system'` | |
| `related_listing_id` | `INT` | `DEFAULT NULL`, FK → `food_listings(id) ON DELETE SET NULL` | |
| `is_read` | `TINYINT(1)` | `NOT NULL DEFAULT 0` | |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | |

#### 10. `reports`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `INT` | `AUTO_INCREMENT PRIMARY KEY` | |
| `reporter_id` | `INT` | `NOT NULL`, FK → `users(id) ON DELETE CASCADE` | |
| `listing_id` | `INT` | `NOT NULL`, FK → `food_listings(id) ON DELETE CASCADE` | |
| `reason` | `TEXT` | `NOT NULL` | |
| `review_status` | `ENUM('open','reviewed','resolved','dismissed')` | `NOT NULL DEFAULT 'open'` | `idx_report_status` |
| `admin_notes` | `VARCHAR(255)` | `DEFAULT NULL` | |
| `created_at`, `updated_at` | `TIMESTAMP` | Auto timestamps | |

---

## 6. Business Rules, State Machine & Security

### 6.1 Listing Status State Machine
```text
Available ──(Verified NGO Claims)──▶ Claimed ──(Admin Assigns Volunteer)──▶ Assigned ──(Volunteer Collects)──▶ Picked Up ──(Volunteer / NGO Confirms)──▶ Delivered
    │                                   │
    ├──(Deadline <= NOW)──▶ Expired     └──(Donor/Admin Cancels)──▶ Cancelled
    └──(Donor/Admin Cancels)──▶ Cancelled
```

### 6.2 Implemented Business Rules & Safeguards
1. **Strict RBAC (`backend/src/middleware/auth.js`):**
   - Registration allows only `donor`, `ngo`, or `volunteer` (`admin` cannot be self-registered).
   - Every protected API validates JWT, re-loads fresh `user` + `organization` state from MySQL, and enforces `account_status === 'active'`.
   - `requireRole(...roles)` blocks unauthorized role calls with `403`.
   - `requireVerifiedNgo` strictly enforces `role === 'ngo' && verification_status === 'verified'` before claiming food (`403` otherwise).
2. **Atomic Claim Locking (`backend/src/routes/claimRoutes.js`):**
   - Runs inside `withTransaction(conn)`:
     - Calls `syncExpiredListings(conn)` to expire stale listings.
     - Locks listing row with `SELECT ... FROM food_listings WHERE id = ? FOR UPDATE`.
     - Verifies `collection_deadline > NOW()` and `status === 'Available'`.
     - Executes conditional `UPDATE food_listings SET status = 'Claimed' WHERE id = ? AND status = 'Available' AND collection_deadline > NOW()` and asserts `affectedRows === 1`.
     - Guarantees two concurrent claim requests can **never** both reserve the same listing.
3. **Donor Contact Privacy (`listingRoutes.js`, `publicRoutes.js`):**
   - Public listings omit `donor_phone` and `donor_email`.
   - Authenticated `GET /api/listings` and `GET /api/listings/:id` return `donor_phone` / `donor_email` **only** to `admin`, the owning `donor`, the claiming `ngo`, or the assigned `volunteer`.
4. **Input & Timestamp Validation (`listingRoutes.js`):**
   - `quantity` must be finite and `> 0`.
   - `collectionDeadline` must be strictly after `preparedAt` AND strictly in the future (`> NOW()`).
5. **Password & SQL Security:**
   - Passwords hashed with `bcryptjs` (salt rounds = `10`).
   - All SQL queries use parameterized placeholders (`?`).
   - `timezone: 'local'` in `mysql2` ensures Node `Date` parameters align with MySQL `NOW()` system clock.

---

## 7. Complete REST API Reference

Base URL: `/api` (proxied via Vite in dev; served directly by Express in production).

### 7.1 Health & Public (`/api/health`, `/api/public`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Runs `SELECT 1` on MySQL; returns `{ status: 'ok', database: 'connected' }` or `503`. |
| `GET` | `/api/public/stats` | Public | Returns live counts: `totalListings`, `availableListings`, `completedPickups`, `totalQuantityListed`, `totalQuantityDelivered`, `verifiedNgos`, `totalVolunteers`, `totalDonors`. |
| `GET` | `/api/public/categories` | Public | Lists all `food_categories`. |
| `GET` | `/api/public/listings` | Public | Top 12 `Available`, unexpired listings sorted by soonest `collection_deadline` (donor contacts hidden). |

### 7.2 Auth & Profile (`/api/auth`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Registers `donor`, `ngo`, or `volunteer`; creates `organizations` row when applicable; notifies admins on NGO signup. Returns `{ token, user }`. |
| `POST` | `/api/auth/login` | Public | Verifies email, `account_status === 'active'`, and bcrypt hash. Returns `{ token, user }`. |
| `GET` | `/api/auth/me` | JWT | Returns current `user` + linked `organization` fields. |
| `PUT` | `/api/auth/profile` | JWT | Updates `name`, `phone`, `address`, `availabilityStatus`, and org metadata. |

### 7.3 Food Listings (`/api/listings`)
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/listings` | JWT | Supports query params `categoryId`, `location`, `minQuantity`, `deadlineBefore`, `status`, `search`, `mine=true`. Applies contact privacy masking. |
| `GET` | `/api/listings/:id` | JWT | Full listing detail, images, claim & pickup logistics, privacy-filtered donor contact. |
| `POST` | `/api/listings` | `donor` | Creates `Available` listing (+ optional `food_images` row) and notifies all verified NGOs. |
| `PUT` | `/api/listings/:id` | `donor` (owner) or `admin` | Edits listing fields only while `status === 'Available'`. |
| `PATCH` | `/api/listings/:id/cancel` | `donor` (owner) or `admin` | Cancels `Available` or `Claimed` listing, cancels active claim/logistics if present, and notifies NGO. |
| `POST` | `/api/listings/:id/report` | JWT | Inserts a row in `reports` and notifies all admins. |

### 7.4 Claims (`/api/claims`)
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `POST` | `/api/claims` | Verified `ngo` | Atomically reserves an `Available`, unexpired listing (`{ listingId, notes }`), notifies Donor & Admins. |
| `GET` | `/api/claims/my` | `ngo` | Returns all claims made by the NGO with donor contacts and assigned volunteer details. |
| `POST` | `/api/claims/:id/confirm-delivery` | Claiming `ngo` | Marks claim `Completed`, sets `confirmed_at`, ensures listing & pickup status are `Delivered`, notifies Donor & Volunteer. |

### 7.5 Volunteer Logistics (`/api/volunteer`)
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/volunteer/tasks` | `volunteer` | Lists all `pickup_logistics` assigned to the volunteer with donor pickup & NGO delivery details. |
| `PATCH` | `/api/volunteer/availability` | `volunteer` | Updates `availability_status` (`available` \| `busy` \| `offline`). |
| `PATCH` | `/api/volunteer/tasks/:pickupId/status` | Assigned `volunteer` | Transitions `Assigned → Picked Up` or `Picked Up → Delivered`, records timestamps & notes, notifies Donor, NGO, & Admins. |

### 7.6 Administration & Analytics (`/api/admin`)
All endpoints require `role === 'admin'`.
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/admin/ngos` | Lists all NGOs + latest 30 `verification_logs`. |
| `PATCH` | `/api/admin/ngos/:orgId/verify` | Approves/rejects NGO (`verified` \| `rejected` \| `pending`), logs to `verification_logs`, notifies NGO user. |
| `GET` | `/api/admin/assignments` | Lists active/completed claims + all active volunteers with `availability_status` and `active_tasks` count. |
| `POST` | `/api/admin/assignments` | Assigns a volunteer to a `Claimed` listing (`{ claimId, volunteerId, pickupNotes }`), sets listing to `Assigned`, notifies Volunteer, NGO, & Donor. |
| `GET` | `/api/admin/users` | Lists all users + organization info. |
| `PATCH` | `/api/admin/users/:userId/status` | Toggles `account_status` (`active` \| `inactive` \| `suspended`), preventing self-suspension. |
| `GET` | `/api/admin/analytics` | Returns listing status counts, total listed vs. delivered quantity, category-wise breakdown, role counts, and recent `reports`. |
| `PATCH` | `/api/admin/reports/:reportId` | Updates report `review_status` (`open` \| `reviewed` \| `resolved` \| `dismissed`) and `admin_notes`. |

### 7.7 Notifications (`/api/notifications`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/notifications` | JWT | Returns latest 40 notifications for current user + `unreadCount`. |
| `PATCH` | `/api/notifications/read-all` | JWT | Marks all user notifications as read. |
| `PATCH` | `/api/notifications/:id/read` | JWT | Marks single notification as read. |

---

## 8. Frontend Features, Theme & Demo Accounts

### 8.1 Routing & Role Guards (`frontend/src/App.jsx`)
- `/` → `HomePage` (public landing, live stats, workflow, category-filtered available listings, OpenStreetMap)
- `/login` → `LoginPage` (`PublicOnlyRoute` redirects logged-in users to `/${user.role}`)
- `/register` → `RegisterPage` (`PublicOnlyRoute`)
- `/profile` → `ProfilePage` (`ProtectedRoute` for any signed-in user)
- `/donor` → `DonorDashboard` (`allowedRoles={['donor']}`)
- `/ngo` → `NgoDashboard` (`allowedRoles={['ngo']}`)
- `/volunteer` → `VolunteerDashboard` (`allowedRoles={['volunteer']}`)
- `/admin` → `AdminDashboard` (`allowedRoles={['admin']}`)

### 8.2 Theme & Visual Polish
- **Theme Switcher (`ThemeContext.jsx` + `Navbar.jsx`):** Toggles between **Harvest Light** (`#faf8f4` canvas, botanical emerald `#059669`, warm stone cards) and **Midnight Eco Dark** (`#07120e` canvas, `#0e1e18` cards, dark-adapted OpenStreetMap tiles), persisted in `localStorage` (`sfrp_theme`).
- **Toast System (`ToastContext.jsx`):** Non-blocking floating success/error/info notifications across auth and dashboards.
- **Notification Bell (`Navbar.jsx`):** Polls `/api/notifications` every 15 seconds while signed in.
- **Interactive Maps (`PickupMap.jsx`):** Uses Leaflet + OpenStreetMap with custom color-coded SVG DivIcon markers; supports `pickerMode` (click map to set coordinates) and popup listing cards.
- **Live GPS Capture (`DonorDashboard.jsx`):** **Take Live Location** button uses `navigator.geolocation.getCurrentPosition` + OpenStreetMap Nominatim reverse geocoding to auto-pin coordinates and populate the pickup address.
- **Shelf-Life Countdown (`UrgencyBar.jsx`):** Shows time remaining and color-coded urgency bar (`emerald` → `amber` → `rose`).

### 8.3 Seeded Demo Accounts (`backend/src/scripts/initDb.js`)
Password for **all** seeded accounts: **`Password@123`**

| Role | Email | Name / Organization | Initial State / Notes |
| --- | --- | --- | --- |
| **Donor** | `donor@kle.edu` | Ramesh Deshpande / KLE Central Hostel Mess | 3 listings (Available, Assigned, etc.) |
| **Donor** | `donor2@hubballi.org` | Sneha Joshi / Spice Courtyard & Events | 3 listings (Available, Claimed, Delivered) |
| **Verified NGO** | `ngo@akshaya.org` | Kavita Rao / Akshaya Food Relief Foundation | `verified` — can claim food immediately |
| **Pending NGO** | `ngo.pending@seva.org` | Vikram Shetty / Seva Care Community Shelter | `pending` — blocked from claiming until Admin approves |
| **Volunteer** | `volunteer@portal.org` | Aarav Patil | `available` — has 1 `Assigned` & 1 `Delivered` task |
| **Volunteer** | `volunteer2@portal.org` | Meera Kulkarni | `available` — ready for assignment |
| **Admin** | `admin@portal.org` | Portal Coordinator | Reviews pending NGO, assigns volunteers, views reports |

---

## 9. Environment Variables & Configuration

### 9.1 `backend/.env` / `backend/.env.example`
| Variable | Local Default | Cloud / Railway Notes |
| --- | --- | --- |
| `PORT` | `5000` | Injected automatically by Railway |
| `JWT_SECRET` | `surplus_food_portal_dev_secret_2026_kle` | Set a strong random secret in Railway Variables |
| `JWT_EXPIRES_IN` | `7d` | Optional override |
| `DB_HOST` | `localhost` | Fallback when `MYSQL_URL` is absent; also reads `MYSQLHOST` |
| `DB_PORT` | `3306` | Also reads `MYSQLPORT` (WAMP MariaDB uses `3307`) |
| `DB_USER` | `root` | Also reads `MYSQLUSER` |
| `DB_PASSWORD` | *(local root password)* | Also reads `MYSQLPASSWORD` |
| `DB_NAME` | `surplus_food_portal` | Also reads `MYSQLDATABASE` |
| `MYSQL_URL` / `DATABASE_URL` | *(unset locally)* | Set `${{MySQL.MYSQL_URL}}` in Railway |
| `DB_SSL` | *(unset locally)* | Set `true` for TLS-required cloud MySQL hosts (Aiven/TiDB) |
| `AUTO_INIT_DB` | *(enabled unless `'false'`)* | Auto-runs `initDatabase()` on `server.js` startup |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated origins; defaults to permissive/same-origin if unset |

### 9.2 Frontend Env (Optional Split Deploy)
- `VITE_API_URL` (in `frontend/src/lib/api.js`): Defaults to `'/api'`; only needed if hosting `frontend` separately from `backend`.

---

## 10. Local Runbook, DB Inspection & Deployment

### 10.1 Local MySQL & App Commands
- **Initialize Database (idempotent):**
  ```powershell
  cd "c:\se+wt pro\backend"
  npm run init-db
  ```
- **Reset Database to Initial Seed Data:**
  ```powershell
  cd "c:\se+wt pro\backend"
  npm run reset-db
  ```
- **Start Backend (Terminal 1, port `5000`):**
  ```powershell
  cd "c:\se+wt pro\backend"
  npm run dev
  ```
- **Start Frontend (Terminal 2, port `5173`):**
  ```powershell
  cd "c:\se+wt pro\frontend"
  npm run dev
  ```
- **Production Build & Unified Local Run (from repo root):**
  ```powershell
  cd "c:\se+wt pro"
  npm run build
  npm start
  ```

### 10.2 Viewing the Local Database
1. **MySQL Workbench 8.0:** Connect to `Local instance MySQL80` (`localhost:3306`, user `root`), expand `surplus_food_portal → Tables`, or use **Database → Reverse Engineer** for ER diagrams.
2. **WAMP phpMyAdmin:** Open `http://localhost/phpmyadmin5.2.3/`, choose Server **`MySQL`** (`127.0.0.1:3306`, *not* MariaDB on `3307`), log in as `root` with your MySQL password, and select `surplus_food_portal`.
3. **MySQL CLI:**
   ```powershell
   & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -D surplus_food_portal
   ```

### 10.3 GitHub & Railway Deployment
- **GitHub Repository:** `https://github.com/prajuugh/Surplus_Logistics_Portal.git` (`main` branch, latest verified commit `cddebd0`).
- **Railway Steps:**
  1. New Project → **Deploy from GitHub repo** (`prajuugh/Surplus_Logistics_Portal`).
  2. **+ Create → Database → Add MySQL**.
  3. On the app service **Variables**, add `MYSQL_URL=${{MySQL.MYSQL_URL}}` and `JWT_SECRET=<random-secret>`.
  4. **Settings → Networking → Generate Domain**.

---

## 11. Requirements & Evidence Traceability Matrix

| ID | Requirement / Story | Implemented In |
| --- | --- | --- |
| `FR-01`, `US-01` | User Registration | `POST /api/auth/register`, `RegisterPage.jsx` |
| `FR-02`, `US-02` | Authentication | `POST /api/auth/login`, `LoginPage.jsx`, `AuthContext.jsx` |
| `FR-03` | Role-Based Access Control | `requireRole` in `auth.js`, `ProtectedRoute` in `App.jsx` |
| `FR-04`, `US-04` | NGO Verification + Audit Log | `PATCH /api/admin/ngos/:orgId/verify`, `verification_logs`, `AdminDashboard.jsx` |
| `FR-05`, `US-03` | Create Food Listing + Validation | `POST /api/listings`, `DonorDashboard.jsx` (incl. **Take Live Location**) |
| `FR-06` | Manage Own Listings (Edit/Cancel) | `PUT /api/listings/:id`, `PATCH /api/listings/:id/cancel`, `DonorDashboard.jsx` |
| `FR-07`, `FR-08`, `US-05` | Browse, Search & Filter Listings | `GET /api/listings`, `NgoDashboard.jsx`, `HomePage.jsx` |
| `FR-09`, `FR-10`, `US-06` | Claim Food & Prevent Duplicate Claims | `POST /api/claims` (`FOR UPDATE` + atomic `UPDATE`), `requireVerifiedNgo`, `NgoDashboard.jsx` |
| `FR-11`, `US-07` | Volunteer Assignment | `POST /api/admin/assignments`, `AdminDashboard.jsx` |
| `FR-12`, `US-08` | Pickup & Delivery Tracking | `PATCH /api/volunteer/tasks/:pickupId/status`, `VolunteerDashboard.jsx` |
| `FR-13`, `US-09` | Delivery Receipt Confirmation | `POST /api/claims/:id/confirm-delivery`, `NgoDashboard.jsx` |
| `FR-14`, `US-10` | In-App Notifications | `notificationService.js`, `/api/notifications`, `Navbar.jsx` |
| `FR-15` | Donation & Task History | `DonorDashboard.jsx`, `NgoDashboard.jsx`, `VolunteerDashboard.jsx` |
| `FR-16` | Expiry Handling | `syncExpiredListings()` in `db.js`, deadline checks in `claimRoutes.js` & `listingRoutes.js` |
| `FR-17` | Administrative Reports & Analytics | `GET /api/admin/analytics`, `AdminDashboard.jsx` |
| `IE-01` – `IE-10` | Report Evidence Screens & DB Schema | `HomePage`, `LoginPage`, `RegisterPage`, 4 Dashboards, `schema.sql` / Workbench / phpMyAdmin |
