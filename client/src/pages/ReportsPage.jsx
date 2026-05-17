import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { SkeletonList } from "../components/Skeleton";
import StatCard from "../components/StatCard";
import api from "../services/api";

const monthLabel = (value) =>
  new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "numeric",
  }).format(new Date(value));

const getToday = () => new Date().toISOString().slice(0, 10);
const getCurrentMonth = () => getToday().slice(0, 7);
const getCurrentYear = () => String(new Date().getFullYear());
const escapeCell = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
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
const displayUnitByFamily = {
  volume: "ltr",
  weight: "kg",
};
const displayDivisorByFamily = {
  volume: 1000,
  weight: 1000,
};

const formatAmount = (value) =>
  new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
  }).format(value);

const formatBaseUsage = (baseQuantity, family) =>
  `${formatAmount(
    baseQuantity / (displayDivisorByFamily[family] || 1)
  )} ${displayUnitByFamily[family] || ""}`;

const addUsage = (usage, family, baseQuantity) => {
  if (!family || !Number.isFinite(baseQuantity)) {
    return;
  }

  usage[family] = (usage[family] || 0) + baseQuantity;
};

const formatUsageGroups = (usage) => {
  const parts = ["volume", "weight"]
    .filter((family) => usage[family] > 0)
    .map((family) => formatBaseUsage(usage[family], family));

  return parts.length ? parts.join(" / ") : "0";
};

const exportRowsAsExcel = (rows, filename) => {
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
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const isInRange = (date, start, end) => {
  const value = new Date(date);

  if (start && value < new Date(start)) {
    return false;
  }

  if (end) {
    const endDate = new Date(end);
    endDate.setHours(23, 59, 59, 999);

    if (value > endDate) {
      return false;
    }
  }

  return true;
};

const ReportsPage = () => {
  const [records, setRecords] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [costScope, setCostScope] = useState("month");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [selectedYear, setSelectedYear] = useState(getCurrentYear());
  const [rangeStart, setRangeStart] = useState(getToday());
  const [rangeEnd, setRangeEnd] = useState(getToday());
  const [selectedFarm, setSelectedFarm] = useState("all");

  useEffect(() => {
    const fetchReportsData = async () => {
      try {
        setLoading(true);
        const [recordsResponse, inventoryResponse] = await Promise.all([
          api.get("/data/all"),
          api.get("/inventory/all"),
        ]);
        setRecords(recordsResponse.data.data || []);
        setInventory(inventoryResponse.data.inventory || []);
      } catch (error) {
        toast.error(error.response?.data?.message || "Could not load reports");
      } finally {
        setLoading(false);
      }
    };

    fetchReportsData();
  }, []);

  const filteredRecords = useMemo(() => {
    if (costScope === "month") {
      return records.filter((record) => {
        const date = new Date(record.date || record.createdAt);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        return monthKey === selectedMonth;
      });
    }

    if (costScope === "year") {
      return records.filter((record) => {
        const date = new Date(record.date || record.createdAt);
        return String(date.getFullYear()) === selectedYear;
      });
    }

    return records.filter((record) =>
      isInRange(record.date || record.createdAt, rangeStart, rangeEnd)
    );
  }, [costScope, rangeEnd, rangeStart, records, selectedMonth, selectedYear]);

  const reports = useMemo(() => {
    const monthlyUsage = {};
    const costPerFarm = {};
    const fertilizerUsage = {};
    const unitCosts = {};
    const unitCostTotals = {};

    inventory.forEach((item) => {
      const family = unitFamilies[item.unit];
      const costKey = `${item.fertilizerName}|${family}`;
      const totalPurchased = (item.purchaseHistory || []).reduce((total, purchase) => {
        const purchaseUnit = purchase.unit || item.unit;
        return total + Number(purchase.quantity || 0) * (unitToBase[purchaseUnit] || 1);
      }, 0);
      const totalCost = (item.purchaseHistory || []).reduce(
        (total, purchase) => total + Number(purchase.cost || 0),
        0
      );

      unitCostTotals[costKey] = unitCostTotals[costKey] || {
        quantity: 0,
        cost: 0,
      };
      unitCostTotals[costKey].quantity += totalPurchased;
      unitCostTotals[costKey].cost += totalCost;
    });

    Object.entries(unitCostTotals).forEach(([key, value]) => {
      unitCosts[key] = value.quantity > 0 ? value.cost / value.quantity : 0;
    });

    filteredRecords.forEach((record) => {
      const date = new Date(record.date || record.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
      const farmName = record.plotName || "Unknown farm";
      monthlyUsage[monthKey] = monthlyUsage[monthKey] || {};

      (record.fertNames || []).forEach((name, index) => {
        const quantity = Number(record.fertQuantities?.[index] || 0);
        const unit = record.fertUnits?.[index] || "kg";
        const family = unitFamilies[unit];
        const baseQuantity = quantity * (unitToBase[unit] || 1);
        const usageKey = `${name}|${family}`;

        addUsage(monthlyUsage[monthKey], family, baseQuantity);
        fertilizerUsage[usageKey] = fertilizerUsage[usageKey] || {
          name,
          family,
          quantity: 0,
        };
        fertilizerUsage[usageKey].quantity += baseQuantity;
        costPerFarm[farmName] =
          (costPerFarm[farmName] || 0) +
          baseQuantity * (unitCosts[`${name}|${family}`] || 0);
      });
    });

    return {
      monthlyUsage: Object.entries(monthlyUsage).sort(([a], [b]) => new Date(b) - new Date(a)),
      costPerFarm: Object.entries(costPerFarm).sort(([, a], [, b]) => b - a),
      mostUsedFertilizers: Object.values(fertilizerUsage)
        .sort((a, b) => b.quantity - a.quantity)
        .map((item) => [
          `${item.name} (${displayUnitByFamily[item.family]})`,
          formatBaseUsage(item.quantity, item.family),
        ]),
    };
  }, [filteredRecords, inventory]);

  const farmNames = useMemo(
    () => [...new Set(records.map((record) => record.plotName).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b)),
    [records]
  );

  const farmReport = useMemo(() => {
    const scopedRecords =
      selectedFarm === "all"
        ? filteredRecords
        : filteredRecords.filter((record) => record.plotName === selectedFarm);
    const usage = {};
    let cost = 0;
    const unitCosts = {};
    const unitCostTotals = {};

    inventory.forEach((item) => {
      const family = unitFamilies[item.unit];
      const costKey = `${item.fertilizerName}|${family}`;
      const totalPurchased = (item.purchaseHistory || []).reduce((total, purchase) => {
        const purchaseUnit = purchase.unit || item.unit;
        return total + Number(purchase.quantity || 0) * (unitToBase[purchaseUnit] || 1);
      }, 0);
      const totalCost = (item.purchaseHistory || []).reduce(
        (total, purchase) => total + Number(purchase.cost || 0),
        0
      );

      unitCostTotals[costKey] = unitCostTotals[costKey] || {
        quantity: 0,
        cost: 0,
      };
      unitCostTotals[costKey].quantity += totalPurchased;
      unitCostTotals[costKey].cost += totalCost;
    });

    Object.entries(unitCostTotals).forEach(([key, value]) => {
      unitCosts[key] = value.quantity > 0 ? value.cost / value.quantity : 0;
    });

    scopedRecords.forEach((record) => {
      (record.fertNames || []).forEach((name, index) => {
        const quantity = Number(record.fertQuantities?.[index] || 0);
        const unit = record.fertUnits?.[index] || "kg";
        const family = unitFamilies[unit];
        const baseQuantity = quantity * (unitToBase[unit] || 1);

        addUsage(usage, family, baseQuantity);
        cost += baseQuantity * (unitCosts[`${name}|${family}`] || 0);
      });
    });

    return {
      records: scopedRecords,
      usage: formatUsageGroups(usage),
      cost,
    };
  }, [filteredRecords, inventory, selectedFarm]);

  const handleExportReports = () => {
    const rows = [
      ...reports.costPerFarm.map(([farm, value]) => ({
        Section: "Cost per farm",
        Label: farm,
        Value: value.toFixed(2),
      })),
      ...reports.monthlyUsage.map(([month, value]) => ({
        Section: "Monthly fertilizer usage",
        Label: monthLabel(month),
        Value: formatUsageGroups(value),
      })),
      ...reports.mostUsedFertilizers.map(([name, value]) => ({
        Section: "Most used fertilizers",
        Label: name,
        Value: value,
      })),
    ];

    exportRowsAsExcel(rows, "agriledger-reports.xls");
  };

  const costScopeLabel =
    costScope === "month"
      ? monthLabel(`${selectedMonth}-01`)
      : costScope === "year"
        ? selectedYear
        : `${rangeStart || "Start"} to ${rangeEnd || "End"}`;

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eef2ff_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-sky-50 px-3 py-1 text-xs font-black uppercase text-sky-700 ring-1 ring-sky-100">
            Analytics
          </p>
          <h1 className="text-3xl font-black text-slate-950">Reports</h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Fertilizer usage, costs, and most-used inputs.
          </p>
        </div>

        <section className="mb-6 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-[160px_1fr] md:items-end">
            <label className="block">
              <span className="text-sm font-bold text-slate-700">
                Cost period
              </span>
              <select
                value={costScope}
                onChange={(event) => setCostScope(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-100"
              >
                <option value="month">Month</option>
                <option value="year">Year</option>
                <option value="range">Range</option>
              </select>
            </label>

            {costScope === "month" ? (
              <label className="block">
                <span className="text-sm font-bold text-slate-700">
                  Select month
                </span>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-100"
                />
              </label>
            ) : null}

            {costScope === "year" ? (
              <label className="block">
                <span className="text-sm font-bold text-slate-700">
                  Select year
                </span>
                <input
                  type="number"
                  min="2000"
                  max="2100"
                  value={selectedYear}
                  onChange={(event) => setSelectedYear(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-100"
                />
              </label>
            ) : null}

            {costScope === "range" ? (
              <div className="grid gap-3 md:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-bold text-slate-700">
                    Start date
                  </span>
                  <input
                    type="date"
                    value={rangeStart}
                    onChange={(event) => setRangeStart(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-bold text-slate-700">
                    End date
                  </span>
                  <input
                    type="date"
                    value={rangeEnd}
                    onChange={(event) => setRangeEnd(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  />
                </label>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleExportReports}
            disabled={
              !reports.costPerFarm.length &&
              !reports.monthlyUsage.length &&
              !reports.mostUsedFertilizers.length
            }
            className="mt-4 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-black text-white shadow-lg shadow-sky-100 transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Export reports
          </button>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <StatCard label="Logged records" value={filteredRecords.length} tone="sky" />
          <StatCard
            label={`Total cost (${costScopeLabel})`}
            value={reports.costPerFarm.reduce((total, [, value]) => total + value, 0).toFixed(2)}
            tone="amber"
          />
          <StatCard
            label="Fertilizer types"
            value={reports.mostUsedFertilizers.length}
            tone="emerald"
          />
        </section>

        {loading ? (
          <div className="mt-6">
            <SkeletonList count={4} rows={2} />
          </div>
        ) : (
          <section className="mt-6 grid gap-4 lg:grid-cols-2">
            <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-lg font-black text-slate-950">
                    Farm-wise report
                  </h2>
                  <p className="mt-1 text-sm font-medium text-slate-500">
                    Cost and fertilizer usage for the selected period.
                  </p>
                </div>
                <label className="block md:w-72">
                  <span className="text-sm font-bold text-slate-700">
                    Farm
                  </span>
                  <select
                    value={selectedFarm}
                    onChange={(event) => setSelectedFarm(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none focus:border-sky-500 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  >
                    <option value="all">All farms</option>
                    {farmNames.map((farmName) => (
                      <option key={farmName} value={farmName}>
                        {farmName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase text-slate-500">
                    Records
                  </p>
                  <p className="mt-1 text-2xl font-black text-slate-950">
                    {farmReport.records.length}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase text-slate-500">
                    Fertilizer usage
                  </p>
                  <p className="mt-1 text-2xl font-black text-slate-950">
                    {farmReport.usage}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-50 p-4">
                  <p className="text-xs font-black uppercase text-slate-500">
                    Cost
                  </p>
                  <p className="mt-1 text-2xl font-black text-slate-950">
                    {farmReport.cost.toFixed(2)}
                  </p>
                </div>
              </div>
            </article>
            <ReportList
              title="Monthly fertilizer usage"
              rows={reports.monthlyUsage.map(([month, value]) => [
                monthLabel(month),
                formatUsageGroups(value),
              ])}
              empty="No fertilizer usage yet."
            />
            <ReportList
              title="Cost per farm"
              rows={reports.costPerFarm.map(([farm, value]) => [farm, value.toFixed(2)])}
              empty="Add inventory purchases to calculate cost."
            />
            <ReportList
              title="Most used fertilizers"
              rows={reports.mostUsedFertilizers}
              empty="No fertilizers logged yet."
            />
          </section>
        )}
      </div>
    </main>
  );
};

const ReportList = ({ title, rows, empty }) => (
  <article className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="text-lg font-black text-slate-950">{title}</h2>
    {rows.length ? (
      <div className="mt-4 space-y-3">
        {rows.slice(0, 8).map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2">
            <span className="font-semibold text-slate-700">{label}</span>
            <span className="font-black text-slate-950">{value}</span>
          </div>
        ))}
      </div>
    ) : (
      <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center font-medium text-slate-500">
        {empty}
      </p>
    )}
  </article>
);

export default ReportsPage;
