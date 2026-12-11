"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { BookOpen, Laptop, LogOut, ShieldAlert, ShieldCheck, Trash2, Unplug } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogActions,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useAdminRevokeDevice,
  useAdminStudent,
  useAdminStudentForceSignOut,
  useAdminStudentPatch,
  useAdminTerminateEnrollment,
} from "@/lib/admin-support";
import { deviceParts } from "@/lib/device-label";

type RescueConfirm =
  | { kind: "signOut" }
  | { kind: "revokeDevice"; deviceId: string; label: string }
  | { kind: "terminateEnrollment"; enrollmentId: string; courseTitle: string };

function formatDeviceLabel(userAgent: string | null | undefined): string {
  const { browser, os } = deviceParts(userAgent);
  if (browser && os) return `${browser} · ${os}`;
  if (browser) return browser;
  if (os) return os;
  return userAgent?.slice(0, 48) || "Unknown device";
}

/** Super Admin Student Rescue dialog (Step 11.2.2c — 10S.16). */
export function StudentRescueDialog({
  tenantId,
  membershipId,
  onClose,
}: {
  tenantId: string;
  membershipId: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin.detail.rescue");
  const tOverview = useTranslations("admin.detail.overview");
  const format = useFormatter();

  const studentQuery = useAdminStudent(tenantId, membershipId);
  const patchStudent = useAdminStudentPatch(tenantId, membershipId);
  const forceSignOut = useAdminStudentForceSignOut(tenantId, membershipId);
  const revokeDevice = useAdminRevokeDevice(tenantId, membershipId);
  const terminateEnrollment = useAdminTerminateEnrollment(tenantId, membershipId);

  const [maxDevices, setMaxDevices] = useState("1");
  const [confirm, setConfirm] = useState<RescueConfirm | null>(null);

  const detail = studentQuery.data;

  useEffect(() => {
    if (detail) {
      setMaxDevices(String(detail.profile.maxDevices));
    }
  }, [detail]);

  const parsedLimit = Number.parseInt(maxDevices, 10);
  const limitValid = Number.isInteger(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 10;
  const limitChanged = Boolean(detail && limitValid && parsedLimit !== detail.profile.maxDevices);

  const handleSaveLimit = async () => {
    if (!limitValid) return;
    try {
      await patchStudent.mutateAsync({ maxDevices: parsedLimit });
      toast.success(t("toastLimitSaved", { limit: parsedLimit }));
    } catch {
      toast.error(t("toastError"));
    }
  };

  const handleToggleStatus = async () => {
    if (!detail) return;
    const nextStatus = detail.profile.status === "active" ? "suspended" : "active";
    try {
      await patchStudent.mutateAsync({ status: nextStatus });
      toast.success(t("toastStatusSaved"));
    } catch {
      toast.error(t("toastError"));
    }
  };

  const executeConfirm = async () => {
    if (!confirm || !detail) return;
    try {
      if (confirm.kind === "signOut") {
        await forceSignOut.mutateAsync();
        toast.success(t("toastSignedOut", { name: detail.profile.name }));
      } else if (confirm.kind === "revokeDevice") {
        await revokeDevice.mutateAsync(confirm.deviceId);
        toast.success(t("toastDeviceRevoked"));
      } else if (confirm.kind === "terminateEnrollment") {
        await terminateEnrollment.mutateAsync(confirm.enrollmentId);
        toast.success(t("toastEnrollmentEnded"));
      }
      setConfirm(null);
    } catch {
      toast.error(t("toastError"));
      setConfirm(null);
    }
  };

  const confirmingBusy = forceSignOut.isPending || revokeDevice.isPending || terminateEnrollment.isPending;

  return (
    <>
      <Dialog open={membershipId !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="w-[min(680px,calc(100vw-32px))]">
          <div>
            <DialogTitle>{t("title")}</DialogTitle>
            {detail && (
              <DialogDescription className="mt-1 flex flex-wrap items-center gap-2">
                <strong className="text-ink">{detail.profile.name}</strong>
                <span dir="ltr">{detail.profile.email}</span>
              </DialogDescription>
            )}
          </div>

          {studentQuery.isPending ? (
            <div className="py-10 text-center text-sm font-medium text-ink-2">{t("loading")}</div>
          ) : studentQuery.isError || !detail ? (
            <Alert variant="danger">
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>{t("error")}</span>
                <Button type="button" size="sm" variant="light" onClick={() => studentQuery.refetch()}>
                  {tOverview("cancel")}
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <div className="grid gap-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={detail.profile.status === "active" ? "ok" : "warn"}>
                  {detail.profile.status === "active" ? t("statusActive") : t("statusSuspended")}
                </Badge>
                <Badge variant="info">
                  {t("activeSessions", { count: format.number(detail.sessions.length) })}
                </Badge>
              </div>

              <section className="grid gap-3 rounded-[16px] border border-line bg-[#FAF6ED] p-4">
                <h4 className="font-display text-base font-extrabold text-ink">{t("accessTitle")}</h4>
                <div className="flex flex-wrap items-end gap-2.5">
                  <div className="grid min-w-[180px] flex-1 gap-1.5">
                    <Label htmlFor="rescue-max-devices">{t("maxDevicesLabel")}</Label>
                    <Input
                      id="rescue-max-devices"
                      type="number"
                      min={1}
                      max={10}
                      dir="ltr"
                      value={maxDevices}
                      onChange={(e) => setMaxDevices(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!limitChanged}
                    busy={patchStudent.isPending}
                    onClick={() => void handleSaveLimit()}
                  >
                    {t("saveLimit")}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant={detail.profile.status === "active" ? "light" : "primary"}
                    busy={patchStudent.isPending}
                    onClick={() => void handleToggleStatus()}
                  >
                    {detail.profile.status === "active" ? (
                      <>
                        <ShieldAlert aria-hidden className="size-4" />
                        {t("suspend")}
                      </>
                    ) : (
                      <>
                        <ShieldCheck aria-hidden className="size-4" />
                        {t("reactivate")}
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirm({ kind: "signOut" })}
                  >
                    <LogOut aria-hidden className="size-4" />
                    {t("forceSignOut")}
                  </Button>
                </div>
              </section>

              <section className="grid gap-2.5">
                <h4 className="flex items-center gap-1.5 font-display text-base font-extrabold text-ink">
                  <Laptop aria-hidden className="size-4" />
                  <span>{t("devicesTitle")}</span>
                </h4>
                {detail.devices.length === 0 ? (
                  <p className="text-sm text-ink-2">{t("noDevices")}</p>
                ) : (
                  <div className="grid gap-2">
                    {detail.devices.map((device) => {
                      const label = formatDeviceLabel(device.userAgent);
                      return (
                        <div
                          key={device.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-line bg-paper px-3.5 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span dir="ltr" className="truncate text-sm font-semibold text-ink">
                                {label}
                              </span>
                              <Badge
                                variant={
                                  device.status === "active"
                                    ? "ok"
                                    : device.status === "pending"
                                      ? "warn"
                                      : "off"
                                }
                              >
                                {t(`deviceStatus.${device.status}`)}
                              </Badge>
                            </div>
                            {device.lastSeenAt && (
                              <p className="mt-0.5 text-xs text-ink-2">
                                {t("lastSeen", {
                                  date: format.dateTime(new Date(device.lastSeenAt), {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  }),
                                })}
                              </p>
                            )}
                          </div>

                          {device.status !== "revoked" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              onClick={() => setConfirm({ kind: "revokeDevice", deviceId: device.id, label })}
                            >
                              <Unplug aria-hidden className="size-3.5" />
                              {t("revokeDevice")}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="grid gap-2.5">
                <h4 className="flex items-center gap-1.5 font-display text-base font-extrabold text-ink">
                  <BookOpen aria-hidden className="size-4" />
                  <span>{t("enrollmentsTitle")}</span>
                </h4>
                {detail.courses.length === 0 ? (
                  <p className="text-sm text-ink-2">{t("noEnrollments")}</p>
                ) : (
                  <div className="grid gap-2">
                    {detail.courses.map((course) => (
                      <div
                        key={course.enrollmentId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-line bg-paper px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-ink">{course.title}</span>
                            <Badge variant={course.status === "active" ? "ok" : "off"}>
                              {t(`enrollmentStatus.${course.status}`)}
                            </Badge>
                          </div>
                          <p className="mt-0.5 text-xs text-ink-2">
                            {t("progressLabel", {
                              done: format.number(course.progress.done),
                              total: format.number(course.progress.total),
                            })}
                          </p>
                        </div>

                        {course.status === "active" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              setConfirm({
                                kind: "terminateEnrollment",
                                enrollmentId: course.enrollmentId,
                                courseTitle: course.title,
                              })
                            }
                          >
                            <Trash2 aria-hidden className="size-3.5" />
                            {t("terminateEnrollment")}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          <DialogActions className="pt-2">
            <DialogClose asChild>
              <Button type="button" variant="light">
                {t("close")}
              </Button>
            </DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {confirm?.kind === "signOut" && detail
              ? t("confirmSignOutTitle", { name: detail.profile.name })
              : confirm?.kind === "revokeDevice"
                ? t("confirmRevokeTitle")
                : confirm?.kind === "terminateEnrollment"
                  ? t("confirmTerminateTitle", { course: confirm.courseTitle })
                  : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {confirm?.kind === "signOut"
              ? t("confirmSignOutBody")
              : confirm?.kind === "revokeDevice"
                ? t("confirmRevokeBody", { device: confirm.label })
                : confirm?.kind === "terminateEnrollment"
                  ? t("confirmTerminateBody")
                  : ""}
          </AlertDialogDescription>
          <AlertDialogActions>
            <AlertDialogCancel asChild>
              <Button type="button" variant="light" disabled={confirmingBusy}>
                {tOverview("cancel")}
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                type="button"
                variant="danger"
                busy={confirmingBusy}
                onClick={(e) => {
                  e.preventDefault();
                  void executeConfirm();
                }}
              >
                {confirm?.kind === "signOut"
                  ? t("forceSignOut")
                  : confirm?.kind === "revokeDevice"
                    ? t("revokeDevice")
                    : t("terminateEnrollment")}
              </Button>
            </AlertDialogAction>
          </AlertDialogActions>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
