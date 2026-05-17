const router = require("express").Router();
const jwt = require("jsonwebtoken");
const { pool } = require("../db");
const { logActivity } = require("../utils/activity");

const allowedUnits = ["ltr", "kg", "ml", "gm"];

const parseNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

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

const mapInventoryRows = (rows) =>
    rows.map((row) => ({
        _id: row._id,
        fertilizerName: row.fertilizerName,
        unit: row.unit,
        currentStock: Number(row.currentStock),
        lowStockThreshold: Number(row.lowStockThreshold),
        supplier: row.supplier || "",
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        purchaseHistory: (row.purchaseHistory || []).map((purchase) => ({
            ...purchase,
            quantity: Number(purchase.quantity),
            cost: Number(purchase.cost),
        })),
    }));

router.post("/add", authMiddleware, async (req, res) => {
    let client;
    try {
        const { fertilizerName, unit, currentStock, lowStockThreshold, supplier, cost } = req.body;

        if (!fertilizerName || !allowedUnits.includes(unit)) {
            return res.status(400).json({ message: "Valid fertilizer name and unit are required" });
        }

        const stockQuantity = parseNumber(currentStock);
        const lowStock = parseNumber(lowStockThreshold);
        const initialCost = parseNumber(cost || 0);

        if (stockQuantity === null || stockQuantity < 0) {
            return res.status(400).json({ message: "Current stock must be a valid number" });
        }

        if (lowStock === null || lowStock < 0) {
            return res.status(400).json({ message: "Low stock threshold must be a valid number" });
        }

        if (initialCost === null || initialCost < 0) {
            return res.status(400).json({ message: "Cost must be a valid number" });
        }

        client = await pool.connect();
        await client.query("BEGIN");

        const existingItem = await client.query(
            `SELECT id FROM inventory_items
             WHERE user_id = $1 AND fertilizer_name = $2 AND unit = $3`,
            [req.userId, fertilizerName, unit]
        );

        if (existingItem.rowCount) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                message: "Inventory item already exists for this fertilizer and unit",
            });
        }

        const itemSupplier = supplier || "";

        const result = await client.query(
            `INSERT INTO inventory_items (user_id, fertilizer_name, unit, current_stock, low_stock_threshold, supplier)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id AS "_id", fertilizer_name AS "fertilizerName", unit,
                       current_stock AS "currentStock", low_stock_threshold AS "lowStockThreshold",
                       supplier, created_at AS "createdAt", updated_at AS "updatedAt"`,
            [
                req.userId,
                fertilizerName,
                unit,
                stockQuantity,
                lowStock,
                itemSupplier,
            ]
        );

        if (stockQuantity > 0 || initialCost > 0) {
            await client.query(
                `INSERT INTO inventory_purchases (inventory_id, quantity, unit, cost, supplier, purchased_at)
                 VALUES ($1, $2, $3, $4, $5, NOW())`,
                [result.rows[0]._id, stockQuantity, unit, initialCost, itemSupplier]
            );
        }

        await client.query("COMMIT");

        await logActivity(req.userId, {
            action: "added",
            entityType: "inventory",
            entityName: `${fertilizerName} (${unit})`,
            details: `Opening stock: ${stockQuantity} ${unit}`,
        });

        res.status(201).json({
            message: "Inventory item added",
            item: {
                ...result.rows[0],
                purchaseHistory:
                    stockQuantity > 0 || initialCost > 0
                        ? [
                              {
                                  quantity: stockQuantity,
                                  unit,
                                  cost: initialCost,
                                  supplier: itemSupplier,
                                  purchasedAt: new Date(),
                              },
                          ]
                        : [],
            },
        });
    } catch (error) {
        if (client) {
            await client.query("ROLLBACK");
        }
        console.error("Error adding inventory:", error);
        res.status(500).json({ message: "Server error" });
    } finally {
        if (client) {
            client.release();
        }
    }
});

router.patch("/update", authMiddleware, async (req, res) => {
    try {
        const {
            inventoryId,
            fertilizerName,
            unit,
            currentStock,
            lowStockThreshold,
            supplier,
            openingCost,
        } = req.body;
        const stockQuantity = parseNumber(currentStock);
        const lowStock = parseNumber(lowStockThreshold);
        const openingPurchaseCost =
            openingCost === "" || openingCost === undefined
                ? null
                : parseNumber(openingCost);

        if (!fertilizerName || !allowedUnits.includes(unit)) {
            return res.status(400).json({ message: "Valid fertilizer name and unit are required" });
        }

        if (stockQuantity === null || stockQuantity < 0) {
            return res.status(400).json({ message: "Current stock must be a valid number" });
        }

        if (lowStock === null || lowStock < 0) {
            return res.status(400).json({ message: "Low stock threshold must be a valid number" });
        }

        if (openingPurchaseCost !== null && openingPurchaseCost < 0) {
            return res.status(400).json({ message: "Opening cost must be a valid number" });
        }

        const client = await pool.connect();
        try {
            await client.query("BEGIN");

        const result = await client.query(
            `UPDATE inventory_items
             SET fertilizer_name = $1,
                 unit = $2,
                 current_stock = $3,
                 low_stock_threshold = $4,
                 supplier = $5,
                 updated_at = NOW()
             WHERE id = $6 AND user_id = $7
             RETURNING id AS "_id", fertilizer_name AS "fertilizerName", unit,
                       current_stock AS "currentStock", low_stock_threshold AS "lowStockThreshold",
                       supplier, created_at AS "createdAt", updated_at AS "updatedAt"`,
            [
                fertilizerName.trim(),
                unit,
                stockQuantity,
                lowStock,
                supplier || "",
                inventoryId,
                req.userId,
            ]
        );

        if (!result.rowCount) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Inventory item not found" });
        }

        if (openingPurchaseCost !== null) {
            const firstPurchase = await client.query(
                `SELECT id
                 FROM inventory_purchases
                 WHERE inventory_id = $1
                 ORDER BY purchased_at ASC, created_at ASC
                 LIMIT 1`,
                [inventoryId]
            );

            if (firstPurchase.rowCount) {
                await client.query(
                    `UPDATE inventory_purchases
                     SET cost = $1
                     WHERE id = $2`,
                    [openingPurchaseCost, firstPurchase.rows[0].id]
                );
            } else if (stockQuantity > 0 || openingPurchaseCost > 0) {
                await client.query(
                    `INSERT INTO inventory_purchases (inventory_id, quantity, unit, cost, supplier, purchased_at)
                     VALUES ($1, $2, $3, $4, $5, NOW())`,
                    [
                        inventoryId,
                        stockQuantity,
                        unit,
                        openingPurchaseCost,
                        supplier || "",
                    ]
                );
            }
        }

            await client.query("COMMIT");
            await logActivity(req.userId, {
            action: "updated",
            entityType: "inventory",
            entityName: `${fertilizerName} (${unit})`,
        });

        res.status(200).json({ message: "Inventory item updated", item: result.rows[0] });
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        if (error.code === "23505") {
            return res.status(400).json({
                message: "Inventory item already exists for this fertilizer and unit",
            });
        }

        console.error("Error updating inventory:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.get("/all", authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT i.id AS "_id",
                    i.fertilizer_name AS "fertilizerName",
                    i.unit,
                    i.current_stock AS "currentStock",
                    i.low_stock_threshold AS "lowStockThreshold",
                    i.supplier,
                    i.created_at AS "createdAt",
                    i.updated_at AS "updatedAt",
                    COALESCE(
                      json_agg(
                        json_build_object(
                          'quantity', p.quantity,
                          'unit', p.unit,
                          'cost', p.cost,
                          'supplier', p.supplier,
                          'purchasedAt', p.purchased_at
                        )
                        ORDER BY p.purchased_at
                      ) FILTER (WHERE p.id IS NOT NULL),
                      '[]'
                    ) AS "purchaseHistory"
             FROM inventory_items i
             LEFT JOIN inventory_purchases p ON p.inventory_id = i.id
             WHERE i.user_id = $1
             GROUP BY i.id
             ORDER BY i.created_at DESC`,
            [req.userId]
        );

        res.status(200).json({ inventory: mapInventoryRows(result.rows) });
    } catch (error) {
        console.error("Error fetching inventory:", error);
        res.status(500).json({ message: "Server error" });
    }
});

router.patch("/purchase", authMiddleware, async (req, res) => {
    const client = await pool.connect();
    try {
        const { inventoryId, quantity, cost, supplier, purchasedAt } = req.body;
        await client.query("BEGIN");

        const itemResult = await client.query(
            "SELECT * FROM inventory_items WHERE id = $1 AND user_id = $2",
            [inventoryId, req.userId]
        );
        const item = itemResult.rows[0];

        if (!item) {
            await client.query("ROLLBACK");
            return res.status(404).json({ message: "Inventory item not found" });
        }

        const purchaseQuantity = parseNumber(quantity);
        const purchaseCost = parseNumber(cost || 0);

        if (purchaseQuantity === null || purchaseQuantity <= 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ message: "Purchase quantity must be a valid number" });
        }

        if (purchaseCost === null || purchaseCost < 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ message: "Purchase cost must be a valid number" });
        }

        await client.query(
            `INSERT INTO inventory_purchases (inventory_id, quantity, unit, cost, supplier, purchased_at)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
                inventoryId,
                purchaseQuantity,
                item.unit,
                purchaseCost,
                supplier || item.supplier || "",
                purchasedAt ? new Date(purchasedAt) : new Date(),
            ]
        );

        await client.query(
            `UPDATE inventory_items
             SET current_stock = current_stock + $1,
                 supplier = COALESCE(NULLIF($2, ''), supplier),
                 updated_at = NOW()
             WHERE id = $3`,
            [purchaseQuantity, supplier || "", inventoryId]
        );

        await client.query("COMMIT");
        await logActivity(req.userId, {
            action: "purchased",
            entityType: "inventory",
            entityName: `${item.fertilizer_name} (${item.unit})`,
            details: `${purchaseQuantity} ${item.unit}`,
        });
        res.status(200).json({ message: "Purchase recorded" });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error recording purchase:", error);
        res.status(500).json({ message: "Server error" });
    } finally {
        client.release();
    }
});

router.delete("/delete", authMiddleware, async (req, res) => {
    try {
        const { inventoryId } = req.body;
        const result = await pool.query(
            `DELETE FROM inventory_items
             WHERE id = $1 AND user_id = $2
             RETURNING fertilizer_name, unit`,
            [inventoryId, req.userId]
        );

        if (!result.rowCount) {
            return res.status(404).json({ message: "Inventory item not found" });
        }

        await logActivity(req.userId, {
            action: "deleted",
            entityType: "inventory",
            entityName: `${result.rows[0].fertilizer_name} (${result.rows[0].unit})`,
        });

        res.status(200).json({ message: "Inventory item deleted" });
    } catch (error) {
        console.error("Error deleting inventory:", error);
        res.status(500).json({ message: "Server error" });
    }
});

module.exports = router;
