const { pool } = require("../db");

const logActivity = async (
  userId,
  { action, entityType, entityName = "", details = "" },
  client = pool
) => {
  await client.query(
    `INSERT INTO activity_logs (user_id, action, entity_type, entity_name, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, action, entityType, entityName, details]
  );
};

module.exports = { logActivity };
