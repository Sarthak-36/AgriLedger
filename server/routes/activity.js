const router = require("express").Router();
const { pool } = require("../db");

router.get("/all", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id AS "_id",
                    action,
                    entity_type AS "entityType",
                    entity_name AS "entityName",
                    details,
                    created_at AS "createdAt"
             FROM activity_logs
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 100`,
            [req.userId]
        );

        res.status(200).json({ activities: result.rows });
    } catch (error) {
        console.error("Error fetching activity:", error);
        res.status(500).json({ message: "Server error" });
    }
});

module.exports = router;
