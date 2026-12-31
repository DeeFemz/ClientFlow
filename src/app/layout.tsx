import type { Metadata } from "next";
import "./globals.css";
import "../../public/live.css";
import "./print.css";
import "./business.css";
import "./theme.css";
import "./account.css";
import "./phase-three.css";
import "./premium.css";
import "./studio.css";
import { ThemeProvider } from "@/components/theme";

export const metadata: Metadata = {
  title: "ClientFlow — Your client workspace",
  description: "Manage clients, projects and payments in one organised workspace."
};

export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  const bootstrap="try{var t=localStorage.getItem('clientflow-theme')||'dark';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){document.documentElement.dataset.theme='dark'}";
  return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:bootstrap}}/></head><body><ThemeProvider>{children}</ThemeProvider></body></html>;
}
