import type { Metadata } from "next";
import { AuthCentered } from "@/app/components/auth/AuthLayouts";
import VerifyConfirm from "@/app/components/auth/VerifyConfirm";

export const metadata: Metadata = { title: "Confirmar cuenta" };

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthCentered>
      <VerifyConfirm token={typeof token === "string" ? token : ""} />
    </AuthCentered>
  );
}