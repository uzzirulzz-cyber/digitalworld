import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useApp } from "../context/AppContext";
import { PageLoader } from "./Feedback";

export default function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user, ready } = useApp();
  const location = useLocation();
  if (!ready) return <PageLoader />;
  if (!user) return <Navigate to={`/auth?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (roles && !user.roles.some((role) => roles.includes(role))) return <Navigate to="/" replace />;
  return <>{children}</>;
}
