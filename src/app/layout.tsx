import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { ReservationProvider } from "@/context/ReservationContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ReservationCartBar from "@/components/ReservationCartBar";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Creek View Inn Nuwara Eliya | Luxury Mountain Boutique Stay",
  description: "Reserve luxury rooms, highland dining, and boutique hospitality beside the creek in Nuwara Eliya.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakartaSans.variable} font-sans antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-white text-zinc-900">
        <ThemeProvider>
          <ReservationProvider>
            <Header />
            <div className="flex-1">{children}</div>
            <ReservationCartBar />
            <Footer />
          </ReservationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
