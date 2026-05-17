import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import api from "../services/api";

const RegisterPage = () => {
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const isPasswordValid = () => {
    const upperCaseRegex = /[A-Z]/;
    const lowerCaseRegex = /[a-z]/;
    const digitRegex = /[0-9]/;
    const specialCharRegex = /[^A-Za-z0-9]/;

    return (
      password.length >= 8 &&
      upperCaseRegex.test(password) &&
      lowerCaseRegex.test(password) &&
      digitRegex.test(password) &&
      specialCharRegex.test(password)
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isPasswordValid()) {
      return toast.error(
        "Password must contain uppercase, lowercase, number, special character and be at least 8 characters long"
      );
    }

    try {
      setLoading(true);

      const response = await api.post("/auth/register", {
        username: userName,
        email,
        password,
      });

      if (
        response.status === 200 ||
        response.status === 201
      ) {
        toast.success("User registered successfully");

        navigate("/login");
      }
    } catch (err) {
      console.log("Registration failed", err);

      toast.error(
        err.response?.data?.message ||
          "Registration failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,#dcfce7_0,#f8fafc_34%,#fffbeb_100%)] px-4 py-10">
      <div className="w-full max-w-md rounded-lg border border-white/80 bg-white/90 p-8 shadow-2xl shadow-emerald-950/10 backdrop-blur">
        
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-slate-950">
            Agri<span className="text-emerald-700">Ledger</span>
          </h1>

          <p className="mt-2 font-medium text-slate-500">
            Create your account
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Username
            </label>

            <input
              type="text"
              placeholder="Enter username"
              value={userName}
              onChange={(e) =>
                setUserName(e.target.value)
              }
              required
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Email
            </label>

            <input
              type="email"
              placeholder="Enter email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              required
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Password
            </label>

            <div className="relative">
              <input
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                placeholder="Enter password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                required
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 pr-16 font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100"
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword(!showPassword)
                }
                className="absolute right-3 top-3 text-sm font-black text-emerald-700 hover:text-emerald-800"
              >
                {showPassword
                  ? "Hide"
                  : "Show"}
              </button>
            </div>

            <p className="mt-2 text-xs font-medium text-slate-500">
              Password must contain uppercase,
              lowercase, number and special
              character.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-600 py-3 font-black text-white shadow-lg shadow-emerald-200 transition hover:-translate-y-0.5 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Registering..."
              : "Register"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm font-medium text-slate-600">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-black text-emerald-700 hover:underline"
          >
            Login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
