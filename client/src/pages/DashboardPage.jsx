import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import FarmEntryForm from "../components/FarmEntryForm";
import FarmRecordCard from "../components/FarmRecordCard";
import { SkeletonList } from "../components/Skeleton";
import StatCard from "../components/StatCard";
import api from "../services/api";

const getDateKey = (record) =>
  new Date(record.date || record.createdAt).toISOString().slice(0, 10);

const formatGroupDate = (dateKey) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(dateKey));

const groupRecordsByDate = (items) => {
  const sortedRecords = [...items].sort((a, b) => {
    const dateDifference =
      new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt);

    if (dateDifference !== 0) {
      return dateDifference;
    }

    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  return sortedRecords.reduce((groups, record) => {
    const dateKey = getDateKey(record);
    const existingGroup = groups.find((group) => group.dateKey === dateKey);

    if (existingGroup) {
      existingGroup.records.push(record);
    } else {
      groups.push({ dateKey, records: [record] });
    }

    return groups;
  }, []);
};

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

const areCompatibleUnits = (fromUnit, toUnit) =>
  unitFamilies[fromUnit] && unitFamilies[fromUnit] === unitFamilies[toUnit];

const convertQuantity = (quantity, fromUnit, toUnit) => {
  if (!areCompatibleUnits(fromUnit, toUnit)) {
    return null;
  }

  return (Number(quantity) * unitToBase[fromUnit]) / unitToBase[toUnit];
};

const DashboardPage = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [farms, setFarms] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [applicators, setApplicators] = useState([]);

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const response = await api.get("/data/all");
      setRecords(response.data.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
    api.get("/farm/all").then((response) => {
      setFarms(response.data.farms || []);
    }).catch(() => {
      setFarms([]);
    });
    api.get("/inventory/all").then((response) => {
      setInventory(response.data.inventory || []);
    }).catch(() => {
      setInventory([]);
    });
    api.get("/applicator/all").then((response) => {
      setApplicators(response.data.applicators || []);
    }).catch(() => {
      setApplicators([]);
    });
  }, []);

  const summary = useMemo(() => {
    const plots = new Set(records.map((record) => record.plotName));
    const fertilizers = records.reduce(
      (total, record) => total + (record.fertNames?.length || 0),
      0
    );

    return { plots: plots.size, fertilizers };
  }, [records]);

  const handleAddRecord = async (payload) => {
    if (!payload.farmId) {
      toast.error("Select a farm before saving a record");
      return;
    }

    if (!payload.fertNames.length) {
      toast.error("Add at least one fertilizer");
      return;
    }

    const hasUnavailableStock = payload.fertNames.some((name, index) => {
      const unit = payload.fertUnits[index];
      const quantity = payload.fertQuantities[index];
      const inventoryId = payload.fertInventoryIds?.[index];
      const stockItem = inventory.find(
        (item) =>
          item._id === inventoryId ||
          (item.fertilizerName === name && areCompatibleUnits(unit, item.unit))
      );
      const stockQuantity = stockItem
        ? convertQuantity(quantity, unit, stockItem.unit)
        : null;

      return (
        !stockItem ||
        stockQuantity === null ||
        Number(stockItem.currentStock) < stockQuantity
      );
    });

    if (hasUnavailableStock) {
      toast.error("Selected fertilizer stock is not available");
      return;
    }

    try {
      setSubmitting(true);
      await api.post("/data/add", payload);
      toast.success("Farm record saved");
      await fetchRecords();
      const inventoryResponse = await api.get("/inventory/all");
      setInventory(inventoryResponse.data.inventory || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save record");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddApplicator = async (name) => {
    const cleanName = name.trim();

    if (!cleanName) {
      toast.error("Enter a name");
      return "";
    }

    try {
      const response = await api.post("/applicator/add", { name: cleanName });
      setApplicators((current) => {
        const exists = current.some(
          (applicator) =>
            applicator.name.toLowerCase() ===
            response.data.applicator.name.toLowerCase()
        );

        return exists
          ? current
          : [...current, response.data.applicator].sort((a, b) =>
              a.name.localeCompare(b.name)
            );
      });
      toast.success("Applicator saved");
      return response.data.applicator.name;
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save applicator");
      return "";
    }
  };

  const handleDeleteRecord = async (dataId) => {
    const confirmed = window.confirm(
      "Move this record to Bin? It will be permanently deleted after 30 days."
    );

    if (!confirmed) {
      return;
    }

    const returnInventory = window.confirm(
      "Return the fertilizers used in this record back to inventory?"
    );

    try {
      setDeletingId(dataId);
      await api.delete("/data/delete", { data: { dataId, returnInventory } });
      setRecords((current) => current.filter((record) => record._id !== dataId));
      toast.success(
        returnInventory
          ? "Record moved to Bin and inventory restored"
          : "Record moved to Bin"
      );
      if (returnInventory) {
        const inventoryResponse = await api.get("/inventory/all");
        setInventory(inventoryResponse.data.inventory || []);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete record");
    } finally {
      setDeletingId(null);
    }
  };

  const recentRecords = useMemo(() => {
    return [...records]
      .sort((a, b) => {
        const dateDifference =
          new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt);

        if (dateDifference !== 0) {
          return dateDifference;
        }

        return new Date(b.createdAt) - new Date(a.createdAt);
      })
      .slice(0, 15);
  }, [records]);
  const groupedRecentRecords = useMemo(
    () => groupRecordsByDate(recentRecords),
    [recentRecords]
  );

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#ecfdf5_46%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-amber-50 px-3 py-1 text-xs font-black uppercase text-amber-700 ring-1 ring-amber-100">
            Farm overview
          </p>
          <h1 className="text-3xl font-black text-slate-950">Dashboard</h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Monitor water and fertilizer activity across your plots.
          </p>
        </div>

        <section className="grid gap-4 md:grid-cols-2">
          <StatCard
            label="Plots tracked"
            value={summary.plots}
            helper="Unique plot names"
            tone="emerald"
          />
          <StatCard
            label="Fertilizer entries"
            value={summary.fertilizers}
            helper="Total logged items"
            tone="amber"
          />
        </section>

        <section className="mt-6 space-y-6">
          <FarmEntryForm
            onSubmit={handleAddRecord}
            submitting={submitting}
            farms={farms}
            inventory={inventory}
            applicators={applicators}
            onAddApplicator={handleAddApplicator}
          />

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-xl font-black text-slate-950">
                Recent records
              </h2>
            </div>

            {loading ? (
              <SkeletonList count={3} rows={2} />
            ) : groupedRecentRecords.length ? (
              <div className="space-y-5">
                {groupedRecentRecords.map((group) => (
                  <div key={group.dateKey} className="space-y-3">
                    <div className="flex items-center gap-3">
                      <h3 className="text-base font-black text-slate-950">
                        {formatGroupDate(group.dateKey)}
                      </h3>
                      <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                        {group.records.length} records
                      </span>
                    </div>

                    <div className="space-y-3">
                      {group.records.map((record) => (
                        <FarmRecordCard
                          key={record._id}
                          record={record}
                          onDelete={handleDeleteRecord}
                          deleting={deletingId === record._id}
                          compact
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-emerald-300 bg-white/80 p-8 text-center font-medium text-slate-500 shadow-sm">
                No farm records yet.
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};

export default DashboardPage;
