import type { Metadata } from "next";
import NotFoundMessage from "@/components/layout/NotFoundMessage";
import { SITE_NAME } from "@/lib/seo";
import { canela, satoshi } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: `Page not found - ${SITE_NAME}` };

/** Any address without a page. It answers 404 and stands outside the language layout, so it brings its own <html>. */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className={`${canela.variable} ${satoshi.variable} antialiased`}>
        <NotFoundMessage />
      </body>
    </html>
  );
}
