import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SkeletonList } from "../components/Skeleton";
import api from "../services/api";

const ProfilePage = () => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const response = await api.get("/user/profile");
        setProfile(response.data.user);
      } catch (error) {
        toast.error(error.response?.data?.message || "Could not load profile");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    try {
      setSavingProfile(true);
      const response = await api.patch("/user/profile", {
        username: form.username.value.trim(),
        email: form.email.value.trim(),
      });
      setProfile(response.data.user);
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;

    if (form.newPassword.value !== form.confirmPassword.value) {
      toast.error("New passwords do not match");
      return;
    }

    try {
      setSavingPassword(true);
      await api.patch("/user/password", {
        currentPassword: form.currentPassword.value,
        newPassword: form.newPassword.value,
      });
      form.reset();
      toast.success("Password updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update password");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#ecfdf5_52%,#f8fafc_100%)] md:pl-64">
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 rounded-lg border border-white/80 bg-white/75 p-6 shadow-sm backdrop-blur">
          <p className="mb-2 inline-flex rounded-lg bg-emerald-50 px-3 py-1 text-xs font-black uppercase text-emerald-700 ring-1 ring-emerald-100">
            Profile
          </p>
          <h1 className="text-3xl font-black text-slate-950">
            Profile settings
          </h1>
          <p className="mt-2 max-w-2xl font-medium text-slate-500">
            Update your account details and password.
          </p>
        </div>

        {loading ? (
          <SkeletonList count={2} rows={3} />
        ) : (
          <section className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={handleProfileSubmit}
              className="rounded-lg border border-emerald-100 bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-black text-slate-950">
                Account details
              </h2>
              <div className="mt-4 space-y-4">
                <label className="block">
                  <span className="text-sm font-bold text-slate-700">
                    Username
                  </span>
                  <input
                    name="username"
                    defaultValue={profile?.username || ""}
                    required
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-bold text-slate-700">
                    Email
                  </span>
                  <input
                    name="email"
                    type="email"
                    defaultValue={profile?.email || ""}
                    required
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  />
                </label>
              </div>
              <button
                disabled={savingProfile}
                className="mt-5 rounded-lg bg-emerald-600 px-4 py-3 font-black text-white shadow-lg shadow-emerald-100 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save profile"}
              </button>
            </form>

            <form
              onSubmit={handlePasswordSubmit}
              className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-lg font-black text-slate-950">
                Change password
              </h2>
              <div className="mt-4 space-y-4">
                <input
                  name="currentPassword"
                  type="password"
                  required
                  placeholder="Current password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                <input
                  name="newPassword"
                  type="password"
                  minLength="6"
                  required
                  placeholder="New password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
                <input
                  name="confirmPassword"
                  type="password"
                  minLength="6"
                  required
                  placeholder="Confirm new password"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
                />
              </div>
              <button
                disabled={savingPassword}
                className="mt-5 rounded-lg bg-slate-900 px-4 py-3 font-black text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingPassword ? "Updating..." : "Update password"}
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
};

export default ProfilePage;
