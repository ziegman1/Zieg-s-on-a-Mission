"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  signInHref: string;
};

export function OneStoryReaderSignOutButton({ signInHref }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    await fetch("/api/one-story/auth/sign-out", { method: "POST" }).catch(() => null);
    router.replace(signInHref);
    router.refresh();
  }

  return (
    <button type="button" className="os-cta" disabled={pending} onClick={onClick}>
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
