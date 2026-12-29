"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function AppShellChrome({
  supabaseReady,
  children,
}: {
  supabaseReady: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // Dedicated full-viewport 100dvh GIS app-shell on /peta-klaten (like project_gps/map.html)
  const isFullViewportMap = pathname.startsWith("/peta-klaten");

  if (isFullViewportMap) {
    return <main className="h-dvh w-full overflow-hidden">{children}</main>;
  }

  return (
    <>
      <Navbar supabaseReady={supabaseReady} />
      <main className="flex-1 w-full">{children}</main>
      <Footer />
    </>
  );
}
