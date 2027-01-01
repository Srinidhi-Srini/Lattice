import type { Metadata } from "next";
import { AccountPanel } from "@/components/AccountPanel";
import { Header } from "@/components/Header";
import { accountReturn } from "@/lib/reader";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  return (
    <>
      <Header />
      <main id="content" className="shell standalone account-page">
        <AccountPanel next={accountReturn(typeof next === "string" ? next : undefined)} />
      </main>
    </>
  );
}
