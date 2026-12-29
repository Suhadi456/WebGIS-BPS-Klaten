"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import { ArrowUpRight, Menu, X } from "lucide-react";

interface NavbarProps {
  supabaseReady: boolean;
}

const NAV_ITEMS = [
  { href: "/", label: "Beranda" },
  { href: "/peta-klaten", label: "Peta 26 Kecamatan" },
  { href: "/data", label: "Eksplorasi Data" },
  { href: "/admin", label: "Admin IPDS" },
];

export default function Navbar({ supabaseReady }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  // Clear pending indicator once route transition completes
  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  // Warm up sibling route bundles in idle time so tab switching feels instant
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const item of NAV_ITEMS) {
        if (item.href !== pathname) {
          router.prefetch(item.href);
        }
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [pathname, router]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  const activeHref =
    pendingHref ?? NAV_ITEMS.find((item) => isActive(item.href))?.href ?? "/";
  const pillTarget = hoveredHref ?? activeHref;

  const handleNavClick = (href: string) => {
    if (!isActive(href)) {
      setPendingHref(href);
    }
    setMobileOpen(false);
  };

  return (
    <>
      {/* Live Scroll Progress Hairline (Official BPS Tri-Color: Blue -> Green -> Orange) */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 right-0 left-0 z-50 h-[3px] origin-left bg-gradient-to-r from-[#005BAA] via-[#68B92E] to-[#F7941D]"
      />

      {/* Instant top loading shimmer while switching routes */}
      {pendingHref && (
        <div
          aria-hidden="true"
          className="fixed top-0 right-0 left-0 z-[60] h-[3px] bg-gradient-to-r from-[#005BAA] via-[#68B92E] to-[#F7941D] animate-pulse"
        />
      )}

      {/* Centered Floating Capsule Navbar (personal_web architectural style) */}
      <header className="fixed top-4 right-0 left-0 z-40 flex justify-center px-3 sm:px-5 pointer-events-none">
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 28 }}
          onMouseLeave={() => setHoveredHref(null)}
          className="pointer-events-auto flex w-fit max-w-full items-center gap-2 sm:gap-4 rounded-full border border-slate-900/10 bg-white/92 px-3 py-2 shadow-[0_12px_36px_-10px_rgba(8,20,33,0.18)] backdrop-blur-md sm:px-4"
        >
          {/* Brand Emblem + Wordmark */}
          <Link
            href="/"
            prefetch
            onClick={() => handleNavClick("/")}
            className="flex items-center gap-2.5 pl-1 pr-2 focus:outline-none group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-bps.webp"
              alt="Logo Resmi BPS"
              width={36}
              height={29}
              className="h-7 w-auto object-contain shrink-0 transition-transform duration-150 group-hover:scale-105"
            />
            <span className="font-display text-sm sm:text-[15px] font-extrabold tracking-tight text-[#081421] whitespace-nowrap">
              BPS KLATEN
            </span>
          </Link>

          {/* Desktop Sliding Pill Navigation */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-0.5"
          >
            {NAV_ITEMS.map((item) => {
              const highlighted = pillTarget === item.href;
              const current = activeHref === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onMouseEnter={() => {
                    setHoveredHref(item.href);
                    router.prefetch(item.href);
                  }}
                  onClick={() => handleNavClick(item.href)}
                  className={`relative z-10 rounded-full px-3.5 py-1.5 text-[13px] transition-colors duration-150 ${
                    current
                      ? "font-bold text-[#0F3D6E]"
                      : highlighted
                      ? "font-semibold text-[#081421]"
                      : "font-medium text-slate-600 hover:text-[#081421]"
                  }`}
                >
                  {highlighted && (
                    <motion.span
                      layoutId="bpsNavPill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 -z-10 rounded-full bg-[#0F3D6E]/[0.08]"
                    />
                  )}
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Status Indicator + WebGIS Direct CTA */}
          <div className="flex items-center gap-2">
            <span
              title={
                supabaseReady
                  ? "Terhubung ke Supabase PostgreSQL"
                  : "Dataset Resmi BPS & Auto-Sync Web API"
              }
              className="hidden xl:inline-flex items-center gap-1.5 font-tech text-[11px] font-semibold text-slate-500 px-2"
            >
              <span
                className={`size-2 rounded-full ${
                  supabaseReady ? "bg-[#0D9488]" : "bg-[#0284C7]"
                }`}
              />
              {supabaseReady ? "LIVE DB" : "BPS 3310"}
            </span>

            <Link
              href="/peta-klaten"
              prefetch
              onClick={() => handleNavClick("/peta-klaten")}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#0F3D6E] hover:bg-[#0284C7] px-4 py-1.5 text-xs font-bold text-white transition-colors duration-150"
            >
              <span>WebGIS</span>
              <ArrowUpRight className="size-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Buka menu navigasi"
              className="flex size-9 items-center justify-center rounded-full border border-slate-200 bg-white text-[#081421] md:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </motion.div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed top-20 right-4 left-4 z-40 mx-auto max-w-sm rounded-3xl border border-slate-900/10 bg-white/95 p-3 shadow-2xl backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onClick={() => handleNavClick(item.href)}
                className={`rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors ${
                  isActive(item.href)
                    ? "bg-[#0F3D6E] text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
