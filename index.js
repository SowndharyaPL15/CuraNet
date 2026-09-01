import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import bcrypt from "bcrypt";
import passport from "passport";
import { Strategy } from "passport-local";
import { Strategy as GoogleStrategy } from "passport-google-oauth2";
import session from "express-session";
import env from "dotenv";
import methodOverride from "method-override";

const app = express();
const port = process.env.PORT || 3005;
const saltRounds = 10;
env.config();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use(methodOverride("_method"));

// Session Configuration
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
  })
);


app.use(passport.initialize());
app.use(passport.session());

// PostgreSQL Configuration
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL || `postgresql://${process.env.PG_USER}:${process.env.PG_PASSWORD}@${process.env.PG_HOST}:${process.env.PG_PORT}/${process.env.PG_DATABASE}`,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

db.on("error", (err) => {
  console.error("Unexpected error on idle database client", err);
});

// Authentication Guard Middleware
function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.redirect("/login");
}

// Route Handlers
app.get("/", (req, res) => {
  res.render("landing.ejs");
});

app.get("/login", (req, res) => {
  res.render("home.ejs");
});

app.get("/register", (req, res) => {
  res.render("register.ejs");
});

app.get("/open", ensureAuthenticated, (req, res) => {
  res.render("open.ejs", { user: req.user });
});

// Logout Route
app.get("/logout", (req, res, next) => {
  req.logout(function (err) {
    if (err) {
      return next(err);
    }
    req.session.destroy((err) => {
      if (err) {
        return next(err);
      }
      res.clearCookie("connect.sid");
      res.redirect("/");
    });
  });
});

// Google OAuth Routes
app.get("/auth/google", (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(501).send("Google OAuth is not configured. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your .env file.");
  }
  passport.authenticate("google", {
    scope: ["profile", "email"],
  })(req, res, next);
});

app.get("/auth/google/secrets", (req, res, next) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.redirect("/login");
  }
  passport.authenticate("google", {
    successRedirect: "/open",
    failureRedirect: "/login",
  })(req, res, next);
});

app.get("/community", ensureAuthenticated, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT b.post_id, b.title, b.created_at, b.user_id, r.userid as author 
       FROM BlogPosts b 
       LEFT JOIN regis r ON b.user_id = r.id 
       ORDER BY b.created_at DESC`
    );
    res.render("community.ejs", { posts: result.rows, currentUser: req.user });
  } catch (err) {
    console.error("Error fetching posts:", err);
    res.status(500).send("Error loading posts.");
  }
});

app.get("/post/:id", ensureAuthenticated, async (req, res) => {
  const postId = parseInt(req.params.id, 10);
  if (isNaN(postId)) {
    return res.status(400).send("Invalid Post ID format.");
  }
  try {
    const result = await db.query(
      `SELECT b.*, r.userid as author 
       FROM BlogPosts b 
       LEFT JOIN regis r ON b.user_id = r.id 
       WHERE b.post_id = $1`,
      [postId]
    );
    if (result.rows.length > 0) {
      res.render("post.ejs", { post: result.rows[0] });
    } else {
      res.status(404).send("Post not found.");
    }
  } catch (err) {
    console.error("Error fetching post:", err);
    res.status(500).send("Error loading post.");
  }
});

app.get("/create", ensureAuthenticated, (req, res) => {
    res.render("create.ejs");
});

app.get("/tracker", ensureAuthenticated, (req, res) => {
  res.render("tracker.ejs");
});

// Registration Route
app.post("/register", async (req, res) => {
  const userid = (req.body.userid || "").trim();
  const phone = (req.body.phone || "").trim();
  const email = (req.body.username || "").trim().toLowerCase();
  const password = req.body.password;
  const confirmPassword = req.body.confirmPassword;

  if (password !== confirmPassword) {
    return res.json({
      success: false,
      message: "Passwords do not match. Please try again.",
      class: "alert alert-danger",
    });
  }

  try {
    const checkResult = await db.query("SELECT * FROM regis WHERE email = $1", [
      email,
    ]);

    if (checkResult.rows.length > 0) {
      return res.json({
        success: false,
        message: "Email already registered. Please log in.",
        class: "alert alert-warning",
        redirectUrl: "/login",
      });
    }

    const checkUserid = await db.query("SELECT * FROM regis WHERE userid = $1", [
      userid,
    ]);

    if (checkUserid.rows.length > 0) {
      return res.json({
        success: false,
        message: "User ID is already taken. Please choose another one.",
        class: "alert alert-warning",
      });
    }

    const checkPhone = await db.query("SELECT * FROM regis WHERE phone = $1", [
      phone,
    ]);

    if (checkPhone.rows.length > 0) {
      return res.json({
        success: false,
        message: "Phone number is already registered.",
        class: "alert alert-warning",
      });
    }

    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Insert with created_at handled by PostgreSQL
    await db.query(
      "INSERT INTO regis (userid, phone, email, password) VALUES ($1, $2, $3, $4)",
      [userid, phone, email, hashedPassword]
    );

    res.json({
      success: true,
      message: "Registration successful! Redirecting...",
      class: "alert alert-success",
      redirectUrl: "/login",
    });
  } catch (err) {
    console.error("Error occurred:", err);
    res.json({
      success: false,
      message: "An error occurred. Please try again.",
      class: "alert alert-danger",
    });
  }
});

// Login Route
app.post("/login", async (req, res) => {
  const email = (req.body.username || "").trim().toLowerCase();
  const password = req.body.password;

  try {
    const result = await db.query("SELECT * FROM regis WHERE email = $1", [
      email,
    ]);

    if (result.rows.length > 0) {
      const user = result.rows[0];
      const storedPassword = user.password;
      const passwordMatch = await bcrypt.compare(password, storedPassword);

      if (passwordMatch) {
        req.login(user, (err) => {
          if (err) {
            console.error("Login Error:", err);
            return res.json({
              success: false,
              message: "Login error. Please try again.",
              class: "alert alert-danger",
            });
          }
          return res.json({
            success: true,
            message: "Login successful! Redirecting...",
            class: "alert alert-success",
            redirectUrl: "/open",
          });
        });
      } else {
        return res.json({
          success: false,
          message: "Incorrect password. Please try again.",
          class: "alert alert-danger",
        });
      }
    } else {
      return res.json({
        success: false,
        message: "User not found. Please register.",
        class: "alert alert-warning",
      });
    }
  } catch (err) {
    console.error("Error occurred during login:", err);
    res.json({
      success: false,
      message: "An error occurred. Please try again.",
      class: "alert alert-danger",
    });
  }
});

// Local Strategy for Passport
passport.use(
  "local",
  new Strategy(async function verify(username, password, cb) {
    try {
      const result = await db.query("SELECT * FROM regis WHERE email = $1", [
        username,
      ]);

      if (result.rows.length > 0) {
        const user = result.rows[0];
        const storedHashedPassword = user.password;

        bcrypt.compare(password, storedHashedPassword, (err, valid) => {
          if (err) {
            console.error("Error comparing passwords:", err);
            return cb(err);
          }
          if (valid) {
            return cb(null, user);
          } else {
            return cb(null, false, { message: "Incorrect password." });
          }
        });
      } else {
        return cb(null, false, { message: "User not found." });
      }
    } catch (err) {
      console.error("Error verifying user:", err);
      return cb(err);
    }
  })
);

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "http://localhost:3005/auth/google/secrets",
      },
      async (accessToken, refreshToken, profile, cb) => {
        try {
          console.log("Google Profile:", profile);

          // Correctly retrieve email
          const email = profile.emails[0].value;

          const result = await db.query("SELECT * FROM regis WHERE email = $1", [
            email,
          ]);

          if (result.rows.length === 0) {
            // Insert new Google user with default values for userid and phone
            const newUser = await db.query(
              "INSERT INTO regis (userid, phone, email, password) VALUES ($1, $2, $3, $4) RETURNING *",
              ["google_user", "0000000000", email, "google"]
            );
            return cb(null, newUser.rows[0]);
          } else {
            // Return existing user
            return cb(null, result.rows[0]);
          }
        } catch (err) {
          console.error("Google Strategy Error:", err);
          return cb(err);
        }
      }
    )
  );
} else {
  console.warn("⚠️ Google OAuth credentials missing. Google login is disabled.");
}

// Serialize and Deserialize User
passport.serializeUser((user, cb) => {
  cb(null, user.id);
});

passport.deserializeUser(async (id, cb) => {
  try {
    const result = await db.query("SELECT * FROM regis WHERE id = $1", [id]);
    if (result.rows.length > 0) {
      cb(null, result.rows[0]);
    } else {
      cb("User not found.");
    }
  } catch (err) {
    cb(err);
  }
});

// Start the Server
app.listen(port, () => {
  console.log(`✅ Server running on port ${port}`);
});

app.post("/create", ensureAuthenticated, async (req, res) => {
  const { title, content } = req.body;
  try {
    await db.query(
      "INSERT INTO BlogPosts (title, content, user_id) VALUES ($1, $2, $3)",
      [title, content, req.user.id]
    );
    res.redirect("/community");
  } catch (err) {
    console.error("Error adding post:", err);
    res.status(500).send("Error creating post.");
  }
});

app.delete("/delete/:id", ensureAuthenticated, async (req, res) => {
  const postId = parseInt(req.params.id, 10);
  if (isNaN(postId)) {
    return res.status(400).send("Invalid Post ID format.");
  }
  try {
    // Check if the current user is the owner
    const postResult = await db.query("SELECT * FROM BlogPosts WHERE post_id = $1", [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).send("Post not found.");
    }
    if (postResult.rows[0].user_id !== req.user.id) {
      return res.status(403).send("You are not authorized to delete this post.");
    }

    await db.query("DELETE FROM BlogPosts WHERE post_id = $1", [postId]);
    res.redirect("/community");
  } catch (err) {
    console.error("Error deleting post:", err);
    res.status(500).send("Error deleting post.");
  }
});

//locator
app.get("/locator", ensureAuthenticated, (req, res) => {
  res.render("locator.ejs");
});

//tracker
app.get("/tracker", ensureAuthenticated, (req, res) => {
  res.render("tracker.ejs");
});

//resources
app.get("/resources", ensureAuthenticated, (req, res) => {
  res.render("resources.ejs");
});




