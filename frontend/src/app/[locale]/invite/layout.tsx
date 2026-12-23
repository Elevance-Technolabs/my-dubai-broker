import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata("Accept Invitation");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
