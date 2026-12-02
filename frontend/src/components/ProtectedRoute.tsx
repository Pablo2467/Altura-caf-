import { Navigate, Outlet } from "react-router-dom";

import { useAuthStore } from "../stores/authStore";

import { homeByRole } from "../utils/roles";

import type { Role } from "../types";

interface Props {
  roles: Role[];
}

export default function ProtectedRoute({ roles }: Props) {
  const user = useAuthStore((s) => s.user);

  const token = useAuthStore((s) => s.token);

  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  if (!roles.includes(user.role)) {
    return <Navigate to={homeByRole[user.role]} replace />;
  }

  return <Outlet />;
}
