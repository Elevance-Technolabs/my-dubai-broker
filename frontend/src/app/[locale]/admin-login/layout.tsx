import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata("Staff Sign In");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
