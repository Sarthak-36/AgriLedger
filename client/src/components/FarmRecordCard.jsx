import { useState } from "react";

const formatDate = (value) => {
  if (!value) {
    return "No date";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

const FarmRecordCard = ({
  record,
  onDelete,
  deleting = false,
  horizontal = false,
  deleteLabel = "Delete",
  deletingLabel = "Deleting...",
  flush = false,
  renderActions,
  compact = false,
}) => {
  const [expanded, setExpanded] = useState(false);

  const formatFertilizer = (name, index) =>
    `${name} (${record.fertQuantities?.[index] || 0} ${
      record.fertUnits?.[index] || "kg"
    })`;
  const fertilizerCount = record.fertNames?.length || 0;

  const handleToggle = () => {
    setExpanded((current) => !current);
  };

  return (
    <article
      className={
        flush
          ? "p-5"
          : compact
            ? "group rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg"
          : "group rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg"
      }
    >
      <div
        role="button"
        tabIndex={0}
        onClick={handleToggle}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleToggle();
          }
        }}
        className={
          horizontal
            ? "grid cursor-pointer gap-4 lg:grid-cols-[1.2fr_1fr_1.4fr_auto] lg:items-center"
            : "flex cursor-pointer flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
        }
      >
        <div className="flex items-start gap-3">
          <div
            className={
              compact
                ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-sm font-black text-emerald-700 ring-1 ring-emerald-100"
                : "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 font-black text-emerald-700 ring-1 ring-emerald-100"
            }
          >
            {record.plotName?.slice(0, 2).toUpperCase() || "PL"}
          </div>
          <div>
            <h3
              className={
                compact
                  ? "text-base font-black text-slate-950"
                  : "text-lg font-black text-slate-950"
              }
            >
              {record.plotName}
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-500">
              {formatDate(record.date || record.createdAt)}
            </p>
            {record.appliedBy ? (
              <p className="mt-2 inline-flex rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">
                Applied by {record.appliedBy}
              </p>
            ) : null}
          </div>
        </div>

        {horizontal ? (
          <>
            <div className="rounded-lg bg-sky-50 px-3 py-2 ring-1 ring-sky-100">
              <p className="text-xs font-black uppercase text-sky-700">
                Water
              </p>
              <p className="mt-1 text-lg font-black text-slate-950">
                {record.waterQuantity} L
              </p>
            </div>

            <div className="rounded-lg bg-amber-50 px-3 py-2 ring-1 ring-amber-100">
              <p className="text-xs font-black uppercase text-amber-700">
                Fertilizers
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(record.fertNames || []).slice(0, 3).map((name, index) => (
                  <span
                    key={`${name}-${index}`}
                    className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-100"
                  >
                    {formatFertilizer(name, index)}
                  </span>
                ))}
                {fertilizerCount > 3 ? (
                  <span className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-black text-amber-800">
                    +{fertilizerCount - 3}
                  </span>
                ) : null}
              </div>
            </div>
          </>
        ) : null}

        {renderActions ? (
          renderActions(record)
        ) : (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(record._id);
            }}
            disabled={deleting}
            className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? deletingLabel : deleteLabel}
          </button>
        )}
      </div>

      {!horizontal ? (
        <div className={compact ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-4 grid gap-3 sm:grid-cols-2"}>
          <div className="rounded-lg bg-sky-50 p-3 ring-1 ring-sky-100">
            <p className="text-xs font-black uppercase text-sky-700">Water</p>
            <p className={compact ? "mt-1 text-base font-black text-slate-950" : "mt-1 text-lg font-black text-slate-950"}>
              {record.waterQuantity} L
            </p>
          </div>

          <div className="rounded-lg bg-amber-50 p-3 ring-1 ring-amber-100">
            <p className="text-xs font-black uppercase text-amber-700">
              Fertilizers
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(record.fertNames || []).slice(0, 4).map((name, index) => (
                <span
                  key={`${name}-${index}`}
                  className="rounded-lg bg-white px-2 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-100"
                >
                  {formatFertilizer(name, index)}
                </span>
              ))}
              {fertilizerCount > 4 ? (
                <span className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-black text-amber-800">
                  +{fertilizerCount - 4}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      {expanded ? (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase text-slate-500">
                Record detail
              </p>
              <h4 className="mt-1 text-base font-black text-slate-950">
                {record.plotName}
              </h4>
            </div>
            <span className="rounded-lg bg-white px-2 py-1 text-xs font-black text-slate-600 ring-1 ring-slate-200">
              {record.isDeleted ? "In bin" : "Active"}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <DetailItem label="Farm" value={record.plotName || "Not set"} />
            <DetailItem
              label="Record date"
              value={formatDate(record.date || record.createdAt)}
            />
            <DetailItem
              label="Added at"
              value={new Intl.DateTimeFormat("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              }).format(new Date(record.createdAt))}
            />
            <DetailItem label="Water" value={`${record.waterQuantity} L`} />
            <DetailItem
              label="Applied by"
              value={record.appliedBy || "Not set"}
            />
            <DetailItem
              label="Status"
              value={record.isDeleted ? "In bin" : "Active"}
            />
          </div>

          <div className="mt-4">
            <p className="text-xs font-black uppercase text-slate-500">
              Fertilizers
            </p>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              {(record.fertNames || []).map((name, index) => (
                <div
                  key={`${name}-${index}`}
                  className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200"
                >
                  {formatFertilizer(name, index)}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-black uppercase text-slate-500">Notes</p>
            <p className="mt-2 rounded-lg bg-white p-3 text-sm font-medium text-slate-600 ring-1 ring-slate-200">
              {record.notes || "No notes added."}
            </p>
          </div>
        </div>
      ) : null}
    </article>
  );
};

const DetailItem = ({ label, value }) => (
  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
    <p className="text-xs font-black uppercase text-slate-500">{label}</p>
    <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
  </div>
);

export default FarmRecordCard;
