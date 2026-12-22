"use client";

import Image from "next/image";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import { API_URL } from "@/lib/api";

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function AuthForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState<string | null>(() => searchParams.get("error"));
  const [comingSoonItem, setComingSoonItem] = useState<"Terms of Service" | "Privacy Policy" | null>(null);

  // Form inputs
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [contact, setContact] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    let active = true;

    const redirectAuthenticatedUser = async () => {
      try {
        const res = await axios.get(`${API_URL}/api/auth/me`, { withCredentials: true });
        if (active && res.data.success) {
          router.replace("/dashboard");
        }
      } catch (err) {
        if (!axios.isAxiosError(err) || err.response?.status !== 401) {
          console.error("Session check failed", err);
        }
      }
    };

    redirectAuthenticatedUser();
    return () => {
      active = false;
    };
  }, [router]);

  const handleGoogleLogin = () => {
    window.location.href = `${API_URL}/api/auth/google`;
  };

  const handleLocalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (isSignUp) {
      // Registration Validation
      if (!name.trim()) {
        setError("Please enter your full name");
        setLoading(false);
        return;
      }
      if (password.length < 6) {
        setError("Password must be at least 6 characters long");
        setLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match");
        setLoading(false);
        return;
      }

      try {
        const res = await axios.post(`${API_URL}/api/auth/register`, {
          name,
          email,
          password,
          contact
        }, { withCredentials: true });

        if (res.data.success) {
          if (res.data.token) {
            localStorage.setItem("token", res.data.token);
          }
          if (res.data.user) {
            localStorage.setItem("user", JSON.stringify(res.data.user));
          }
          router.push("/dashboard");
        }
      } catch (err) {
        setError(getApiErrorMessage(err, "An error occurred during registration"));
      } finally {
        setLoading(false);
      }
    } else {
      // Login
      try {
        const res = await axios.post(`${API_URL}/api/auth/login`, { email, password }, { withCredentials: true });
        if (res.data.success) {
          if (res.data.token) {
            localStorage.setItem("token", res.data.token);
          }
          if (res.data.user) {
            localStorage.setItem("user", JSON.stringify(res.data.user));
          }
          router.push("/dashboard");
        }
      } catch (err) {
        setError(getApiErrorMessage(err, "An error occurred during login"));
      } finally {
        setLoading(false);
      }
    }
  };

  const toggleAuthMode = () => {
    setIsSignUp(prev => !prev);
    setError(null);
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  return (
    <div className="w-full max-w-md bg-white shadow-2xl rounded-3xl p-8 md:p-10 space-y-6 border border-zinc-100 transition-all duration-300 hover:shadow-zinc-200">
      <div className="flex flex-col items-center text-center space-y-2">
        <Image
          src="/spruceLogo.png"
          alt="Spruce Logo"
          width={180}
          height={79}
          className="mb-2 h-auto w-auto"
          priority
        />
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
          {isSignUp ? "Create Account" : "Welcome Back"}
        </h1>
        <p className="text-zinc-500 text-sm">
          {isSignUp ? "Sign up to get started with your assessments" : "Please sign in with your account"}
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 p-4 rounded-xl text-red-600 text-sm font-medium animate-shake">
          {error}
        </div>
      )}

      <form onSubmit={handleLocalSubmit} className="space-y-4">
        {isSignUp && (
          <div>
            <label htmlFor="full-name" className="block text-sm font-medium text-zinc-700 mb-1">Full Name</label>
            <input
              id="full-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
              placeholder="John Doe"
              autoComplete="name"
              required
            />
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-sm font-medium text-zinc-700 mb-1">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
            placeholder="example@gmail.com"
            autoComplete="email"
            required
          />
        </div>

        {isSignUp && (
          <div>
            <label htmlFor="contact" className="block text-sm font-medium text-zinc-700 mb-1">Contact Number (Optional)</label>
            <input
              id="contact"
              name="contact"
              type="tel"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
              placeholder="9876543210"
              autoComplete="tel"
            />
          </div>
        )}

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-zinc-700 mb-1">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none pr-16"
              placeholder="••••••••"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-blue-600 hover:text-blue-700"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {isSignUp && (
          <div>
            <label htmlFor="confirm-password" className="block text-sm font-medium text-zinc-700 mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="confirm-password"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none pr-16"
                placeholder="••••••••"
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                {showConfirmPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center py-4 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-70 active:scale-95"
        >
          {loading ? (isSignUp ? "Creating account..." : "Signing in...") : (isSignUp ? "Sign Up" : "Sign In")}
        </button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-zinc-200"></div>
        <span className="flex-shrink-0 mx-4 text-xs text-zinc-400 font-medium">Or continue with</span>
        <div className="flex-grow border-t border-zinc-200"></div>
      </div>

      <div>
        <button
          onClick={handleGoogleLogin}
          type="button"
          className="w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl border border-zinc-200 bg-white text-zinc-700 font-semibold hover:bg-zinc-50 transition-all duration-200 active:scale-[0.98]"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-1 .67-2.28 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.67-.35-1.39-.35-2.09s.13-1.42.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Google
        </button>
      </div>

      <div className="pt-4 text-center">
        <p className="text-sm text-zinc-600">
          {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
          <button
            type="button"
            onClick={toggleAuthMode}
            className="font-bold text-blue-600 hover:underline focus:outline-none"
          >
            {isSignUp ? "Sign In" : "Sign Up"}
          </button>
        </p>
      </div>

      <div className="pt-4 border-t border-zinc-100">
        <div className="text-center text-xs text-zinc-400">
          <p>By continuing, you agree to our</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
            <button
              type="button"
              onClick={() => setComingSoonItem("Terms of Service")}
              className="font-medium text-zinc-500 hover:text-blue-600 focus-visible:outline-none focus-visible:underline"
            >
              Terms of Service
            </button>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-500">
              Coming Soon
            </span>
            <span>and</span>
            <button
              type="button"
              onClick={() => setComingSoonItem("Privacy Policy")}
              className="font-medium text-zinc-500 hover:text-blue-600 focus-visible:outline-none focus-visible:underline"
            >
              Privacy Policy
            </button>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-500">
              Coming Soon
            </span>
          </div>
        </div>
      </div>

      {comingSoonItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setComingSoonItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="coming-soon-title"
            aria-describedby="coming-soon-description"
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="coming-soon-title" className="text-xl font-bold text-zinc-900">
              {comingSoonItem}
            </h2>
            <p id="coming-soon-description" className="mt-2 text-sm text-zinc-500">
              This page is coming soon.
            </p>
            <button
              type="button"
              onClick={() => setComingSoonItem(null)}
              className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4 pb-8 font-sans">
      <Suspense fallback={
        <div className="w-full max-w-md bg-white shadow-2xl rounded-3xl p-10 flex flex-col items-center justify-center space-y-4">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600"></div>
          <p className="text-zinc-500 animate-pulse text-sm font-medium">Loading session...</p>
        </div>
      }>
        <AuthForm />
      </Suspense>
      <footer className="mt-6 text-center text-xs text-zinc-400">
        © 2026 Spruce Academia. All rights reserved.
      </footer>
    </div>
  );
}


