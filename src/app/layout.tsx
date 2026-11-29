import "./globals.css";
import { Geist, Geist_Mono } from "next/font/google";
import type { Metadata } from "next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: "Saurav Changde | Software Developer",
  description: "Portfolio of Saurav Changde, a software developer working across backend, data and machine learning.",
  icons: {
    icon: "/imgs/favicon.png"
  },
  openGraph: {
    title: "Saurav Changde | Software Developer",
    description: "Projects and experience of Saurav Changde: backend, data analytics and machine learning.",
    siteName: "Saurav Changde",
    images: [
      {
        url: "/imgs/profile.png",
        alt: "Saurav Changde",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Saurav Changde | Software Developer",
    description: "Projects and experience of Saurav Changde: backend, data analytics and machine learning.",
    images: ["/imgs/profile.png"],
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode; }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased font-mono`}>
        {children}
      </body>
    </html>
  )
}