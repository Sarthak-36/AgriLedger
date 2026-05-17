const router = require("express").Router();
const { pool } = require("../db");
const { logActivity } = require("../utils/activity");

const BIN_RETENTION_DAYS = 30;
const allowedUnits = ["ltr", "kg", "ml", "gm"];
const unitFamilies = {
    ltr: "volume",
    ml: "volume",
    kg: "weight",
    gm: "weight",
};
const unitToBase = {
    ltr: 1000,
    ml: 1,
    kg: 1000,
    gm: 1,
};

const parseNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

const areCompatibleUnits = (fromUnit, toUnit) =>
    unitFamilies[fromUnit] && unitFamilies[fromUnit] === unitFamilies[toUnit];

const convertQuantity = (quantity, fromUnit, toUnit) => {
    if (!areCompatibleUnits(fromUnit, toUnit)) {
        return null;
    }

    return (quantity * unitToBase[fromUnit]) / unitToBase[toUnit];
};

const cleanupExpiredBinRecords = async (userId) => {
    await pool.query(
        `DELETE FROM farm_logs
         WHERE user_id = $1
           AND is_deleted = TRUE
           AND deleted_at <= NOW() - ($2 || ' days')::INTERVAL`,
        [userId, BIN_RETENTION_DAYS]
    );
};

const mapLogRows = (rows) =>
    rows.map((row) => ({
        _id: row._id,
        farm: row.farm,
        plotName: row.plotName,
        waterQuantity: Number(row.waterQuantity),
        date: row.date,
        appliedBy: row.appliedBy || "",
        notes: row.notes || "",
        isDeleted: row.isDeleted,
        inventoryRestoredOnDelete: row.inventoryRestoredOnDelete,
        deletedAt: row.deletedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        fertNames: row.fertilizers.map((fertilizer) => fertilizer.name),
        fertInventoryIds: row.fertilizers.map((fertilizer) => fertilizer.inventoryId),
        fertQuantities: row.fertilizers.map((fertilizer) => Number(fertilizer.quantity)),
        fertUnits: row.fertilizers.map((fertilizer) => fertilizer.unit),
    }));

const fetchLogs = async (userId, deleted) => {
    const result = await pool.query(
        `SELECT l.id AS "_id",
                l.farm_id AS "farm",
                l.plot_name AS "plotName",
                l.water_quantity AS "waterQuantity",
                l.log_date AS "date",
                l.applied_by AS "appliedBy",
                l.notes,
                l.is_deleted AS "isDeleted",
                l.inventory_restored_on_delete AS "inventoryRestoredOnDelete",
                l.deleted_at AS "deletedAt",
                l.created_at AS "createdAt",
                l.updated_at AS "updatedAt",
                COALESCE(
                  json_agg(
                    json_build_object(
                      'name', f.name,
                      'inventoryId', f.inventory_id,
                      'quantity', f.quantity,
                      'unit', f.unit
                    )
                    ORDER BY f.sort_order
                  ) FILTER (WHERE f.id IS NOT NULL),
                  '[]'
                ) AS fertilizers
         FROM farm_logs l
         LEFT JOIN farm_log_fertilizers f ON f.log_id = l.id
         WHERE l.user_id = $1 AND l.is_deleted = $2
         GROUP BY l.id
         ORDER BY ${deleted ? "l.deleted_at DESC" : "l.log_date DESC, l.created_at DESC"}`,
        [userId, deleted]
    );

    return mapLogRows(result.rows);
};

const saveApplicator = async (client, userId, name) => {
    const cleanName = name?.trim();

    if (!cleanName) {
        return;
    }

    await client.query(
        `INSERT INTO applicators (user_id, name)
         VALUES ($1, $2)
         ON CONFLICT (user_id, lower(name)) DO UPDATE
         SET updated_at = NOW()`,
        [userId, cleanName]
    );
};

const restoreFertilizersToInventory = async (client, userId, fertilizers) => {
    for (const fertilizer of fertilizers) {
        let inventoryItem;

        if (fertilizer.inventory_id) {
            const result = await client.query(
                `SELECT id, unit
                 FROM inventory_items
                 WHERE id = $1 AND user_id = $2
                 FOR UPDATE`,
                [fertilizer.inventory_id, userId]
            );
            inventoryItem = result.rows[0];
        }

        if (!inventoryItem) {
            const result = await client.query(
                `SELECT id, unit
                 FROM inventory_items
                 WHERE user_id = $1 AND fertilizer_name = $2
                 FOR UPDATE`,
                [userId, fertilizer.name]
            );
            inventoryItem = result.rows.find((item) =>
                areCompatibleUnits(fertilizer.unit, item.unit)
            );
        }

        if (!inventoryItem) {
            continue;
        }

        const restoredQuantity = convertQuantity(
            Number(fertilizer.quantity),
            fertilizer.unit,
            inventoryItem.unit
        );

        if (!Number.isFinite(restoredQuantity)) {
            continue;
        }

        await client.query(
            `UPDATE inventory_items
             SET current_stock = current_stock + $1,
                 updated_at = NOW()
             WHERE id = $2 AND user_id = $3`,
            [restoredQuantity, inventoryItem.id, userId]
        );
    }
};

const deductFertilizersFromInventory = async (client, userId, fertilizers) => {
    for (const fertilizer of fertilizers) {
        let inventoryItem;

        if (fertilizer.inventory_id) {
            const result = await client.query(
                `SELECT id, unit, current_stock
                 FROM inventory_items
                 WHERE id = $1 AND user_id = $2
                 FOR UPDATE`,
                [fertilizer.inventory_id, userId]
            );
            inventoryItem = result.rows[0];
        }

        if (!inventoryItem) {
            const result = await client.query(
                `SELECT id, unit, current_stock
                 FROM inventory_items
                 WHERE user_id = $1 AND fertilizer_name = $2
                 FOR UPDATE`,
                [userId, fertilizer.name]
            );
            inventoryItem = result.rows.find((item) =>
                areCompatibleUnits(fertilizer.unit, item.unit)
            );
        }

        if (!inventoryItem) {
            throw new Error(`${fertilizer.name} is not in inventory`);
        }

        const deductedQuantity = convertQuantity(
            Number(fertilizer.quantity),
            fertilizer.unit,
            inventoryItem.unit
        );

        if (!Number.isFinite(deductedQuantity)) {
            throw new Error(`Invalid unit conversion for ${fertilizer.name}`);
        }

        if (Number(inventoryItem.current_stock) < deductedQuantity) {
            throw new Error(`Not enough ${fertilizer.name} stock to restore record`);
        }

        await client.query(
            `UPDATE inventory_items
             SET current_stock = current_stock - $1,
                 updated_at = NOW()
             WHERE id = $2 AND user_id = $3`,
            [deductedQuantity, inventoryItem.id, userId]
        );
    }
};

router.post("/add", async (req, res) => {
    const client = await pool.connect();
    try {
        await cleanupExpiredBinRecords(req.userId);

        const {
            fertNames,
            fertQuantities,
            fertUnits,
            fertInventoryIds,
            waterQuantity,
            date,
            farmId,
            appliedBy,
            notes,
        } = req.body;

        if (!farmId) {
            return res.status(400).json({ message: "Please select an added farm" });
        }

        const farmResult = await pool.query(
            "SELECT id, name FROM farms WHERE id = $1 AND user_id = $2",
            [farmId, req.userId]
        );
        const farm = farmResult.rows[0];

        if (!farm) {
            return res.status(404).json({ message: "Farm not found" });
        }

        const cleanFertUnits =
            Array.isArray(fertUnits) && fertUnits.length
                ? fertUnits
                : fertNames.map(() => "kg");

        if (cleanFertUnits.some((unit) => !allowedUnits.includes(unit))) {
            return res.status(400).json({ message: "Invalid fertilizer unit" });
        }

        const cleanWaterQuantity = parseNumber(waterQuantity);

        if (cleanWaterQuantity === null || cleanWaterQuantity <= 0) {
            return res.status(400).json({ message: "Water quantity must be a valid number" });
        }

        const recordDate = date ? new Date(date) : new Date();

        if (Number.isNaN(recordDate.getTime())) {
            return res.status(400).json({ message: "Invalid record date" });
        }

        const cleanFertilizers = [];
        const requiredInventory = new Map();
        for (let index = 0; index < fertNames.length; index += 1) {
            const quantity = parseNumber(fertQuantities[index]);
            const unit = cleanFertUnits[index];
            const name = fertNames[index];
            const inventoryId = Array.isArray(fertInventoryIds)
                ? fertInventoryIds[index]
                : null;
            const key = inventoryId || `${name}|||${unit}`;

            if (!name || quantity === null || quantity <= 0) {
                return res.status(400).json({ message: "Fertilizer quantity must be a valid number" });
            }

            cleanFertilizers.push({ inventoryId, name, unit, quantity });
            const currentRequirement = requiredInventory.get(key);
            requiredInventory.set(key, {
                inventoryId,
                name,
                unit,
                entries: [
                    ...(currentRequirement?.entries || []),
                    { name, unit, quantity },
                ],
            });
        }

        await client.query("BEGIN");

        for (const item of requiredInventory.values()) {
            const inventoryResult = item.inventoryId
                ? await client.query(
                      `SELECT id, fertilizer_name, unit, current_stock
                       FROM inventory_items
                       WHERE id = $1 AND user_id = $2
                       FOR UPDATE`,
                      [item.inventoryId, req.userId]
                  )
                : await client.query(
                      `SELECT id, fertilizer_name, unit, current_stock
                       FROM inventory_items
                       WHERE user_id = $1 AND fertilizer_name = $2 AND unit = $3
                       FOR UPDATE`,
                      [req.userId, item.name, item.unit]
                  );
            const inventoryItem = inventoryResult.rows[0];

            if (!inventoryItem) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: `${item.name} (${item.unit}) is not in inventory`,
                });
            }

            const incompatibleEntry = item.entries.find(
                (entry) =>
                    inventoryItem.fertilizer_name !== entry.name ||
                    !areCompatibleUnits(entry.unit, inventoryItem.unit)
            );

            if (incompatibleEntry) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: `${incompatibleEntry.name} cannot be logged in ${incompatibleEntry.unit} from ${inventoryItem.unit} stock`,
                });
            }

            const stockQuantity = item.entries.reduce((total, entry) => {
                const convertedQuantity = convertQuantity(
                    entry.quantity,
                    entry.unit,
                    inventoryItem.unit
                );

                return total + convertedQuantity;
            }, 0);

            if (!Number.isFinite(stockQuantity)) {
                await client.query("ROLLBACK");
                return res.status(400).json({ message: "Invalid fertilizer unit conversion" });
            }

            item.inventoryId = inventoryItem.id;
            item.stockUnit = inventoryItem.unit;
            item.stockQuantity = stockQuantity;

            if (Number(inventoryItem.current_stock) < stockQuantity) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: `Not enough ${item.name} stock`,
                });
            }
        }

        const logResult = await client.query(
            `INSERT INTO farm_logs (user_id, farm_id, plot_name, water_quantity, log_date, applied_by, notes)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id`,
            [
                req.userId,
                farmId,
                farm.name,
                cleanWaterQuantity,
                recordDate,
                appliedBy || "",
                notes || "",
            ]
        );
        const logId = logResult.rows[0].id;

        for (let index = 0; index < cleanFertilizers.length; index += 1) {
            const { name, quantity, unit } = cleanFertilizers[index];
            await client.query(
                `INSERT INTO farm_log_fertilizers (log_id, inventory_id, name, quantity, unit, sort_order)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [logId, cleanFertilizers[index].inventoryId, name, quantity, unit, index]
            );
        }

        for (const item of requiredInventory.values()) {
            await client.query(
                `UPDATE inventory_items
                 SET current_stock = current_stock - $1,
                     updated_at = NOW()
                 WHERE id = $2 AND user_id = $3`,
                [item.stockQuantity, item.inventoryId, req.userId]
            );
        }

        await saveApplicator(client, req.userId, appliedBy);
        await client.query("COMMIT");
        await logActivity(req.userId, {
            action: "added",
            entityType: "record",
            entityName: farm.name,
            details: `Record date: ${recordDate.toISOString().slice(0, 10)}`,
        });
        res.status(201).json({ message: "Data added successfully" });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error adding data:", error);
        res.status(500).json({ message: "Server error" });
    } finally {
        client.release();
    }
});

router.patch("/update", async (req, res) => {
    const client = await pool.connect();
    try {
        await cleanupExpiredBinRecords(req.userId);

        const {
            dataId,
            fertNames,
            fertQuantities,
            fertUnits,
            fertInventoryIds,
            waterQuantity,
            date,
            farmId,
            appliedBy,
            notes,
        } = req.body;

        if (!dataId) {
            return res.status(400).json({ message: "Record id is required" });
        }

        if (!farmId) {
            return res.status(400).json({ message: "Please select an added farm" });
        }

        const cleanWaterQuantity = parseNumber(waterQuantity);

        if (cleanWaterQuantity === null || cleanWaterQuantity <= 0) {
            return res.status(400).json({ message: "Water quantity must be a valid number" });
        }

        const recordDate = date ? new Date(date) : new Date();

        if (Number.isNaN(recordDate.getTime())) {
            return res.status(400).json({ message: "Invalid record date" });
        }

        const farmResult = await pool.query(
            "SELECT id, name FROM farms WHERE id = $1 AND user_id = $2",
            [farmId, req.userId]
        );
        const farm = farmResult.rows[0];

        if (!farm) {
            return res.status(404).json({ message: "Farm not found" });
        }

        const cleanFertUnits =
            Array.isArray(fertUnits) && fertUnits.length
                ? fertUnits
                : fertNames.map(() => "kg");

        if (cleanFertUnits.some((unit) => !allowedUnits.includes(unit))) {
            return res.status(400).json({ message: "Invalid fertilizer unit" });
        }

        const cleanFertilizers = [];
        const requiredInventory = new Map();
        for (let index = 0; index < fertNames.length; index += 1) {
            const quantity = parseNumber(fertQuantities[index]);
            const unit = cleanFertUnits[index];
            const name = fertNames[index];
            const inventoryId = Array.isArray(fertInventoryIds)
                ? fertInventoryIds[index]
                : null;
            const key = inventoryId || `${name}|||${unit}`;

            if (!name || quantity === null || quantity <= 0) {
                return res.status(400).json({ message: "Fertilizer quantity must be a valid number" });
            }

            cleanFertilizers.push({ inventoryId, name, unit, quantity });
            const currentRequirement = requiredInventory.get(key);
            requiredInventory.set(key, {
                inventoryId,
                name,
                unit,
                entries: [
                    ...(currentRequirement?.entries || []),
                    { name, unit, quantity },
                ],
            });
        }

        await client.query("BEGIN");

        const existingLogResult = await client.query(
            `SELECT id, plot_name
             FROM farm_logs
             WHERE id = $1 AND user_id = $2 AND is_deleted = FALSE
             FOR UPDATE`,
            [dataId, req.userId]
        );

        if (!existingLogResult.rowCount) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Record not found" });
        }

        const oldFertilizersResult = await client.query(
            `SELECT inventory_id, name, quantity, unit
             FROM farm_log_fertilizers
             WHERE log_id = $1
             ORDER BY sort_order`,
            [dataId]
        );

        await restoreFertilizersToInventory(
            client,
            req.userId,
            oldFertilizersResult.rows
        );

        for (const item of requiredInventory.values()) {
            const inventoryResult = item.inventoryId
                ? await client.query(
                      `SELECT id, fertilizer_name, unit, current_stock
                       FROM inventory_items
                       WHERE id = $1 AND user_id = $2
                       FOR UPDATE`,
                      [item.inventoryId, req.userId]
                  )
                : await client.query(
                      `SELECT id, fertilizer_name, unit, current_stock
                       FROM inventory_items
                       WHERE user_id = $1 AND fertilizer_name = $2
                       FOR UPDATE`,
                      [req.userId, item.name]
                  );
            const inventoryRows = inventoryResult.rows;
            const inventoryItem = item.inventoryId
                ? inventoryRows[0]
                : inventoryRows.find((row) =>
                      item.entries.every((entry) =>
                          areCompatibleUnits(entry.unit, row.unit)
                      )
                  );

            if (!inventoryItem) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: `${item.name} is not in compatible inventory`,
                });
            }

            const incompatibleEntry = item.entries.find(
                (entry) =>
                    inventoryItem.fertilizer_name !== entry.name ||
                    !areCompatibleUnits(entry.unit, inventoryItem.unit)
            );

            if (incompatibleEntry) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: `${incompatibleEntry.name} cannot be logged in ${incompatibleEntry.unit} from ${inventoryItem.unit} stock`,
                });
            }

            const stockQuantity = item.entries.reduce((total, entry) => {
                const convertedQuantity = convertQuantity(
                    entry.quantity,
                    entry.unit,
                    inventoryItem.unit
                );

                return total + convertedQuantity;
            }, 0);

            if (Number(inventoryItem.current_stock) < stockQuantity) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: `Not enough ${item.name} stock`,
                });
            }

            item.inventoryId = inventoryItem.id;
            item.stockQuantity = stockQuantity;
        }

        await client.query(
            `UPDATE farm_logs
             SET farm_id = $1,
                 plot_name = $2,
                 water_quantity = $3,
                 log_date = $4,
                 applied_by = $5,
                 notes = $6,
                 updated_at = NOW()
             WHERE id = $7 AND user_id = $8`,
            [
                farmId,
                farm.name,
                cleanWaterQuantity,
                recordDate,
                appliedBy || "",
                notes || "",
                dataId,
                req.userId,
            ]
        );

        await client.query("DELETE FROM farm_log_fertilizers WHERE log_id = $1", [
            dataId,
        ]);

        for (let index = 0; index < cleanFertilizers.length; index += 1) {
            const { name, quantity, unit, inventoryId } = cleanFertilizers[index];
            await client.query(
                `INSERT INTO farm_log_fertilizers (log_id, inventory_id, name, quantity, unit, sort_order)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [dataId, inventoryId, name, quantity, unit, index]
            );
        }

        for (const item of requiredInventory.values()) {
            await client.query(
                `UPDATE inventory_items
                 SET current_stock = current_stock - $1,
                     updated_at = NOW()
                 WHERE id = $2 AND user_id = $3`,
                [item.stockQuantity, item.inventoryId, req.userId]
            );
        }

        await saveApplicator(client, req.userId, appliedBy);
        await client.query("COMMIT");
        await logActivity(req.userId, {
            action: "updated",
            entityType: "record",
            entityName: farm.name,
            details: `Record date: ${recordDate.toISOString().slice(0, 10)}`,
        });
        res.status(200).json({ message: "Record updated successfully" });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error updating data:", error);
        res.status(500).json({ message: "Server error" });
    } finally {
        client.release();
    }
});

router.get("/all", async (req, res) => {
    try {
        await cleanupExpiredBinRecords(req.userId);
        const data = await fetchLogs(req.userId, false);
        res.status(200).json({ data });
    } catch (error) {
        console.error("Error fetching data:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.get("/bin", async (req, res) => {
    try {
        await cleanupExpiredBinRecords(req.userId);
        const data = await fetchLogs(req.userId, true);
        res.status(200).json({ data });
    } catch (error) {
        console.error("Error fetching bin data:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.delete("/delete", async (req, res) => {
    const client = await pool.connect();
    try {
        await cleanupExpiredBinRecords(req.userId);
        const { dataId, returnInventory = false } = req.body;

        await client.query("BEGIN");

        const result = await client.query(
            `UPDATE farm_logs
             SET is_deleted = TRUE,
                 deleted_at = NOW(),
                 inventory_restored_on_delete = $3,
                 updated_at = NOW()
             WHERE id = $1 AND user_id = $2 AND is_deleted = FALSE
             RETURNING id, plot_name`,
            [dataId, req.userId, Boolean(returnInventory)]
        );

        if (!result.rowCount) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Data not found" });
        }

        if (returnInventory) {
            const fertilizersResult = await client.query(
                `SELECT inventory_id, name, quantity, unit
                 FROM farm_log_fertilizers
                 WHERE log_id = $1
                 ORDER BY sort_order`,
                [dataId]
            );
            await restoreFertilizersToInventory(
                client,
                req.userId,
                fertilizersResult.rows
            );
        }

        await client.query("COMMIT");

        await logActivity(req.userId, {
            action: "moved to bin",
            entityType: "record",
            entityName: result.rows[0].plot_name,
            details: returnInventory ? "Inventory returned" : "",
        });

        res.status(200).json({ message: "Data moved to bin" });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error moving data to bin:", error);
        res.status(500).json({ message: "Server error" });
    } finally {
        client.release();
    }
});

router.delete("/delete-permanent", async (req, res) => {
    try {
        await cleanupExpiredBinRecords(req.userId);
        const { dataId } = req.body;
        const result = await pool.query(
            "DELETE FROM farm_logs WHERE id = $1 AND user_id = $2 AND is_deleted = TRUE RETURNING id, plot_name",
            [dataId, req.userId]
        );

        if (!result.rowCount) {
            return res.status(404).json({ message: "Data not found in bin" });
        }

        await logActivity(req.userId, {
            action: "deleted permanently",
            entityType: "record",
            entityName: result.rows[0].plot_name,
        });

        res.status(200).json({ message: "Data permanently deleted" });
    } catch (error) {
        console.error("Error permanently deleting data:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.patch("/restore", async (req, res) => {
    const client = await pool.connect();
    try {
        await cleanupExpiredBinRecords(req.userId);
        const { dataId } = req.body;

        await client.query("BEGIN");

        const logResult = await client.query(
            `SELECT id, plot_name, inventory_restored_on_delete
             FROM farm_logs
             WHERE id = $1 AND user_id = $2 AND is_deleted = TRUE
             FOR UPDATE`,
            [dataId, req.userId]
        );

        if (!logResult.rowCount) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Data not found in bin" });
        }

        if (logResult.rows[0].inventory_restored_on_delete) {
            const fertilizersResult = await client.query(
                `SELECT inventory_id, name, quantity, unit
                 FROM farm_log_fertilizers
                 WHERE log_id = $1
                 ORDER BY sort_order`,
                [dataId]
            );

            try {
                await deductFertilizersFromInventory(
                    client,
                    req.userId,
                    fertilizersResult.rows
                );
            } catch (stockError) {
                await client.query("ROLLBACK");
                return res.status(400).json({ message: stockError.message });
            }
        }

        const result = await client.query(
            `UPDATE farm_logs
             SET is_deleted = FALSE,
                 deleted_at = NULL,
                 inventory_restored_on_delete = FALSE,
                 updated_at = NOW()
             WHERE id = $1 AND user_id = $2 AND is_deleted = TRUE
             RETURNING id, plot_name`,
            [dataId, req.userId]
        );

        if (!result.rowCount) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Data not found in bin" });
        }

        await client.query("COMMIT");

        await logActivity(req.userId, {
            action: "restored",
            entityType: "record",
            entityName: result.rows[0].plot_name,
            details: logResult.rows[0].inventory_restored_on_delete
                ? "Inventory deducted again"
                : "",
        });

        res.status(200).json({ message: "Data restored successfully" });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error restoring data:", error);
        res.status(500).json({ message: "Server error" });
    } finally {
        client.release();
    }
});

module.exports = router;
