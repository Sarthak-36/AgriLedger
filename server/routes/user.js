const router = require("express").Router();
const jwt = require("jsonwebtoken");
const { pool } = require("../db");

const getUserId = (req) => {
    const token = req.headers.authorization.split(" ")[1];
    return jwt.verify(token, process.env.JWT_SECRET).userId;
};

router.get("/profile", async (req, res) => {
    try {
        const userId = getUserId(req);
        const result = await pool.query(
            `SELECT id AS "_id", username, email, plots, created_at AS "createdAt", updated_at AS "updatedAt"
             FROM users WHERE id = $1`,
            [userId]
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

router.post("/addPlot", async (req, res) => {
    try {
        const userId = getUserId(req);
        const { plotName } = req.body;
        await pool.query(
            `UPDATE users
             SET plots = CASE WHEN $2 = ANY(plots) THEN plots ELSE array_append(plots, $2) END,
                 updated_at = NOW()
             WHERE id = $1`,
            [userId, plotName]
        );
        res.status(200).json({ message: "Plot added successfully" });
    } catch (error) {
        console.error("Error adding plot:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.get("/plots", async (req, res) => {
    try {
        const userId = getUserId(req);
        const result = await pool.query("SELECT plots FROM users WHERE id = $1", [userId]);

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
        const userId = getUserId(req);
        const { plotName } = req.body;
        await pool.query(
            "UPDATE users SET plots = array_remove(plots, $2), updated_at = NOW() WHERE id = $1",
            [userId, plotName]
        );
        res.status(200).json({ message: "Plot deleted successfully" });
    } catch (error) {
        console.error("Error deleting plot:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.delete("/deleteUser", async (req, res) => {
    try {
        const userId = getUserId(req);
        const result = await pool.query("DELETE FROM users WHERE id = $1 RETURNING id", [userId]);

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
