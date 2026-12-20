import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthSplit } from "@/app/components/auth/AuthLayouts";
import ForgotPasswordForm from "@/app/components/auth/ForgotPasswordForm";
import { COOKIE_NAME, verifySession, safeRedirect } from "@/lib/server/auth/auth";

export const metadata: Metadata = { title: "Restablecer contraseña" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // "next" es la página privada a la que quería entrar el usuario (la pone proxy.ts)
  const { next } = await searchParams;
  const redirectTo = safeRedirect(next);

  // Si ya tiene sesión, no tiene sentido ver el login
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (token && (await verifySession(token))) redirect(redirectTo);

  return (
    <AuthSplit>
      <ForgotPasswordForm/>
    </AuthSplit>
  );
}