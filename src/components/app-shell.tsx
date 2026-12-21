"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link href="/documents" className="brand" aria-label="RetrievalOps home">
          <BrandMark />
          <span>RetrievalOps</span>
        </Link>
        <nav className="primary-nav" aria-label="Primary navigation">
          <Link href="/documents" aria-current={path === "/documents" ? "page" : undefined}>Documents</Link>
          <Link href="/ask" aria-current={path === "/ask" ? "page" : undefined}>Ask</Link>
        </nav>
        <div className="environment-badge" aria-label="Environment: local">
          <span aria-hidden="true" /> Local
        </div>
      </header>
      <main className="app-main">{children}</main>
    </div>
  );
}
