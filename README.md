# 🏥 CuraNet - Digital Healthcare Support Platform

CuraNet is a digital healthcare support platform designed to help patients, caregivers, and doctors manage medical care efficiently. It provides interactive habit tracking, community support sharing, nearby medical service locators, and educational resources, all protected by a robust authentication system.

## Website URL
https://curanet-mj06.onrender.com/

---

## 🚀 Key Features

* **🔐 Dual Authentication**: Secure user registration and login using both traditional username/password credentials (hashed with `bcrypt`) and **Google OAuth 2.0** via Passport.js.
* **📊 Interactive Habit Tracker**: Track daily health routines and display wellness progress visualisations using dynamically rendered **Chart.js** charts.
* **📍 Medical Service Locator**: An embedded interactive Google Map showing nearby support organisations, NICUs, shelters, and educational bodies with a visual custom legend.
* **💬 Community Stories & Forums**: A community bulletin board where users can share their healthcare stories, view posts, and manage their own stories.
* **📚 Educational Resources**: Curated cards containing healthcare guidelines, nutrition tips, mental health support, and basic first aid instructions.
* **🛡️ Security Guards**: Middleware protection securing all internal module pages from unauthenticated access.

---

## 🛠️ Tech Stack

* **Frontend**: HTML5, EJS (Embedded JavaScript Templates), Bootstrap 5, Vanilla CSS, jQuery, Chart.js
* **Backend**: Node.js, Express.js
* **Database**: PostgreSQL (pg client)
* **Authentication**: Passport.js (Passport-Local, Passport-Google-OAuth2), bcrypt

---

## ⚙️ Installation & Setup

### Prerequisites
* [Node.js](https://nodejs.org/) (v16.x or higher)
* [PostgreSQL](https://www.postgresql.org/) database

### 1. Clone & Configure the Project
Create a `.env` file in the root directory with the following variables:
```env
SESSION_SECRET=your_custom_session_secret
DATABASE_URL=your_neon_or_postgres_connection_string

# (Optional) For local individual PG parameters:
PG_USER=your_postgres_username
PG_HOST=localhost
PG_DATABASE=curanet
PG_PASSWORD=your_postgres_password
PG_PORT=5432

# (Optional) For Google Login:
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
```

### 2. Database Setup
Execute the following SQL commands in your PostgreSQL console or Neon SQL editor:

```sql
-- Create regis (Users) table
CREATE TABLE regis (
    id SERIAL PRIMARY KEY,
    userid VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(15) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password TEXT NOT NULL
);

-- Create BlogPosts table
CREATE TABLE BlogPosts (
    post_id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    user_id INTEGER REFERENCES regis(id) ON DELETE CASCADE
);
```

### 3. Install Dependencies & Run
Install the package dependencies:
```bash
npm install
```
Start the local server:
```bash
npm start
```
Open **[http://localhost:3005/](http://localhost:3005/)** in your browser to run the platform!

---

## 📁 Directory Structure

```text
├── public/                 # Static assets (CSS, Images)
├── views/                  # EJS template pages
│   ├── partials/           # Header & Footer layouts
│   ├── landing.ejs         # Landing Page
│   ├── home.ejs            # Login Form Page
│   ├── register.ejs        # Registration Page
│   ├── open.ejs            # Main Dashboard Page
│   ├── tracker.ejs         # Habit Tracker Module
│   ├── locator.ejs         # Hospital Service Locator
│   ├── community.ejs       # Stories & Posts board
│   ├── create.ejs          # Create Story Page
│   └── resources.ejs       # Educational Cards
├── .env                    # Local credentials (ignored by Git)
├── .gitignore              # Files ignored by Git
├── index.js                # Main backend server entry point
├── package.json            # Project dependencies and start scripts
└── README.md               # Project documentation
```
