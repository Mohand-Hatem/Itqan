"use client";

import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      offset={32}
      mobileOffset={80}
      icons={{
        success: <CircleCheckIcon className="size-4 text-accent-on-board" />,
        info: <InfoIcon className="size-4 text-accent-on-board" />,
        warning: <TriangleAlertIcon className="size-4 text-accent-on-board" />,
        error: <OctagonXIcon className="size-4 text-error-bg" />,
        loading: <Loader2Icon className="size-4 animate-spin text-accent-on-board" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "inset-x-0! mx-auto! flex w-fit! max-w-[calc(100vw-32px)] items-center gap-2.5 rounded-lg bg-board-deep px-4 py-3 font-body text-[14px] text-on-primary shadow-lg border border-board-border",
        },
      }}
      {...props}
    />
  );
}
