import Link from "next/link";
import Button from "@/components/ui/Button";

export default function NotFoundMessage() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen bg-white px-6 text-center">
      <h1 className="text-2xl font-serif text-luxury-black mb-3">Page not found</h1>
      <p className="text-sm text-gray-500 font-light mb-8 max-w-md">
        This page does not exist, or the listing is no longer available.
      </p>
      <Link href="/">
        <Button variant="dark">Back to home</Button>
      </Link>
    </main>
  );
}
