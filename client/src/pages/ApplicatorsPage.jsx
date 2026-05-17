import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SkeletonList } from "../components/Skeleton";
import api from "../services/api";

const ApplicatorsPage = () => {
  const [applicators, setApplicators] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchApplicators = async () => {
    try {
      setLoading(true);
      const response = await api.get("/applicator/all");
      setApplicators(response.data.applicators || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load people");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplicators();
  }, []);

  const handleAdd = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      await api.post("/applicator/add", {
        name: form.name.value.trim(),
      });
      form.reset();
      toast.success("Person saved");
      fetchApplicators();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save person");
    }
  };

  const handleDelete = async (applicatorId) => {
    if (!window.confirm("Delete this saved person? Existing records stay unchanged.")) {
      return;
    }

    try {
      await api.delete("/applicator/delete", { data: { applicatorId } });
      setApplicators((current) =>
        current.filter((applicator) => applicator._id !== applicatorId)
      );
      toast.success("Person deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete person");
    }
  };

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#f0fdf4_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-emerald-50 px-3 py-1 text-xs font-black uppercase text-emerald-700 ring-1 ring-emerald-100">
            People
          </p>
          <h1 className="text-3xl font-black text-slate-950">
            Applied by management
          </h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Save the people who apply fertilizer so records stay consistent.
          </p>
        </div>

        <form
          onSubmit={handleAdd}
          className="rounded-lg border border-emerald-100 bg-white p-5 shadow-xl shadow-emerald-950/5"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              name="name"
              required
              placeholder="Person name"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
            />
            <button className="rounded-lg bg-emerald-600 px-4 py-3 font-black text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700">
              Save person
            </button>
          </div>
        </form>

        <section className="mt-6 grid gap-3 md:grid-cols-2">
          {loading ? (
            <SkeletonList count={4} rows={1} />
          ) : applicators.length ? (
            applicators.map((applicator) => (
              <article
                key={applicator._id}
                className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-black text-slate-950">
                      {applicator.name}
                    </h2>
                    <p className="mt-1 text-sm font-medium text-slate-500">
                      Saved applicator
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(applicator._id)}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-emerald-300 bg-white/80 p-8 text-center font-medium text-slate-500">
              No people saved yet.
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default ApplicatorsPage;
