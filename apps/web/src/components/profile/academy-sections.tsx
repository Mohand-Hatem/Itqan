"use client";

import { MAX_DEFAULT_DEVICES } from "@itqan/shared";
import {
  FileText,
  Globe,
  Image as ImageIcon,
  PanelsTopLeft,
  Palette,
  Phone,
  Settings,
  TriangleAlert,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef } from "react";
import { FieldError } from "@/components/auth/fields";
import { ItqanMark } from "@/components/shell/itqan-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { darkTextReads, INK, type SettingsDraft, textOn } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { field, grid2, hint, Section, softRow } from "./profile-parts";

// profile.html, the academy parts (teacher only): GET/PATCH /settings through the save bar.

export type ImageSlot = "logoAssetId" | "faviconAssetId" | "imageAssetId";

export type AcademyProps = {
  draft: SettingsDraft;
  edit: (change: (d: SettingsDraft) => void) => void;
  /** Paths the API would refuse ("branding.primaryColor"…), shown once Save was pressed. */
  errors: Set<string>;
  siteHost: string;
  imageUrl: (slot: ImageSlot) => string | null;
  uploading: ImageSlot | null;
  onImage: (slot: ImageSlot, file: File) => void;
};

const HEX = /^#[0-9a-fA-F]{6}$/;
/** The public bucket takes images only (the API checks it again). */
const IMAGES = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
const textarea =
  "min-h-30 w-full rounded-ctl border-2 border-line bg-paper px-4 py-3 text-[15px] leading-[1.7] text-ink outline-none resize-y hover:border-[#d9c69a] focus:border-ink focus:bg-white focus:shadow-[0_0_0_4px_var(--sun-tint)] aria-invalid:border-coral aria-invalid:shadow-[0_0_0_4px_var(--coral-tint)]";

/** aria-invalid and aria-describedby for a field the API would refuse. */
const invalid = (errors: Set<string>, path: string) =>
  errors.has(path) ? { "aria-invalid": true as const, "aria-describedby": `err-${path}` } : {};

function Err({
  errors,
  path,
  children,
}: {
  errors: Set<string>;
  path: string;
  children: React.ReactNode;
}) {
  return <FieldError id={`err-${path}`}>{errors.has(path) && children}</FieldError>;
}

/** profile.html `.upl`: the picture, what it is, and Replace (or Upload). */
function ImagePick({
  slot,
  label,
  note,
  p,
}: {
  slot: ImageSlot;
  label: string;
  note: string;
  p: AcademyProps;
}) {
  const t = useTranslations("profile.academy");
  const input = useRef<HTMLInputElement>(null);
  const url = p.imageUrl(slot);
  return (
    <div className="flex items-center gap-3.5 rounded-[14px] border-2 border-dashed border-[#D9C69A] bg-[#FFFBF2] p-3 max-[680px]:flex-wrap">
      <span className="grid size-16 flex-none place-items-center overflow-hidden rounded-[14px] border-2 border-line bg-paper">
        {url ? (
          <img src={url} alt="" className="size-full object-cover" />
        ) : slot === "imageAssetId" ? (
          <ImageIcon aria-hidden className="size-7 text-ink-3" />
        ) : (
          <ItqanMark className="size-11" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block text-[14.5px]">{label}</b>
        <small className="block text-[12.5px] text-ink-2">{note}</small>
      </div>
      <Button
        variant="light"
        size="sm"
        className="min-h-10 px-3 text-sm shadow-[0_2px_0_var(--ink)]"
        busy={p.uploading === slot}
        disabled={p.uploading !== null}
        onClick={() => input.current?.click()}
        aria-label={`${url ? t("replace") : t("upload")}: ${label}`}
      >
        {p.uploading === slot ? t("uploading") : url ? t("replace") : t("upload")}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        accept={IMAGES}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) p.onImage(slot, file);
          e.target.value = "";
        }}
      />
    </div>
  );
}

/** profile.html `.color`: the colour picker beside its #RRGGBB box. */
function ColorField({
  which,
  fallback,
  p,
}: {
  which: "primaryColor" | "secondaryColor";
  fallback: string;
  p: AcademyProps;
}) {
  const t = useTranslations("profile.academy");
  const value = p.draft.branding[which];
  const path = `branding.${which}`;
  return (
    <div className={field}>
      <Label htmlFor={which}>{t(which)}</Label>
      <div className="flex items-center gap-2.5">
        <input
          type="color"
          aria-label={t(`${which}Pick`)}
          value={HEX.test(value) ? value.toLowerCase() : fallback.toLowerCase()}
          onChange={(e) => p.edit((d) => void (d.branding[which] = e.target.value.toUpperCase()))}
          className="size-[54px] flex-none cursor-pointer rounded-[14px] border-2 border-line bg-paper p-1"
        />
        <Input
          id={which}
          value={value}
          maxLength={7}
          dir="ltr"
          placeholder={fallback}
          className="uppercase"
          onChange={(e) => p.edit((d) => void (d.branding[which] = e.target.value.trim()))}
          {...invalid(p.errors, path)}
        />
      </div>
      <Err errors={p.errors} path={path}>
        {t("colorError", { example: fallback })}
      </Err>
    </div>
  );
}

/** profile.html `#preview`: the website's top bar and hero in the chosen colours. Preview only. */
function Preview({ p }: { p: AcademyProps }) {
  const t = useTranslations("profile.academy");
  const { branding, hero, name } = p.draft;
  const main = HEX.test(branding.primaryColor) ? branding.primaryColor : "#FFC22E";
  const second = HEX.test(branding.secondaryColor) ? branding.secondaryColor : "#3F9D7B";
  const reads = darkTextReads(main);
  const logo = p.imageUrl("logoAssetId");
  return (
    <>
      <div
        aria-label={t("preview")}
        role="img"
        className="overflow-hidden rounded-2xl border-2 border-line"
      >
        <div className="flex items-center gap-2.5 border-b border-line bg-paper px-3.5 py-3 text-[13px]">
          {logo ? (
            <img
              src={logo}
              alt=""
              className="size-[30px] rounded-[9px] border-2 border-ink object-cover"
            />
          ) : (
            <span
              className="size-[30px] rounded-[9px] border-2 border-ink"
              style={{ background: main }}
            />
          )}
          <b className="min-w-0 truncate font-display text-[15px]">{name.trim() || "—"}</b>
          <span
            className="ms-auto shrink-0 rounded-[10px] border-2 border-ink px-3 whitespace-nowrap py-1.5 text-[12.5px] font-semibold"
            style={{ background: main, color: INK }}
          >
            {t("pvCode")}
          </span>
        </div>
        <div className="grid gap-1.5 px-[18px] py-[22px]" style={{ background: main, color: INK }}>
          <b className="font-display text-[22px] leading-[1.3]">{hero.title.trim() || "—"}</b>
          <span className="max-w-[46ch] text-[13.5px]">{hero.subtitle}</span>
          <i
            className="mt-1.5 justify-self-start rounded-[10px] px-3.5 py-[7px] text-[13px] font-semibold not-italic"
            style={{ background: second, color: textOn(second) }}
          >
            {t("pvStart")}
          </i>
        </div>
      </div>
      {reads ? (
        <p className="text-[12.5px] text-ink-2">{t("pvOk")}</p>
      ) : (
        <p className="flex gap-2 rounded-xl bg-coral-tint px-3 py-2.5 text-[13.5px] text-[#8E2A14]">
          <TriangleAlert aria-hidden className="mt-0.5 size-[18px] flex-none" />
          {t("pvBad")}
        </p>
      )}
    </>
  );
}

/** "12 / 120" beside a label. */
function Count({ value, max }: { value: string; max: number }) {
  const format = useFormatter();
  return (
    <span className="text-[13px] font-normal text-ink-3 tabular-nums">
      {format.number(value.length)} / {format.number(max)}
    </span>
  );
}

export function AcademySections(p: AcademyProps) {
  const t = useTranslations("profile.academy");
  const format = useFormatter();
  const { draft, edit, errors } = p;
  const origin = typeof window === "undefined" ? "https:" : window.location.protocol;

  return (
    <>
      <Section
        id="academy"
        icon={Palette}
        title={t("brand.title")}
        sub={t("brand.sub")}
        teacherOnly
      >
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl bg-blue-tint px-3.5 py-3 text-sm text-[#183A8C]">
          <Globe aria-hidden className="size-[18px] flex-none" />
          {t("brand.site")}
          <a
            href={`${origin}//${p.siteHost}`}
            target="_blank"
            rel="noreferrer"
            dir="ltr"
            className="font-semibold underline underline-offset-4"
          >
            {p.siteHost}
          </a>
        </div>
        <div className={field}>
          <Label htmlFor="s-name">{t("brand.name")}</Label>
          <Input
            id="s-name" dir="auto"
            value={draft.name}
            maxLength={120}
            onChange={(e) => edit((d) => void (d.name = e.target.value))}
            {...invalid(errors, "name")}
          />
          <Err errors={errors} path="name">
            {t("brand.nameError")}
          </Err>
        </div>
        <div className={grid2}>
          <ImagePick slot="logoAssetId" label={t("brand.logo")} note={t("brand.logoNote")} p={p} />
          <ImagePick
            slot="faviconAssetId"
            label={t("brand.favicon")}
            note={t("brand.faviconNote")}
            p={p}
          />
        </div>
        <div className={grid2}>
          <ColorField which="primaryColor" fallback="#FFC22E" p={p} />
          <ColorField which="secondaryColor" fallback="#3F9D7B" p={p} />
        </div>
        <Preview p={p} />
      </Section>

      <Section
        id="home"
        icon={PanelsTopLeft}
        title={t("home.title")}
        sub={t("home.sub")}
        teacherOnly
      >
        <div className={field}>
          <Label htmlFor="h-title">
            {t("home.headline")}
            <Count value={draft.hero.title} max={120} />
          </Label>
          <Input
            id="h-title" dir="auto"
            value={draft.hero.title}
            maxLength={120}
            onChange={(e) => edit((d) => void (d.hero.title = e.target.value))}
            {...invalid(errors, "hero.title")}
          />
          <Err errors={errors} path="hero.title">
            {t("tooLong")}
          </Err>
        </div>
        <div className={field}>
          <Label htmlFor="h-sub">
            {t("home.line")}
            <Count value={draft.hero.subtitle} max={300} />
          </Label>
          <textarea
            id="h-sub" dir="auto"
            value={draft.hero.subtitle}
            maxLength={300}
            className={cn(textarea, "min-h-20")}
            onChange={(e) => edit((d) => void (d.hero.subtitle = e.target.value))}
            {...invalid(errors, "hero.subtitle")}
          />
          <Err errors={errors} path="hero.subtitle">
            {t("tooLong")}
          </Err>
        </div>
        <ImagePick slot="imageAssetId" label={t("home.image")} note={t("home.imageNote")} p={p} />
      </Section>

      <Section id="pages" icon={FileText} title={t("pages.title")} sub={t("pages.sub")} teacherOnly>
        {(["about", "howItWorks"] as const).map((page) => {
          const path = page === "about" ? "pages.aboutHtml" : "pages.howItWorksHtml";
          return (
            <div key={page} className={field}>
              <Label htmlFor={`pg-${page}`}>{t(`pages.${page}`)}</Label>
              <textarea
                id={`pg-${page}`} dir="auto"
                value={draft.pages[page]}
                className={textarea}
                aria-describedby={`pg-hint-${page}`}
                onChange={(e) => edit((d) => void (d.pages[page] = e.target.value))}
                {...invalid(errors, path)}
              />
              <span id={`pg-hint-${page}`} className={hint}>
                {t("pages.hint")}
              </span>
              <Err errors={errors} path={path}>
                {t("pages.tooLong")}
              </Err>
            </div>
          );
        })}
      </Section>

      <Section
        id="contact"
        icon={Phone}
        title={t("contact.title")}
        sub={t("contact.sub")}
        teacherOnly
      >
        <div className={grid2}>
          {(["email", "whatsapp"] as const).map((k) => (
            <div key={k} className={field}>
              <Label htmlFor={`ct-${k}`}>
                {t(`contact.${k}`)}
                <span className="text-[13px] font-normal text-ink-3">{t("optional")}</span>
              </Label>
              <Input
                id={`ct-${k}`}
                type={k === "email" ? "email" : "text"}
                inputMode={k === "whatsapp" ? "tel" : undefined}
                dir="ltr"
                value={draft.contact[k]}
                maxLength={k === "email" ? 200 : 40}
                onChange={(e) => edit((d) => void (d.contact[k] = e.target.value))}
                {...invalid(errors, `contact.${k}`)}
              />
              <Err errors={errors} path={`contact.${k}`}>
                {t(k === "email" ? "contact.emailError" : "tooLong")}
              </Err>
            </div>
          ))}
        </div>
        <div className={grid2}>
          <div className={field}>
            <Label htmlFor="ct-phone">
              {t("contact.phone")}
              <span className="text-[13px] font-normal text-ink-3">{t("optional")}</span>
            </Label>
            <Input
              id="ct-phone"
              dir="ltr"
              inputMode="tel"
              value={draft.contact.phone}
              maxLength={40}
              onChange={(e) => edit((d) => void (d.contact.phone = e.target.value))}
            />
          </div>
          <div className={field}>
            <Label htmlFor="ct-address">
              {t("contact.address")}
              <span className="text-[13px] font-normal text-ink-3">{t("optional")}</span>
            </Label>
            <Input
              id="ct-address" dir="auto"
              value={draft.contact.address}
              maxLength={300}
              onChange={(e) => edit((d) => void (d.contact.address = e.target.value))}
            />
          </div>
        </div>
        <fieldset className="grid gap-2.5">
          <legend className="mb-2.5 text-[15px] font-semibold">{t("contact.social")}</legend>
          {(Object.keys(draft.social) as (keyof SettingsDraft["social"])[]).map((k) => (
            <div
              key={k}
              className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2.5 max-[680px]:grid-cols-1 max-[680px]:gap-1"
            >
              <label htmlFor={`so-${k}`} className="text-sm">
                {SOCIAL[k]}
              </label>
              <div className="grid gap-1.5">
                <Input
                  id={`so-${k}`}
                  dir="ltr"
                  inputMode="url"
                  placeholder="https://"
                  value={draft.social[k]}
                  maxLength={500}
                  className="min-h-[46px] text-[14.5px]"
                  onChange={(e) => edit((d) => void (d.social[k] = e.target.value.trim()))}
                  {...invalid(errors, `social.${k}`)}
                />
                <Err errors={errors} path={`social.${k}`}>
                  {t("contact.httpsError")}
                </Err>
              </div>
            </div>
          ))}
        </fieldset>
      </Section>

      <Section
        id="general"
        icon={Settings}
        title={t("general.title")}
        sub={t("general.sub")}
        teacherOnly
      >
        <div className={grid2}>
          <div className={field}>
            <span id="lbl-locale" className="text-[15px] font-semibold">
              {t("general.language")}
            </span>
            <Segmented
              value={draft.locale}
              onValueChange={(v) => edit((d) => void (d.locale = v as SettingsDraft["locale"]))}
              aria-labelledby="lbl-locale"
              className="flex"
            >
              <SegmentedItem value="ar" lang="ar" className="flex-1 justify-center">
                العربية
              </SegmentedItem>
              <SegmentedItem value="en" lang="en" className="flex-1 justify-center">
                English
              </SegmentedItem>
            </Segmented>
          </div>
          <div className={field}>
            <Label htmlFor="tz">{t("general.timezone")}</Label>
            <Input
              id="tz"
              dir="ltr"
              list="tz-list"
              value={draft.timezone}
              onChange={(e) => edit((d) => void (d.timezone = e.target.value.trim()))}
              {...invalid(errors, "timezone")}
              aria-describedby={errors.has("timezone") ? "err-timezone" : "tz-hint"}
            />
            <datalist id="tz-list">
              {ZONES.map((z) => (
                <option key={z} value={z} />
              ))}
            </datalist>
            <span id="tz-hint" className={hint}>
              {t("general.timezoneHint")}
            </span>
            <Err errors={errors} path="timezone">
              {t("general.timezoneError")}
            </Err>
          </div>
        </div>
        <div className={cn(softRow, "justify-between")}>
          <span>
            <b id="lbl-devices" className="block text-[14.5px]">
              {t("general.devices")}
            </b>
            <small className="block text-[12.5px] text-ink-2">
              {t("general.devicesHint", { max: MAX_DEFAULT_DEVICES })}
            </small>
          </span>
          <span
            role="group"
            aria-labelledby="lbl-devices"
            className="inline-flex items-center overflow-hidden rounded-xl border-2 border-line bg-paper"
          >
            {[-1, 1].map((step) => (
              <button
                key={step}
                type="button"
                aria-label={t(step < 0 ? "general.fewer" : "general.more")}
                disabled={
                  step < 0
                    ? draft.defaultMaxDevices <= 1
                    : draft.defaultMaxDevices >= MAX_DEFAULT_DEVICES
                }
                onClick={() => edit((d) => void (d.defaultMaxDevices += step))}
                className={cn(
                  "grid size-11 cursor-pointer place-items-center bg-paper text-xl text-ink hover:bg-sun-tint disabled:cursor-default disabled:text-ink-3 disabled:hover:bg-paper",
                  step > 0 && "order-last",
                )}
              >
                {step < 0 ? "−" : "+"}
              </button>
            ))}
            <output
              aria-live="polite"
              className="min-w-10 text-center text-base font-semibold tabular-nums"
            >
              {format.number(draft.defaultMaxDevices)}
            </output>
          </span>
        </div>
      </Section>
    </>
  );
}

const SOCIAL: Record<keyof SettingsDraft["social"], string> = {
  facebook: "Facebook",
  youtube: "YouTube",
  instagram: "Instagram",
  telegram: "Telegram",
  tiktok: "TikTok",
  x: "X",
};

/** Suggestions only; any IANA zone the browser knows is accepted. */
const ZONES = [
  "Africa/Cairo",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Kuwait",
  "Asia/Qatar",
  "Asia/Amman",
  "Europe/London",
];
