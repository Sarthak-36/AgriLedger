import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import FarmEntryForm from "../components/FarmEntryForm";
import FarmRecordCard from "../components/FarmRecordCard";
import { SkeletonList } from "../components/Skeleton";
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

const escapeCell = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const exportRecordsAsExcel = (records) => {
  const rows = records.map((record) => ({
    Date: new Date(record.date || record.createdAt).toLocaleDateString("en-IN"),
    Farm: record.plotName,
    Water: record.waterQuantity,
    Fertilizers: (record.fertNames || [])
      .map(
        (name, index) =>
          `${name} ${record.fertQuantities?.[index] || 0} ${
            record.fertUnits?.[index] || "kg"
          }`
      )
      .join(", "),
    "Applied By": record.appliedBy || "",
    Notes: record.notes || "",
    "Added At": new Date(record.createdAt).toLocaleString("en-IN"),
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
  link.download = "agriledger-logs.xls";
  link.click();
  URL.revokeObjectURL(url);
};

const RecordsPage = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [farmFilter, setFarmFilter] = useState("all");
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
    }).catch(() => setFarms([]));
    api.get("/inventory/all").then((response) => {
      setInventory(response.data.inventory || []);
    }).catch(() => setInventory([]));
    api.get("/applicator/all").then((response) => {
      setApplicators(response.data.applicators || []);
    }).catch(() => setApplicators([]));
  }, []);

  const farmNames = useMemo(() => {
    return [...new Set(records.map((record) => record.plotName).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (farmFilter === "all") {
      return records;
    }

    return records.filter((record) => record.plotName === farmFilter);
  }, [farmFilter, records]);

  const groupedRecords = useMemo(
    () => groupRecordsByDate(filteredRecords),
    [filteredRecords]
  );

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

  const handleUpdateRecord = async (payload) => {
    try {
      setSavingEdit(true);
      await api.patch("/data/update", {
        ...payload,
        dataId: editingRecord._id,
      });
      toast.success("Record updated");
      setEditingRecord(null);
      await fetchRecords();
      const inventoryResponse = await api.get("/inventory/all");
      setInventory(inventoryResponse.data.inventory || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update record");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eff6ff_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-sky-50 px-3 py-1 text-xs font-black uppercase text-sky-700 ring-1 ring-sky-100">
            History
          </p>
          <h1 className="text-3xl font-black text-slate-950">Farm records</h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Review saved entries. Deleted records move to Bin for 30 days.
          </p>

          <label className="mt-5 block max-w-sm">
            <span className="text-sm font-bold text-slate-700">
              Filter by farm name
            </span>
            <select
              value={farmFilter}
              onChange={(event) => setFarmFilter(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-900 outline-none transition focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
            >
              <option value="all">All farms</option>
              {farmNames.map((farmName) => (
                <option key={farmName} value={farmName}>
                  {farmName}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => exportRecordsAsExcel(filteredRecords)}
            disabled={!filteredRecords.length}
            className="mt-4 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-black text-white shadow-lg shadow-sky-100 transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Export logs as Excel
          </button>
        </div>

        {loading ? (
          <SkeletonList count={4} rows={2} />
        ) : groupedRecords.length ? (
          <section className="space-y-6">
            {groupedRecords.map((group) => (
              <div key={group.dateKey} className="space-y-3">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-black text-slate-950">
                    {formatGroupDate(group.dateKey)}
                  </h2>
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                    {group.records.length} records
                  </span>
                </div>

                <div className="space-y-4">
                  {group.records.map((record) => (
                    <FarmRecordCard
                      key={record._id}
                      record={record}
                      onDelete={handleDeleteRecord}
                      deleting={deletingId === record._id}
                      horizontal
                      renderActions={(item) => (
                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setEditingRecord(item);
                            }}
                            className="rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm font-bold text-sky-700 transition hover:bg-sky-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDeleteRecord(item._id);
                            }}
                            disabled={deletingId === item._id}
                            className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {deletingId === item._id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      )}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        ) : (
          <div className="rounded-lg border border-dashed border-sky-300 bg-white/80 p-10 text-center font-medium text-slate-500 shadow-sm">
            No farm records found.
          </div>
        )}

        {editingRecord ? (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 px-4 py-8 backdrop-blur-sm">
            <div className="mx-auto max-w-5xl">
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="rounded-lg bg-white px-4 py-2 text-sm font-black text-slate-700 shadow-sm"
                >
                  Close
                </button>
              </div>
              <FarmEntryForm
                onSubmit={handleUpdateRecord}
                submitting={savingEdit}
                farms={farms}
                inventory={inventory}
                applicators={applicators}
                onAddApplicator={handleAddApplicator}
                initialRecord={editingRecord}
                submitLabel="Update record"
              />
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
};

export default RecordsPage;
