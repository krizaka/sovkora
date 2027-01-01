"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Alert } from "@krizaka/ui/alert";
import { createKrizakaForm } from "@krizaka/ui/form";
import { z } from "zod";
import { useTranslation } from "@/core/context/LocaleContext";
import { AuthGate } from "@/features/auth/components/AuthGate";
import { AuthScreen } from "@/features/auth/components/AuthScreen";
import { InputField } from "@/features/auth/components/InputField";
import { AuthApi } from "@/services/auth.api";

/** The same password twice. Its strength is the identity service's to judge, and its refusal is shown. */
const resetForm = createKrizakaForm({
  schema: z
    .object({ password: z.string().min(1, "auth.password"), confirmPassword: z.string().min(1, "auth.confirm") })
    .refine(({ password, confirmPassword }) => !confirmPassword || password === confirmPassword, {
      message: "auth.mismatch",
      path: ["confirmPassword"],
    }),
  defaultValues: { password: "", confirmPassword: "" },
});

const linkClass = "font-semibold text-fg-accent hover:underline";

function NewPasswordForm({ token, onChanged }: Readonly<{ token: string; onChanged: () => void }>) {
  const { t } = useTranslation();
  const [error, setError] = React.useState("");
  const words: Record<string, string> = {
    "auth.password": t.interception.fieldRequired(t.auth.resetPasswordLabel),
    "auth.confirm": t.interception.fieldRequired(t.auth.confirmPasswordLabel),
    "auth.mismatch": t.auth.passwordsDoNotMatch,
  };
  const form = resetForm.useForm({
    i18n: { t: (key) => words[key] },
    onSubmit: async ({ password }) => {
      setError("");
      try {
        const { changed, refusal } = await AuthApi.resetPassword(token, password);
        if (changed) {
          onChanged();
        } else {
          setError(refusal ?? t.auth.resetError);
        }
      } catch {
        setError(t.auth.resetError);
      }
    },
  });

  return (
    <>
      {error && (
        <Alert tone="danger">
          {error}{" "}
          <Link href="/forgot-password" className={linkClass}>
            {t.auth.resetAskAgain}
          </Link>
        </Alert>
      )}
      <form.Form className="flex flex-col gap-4">
        <InputField
          name="password"
          id="reset-password"
          label={t.auth.resetPasswordLabel}
          type="password"
          autoComplete="new-password"
        />
        <InputField
          name="confirmPassword"
          id="reset-confirm-password"
          label={t.auth.confirmPasswordLabel}
          type="password"
          autoComplete="new-password"
        />
        <form.Submit id="btn-reset-submit" variant="primary" size="lg" className="w-full">
          {t.auth.resetSubmit}
        </form.Submit>
      </form.Form>
    </>
  );
}

/** Where the link of the reset e-mail lands (`?token=`): it sets the new password, then sends the person to sign in. */
function ResetPasswordPageContent() {
  const token = useSearchParams().get("token");
  const { t } = useTranslation();
  const [changed, setChanged] = React.useState(false);

  return (
    <AuthScreen
      title={t.auth.resetTitle}
      description={changed || !token ? undefined : t.auth.resetSubtitle}
      footer={
        token ? (
          <Link href="/login" className={linkClass}>
            {t.auth.backToLogin}
          </Link>
        ) : (
          <Link href="/forgot-password" className={linkClass}>
            {t.auth.resetAskAgain}
          </Link>
        )
      }
    >
      {!token && <Alert tone="danger">{t.auth.resetNoToken}</Alert>}
      {token && changed && <Alert tone="success" role="status" title={t.auth.resetSuccess} />}
      {token && !changed && <NewPasswordForm token={token} onChanged={() => setChanged(true)} />}
    </AuthScreen>
  );
}

/** The page is closed behind AUTH_LOGIN_ENABLED (default false): a calm notice, nothing mounts, no backend call. */
export default function ResetPasswordPage() {
  return (
    <AuthGate flag="login">
      <React.Suspense fallback={null}>
        <ResetPasswordPageContent />
      </React.Suspense>
    </AuthGate>
  );
}
