import { useEffect, useState } from "react";
import { toast } from "sonner";
import FarmRecordCard from "../components/FarmRecordCard";
import { SkeletonList } from "../components/Skeleton";
import api from "../services/api";

const BinPage = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  const fetchBinRecords = async () => {
    try {
      setLoading(true);
      const response = await api.get("/data/bin");
      setRecords(response.data.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load bin");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBinRecords();
  }, []);

  const handlePermanentDelete = async (dataId) => {
    const confirmed = window.confirm(
      "Permanently delete this record? This cannot be undone."
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(dataId);
      await api.delete("/data/delete-permanent", { data: { dataId } });
      setRecords((current) => current.filter((record) => record._id !== dataId));
      toast.success("Record permanently deleted");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not permanently delete record"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestore = async (dataId) => {
    try {
      setRestoringId(dataId);
      await api.patch("/data/restore", { dataId });
      setRecords((current) => current.filter((record) => record._id !== dataId));
      toast.success("Record restored");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not restore record");
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#fff7ed_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-red-50 px-3 py-1 text-xs font-black uppercase text-red-600 ring-1 ring-red-200">
            Bin
          </p>
          <h1 className="text-3xl font-black text-slate-950">
            Deleted records
          </h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Records here are automatically deleted after 30 days, or you can
            delete them permanently now.
          </p>
        </div>

        {loading ? (
          <SkeletonList count={3} rows={2} />
        ) : records.length ? (
          <section className="space-y-4">
            {records.map((record) => (
              <FarmRecordCard
                key={record._id}
                record={record}
                onDelete={handlePermanentDelete}
                deleting={deletingId === record._id}
                horizontal
                renderActions={(item) => (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handlePermanentDelete(item._id);
                      }}
                      disabled={deletingId === item._id}
                      className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {deletingId === item._id ? "Deleting..." : "Delete"}
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleRestore(item._id);
                      }}
                      disabled={restoringId === item._id}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-black text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {restoringId === item._id ? "Restoring..." : "Restore"}
                    </button>
                  </div>
                )}
              />
            ))}
          </section>
        ) : (
          <div className="rounded-lg border border-dashed border-red-200 bg-white/80 p-10 text-center font-medium text-slate-500 shadow-sm">
            Bin is empty.
          </div>
        )}
      </div>
    </main>
  );
};

export default BinPage;
