"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, History, LogOut } from "lucide-react";
import { clearAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import Image from "next/image";

const navItems = [
  { href: "/cotizacion", label: "Cotización", icon: FileText },
  { href: "/historial", label: "Historial", icon: History },
];

export default function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  function handleLogout() {
    clearAuth();
    router.push("/login");
  }

  return (
    <>
      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-slate-200 pb-safe">
        <div className="flex items-center justify-around h-16">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 flex-1 py-2 text-xs font-medium transition-colors ${
                  active ? "text-indigo-600" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
                <span>{label}</span>
              </Link>
            );
          })}
          <button
            onClick={handleLogout}
            className="flex flex-col items-center gap-0.5 flex-1 py-2 text-xs font-medium text-slate-400 hover:text-red-500 transition-colors"
          >
            <LogOut size={22} strokeWidth={1.8} />
            <span>Salir</span>
          </button>
        </div>
      </nav>

      {/* Desktop top nav */}
      <header className="hidden md:flex fixed top-0 inset-x-0 z-50 h-14 bg-white border-b border-slate-100 items-center px-6 gap-6 shadow-sm">
        <Image
          src="/logo.png"
          alt="CreeatúTip's"
          width={120}
          height={40}
          className="object-contain"
          priority
        />
        <div className="flex items-center gap-1 flex-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                <Icon size={16} />
                {label}
              </Link>
            );
          })}
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-red-500 transition-colors"
        >
          <LogOut size={16} />
          Salir
        </button>
      </header>
    </>
  );
}
