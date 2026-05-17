const router = require("express").Router();
const { pool } = require("../db");
const { logActivity } = require("../utils/activity");

router.post("/add", async (req, res) => {
    try {
        const { name, location, size, cropType } = req.body;

        if (!name || !location) {
            return res.status(400).json({ message: "Farm name and location are required" });
        }

        const result = await pool.query(
            `INSERT INTO farms (user_id, name, location, size, crop_type)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id AS "_id", name, location, size, crop_type AS "cropType", created_at AS "createdAt", updated_at AS "updatedAt"`,
            [req.userId, name, location, size ? Number(size) : null, cropType || ""]
        );

        await logActivity(req.userId, {
            action: "added",
            entityType: "farm",
            entityName: name,
        });

        res.status(201).json({ message: "Farm added successfully", farm: result.rows[0] });
    } catch (error) {
        console.error("Error adding farm:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.get("/all", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id AS "_id", name, location, size, crop_type AS "cropType", created_at AS "createdAt", updated_at AS "updatedAt"
             FROM farms
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [req.userId]
        );
        res.status(200).json({ farms: result.rows });
    } catch (error) {
        console.error("Error fetching farms:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.delete("/delete", async (req, res) => {
    try {
        const { farmId } = req.body;
        const result = await pool.query(
            "DELETE FROM farms WHERE id = $1 AND user_id = $2 RETURNING id, name",
            [farmId, req.userId]
        );

        if (!result.rowCount) {
            return res.status(404).json({ message: "Farm not found" });
        }

        await logActivity(req.userId, {
            action: "deleted",
            entityType: "farm",
            entityName: result.rows[0].name,
        });

        res.status(200).json({ message: "Farm deleted successfully" });
    } catch (error) {
        console.error("Error deleting farm:", error);
        res.status(500).json({ message: "Server error" });
    }
});

module.exports = router;
