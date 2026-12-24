# Surplus Food Recovery & Logistics Portal

**Rescue surplus food. Share it where it matters.**

A full-stack web app that connects food donors (university messes, restaurants, event organizers) with verified NGOs and volunteers, so surplus food is delivered before it spoils.

> 🌍 Aligned with **UN SDG 2 (Zero Hunger)** and **SDG 12 (Responsible Consumption and Production)**.

**Live app:** [surpluslogisticsportal-production.up.railway.app](https://surpluslogisticsportal-production.up.railway.app/)

![React](https://img.shields.io/badge/React_19-UI-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-build-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-styling-06B6D4?logo=tailwindcss&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-routing-CA4245?logo=reactrouter&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-maps-199900?logo=leaflet&logoColor=white)
![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-tiles-7EBC6F?logo=openstreetmap&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-server-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-API-000000?logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-database-4479A1?logo=mysql&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-auth-000000?logo=jsonwebtokens&logoColor=white)
![Railway](https://img.shields.io/badge/Railway-hosting-0B0D0E?logo=railway&logoColor=white)

---

## The Problem

Messes, restaurants and events often have good food left over, while nearby shelters need meals. Donors, NGOs and volunteers have no shared place to coordinate before the food spoils.

This portal lets them:

- **Post** surplus food with quantity, deadline and pickup location
- **Claim** it safely, with **no double claims**
- **Assign** a volunteer and track the pickup
- **Confirm** delivery, with every step recorded

## Features

- **Four role-based dashboards**: Donor, NGO, Volunteer and Admin
- **NGO verification**: only admin-approved NGOs can claim food, and every decision is logged
- **Search and filters**: by food name, category, area and minimum quantity
- **Safe claiming**: row locking means only one NGO can claim a listing
- **Automatic expiry**: listings past their deadline can no longer be claimed
- **Pickup tracking**: Available → Claimed → Assigned → Picked Up → Delivered
- **Interactive map**: pickup points on Leaflet and OpenStreetMap
- **In-app notifications**: for new listings, claims, assignments, pickups and deliveries
- **Donor privacy**: contact details stay hidden until an NGO claims the food
- **Issue reporting**: NGOs can report a problem with a listing
- **Admin analytics**: listed vs delivered food, by category and status
- **Light and dark themes**

## Architecture

```mermaid
flowchart TD
    A[Donor, NGO, Volunteer, Admin] --> B[React + Tailwind CSS<br/>Presentation layer]
    B -->|REST API, JSON| C[Node.js + Express<br/>Application layer]
    C --> D{JWT, role and<br/>NGO checks}
    D -->|Allowed| E[(MySQL, 10 tables<br/>Data layer)]
    D -->|Blocked| F[401 / 403 error]
    B --> G[Leaflet + OpenStreetMap]
```

- **Three-tier monolith:** Express serves both the API and the built React app.
- **Transactions:** claims, assignments and deliveries either save fully or not at all.
- **Security:** bcrypt password hashing, JWT login and parameterized SQL queries.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router |
| Styling and icons | Tailwind CSS, Lucide Icons |
| Maps | Leaflet, OpenStreetMap |
| Backend | Node.js, Express |
| Authentication | JWT, bcryptjs |
| Database | MySQL (mysql2) |
| Hosting | Railway |

## Project Structure

```text
Surplus_Logistics_Portal/
├── database/
│   └── schema.sql        # 10-table MySQL schema
├── backend/
│   └── src/
│       ├── config/       # Database pool, transactions, expiry sync
│       ├── middleware/   # JWT, role and NGO checks
│       ├── routes/       # API routes
│       ├── services/     # Notifications
│       ├── scripts/      # Database setup and demo data
│       └── server.js     # Entry point
└── frontend/
    └── src/
        ├── components/   # Navbar, map, status badge, stepper
        ├── context/      # Auth, theme, toasts
        └── pages/        # Home, login, register, profile, dashboards
```

## Run Locally

**Requirements:** Node.js 20+, npm and MySQL 8 (or XAMPP).

1. Clone the repository:
   ```bash
   git clone https://github.com/prajuugh/Surplus_Logistics_Portal.git
   cd Surplus_Logistics_Portal
   ```
2. Copy `backend/.env.example` to `backend/.env`, then set your MySQL password and a JWT secret:
   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=surplus_food_portal
   JWT_SECRET=your_secret_key
   ```
3. Start MySQL, then set up the database and start the server:
   ```bash
   cd backend
   npm install
   npm run init-db
   npm run dev
   ```
4. Start the app in a new terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
5. Open `http://localhost:5173`.

> `.env` files are never committed. Only the `.env.example` template is in the repository.

## Demo Accounts

`npm run init-db` creates these accounts for local testing. The password is set in `backend/src/scripts/initDb.js`.

| Role | Email |
|---|---|
| Donor | `donor@kle.edu` |
| Verified NGO | `ngo@akshaya.org` |
| Pending NGO | `ngo.pending@seva.org` |
| Volunteer | `volunteer@portal.org` |
| Admin | `admin@portal.org` |

## Roadmap

- Email and SMS alerts
- Automatic volunteer matching by distance
- Photo upload from the phone
- Kannada and Hindi support

## Team

**Team 5**, School of Computer Science & Engineering, KLE Technological University, Hubballi

| Name | Role |
|---|---|
| Prajwal N Patil | Backend Development |
| Ayesha Siddiqa V | Frontend and UI/UX |
| Aayush S Sheelvant | Database Connectivity |
| Atharv Adake | Deployment |

**Guides:** Prof. Manjula Pawar (Web Technologies), Prof. Muskan Indikar (Software Engineering)

## Acknowledgements

- React, Vite, Tailwind CSS, React Router, Lucide, Leaflet, OpenStreetMap
- Node.js, Express, mysql2, bcryptjs, jsonwebtoken
