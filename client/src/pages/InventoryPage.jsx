import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { SkeletonList } from "../components/Skeleton";
import api from "../services/api";

const units = ["ltr", "kg", "ml", "gm"];

const escapeCell = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const exportInventoryAsExcel = (items) => {
  const rows = items.map((item) => ({
    Fertilizer: item.fertilizerName,
    Unit: item.unit,
    Stock: item.currentStock,
    Threshold: item.lowStockThreshold,
    Supplier: item.supplier || "",
    Purchases: item.purchaseHistory?.length || 0,
  }));
  const headers = Object.keys(rows[0] || {});
  const table = `
    <table>
      <thead><tr>${headers.map((header) => `<th>${escapeCell(header)}</th>`).join("")}</tr></thead>
      <tbody>
        ${rows
          .map(
            (row) =>
              `<tr>${headers.map((header) => `<td>${escapeCell(row[header])}</td>`).join("")}</tr>`
          )
          .join("")}
      </tbody>
    </table>
  `;
  const blob = new Blob([table], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "agriledger-inventory.xls";
  link.click();
  URL.revokeObjectURL(url);
};

const InventoryPage = () => {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const response = await api.get("/inventory/all");
      setInventory(response.data.inventory || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const filteredInventory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return inventory;
    }

    return inventory.filter((item) =>
      [
        item.fertilizerName,
        item.supplier,
        item.unit,
        item.currentStock,
        item.lowStockThreshold,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [inventory, searchQuery]);

  const handleAddItem = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      await api.post("/inventory/add", {
        fertilizerName: form.fertilizerName.value.trim(),
        unit: form.unit.value,
        currentStock: form.currentStock.value,
        lowStockThreshold: form.lowStockThreshold.value,
        cost: form.cost.value,
        supplier: form.supplier.value.trim(),
      });
      form.reset();
      toast.success("Inventory item added");
      fetchInventory();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not add inventory item");
    }
  };

  const handlePurchase = async (event, item) => {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      await api.patch("/inventory/purchase", {
        inventoryId: item._id,
        quantity: form.quantity.value,
        cost: form.cost.value,
        supplier: form.supplier.value.trim(),
        purchasedAt: form.purchasedAt.value,
      });
      form.reset();
      toast.success("Purchase recorded");
      fetchInventory();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not record purchase");
    }
  };

  const handleDeleteItem = async (item) => {
    const confirmed = window.confirm(
      `Delete ${item.fertilizerName} (${item.unit}) from inventory? This will also remove its purchase history.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(item._id);
      await api.delete("/inventory/delete", {
        data: { inventoryId: item._id },
      });
      setInventory((current) =>
        current.filter((inventoryItem) => inventoryItem._id !== item._id)
      );
      toast.success("Inventory item deleted");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not delete inventory item"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpdateItem = async (event, item) => {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      setEditingId(item._id);
      await api.patch("/inventory/update", {
        inventoryId: item._id,
        fertilizerName: form.fertilizerName.value.trim(),
        unit: form.unit.value,
        currentStock: form.currentStock.value,
        lowStockThreshold: form.lowStockThreshold.value,
        openingCost: form.openingCost.value,
        supplier: form.supplier.value.trim(),
      });
      toast.success("Inventory item updated");
      fetchInventory();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not update inventory item"
      );
    } finally {
      setEditingId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#fffbeb_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-amber-50 px-3 py-1 text-xs font-black uppercase text-amber-700 ring-1 ring-amber-100">
            Inventory
          </p>
          <h1 className="text-3xl font-black text-slate-950">Fertilizer inventory</h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Track stock, low-stock alerts, suppliers, and purchase history.
          </p>
        </div>

        <form onSubmit={handleAddItem} className="rounded-lg border border-amber-100 bg-white p-5 shadow-xl shadow-amber-100">
          <div className="grid gap-4 md:grid-cols-3">
            <input name="fertilizerName" required placeholder="Fertilizer name" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100" />
            <select name="unit" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100">
              {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
            </select>
            <input name="currentStock" type="number" min="0" step="any" required placeholder="Current stock" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100" />
            <input name="lowStockThreshold" type="number" min="0" step="any" required placeholder="Low stock threshold" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100" />
            <input name="cost" type="number" min="0" step="any" placeholder="Total cost" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100" />
            <input name="supplier" placeholder="Supplier" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100" />
          </div>
          <button className="mt-4 rounded-lg bg-amber-500 px-4 py-3 font-black text-white shadow-lg shadow-amber-100 transition hover:bg-amber-600">
            Add stock item
          </button>
        </form>

        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <label className="block">
            <span className="text-sm font-bold text-slate-700">
              Search inventory
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by fertilizer, supplier, unit, or stock"
              className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none transition focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100"
            />
          </label>
          <button
            type="button"
            onClick={() => exportInventoryAsExcel(filteredInventory)}
            disabled={!filteredInventory.length}
            className="mt-3 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-black text-white shadow-lg shadow-amber-100 transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Export inventory
          </button>
        </div>

        <section className="mt-6 space-y-4">
          {loading ? (
            <SkeletonList count={4} rows={2} />
          ) : filteredInventory.length ? filteredInventory.map((item) => {
            const lowStock = item.currentStock <= item.lowStockThreshold;
            const stockPercent =
              item.lowStockThreshold > 0
                ? Math.min(
                    100,
                    Math.round((item.currentStock / item.lowStockThreshold) * 100)
                  )
                : 100;
            return (
              <article
                key={item._id}
                className="rounded-lg border border-amber-100 bg-white p-5 shadow-sm transition hover:border-amber-200 hover:shadow-lg"
              >
                <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-black text-slate-950">
                        {item.fertilizerName}
                      </h2>
                      <span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-black text-amber-700 ring-1 ring-amber-100">
                        {item.unit}
                      </span>
                      {lowStock ? (
                        <span className="rounded-lg bg-red-50 px-2 py-1 text-xs font-black text-red-600 ring-1 ring-red-200">
                          Low stock
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs font-black uppercase text-slate-500">
                          Current stock
                        </p>
                        <p className="mt-1 text-xl font-black text-slate-950">
                          {item.currentStock} {item.unit}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs font-black uppercase text-slate-500">
                          Threshold
                        </p>
                        <p className="mt-1 text-xl font-black text-slate-950">
                          {item.lowStockThreshold} {item.unit}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs font-black uppercase text-slate-500">
                          Purchases
                        </p>
                        <p className="mt-1 text-xl font-black text-slate-950">
                          {item.purchaseHistory?.length || 0}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={
                          lowStock
                            ? "h-full bg-red-500"
                            : "h-full bg-amber-500"
                        }
                        style={{ width: `${stockPercent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-sm font-medium text-slate-500">
                      Supplier: {item.supplier || "Not set"}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 lg:flex-col">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((current) =>
                        current === item._id ? null : item._id
                      )
                    }
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {expandedId === item._id ? "Hide details" : "View details"}
                  </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item)}
                      disabled={deletingId === item._id}
                      className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {deletingId === item._id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
                {expandedId === item._id ? (
                  <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <form onSubmit={(event) => handlePurchase(event, item)} className="rounded-lg border border-amber-100 bg-amber-50/60 p-4">
                      <h3 className="text-sm font-black uppercase text-amber-700">
                        Add purchase
                      </h3>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <input name="quantity" type="number" min="0.0001" step="any" required placeholder="Qty" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <input name="cost" type="number" min="0" step="any" placeholder="Cost" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <input name="supplier" placeholder="Supplier" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <input name="purchasedAt" type="date" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                      </div>
                      <button className="mt-3 rounded-lg bg-amber-500 px-3 py-2 text-sm font-black text-white">
                        Add purchase
                      </button>
                    </form>
                    <form
                      onSubmit={(event) => handleUpdateItem(event, item)}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                    >
                      <h3 className="text-sm font-black uppercase text-slate-600">
                        Edit inventory item
                      </h3>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <input name="fertilizerName" defaultValue={item.fertilizerName} required className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <select name="unit" defaultValue={item.unit} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100">
                          {units.map((unit) => (
                            <option key={unit} value={unit}>{unit}</option>
                          ))}
                        </select>
                        <input name="currentStock" type="number" min="0" step="any" defaultValue={item.currentStock} required className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <input name="lowStockThreshold" type="number" min="0" step="any" defaultValue={item.lowStockThreshold} required className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <input name="openingCost" type="number" min="0" step="any" defaultValue={item.purchaseHistory?.[0]?.cost || ""} placeholder="Opening cost" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100" />
                        <input name="supplier" defaultValue={item.supplier} placeholder="Supplier" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-100 sm:col-span-2" />
                      </div>
                      <button
                        disabled={editingId === item._id}
                        className="mt-3 rounded-lg bg-slate-900 px-3 py-2 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {editingId === item._id ? "Saving..." : "Save changes"}
                      </button>
                    </form>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 lg:col-span-2">
                      <h3 className="text-sm font-black uppercase text-slate-600">
                        Purchase history
                      </h3>
                      {item.purchaseHistory?.length ? (
                        <div className="mt-3 space-y-2">
                          {item.purchaseHistory.map((purchase, index) => (
                            <div key={index} className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
                              {purchase.quantity} {purchase.unit} / Cost {purchase.cost || 0}
                              <span className="block text-xs font-medium text-slate-500">
                                {purchase.supplier || "No supplier"} / {purchase.purchasedAt ? new Date(purchase.purchasedAt).toLocaleDateString("en-IN") : "No date"}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm font-medium text-slate-500">
                          No purchases recorded.
                        </p>
                      )}
                    </div>
                  </div>
                ) : null}
                {item.purchaseHistory?.length ? (
                  <p className="mt-4 text-xs font-semibold text-slate-500">
                    Purchases: {item.purchaseHistory.length} / Last supplier: {item.purchaseHistory[item.purchaseHistory.length - 1]?.supplier || "Not set"}
                  </p>
                ) : null}
              </article>
            );
          }) : (
            <div className="rounded-lg border border-dashed border-amber-300 bg-white/80 p-8 text-center font-medium text-slate-500">
              {inventory.length ? "No inventory matches your search." : "No inventory items yet."}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default InventoryPage;
