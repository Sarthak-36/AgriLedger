const router = require("express").Router();
const { pool } = require("../db");
const { logActivity } = require("../utils/activity");

router.get("/all", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id AS "_id", name, created_at AS "createdAt", updated_at AS "updatedAt"
             FROM applicators
             WHERE user_id = $1
             ORDER BY name ASC`,
            [req.userId]
        );

        res.status(200).json({ applicators: result.rows });
    } catch (error) {
        console.error("Error fetching applicators:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.post("/add", async (req, res) => {
    try {
        const { name } = req.body;
        const cleanName = name?.trim();

        if (!cleanName) {
            return res.status(400).json({ message: "Applicator name is required" });
        }

        const result = await pool.query(
            `INSERT INTO applicators (user_id, name)
             VALUES ($1, $2)
             ON CONFLICT (user_id, lower(name)) DO UPDATE
             SET updated_at = NOW()
             RETURNING id AS "_id", name, created_at AS "createdAt", updated_at AS "updatedAt"`,
            [req.userId, cleanName]
        );

        await logActivity(req.userId, {
            action: "added",
            entityType: "applicator",
            entityName: cleanName,
        });

        res.status(201).json({ message: "Applicator saved", applicator: result.rows[0] });
    } catch (error) {
        console.error("Error adding applicator:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.delete("/delete", async (req, res) => {
    try {
        const { applicatorId } = req.body;
        const result = await pool.query(
            `DELETE FROM applicators
             WHERE id = $1 AND user_id = $2
             RETURNING name`,
            [applicatorId, req.userId]
        );

        if (!result.rowCount) {
            return res.status(404).json({ message: "Applicator not found" });
        }

        await logActivity(req.userId, {
            action: "deleted",
            entityType: "applicator",
            entityName: result.rows[0].name,
        });

        res.status(200).json({ message: "Applicator deleted" });
    } catch (error) {
        console.error("Error deleting applicator:", error);
        res.status(500).json({ message: "Server error" });
    }
});

module.exports = router;
