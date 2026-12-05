"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, type LucideIcon } from "lucide-react";
import type { Staff } from "@/lib/types";
import { cx, Logo } from "./ui";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/**
 * Kerangka halaman staf, beda per perangkat:
 * - HP (<768px): navigasi bawah (kasir) atau tab gulir di atas (admin)
 * - Tablet (768–1279px): rel ikon 88px di kiri, label kecil di bawah ikon
 * - Komputer (≥1280px): sidebar penuh 256px
 */
export function StaffShell({
  nav, staff, onLogout, title, actions, children,
}: {
  nav: NavItem[];
  staff: Staff | null;
  onLogout: () => void;
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const aktif = (href: string) =>
    href === nav[0].href ? path === href || path === href.replace(/\/$/, "") : path.startsWith(href);
  const navBawah = nav.length <= 5;

  return (
    <div className="min-h-dvh bg-bg md:flex">
      {/* Tablet: rel ikon */}
      <aside className="no-print sticky top-0 hidden h-dvh w-[88px] shrink-0 flex-col items-center bg-espresso py-4 text-cream md:flex xl:hidden">
        <Logo size={44} />
        <nav className="mt-6 flex w-full flex-1 flex-col gap-1 overflow-y-auto px-2">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-center text-[11px] leading-tight transition-colors duration-150",
                aktif(n.href) ? "bg-white/10 text-cream" : "text-cream/55 hover:bg-white/5 hover:text-cream",
              )}
            >
              <n.icon size={20} strokeWidth={1.5} className={aktif(n.href) ? "text-brass" : ""} />
              {n.label}
            </Link>
          ))}
        </nav>
        <button onClick={onLogout} aria-label="Keluar" className="mt-2 flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] text-cream/50 hover:text-cream">
          <LogOut size={18} strokeWidth={1.5} />
          Keluar
        </button>
      </aside>

      {/* Komputer: sidebar penuh */}
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-espresso px-3 py-5 text-cream xl:flex">
        <div className="flex items-center gap-3 px-2">
          <Logo size={36} />
          <div className="leading-tight">
            <p className="text-[15px] font-medium">Badak Haircut</p>
            <p className="text-[12px] capitalize text-cream/50">{staff?.role}</p>
          </div>
        </div>
        <nav className="mt-8 space-y-0.5">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150",
                aktif(n.href)
                  ? "bg-white/10 text-cream shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                  : "text-cream/60 hover:bg-white/5 hover:text-cream",
              )}
            >
              <n.icon size={16} strokeWidth={1.5} className={aktif(n.href) ? "text-brass" : ""} />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/8 px-2 pt-4">
          <p className="truncate text-sm">{staff?.nama}</p>
          <button onClick={onLogout} className="mt-2 flex items-center gap-2 text-[13px] text-cream/50 hover:text-cream">
            <LogOut size={14} strokeWidth={1.5} /> Keluar
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4 pt-[env(safe-area-inset-top)] md:h-16 md:px-6 xl:px-8">
            <div className="md:hidden"><Logo size={30} /></div>
            <h1 className="min-w-0 flex-1 truncate text-[17px] font-medium md:text-xl">{title}</h1>
            {actions}
            <span className="hidden truncate text-sm text-ink-3 md:block xl:hidden">{staff?.nama}</span>
            <button onClick={onLogout} aria-label="Keluar" className="grid size-9 place-items-center rounded-lg text-ink-3 hover:bg-raised md:hidden">
              <LogOut size={18} strokeWidth={1.5} />
            </button>
          </div>
          {!navBawah && (
            <nav className="no-print flex gap-1 overflow-x-auto px-4 pb-2 md:hidden">
              {nav.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cx(
                    "flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px]",
                    aktif(n.href) ? "bg-espresso text-cream" : "bg-raised text-ink-2",
                  )}
                >
                  <n.icon size={14} strokeWidth={1.5} />
                  {n.label}
                </Link>
              ))}
            </nav>
          )}
        </header>

        <main className={cx("mx-auto max-w-[1400px] px-4 py-5 md:px-6 md:py-6 xl:px-8 xl:py-8", navBawah && "pb-28 md:pb-6")}>
          {children}
        </main>

        {navBawah && (
          <nav className="no-print fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden">
            <div className="mx-auto flex max-w-md items-center justify-between rounded-2xl border border-line bg-card p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.08)]">
              {nav.map((n) =>
                aktif(n.href) ? (
                  <Link key={n.href} href={n.href} className="flex h-11 items-center gap-2 rounded-xl bg-espresso px-4 text-sm text-cream">
                    <n.icon size={18} strokeWidth={1.5} />
                    {n.label}
                  </Link>
                ) : (
                  <Link key={n.href} href={n.href} aria-label={n.label} className="grid h-11 w-12 place-items-center rounded-xl text-ink-3 hover:text-ink">
                    <n.icon size={18} strokeWidth={1.5} />
                  </Link>
                ),
              )}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
