import { useEffect, useState } from "react";

const emptyFertilizer = { inventoryId: "", name: "", quantity: "", unit: "" };
const getToday = () => new Date().toISOString().slice(0, 10);
const compatibleUnits = {
  ltr: ["ltr", "ml"],
  ml: ["ml", "ltr"],
  kg: ["kg", "gm"],
  gm: ["gm", "kg"],
};

const FarmEntryForm = ({
  onSubmit,
  submitting = false,
  farms = [],
  inventory = [],
  applicators = [],
  onAddApplicator,
  initialRecord = null,
  submitLabel = "Save record",
}) => {
  const [farmId, setFarmId] = useState("");
  const [plotName, setPlotName] = useState("");
  const [recordDate, setRecordDate] = useState(getToday());
  const [waterQuantity, setWaterQuantity] = useState("");
  const [fertilizers, setFertilizers] = useState([{ ...emptyFertilizer }]);
  const [appliedBy, setAppliedBy] = useState("");
  const [notes, setNotes] = useState("");
  const [newApplicator, setNewApplicator] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!initialRecord) {
      return;
    }

    setFarmId(initialRecord.farm || "");
    setPlotName(initialRecord.plotName || "");
    setRecordDate(
      new Date(initialRecord.date || initialRecord.createdAt)
        .toISOString()
        .slice(0, 10)
    );
    setWaterQuantity(String(initialRecord.waterQuantity || ""));
    setAppliedBy(initialRecord.appliedBy || "");
    setNotes(initialRecord.notes || "");
    setFertilizers(
      (initialRecord.fertNames || []).map((name, index) => ({
        inventoryId: initialRecord.fertInventoryIds?.[index] || "",
        name,
        quantity: String(initialRecord.fertQuantities?.[index] || ""),
        unit: initialRecord.fertUnits?.[index] || "",
      }))
    );
  }, [initialRecord]);

  const updateFertilizer = (index, field, value) => {
    setFertilizers((current) =>
      current.map((fertilizer, itemIndex) =>
        itemIndex === index ? { ...fertilizer, [field]: value } : fertilizer
      )
    );
  };

  const selectInventoryItem = (index, inventoryId) => {
    const item = inventory.find((stockItem) => stockItem._id === inventoryId);

    setFertilizers((current) =>
      current.map((fertilizer, itemIndex) =>
        itemIndex === index
          ? {
              ...fertilizer,
              inventoryId,
              name: item?.fertilizerName || "",
              unit: item?.unit || "",
            }
          : fertilizer
      )
    );
  };

  const addFertilizer = () => {
    setFertilizers((current) => [...current, { ...emptyFertilizer }]);
  };

  const removeFertilizer = (index) => {
    setFertilizers((current) =>
      current.length === 1
        ? current
        : current.filter((_, itemIndex) => itemIndex !== index)
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const parsedWaterQuantity = Number(waterQuantity);

    if (!Number.isFinite(parsedWaterQuantity) || parsedWaterQuantity <= 0) {
      setError("Enter a valid water quantity.");
      return;
    }

    const selectedFertilizers = fertilizers
      .map((fertilizer) => ({
        name: fertilizer.name.trim(),
        inventoryId: fertilizer.inventoryId,
        quantity: Number(fertilizer.quantity),
        unit: fertilizer.unit,
      }))
      .filter((fertilizer) => fertilizer.name);

    if (!selectedFertilizers.length) {
      setError("Add at least one fertilizer with a valid quantity.");
      return;
    }

    const hasInvalidQuantity = selectedFertilizers.some(
      (fertilizer) =>
        !Number.isFinite(fertilizer.quantity) || fertilizer.quantity <= 0
    );

    if (hasInvalidQuantity) {
      setError("Fertilizer quantity must be a valid number.");
      return;
    }

    const cleanFertilizers = selectedFertilizers;

    await onSubmit({
      farmId,
      plotName: plotName.trim(),
      date: recordDate,
      waterQuantity: parsedWaterQuantity,
      fertNames: cleanFertilizers.map((fertilizer) => fertilizer.name),
      fertInventoryIds: cleanFertilizers.map(
        (fertilizer) => fertilizer.inventoryId
      ),
      fertQuantities: cleanFertilizers.map((fertilizer) => fertilizer.quantity),
      fertUnits: cleanFertilizers.map((fertilizer) => fertilizer.unit),
      appliedBy: appliedBy.trim(),
      notes: notes.trim(),
    });

    if (!initialRecord) {
      setFarmId("");
      setPlotName("");
      setRecordDate(getToday());
      setWaterQuantity("");
      setFertilizers([{ ...emptyFertilizer }]);
      setAppliedBy("");
      setNotes("");
      event.currentTarget.reset();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-emerald-100 bg-white p-5 shadow-xl shadow-emerald-950/5"
    >
      <div className="mb-5">
        <p className="mb-2 inline-flex rounded-lg bg-emerald-50 px-3 py-1 text-xs font-black uppercase text-emerald-700 ring-1 ring-emerald-100">
          New entry
        </p>
        <h2 className="text-xl font-black text-slate-950">
          {initialRecord ? "Edit farm record" : "Add farm record"}
        </h2>
        <p className="mt-1 text-sm font-medium text-slate-500">
          Track fertilizer and water usage for a plot.
        </p>
      </div>

      {error ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-bold text-red-700">
          {error}
        </div>
      ) : null}

      <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-black uppercase text-slate-600">
          Farm and date
        </h3>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Farm name</span>
            <select
              value={farmId}
              onChange={(event) => {
                const selectedFarm = farms.find((farm) => farm._id === event.target.value);
                setFarmId(event.target.value);
                setPlotName(selectedFarm?.name || "");
              }}
              required
              disabled={!farms.length}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">
                {farms.length ? "Select farm" : "Add a farm first"}
              </option>
              {farms.map((farm) => (
                <option key={farm._id} value={farm._id}>
                  {farm.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              Record date
            </span>
            <input
              type="date"
              value={recordDate}
              max={getToday()}
              onChange={(event) => setRecordDate(event.target.value)}
              required
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              Water quantity
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={waterQuantity}
              onChange={(event) => setWaterQuantity(event.target.value)}
              required
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
              placeholder="Liters"
            />
          </label>
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-amber-100 bg-amber-50/50 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-black uppercase text-amber-700">
            Fertilizer usage
          </h3>
          <button
            type="button"
            onClick={addFertilizer}
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-black text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100"
          >
            Add fertilizer
            </button>
        </div>

        <div className="mt-3 space-y-3">
        {fertilizers.map((fertilizer, index) => (
          <div key={index} className="grid gap-3 md:grid-cols-[1fr_130px_120px_auto]">
            <select
              value={fertilizer.inventoryId}
              onChange={(event) =>
                selectInventoryItem(index, event.target.value)
              }
              required
              disabled={!inventory.length}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">
                {inventory.length ? "Select fertilizer stock" : "Add inventory first"}
              </option>
              {inventory.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.fertilizerName} / {item.currentStock} {item.unit}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="0.0001"
              step="any"
              value={fertilizer.quantity}
              onChange={(event) =>
                updateFertilizer(index, "quantity", event.target.value)
              }
              required
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100"
              placeholder={fertilizer.unit || "Qty"}
            />
            <select
              value={fertilizer.unit}
              onChange={(event) =>
                updateFertilizer(index, "unit", event.target.value)
              }
              required
              disabled={!fertilizer.inventoryId}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-black text-slate-700 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Unit</option>
              {(compatibleUnits[
                inventory.find((item) => item._id === fertilizer.inventoryId)
                  ?.unit
              ] || []).map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => removeFertilizer(index)}
              disabled={fertilizers.length === 1}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        ))}
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-black uppercase text-slate-600">
          People and notes
        </h3>
        <div className="mt-3 grid gap-4 md:grid-cols-[minmax(220px,0.75fr)_minmax(0,1.5fr)]">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Applied by</span>
            <select
              value={appliedBy}
              onChange={(event) => setAppliedBy(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
            >
              <option value="">Not set</option>
              {appliedBy &&
              !applicators.some((applicator) => applicator.name === appliedBy) ? (
                <option value={appliedBy}>{appliedBy}</option>
              ) : null}
              {applicators.map((applicator) => (
                <option key={applicator._id} value={applicator.name}>
                  {applicator.name}
                </option>
              ))}
            </select>
            {onAddApplicator ? (
              <div className="mt-2 flex gap-2">
                <input
                  value={newApplicator}
                  onChange={(event) => setNewApplicator(event.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
                  placeholder="Add person"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const savedName = await onAddApplicator(newApplicator);
                    if (savedName) {
                      setAppliedBy(savedName);
                      setNewApplicator("");
                    }
                  }}
                  className="rounded-lg border border-emerald-200 px-3 py-2 text-sm font-black text-emerald-700 hover:bg-emerald-50"
                >
                  Add
                </button>
              </div>
            ) : null}
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows="3"
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-medium text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100"
              placeholder="Optional"
            />
          </label>
        </div>
      </section>

      <button
        type="submit"
        disabled={submitting || !farms.length || !inventory.length}
        className="mt-5 w-full rounded-lg bg-emerald-600 px-4 py-3 font-black text-white shadow-lg shadow-emerald-200 transition hover:-translate-y-0.5 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting
          ? "Saving..."
          : !farms.length
            ? "Add a farm first"
            : inventory.length
              ? submitLabel
              : "Add inventory first"}
      </button>
    </form>
  );
};

export default FarmEntryForm;
