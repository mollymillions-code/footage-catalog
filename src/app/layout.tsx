import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Footage Catalog",
  description: "AI-powered video and image metadata catalog. Analyze, search, and match footage with Gemini, Twelve Labs, or Claude Vision.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-dark antialiased">{children}</body>
    </html>
  );
}
