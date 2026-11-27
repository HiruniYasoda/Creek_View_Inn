import React from "react";
import CustomerFooter from "@/components/customer/Footer";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen bg-white text-zinc-900 font-sans">
      <main className="flex-1">{children}</main>
      <CustomerFooter />
    </div>
  );
}
