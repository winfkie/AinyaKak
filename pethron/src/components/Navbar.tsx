"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BarChart3, CreditCard, Home, LogOut, Mic } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { BrandLogo } from "./BrandLogo";

const LINKS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/studio", label: "Studio", icon: Mic },
  { href: "/history", label: "History", icon: BarChart3 },
  { href: "/pricing", label: "Pricing", icon: CreditCard },
];

export default function Navbar() {
  const pathname = usePathname();
  const { account, logout, openAuth, isLoggedIn } = useAuth();

  return (
    <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <BrandLogo size="sm" />

          <div className="hidden md:flex items-center gap-1">
            {LINKS.map((link) => {
              const isActive = pathname === link.href;
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    isActive ? "text-sky-dark" : "text-slate hover:text-ink"
                  }`}
                >
                  <span className="relative z-10 flex items-center gap-2">
                    <Icon size={16} />
                    {link.label}
                  </span>
                  {isActive && (
                    <motion.div
                      layoutId="nav-pill"
                      className="absolute inset-0 bg-sky-soft rounded-full"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            {!isLoggedIn ? (
              <button
                onClick={() => openAuth("login")}
                className="hidden sm:block text-sm font-medium text-slate hover:text-ink transition"
              >
                Masuk
              </button>
            ) : (
              <span className="hidden sm:block text-sm font-medium text-ink">
                {account?.name}
              </span>
            )}
            
            {isLoggedIn ? (
              <button
                onClick={() => logout()}
                className="flex items-center gap-2 text-sm text-slate hover:text-danger transition-colors"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <Link href="/studio" className="btn-primary py-2 text-sm">
                Mulai Studio
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

