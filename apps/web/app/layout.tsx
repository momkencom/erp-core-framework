import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Momken ERP Core", description: "Metadata-driven enterprise runtime foundation" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
