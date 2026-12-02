import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// Client-only gate: the session lives in the browser, so the server cannot check it.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw redirect({ to: "/auth" });
    const isAdmin = await context.queryClient.fetchQuery({
      queryKey: ["is-admin", user.id],
      staleTime: 5 * 60_000,
      queryFn: async () => {
        const { data: result } = await supabase.rpc("has_role", {
          _user_id: user.id,
          _role: "admin",
        });
        return result === true;
      },
    });
    return { user: { id: user.id, email: user.email ?? "" }, isAdmin };
  },
  component: AppShell,
});

const linkClass =
  "shrink-0 rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";
const activeProps = { className: "bg-secondary text-foreground" };

function AppShell() {
  const { user, isAdmin } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
          <Link to="/denuncias" aria-label="EcoAção — minhas denúncias" className="min-w-0">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-56 truncate text-sm text-muted-foreground md:block">
              {user.email}
            </span>
            <Button variant="outline" size="sm" onClick={() => void handleSignOut()}>
              <LogOut aria-hidden="true" />
              Sair
            </Button>
          </div>
        </div>
        <nav
          aria-label="Principal"
          className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3"
        >
          <Link to="/denuncias" className={linkClass} activeProps={activeProps} activeOptions={{ exact: true }}>
            Minhas denúncias
          </Link>
          <Link to="/denuncias/nova" className={linkClass} activeProps={activeProps}>
            Nova denúncia
          </Link>
          <Link to="/consulta" className={linkClass} activeProps={activeProps}>
            Consultar protocolo
          </Link>
          {isAdmin && (
            <Link to="/admin" className={linkClass} activeProps={activeProps}>
              Painel administrativo
            </Link>
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <Outlet />
      </main>
    </div>
  );
}
