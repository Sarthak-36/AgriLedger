const router = require("express").Router();
const jwt = require("jsonwebtoken");
const { pool } = require("../db");

const authMiddleware = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = decoded.userId;
        next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid token" });
    }
};

router.get("/all", authMiddleware, async (req, res) => {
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
