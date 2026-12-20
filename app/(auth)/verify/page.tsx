import type { Metadata } from "next";
import { AuthCentered } from "@/app/components/auth/AuthLayouts";
import VerifyPending from "@/app/components/auth/VerifyPending";

export const metadata: Metadata = { title: "Verifica tu correo" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const { email } = await searchParams;
  return (
    <AuthCentered>
      <VerifyPending initialEmail={typeof email === "string" ? email.slice(0, 254) : ""} />
    </AuthCentered>
  );
}