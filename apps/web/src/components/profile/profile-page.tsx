"use client";

import { type TenantSettingsResponse, UPLOAD_LIMITS } from "@itqan/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Check,
  FileText,
  KeyRound,
  Lock,
  PanelsTopLeft,
  Palette,
  Phone,
  Settings,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useSize } from "@/components/courses/tree-parts";
import { useShellData } from "@/components/shell/shell-context";
import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, fetchApi } from "@/lib/browser-api";
import { draftErrors, type SettingsDraft, settingsPatch, toDraft } from "@/lib/settings";
import { checkFile, fileMime, putToStorage, sendFile } from "@/lib/uploads";
import { AcademySections, type ImageSlot } from "./academy-sections";
import { MeSection, NotificationsSection, SecuritySection } from "./me-sections";
import { Toc } from "./profile-parts";

// profile.html (step 7.12): my profile, password and sessions for all staff; the academy website settings for the teacher.

export const SETTINGS_KEY = ["settings"] as const;
const URL_OF: Record<ImageSlot, keyof TenantSettingsResponse["urls"]> = {
  logoAssetId: "logo",
  faviconAssetId: "favicon",
  imageAssetId: "heroImage",
};
const savedAsset = (s: TenantSettingsResponse, slot: ImageSlot) =>
  slot === "imageAssetId" ? s.hero.imageAssetId : s.branding[slot];

export function ProfilePage() {
  const t = useTranslations("profile");
  const shell = useShellData();
  const isTeacher = shell?.person.role === "teacher";
  const router = useRouter();
  const client = useQueryClient();
  const size = useSize();
  const settings = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: () => fetchApi<TenantSettingsResponse>("/settings"),
    enabled: isTeacher,
  });

  // The display name and the academy draft share one save bar; null = unchanged from what is stored.
  const [savedName, setSavedName] = useState<string | null>(null);
  const baseName = savedName ?? shell?.person.name ?? "";
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const name = nameDraft ?? baseName;
  const base = useMemo(() => (settings.data ? toDraft(settings.data) : null), [settings.data]);
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const academy = draft ?? base;
  const edit = (change: (d: SettingsDraft) => void) =>
    setDraft((prev) => {
      const next = structuredClone(prev ?? base!);
      change(next);
      return next;
    });

  const nameChanged = name.trim() !== baseName;
  const patch = base && academy ? settingsPatch(base, academy) : null;
  const dirty = nameChanged || patch !== null;
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const errors = tried && academy ? draftErrors(academy) : new Set<string>();
  const nameBad = tried && !name.trim();

  // Images go up as soon as they are picked; the save bar then stores their ids. Previews are local until then.
  const [uploading, setUploading] = useState<ImageSlot | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const imageUrl = (slot: ImageSlot) => {
    const id = slot === "imageAssetId" ? academy?.hero.imageAssetId : academy?.branding[slot];
    if (!id) return null;
    return (
      previews[id] ??
      (settings.data && savedAsset(settings.data, slot) === id
        ? settings.data.urls[URL_OF[slot]]
        : null)
    );
  };
  const onImage = async (slot: ImageSlot, file: File) => {
    const refused = checkFile(file, "public");
    if (refused)
      return toast(
        t(`refused.${refused}`, {
          name: file.name,
          limit: size(UPLOAD_LIMITS[fileMime(file)] ?? 0),
        }),
      );
    setUploading(slot);
    try {
      const asset = await sendFile(
        file,
        "public",
        { api: fetchApi, put: putToStorage },
        () => {},
        new AbortController().signal,
      );
      setPreviews((p) => ({ ...p, [asset.id]: URL.createObjectURL(file) }));
      edit(
        (d) =>
          void (slot === "imageAssetId"
            ? (d.hero.imageAssetId = asset.id)
            : (d.branding[slot] = asset.id)),
      );
    } catch {
      toast(t("uploadFailed", { name: file.name }));
    } finally {
      setUploading(null);
    }
  };

  const undo = () => {
    setNameDraft(null);
    setDraft(null);
    setTried(false);
  };
  const save = async () => {
    setTried(true);
    if (!name.trim() || (academy && draftErrors(academy).size)) {
      toast(t("save.check"));
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    setSaving(true);
    try {
      if (nameChanged) {
        await fetchApi("/auth/update-user", { name: name.trim() });
        setSavedName(name.trim());
        setNameDraft(null);
      }
      if (patch) {
        client.setQueryData(
          SETTINGS_KEY,
          await fetchApi<TenantSettingsResponse>("/settings", patch, "PATCH"),
        );
        setDraft(null);
      }
      setTried(false);
      toast(t("save.done"), { icon: <Check /> });
      router.refresh(); // the shell shows the new names
    } catch (e) {
      const reason =
        e instanceof ApiError ? (e.body as { reason?: string } | null)?.reason : undefined;
      toast(t(reason === "ASSET_NOT_USABLE" ? "save.badImage" : "save.failed"));
    } finally {
      setSaving(false);
    }
  };

  // "Leave the page?" while there are unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // The top bar's "Academy settings" link opens /profile#academy; the section appears only once the settings load.
  const loaded = academy !== null;
  useEffect(() => {
    if (loaded && location.hash === "#academy")
      document.getElementById("academy")?.scrollIntoView();
  }, [loaded]);

  if (!shell) return null;

  const you = [
    { id: "me", icon: UserRound, label: t("toc.me") },
    { id: "security", icon: KeyRound, label: t("toc.security") },
    { id: "notifications", icon: Bell, label: t("toc.notifications") },
  ];
  const academyLinks = [
    { id: "academy", icon: Palette, label: t("toc.brand") },
    { id: "home", icon: PanelsTopLeft, label: t("toc.home") },
    { id: "pages", icon: FileText, label: t("toc.pages") },
    { id: "contact", icon: Phone, label: t("toc.contact") },
    { id: "general", icon: Settings, label: t("toc.general") },
  ];

  return (
    <>
      <div className="mt-[22px] grid grid-cols-[240px_minmax(0,1fr)] items-start gap-[22px] max-[1050px]:grid-cols-1">
        {/* Remounted once the academy sections exist, so it watches them too. */}
        <Toc
          key={String(loaded)}
          groups={[
            { label: t("toc.you"), links: you },
            ...(isTeacher ? [{ label: t("toc.academy"), links: academyLinks }] : []),
          ]}
        />
        <div className="grid min-w-0 gap-[18px] pb-24">
          <MeSection name={name} onName={setNameDraft} error={nameBad} />
          <SecuritySection />
          <NotificationsSection />
          {!isTeacher ? (
            <Card className="grid justify-items-center gap-2.5 p-8 text-center">
              <span className="grid size-10 place-items-center rounded-xl bg-sun-tint">
                <Lock aria-hidden className="size-5" />
              </span>
              <h2 className="font-display text-[19px] font-bold">{t("wall.title")}</h2>
              <p className="max-w-[48ch] text-ink-2">{t("wall.body")}</p>
            </Card>
          ) : settings.isError ? (
            <ErrorState kind={500} onRetry={() => void settings.refetch()} />
          ) : !academy ? (
            <Skeleton aria-label={t("loading")} className="h-[420px] rounded-card" />
          ) : (
            <AcademySections
              draft={academy}
              edit={edit}
              errors={errors}
              siteHost={settings.data!.siteHost}
              imageUrl={imageUrl}
              uploading={uploading}
              onImage={onImage}
            />
          )}
        </div>
      </div>

      {dirty && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[70px] z-35 flex justify-center px-3">
          <div className="pointer-events-auto flex animate-in items-center gap-3.5 rounded-2xl bg-ink py-2.5 ps-[18px] pe-2.5 text-paper shadow-raised fade-in slide-in-from-bottom-2 max-[680px]:flex-wrap max-[680px]:justify-center">
            <span role="status">{t("save.unsaved")}</span>
            <Button
              variant="ghost"
              className="min-h-[42px] px-4 text-[15px] text-paper not-disabled:hover:bg-paper/10"
              onClick={undo}
              disabled={saving}
            >
              {t("save.undo")}
            </Button>
            <Button
              className="min-h-[42px] px-4 text-[15px]"
              onClick={save}
              busy={saving}
              disabled={uploading !== null}
            >
              {t("save.save")}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
