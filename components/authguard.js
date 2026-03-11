import { Redirect } from "expo-router";
import { useAuth } from "../context/authcontext";

export default function AuthGuard({ children }) {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/auth" />;
  }

  return children;
}
