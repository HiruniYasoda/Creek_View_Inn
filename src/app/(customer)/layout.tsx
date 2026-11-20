import React from "react";
import CustomerFooter from "@/components/customer/Footer";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen bg-[#090d12] text-zinc-100">
      <main className="flex-1">{children}</main>
      <CustomerFooter />
    </div>
  );
}
