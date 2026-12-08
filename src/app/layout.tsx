import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: [
    { path: "../../public/fonts/inter-400.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/inter-600.woff2", weight: "600", style: "normal" },
    { path: "../../public/fonts/inter-700.woff2", weight: "700", style: "normal" },
    { path: "../../public/fonts/inter-800.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

const space = localFont({
  src: [
    { path: "../../public/fonts/space-grotesk-500.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/space-grotesk-600.woff2", weight: "600", style: "normal" },
    { path: "../../public/fonts/space-grotesk-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-space",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mappenwerk",
  description: "Digitale Bewerbungsmappe mit messbaren Druckkarten",
};

const themeBoot = `(function(){try{var t=localStorage.getItem('bp-theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body className={`${inter.variable} ${space.variable} antialiased`}>
        <a href="#inhalt" className="skip-link">
          Zum Inhalt
        </a>
        {children}
      </body>
    </html>
  );
}
