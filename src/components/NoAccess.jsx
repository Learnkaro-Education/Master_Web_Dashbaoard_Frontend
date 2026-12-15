import { useNavigate } from "react-router-dom";
import { ShieldX, ArrowLeft } from "lucide-react";

export default function NoAccess() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center bg-[#151c30] border border-white/10 rounded-2xl p-9">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center">
          <ShieldX size={32} />
        </div>

        <h1 className="text-2xl font-bold mt-6">
          No access
        </h1>

        <p className="text-sm text-slate-400 mt-3 leading-6">
          You don't have permission to open this dashboard.
          Please contact your administrator if you believe this is a mistake.
        </p>

        <button
          onClick={() => navigate("/dashboard", { replace: true })}
          className="mt-7 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
        >
          <ArrowLeft size={17} />
          Return to Dashboard
        </button>
      </div>
    </div>
  );
}