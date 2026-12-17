"use client";

import AuthGuard from "@/components/AuthGuard";
import Sidebar from "@/components/Sidebar";
import { Toaster } from "@/components/ui/sonner";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex h-screen print:block print:h-auto">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-background p-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>
      <Toaster />
    </AuthGuard>
  );
}
