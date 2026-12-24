"use client";

import { CalendarDays, CircleCheck, Columns3, ListTodo, LogOut, Menu, Moon, Plus, Settings, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { Modal } from "./modal";
import { ProjectDialog } from "./project-dialog";
import { useAppState, useToday } from "./use-app";

const LINKS = [
  { href: "/today", label: "Today", icon: Sun },
  { href: "/upcoming", label: "Upcoming", icon: CalendarDays },
  { href: "/all", label: "All tasks", icon: ListTodo },
  { href: "/board", label: "Board", icon: Columns3 },
  { href: "/completed", label: "Completed", icon: CircleCheck },
];

function Navigation({ userName, onNavigate }: { userName: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data } = useAppState();
  const today = useToday();
  const { resolvedTheme, setTheme } = useTheme();
  const [creating, setCreating] = useState(false);

  const open = data?.tasks.filter((t) => t.status !== "done") ?? [];
  const dueCount = open.filter((t) => t.dueDate && t.dueDate <= today).length;

  const link = (href: string, icon: React.ReactNode, label: string, count = 0) => (
    <li key={href}>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={pathname === href ? "page" : undefined}
        className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm hover:bg-hover aria-[current]:bg-hover aria-[current]:font-semibold"
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count > 0 && <span className="text-xs text-muted tabular-nums">{count}</span>}
      </Link>
    </li>
  );

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) toast.error("Couldn't sign out. Please try again.");
    else window.location.assign("/sign-in");
  }

  return (
    <div className="flex h-full flex-col gap-6">
      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto">
        <ul className="space-y-0.5">
          {LINKS.map(({ href, label, icon: Icon }) =>
            link(href, <Icon size={18} className="shrink-0 text-muted" />, label, href === "/today" ? dueCount : 0),
          )}
        </ul>
        <div>
          <div className="flex items-center justify-between pl-3">
            <h2 className="text-sm font-semibold">Projects</h2>
            <button className="icon-btn" aria-label="New project" onClick={() => setCreating(true)}>
              <Plus size={18} />
            </button>
          </div>
          <ul className="space-y-0.5">
            {data?.projects.map((p) =>
              link(
                `/project/${p.id}`,
                <span className="mx-1 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />,
                p.name,
                open.filter((t) => t.projectId === p.id).length,
              ),
            )}
          </ul>
          {data?.projects.length === 0 && <p className="px-3 text-sm text-muted">Group related tasks in a project.</p>}
        </div>
      </nav>
      <div className="flex items-center gap-1 border-t border-line pt-3">
        <span className="min-w-0 flex-1 truncate px-3 text-sm">{userName}</span>
        <button
          className="icon-btn"
          aria-label="Switch between light and dark"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <Moon size={18} />
        </button>
        <Link href="/account" className="icon-btn" aria-label="Account" onClick={onNavigate}>
          <Settings size={18} />
        </Link>
        <button className="icon-btn" aria-label="Sign out" onClick={signOut}>
          <LogOut size={18} />
        </button>
      </div>
      {creating && <ProjectDialog onClose={() => setCreating(false)} />}
    </div>
  );
}

export function Shell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="md:flex">
      <a href="#main" className="btn sr-only z-20 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to tasks
      </a>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-line p-3 md:block">
        <Navigation userName={userName} />
      </aside>
      <header className="flex items-center gap-2 border-b border-line px-2 py-1.5 md:hidden">
        <button className="icon-btn" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
          <Menu size={20} />
        </button>
        <span className="font-semibold">Todo</span>
      </header>
      {menuOpen && (
        <Modal title="Menu" onClose={() => setMenuOpen(false)}>
          <Navigation userName={userName} onNavigate={() => setMenuOpen(false)} />
        </Modal>
      )}
      <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-10">
        {children}
      </main>
    </div>
  );
}
