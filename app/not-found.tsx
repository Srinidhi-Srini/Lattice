import Link from "next/link";
import { FileQuestionMark } from "lucide-react";
import { Header } from "@/components/Header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="content" className="shell standalone">
        <div className="empty-state">
          <FileQuestionMark size={30} aria-hidden />
          <h1>Page not found</h1>
          <p>This address doesn’t match a page or paper in the Lattice demo.</p>
          <Link className="primary-button" href="/">Back to feed</Link>
        </div>
      </main>
    </>
  );
}
