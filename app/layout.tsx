import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "心电图",
  description: "本地私聊情感工具，看见关系的滋养与消耗",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full" suppressHydrationWarning>
      <body className="min-h-full">
        {children}
      </body>
    </html>
  );
}
