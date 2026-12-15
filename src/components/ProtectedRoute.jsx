
import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { authService } from "../services/authService";

export default function ProtectedRoute() {
  const location = useLocation();
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    authService.getMe()
      .then((data) => {
        if (!active) return;

        const user = data.admin || data.user || data.data?.user;

        if (user) {
          setStatus("authenticated");
        } else {
          setMessage("Please log in to continue.");
          setStatus("unauthorized");
        }
      })
      .catch((error) => {
        if (!active) return;

        setMessage(
          error.status === 401
            ? "Your session has expired. Please log in again."
            : "Unable to verify your session. Please log in again."
        );

        setStatus("unauthorized");
      });

    return () => {
      active = false;
    };
  }, []);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#0b1020] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (status === "unauthorized") {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
          message,
        }}
      />
    );
  }

  return <Outlet />;
}