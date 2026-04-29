import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, Montserrat } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { ScrollToTop } from "@/components/ScrollToTop";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["900"],
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  title: "Conta Passos - Inscrições para Corridas",
  description: "Inscreva-se nas melhores corridas de Brasília. Simples, rápido e seguro.",
  keywords: "corrida, maratona, inscrição, brasília, conta passos",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${inter.variable} ${plusJakarta.variable} ${montserrat.variable} antialiased overflow-x-hidden`}>
        <ScrollToTop />
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
