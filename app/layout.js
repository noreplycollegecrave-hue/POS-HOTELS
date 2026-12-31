import "./globals.css";
import { Toaster } from "react-hot-toast";

export const metadata = {
  title: "College Crave Hotel POS",
  description: "Dedicated Hotel POS, Room Service Billing & Kitchen Terminal powered by College Crave.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/logo.jpg", type: "image/jpeg" },
    ],
    shortcut: "/favicon.ico",
    apple: "/logo.jpg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
        {children}
      </body>
    </html>
  );
}
