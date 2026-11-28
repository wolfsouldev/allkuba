"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { WorkModal } from "./work-modal";
export function RouteModal({
  title,
  dismissHref,
  children,
}: {
  title: string;
  dismissHref: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <WorkModal title={title} wide onDismiss={() => router.replace(dismissHref, { scroll: false })}>
      <div className="route-modal-screen">{children}</div>
    </WorkModal>
  );
}
