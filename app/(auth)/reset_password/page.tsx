import type { Metadata } from "next";
import { AuthSplit } from "@/app/components/auth/AuthLayouts";
import ResetPasswordForm from "@/app/components/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "Nueva contraseña" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthSplit>
      <ResetPasswordForm token={typeof token === "string" ? token : ""} />
    </AuthSplit>
  );
}