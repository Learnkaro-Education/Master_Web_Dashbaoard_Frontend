import { useNavigate } from "react-router-dom";
import { ShieldX, ArrowLeft } from "lucide-react";

export default function NoAccess() {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center card card-padded">
        <div className="w-16 h-16 mx-auto rounded-2xl stat-icon-danger flex items-center justify-center">
          <ShieldX size={32} />
        </div>

        <h1 className="text-h2 mt-6">No Access</h1>

        <p className="text-secondary mt-3 leading-6">
          You don&apos;t have permission to open this dashboard.
          Please contact your administrator if you believe this is a mistake.
        </p>

        <button
          onClick={() => navigate("/dashboard", { replace: true })}
          className="btn btn-primary mt-7"
        >
          <ArrowLeft size={17} />
          Return to Dashboard
        </button>
      </div>
    </div>
  );
}