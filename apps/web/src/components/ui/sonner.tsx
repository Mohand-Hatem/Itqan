"use client";

import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

// docs/11-design.md §5: .toast (dash.css): ink ground, sun icon, centred above the bottom edge. Call `toast("…")` from "sonner".
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      offset={76}
      mobileOffset={76}
      icons={{
        success: <CircleCheckIcon />,
        info: <InfoIcon />,
        warning: <TriangleAlertIcon />,
        error: <OctagonXIcon />,
        loading: <Loader2Icon className="animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            // As wide as its text and centred, like the screen; `!` beats sonner's own unlayered width rule.
            "inset-x-0! mx-auto! flex w-fit! max-w-full items-center gap-2.5 rounded-[14px] bg-ink px-4.5 py-3 font-body text-[14.5px] text-paper shadow-raised",
          icon: "text-sun [&_svg]:size-[18px]",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
