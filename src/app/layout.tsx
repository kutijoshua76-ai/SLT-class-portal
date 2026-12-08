import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SLT Geology Class Portal | EKSU, Nigeria",
  description:
    "Official SLT Geology Class Portal for Ekiti State University (EKSU). Class dues ledger, WhatsApp-style 8 PM WAT lecture updates, and instant QR Digital Student ID Cards.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/slt-logo.jpg",
    apple: "/slt-logo.jpg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#9333ea",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#f7f6fa] text-slate-900 antialiased"
      >
        {children}
      </body>
    </html>
  );
}
