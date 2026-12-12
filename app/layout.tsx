import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "First Dollar Studio", description: "Customer acquisition for local service businesses" };
export default function Layout({children}: Readonly<{children: React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }