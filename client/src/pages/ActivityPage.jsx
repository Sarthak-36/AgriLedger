import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SkeletonList } from "../components/Skeleton";
import api from "../services/api";

const ActivityPage = () => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchActivities = async () => {
      try {
        setLoading(true);
        const response = await api.get("/activity/all");
        setActivities(response.data.activities || []);
      } catch (error) {
        toast.error(error.response?.data?.message || "Could not load activity");
      } finally {
        setLoading(false);
      }
    };

    fetchActivities();
  }, []);

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#f1f5f9_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-700 ring-1 ring-slate-200">
            Activity
          </p>
          <h1 className="text-3xl font-black text-slate-950">
            Activity history
          </h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Recent farm, record, inventory, and applicator changes.
          </p>
        </div>

        {loading ? (
          <SkeletonList count={5} rows={1} />
        ) : activities.length ? (
          <section className="space-y-3">
            {activities.map((activity) => (
              <article
                key={activity._id}
                className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="font-black text-slate-950">
                      {activity.entityName || activity.entityType}
                    </h2>
                    <p className="mt-1 text-sm font-semibold text-slate-600">
                      {activity.action} {activity.entityType}
                    </p>
                    {activity.details ? (
                      <p className="mt-1 text-sm font-medium text-slate-500">
                        {activity.details}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-sm font-medium text-slate-500">
                    {new Date(activity.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
              </article>
            ))}
          </section>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white/80 p-10 text-center font-medium text-slate-500 shadow-sm">
            No activity yet.
          </div>
        )}
      </div>
    </main>
  );
};

export default ActivityPage;
