import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AdminSecretProvider } from "@/components/AdminSecretProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Friendly Competition — Fantasy Leagues",
  description: "Fantasy F1 league for the curious mind",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <AdminSecretProvider>
          {children}
        </AdminSecretProvider>
      </body>
    </html>
  );
}
