const router = require("express").Router();
const bcrypt = require("bcrypt");
const { pool } = require("../db");
const { logActivity } = require("../utils/activity");

router.get("/profile", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id AS "_id", username, email, plots, created_at AS "createdAt", updated_at AS "updatedAt"
             FROM users WHERE id = $1`,
            [req.userId]
        );

        if (!result.rowCount) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({ user: result.rows[0] });
    } catch (error) {
        console.error("Error fetching profile:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.patch("/profile", async (req, res) => {
    try {
        const { username, email } = req.body;
        const cleanUsername = username?.trim();
        const cleanEmail = email?.trim().toLowerCase();

        if (!cleanUsername || !cleanEmail) {
            return res.status(400).json({ message: "Username and email are required" });
        }

        const existingUser = await pool.query(
            `SELECT id FROM users
             WHERE (LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2))
               AND id <> $3`,
            [cleanUsername, cleanEmail, req.userId]
        );

        if (existingUser.rowCount) {
            return res.status(400).json({ message: "Username or email already exists" });
        }

        const result = await pool.query(
            `UPDATE users
             SET username = $1,
                 email = $2,
                 updated_at = NOW()
             WHERE id = $3
             RETURNING id AS "_id", username, email, plots, created_at AS "createdAt", updated_at AS "updatedAt"`,
            [cleanUsername, cleanEmail, req.userId]
        );

        await logActivity(req.userId, {
            action: "updated",
            entityType: "profile",
            entityName: cleanUsername,
            details: "Profile details changed",
        });

        res.status(200).json({ message: "Profile updated", user: result.rows[0] });
    } catch (error) {
        console.error("Error updating profile:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.patch("/password", async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword || newPassword.length < 6) {
            return res.status(400).json({
                message: "Current password and a new password of at least 6 characters are required",
            });
        }

        const result = await pool.query(
            "SELECT password, username FROM users WHERE id = $1",
            [req.userId]
        );
        const user = result.rows[0];

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);

        if (!isMatch) {
            return res.status(400).json({ message: "Current password is incorrect" });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await pool.query(
            "UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2",
            [hashedPassword, req.userId]
        );

        await logActivity(req.userId, {
            action: "updated",
            entityType: "profile",
            entityName: user.username,
            details: "Password changed",
        });

        res.status(200).json({ message: "Password updated" });
    } catch (error) {
        console.error("Error updating password:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.post("/addPlot", async (req, res) => {
    try {
        const { plotName } = req.body;
        await pool.query(
            `UPDATE users
             SET plots = CASE WHEN $2 = ANY(plots) THEN plots ELSE array_append(plots, $2) END,
                 updated_at = NOW()
             WHERE id = $1`,
            [req.userId, plotName]
        );
        res.status(200).json({ message: "Plot added successfully" });
    } catch (error) {
        console.error("Error adding plot:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.get("/plots", async (req, res) => {
    try {
        const result = await pool.query("SELECT plots FROM users WHERE id = $1", [req.userId]);

        if (!result.rowCount) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({ plots: result.rows[0].plots || [] });
    } catch (error) {
        console.error("Error fetching plots:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.delete("/deletePlot", async (req, res) => {
    try {
        const { plotName } = req.body;
        await pool.query(
            "UPDATE users SET plots = array_remove(plots, $2), updated_at = NOW() WHERE id = $1",
            [req.userId, plotName]
        );
        res.status(200).json({ message: "Plot deleted successfully" });
    } catch (error) {
        console.error("Error deleting plot:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.delete("/deleteUser", async (req, res) => {
    try {
        const result = await pool.query("DELETE FROM users WHERE id = $1 RETURNING id", [req.userId]);

        if (!result.rowCount) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({ message: "User deleted successfully" });
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: "Server error" });
    }
});

module.exports = router;
