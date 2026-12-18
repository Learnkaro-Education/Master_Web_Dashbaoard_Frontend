import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";
import ApplicationsManagement from "./pages/ApplicationManagement";
import StaffManagement from "./pages/StaffManagement";
import DepartmentManagement from "./pages/DepartmentManagement";

// function PlaceholderPage({ title }) {
//   return (
//     <div className="min-h-screen bg-[#0b1020] text-white flex items-center justify-center p-6">
//       <div className="text-center">
//         <h1 className="text-2xl font-bold">{title}</h1>
//         <p className="text-slate-400 mt-2">
//           This section will be available soon.
//         </p>
//       </div>
//     </div>
//   );
// }

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<Login />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dashboard/:dashboardId" element={<Dashboard />} />
          <Route path="/applications" element={<ApplicationsManagement />} />
          <Route path="/staff" element={<StaffManagement />} />
          <Route path="/departments" element={<DepartmentManagement />} />

          {/* <Route path="/no-access" element={<NoAccess />} /> */}

          {/* <Route
            path="/admin"
            element={<PlaceholderPage title="Admin Panel" />}
          />

          <Route
            path="/settings"
            element={<PlaceholderPage title="Settings" />}
          />

          <Route
            path="/my-devices"
            element={<PlaceholderPage title="My Devices" />}
          /> */}
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}