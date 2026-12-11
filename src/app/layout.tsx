import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

// Locale routing and dir="rtl" support arrive with T007; until then the
// document is explicitly English LTR.
export const metadata: Metadata = {
  title: {
    default: "SafarNama",
    template: "%s | SafarNama",
  },
  description:
    "SafarNama is a Pakistan-first travel discovery, planning and journal platform.",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps): ReactNode {
  return (
    <html lang="en" dir="ltr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
