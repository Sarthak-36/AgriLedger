import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SkeletonList } from "../components/Skeleton";
import api from "../services/api";

const FarmsPage = () => {
  const [farms, setFarms] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFarms = async () => {
    try {
      setLoading(true);
      const response = await api.get("/farm/all");
      setFarms(response.data.farms || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load farms");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFarms();
  }, []);

  const handleAddFarm = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      await api.post("/farm/add", {
        name: form.name.value.trim(),
        location: form.location.value.trim(),
        size: form.size.value,
        cropType: form.cropType.value.trim(),
      });
      form.reset();
      toast.success("Farm added");
      fetchFarms();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not add farm");
    }
  };

  const handleDelete = async (farmId) => {
    if (!window.confirm("Delete this farm? Existing logs will stay saved.")) {
      return;
    }

    try {
      await api.delete("/farm/delete", { data: { farmId } });
      setFarms((current) => current.filter((farm) => farm._id !== farmId));
      toast.success("Farm deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete farm");
    }
  };

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#ecfdf5_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-emerald-50 px-3 py-1 text-xs font-black uppercase text-emerald-700 ring-1 ring-emerald-100">
            Farms
          </p>
          <h1 className="text-3xl font-black text-slate-950">Multi-farm management</h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Create farms or fields with location, optional size, and crop type.
          </p>
        </div>

        <form onSubmit={handleAddFarm} className="rounded-lg border border-emerald-100 bg-white p-5 shadow-xl shadow-emerald-950/5">
          <div className="grid gap-4 md:grid-cols-2">
            <input name="name" required placeholder="Farm name" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
            <input name="location" required placeholder="Location" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
            <input name="size" type="number" min="0" placeholder="Size (optional)" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
            <input name="cropType" placeholder="Crop type (optional)" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100" />
          </div>
          <button className="mt-4 rounded-lg bg-emerald-600 px-4 py-3 font-black text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700">
            Add farm
          </button>
        </form>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          {loading ? (
            <SkeletonList count={4} rows={1} />
          ) : farms.length ? farms.map((farm) => (
            <article key={farm._id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-slate-950">{farm.name}</h2>
                  <p className="mt-1 text-sm font-medium text-slate-500">{farm.location}</p>
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    {farm.size ? `Size: ${farm.size}` : "Size not set"}
                    {farm.cropType ? ` · Crop: ${farm.cropType}` : ""}
                  </p>
                </div>
                <button onClick={() => handleDelete(farm._id)} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50">
                  Delete
                </button>
              </div>
            </article>
          )) : (
            <div className="rounded-lg border border-dashed border-emerald-300 bg-white/80 p-8 text-center font-medium text-slate-500">No farms added yet.</div>
          )}
        </section>
      </div>
    </main>
  );
};

export default FarmsPage;
