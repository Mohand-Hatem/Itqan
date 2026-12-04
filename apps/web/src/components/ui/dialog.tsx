"use client";

import * as React from "react";
import { AlertDialog as AlertPrimitive, Dialog as DialogPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

// docs/11-design.md §5: the screens' <dialog> (courses.html, accounts.html): paper card, ink border, dimmed
// backdrop, 520px wide at most, 24px padding, title 22px. Escape and the backdrop close it; focus returns to the
// trigger. AlertDialog is the same frame for "are you sure?" (every destructive action asks first).

const overlay =
  "fixed inset-0 z-50 bg-[rgba(26,23,18,.45)] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0";
const frame =
  "fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-32px)] w-[min(520px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-card border-2 border-ink bg-paper p-6 text-ink shadow-raised outline-none duration-200 ease-brand data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-96 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-96";
const title = "font-display text-[22px] leading-snug font-extrabold";
const description = "text-[15px] text-ink-2";
const actions = "flex flex-wrap justify-end gap-2.5";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

function DialogContent({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={overlay} />
      <DialogPrimitive.Content data-slot="dialog-content" className={cn(frame, className)} {...props} />
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn(title, className)} {...props} />;
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn(description, className)} {...props} />;
}

function DialogActions({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(actions, className)} {...props} />;
}

const AlertDialog = AlertPrimitive.Root;
const AlertDialogCancel = AlertPrimitive.Cancel;
const AlertDialogAction = AlertPrimitive.Action;

function AlertDialogContent({ className, ...props }: React.ComponentProps<typeof AlertPrimitive.Content>) {
  return (
    <AlertPrimitive.Portal>
      <AlertPrimitive.Overlay className={overlay} />
      <AlertPrimitive.Content data-slot="alert-dialog-content" className={cn(frame, className)} {...props} />
    </AlertPrimitive.Portal>
  );
}

function AlertDialogTitle({ className, ...props }: React.ComponentProps<typeof AlertPrimitive.Title>) {
  return <AlertPrimitive.Title className={cn(title, className)} {...props} />;
}

function AlertDialogDescription({ className, ...props }: React.ComponentProps<typeof AlertPrimitive.Description>) {
  return <AlertPrimitive.Description className={cn(description, className)} {...props} />;
}

export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogActions,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  DialogActions as AlertDialogActions,
};
