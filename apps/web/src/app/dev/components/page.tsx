"use client";

// Dev-only gallery (404 in production, see ../layout.tsx): every base component in its design states, in the
// current language, to compare against screens/dashboard. The sample text lives here, not in the message files,
// because this page never ships.
import { useRouter } from "next/navigation";
import { useFormatter, useLocale } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Bell, BookOpen, ChevronDown, CircleAlert, Info, Languages, LibraryBig, Menu, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { ShellDataProvider } from "@/components/shell/shell-context";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { setLocale } from "@/i18n/actions";
import { computePermissions } from "@itqan/shared";
import { localeOf } from "@/i18n/locales";

const text = {
  ar: {
    title: "مكوّنات اللوحة", card: "اللوحة", switchTo: "English", buttons: "الأزرار", save: "حفظ التغييرات", cancel: "إلغاء",
    more: "عرض الكل", small: "إضافة", saving: "جارٍ الحفظ", disabled: "غير متاح", edit: "تعديل", notifications: "الإشعارات",
    add: "إضافة درس", fields: "الحقول", email: "البريد الإلكتروني", forgot: "نسيت كلمة المرور؟",
    emailHint: "نرسل إليه رابط الدخول", code: "رمز الدخول", codeErr: "الرمز غير صحيح. تأكد منه وحاول مرة أخرى.",
    remember: "تذكّرني على هذا الجهاز", chips: "الحالات", ok: "نشط", warn: "بانتظار المراجعة", bad: "موقوف",
    off: "مسودة", info: "جديد", banners: "التنبيهات", bannerTitle: "تم إرسال الطلب",
    bannerBody: "سيراجع المعلّم طلب الجهاز الجديد خلال يوم.", retry: "إعادة المحاولة", dangerTitle: "تعذّر تحميل الطلاب",
    dangerBody: "انقطع الاتصال بالخادم. حاول مرة أخرى بعد قليل.", panel: "آخر الطلبات", panelSub: "طلبات الأجهزة والخروج في آخر ٧ أيام",
    menus: "القوائم", actions: "إجراءات", rename: "إعادة التسمية", remove: "حذف الدورة", filter: "الحالة",
    all: "الكل", active: "نشط", paused: "موقوف", bellHead: "الإشعارات", markRead: "تحديد الكل كمقروء",
    bell1: "طلب جهاز جديد من سارة أحمد", bell1t: "قبل ٥ دقائق", seeAll: "عرض كل الإشعارات", drawer: "القائمة",
    drawerBody: "قائمة الهاتف تفتح من بداية القراءة.", close: "إغلاق", people: "الصور الرمزية",
    teacher: "معلّم", assistant: "مساعد", student: "طالب", loading: "التحميل", toast: "إظهار رسالة",
    toastMsg: "تم حفظ التغييرات", states: "الحالات الفارغة والأخطاء", emptyTitle: "لا توجد كورسات بعد",
    emptyBody: "ابدأ بكورس واحد، ثم أضف إليه الفصول والمحاضرات والملفات.", emptyAction: "أنشئ أول كورس",
    academy: "الفيزياء مع أ. كريم", assistantName: "نور عادل",
  },
  en: {
    title: "Dashboard components", card: "Panel", switchTo: "العربية", buttons: "Buttons", save: "Save changes", cancel: "Cancel",
    more: "See all", small: "Add", saving: "Saving", disabled: "Unavailable", edit: "Edit", notifications: "Notifications",
    add: "Add lesson", fields: "Fields", email: "Email", forgot: "Forgot password?",
    emailHint: "We send the sign-in link here", code: "Access code", codeErr: "That code is not right. Check it and try again.",
    remember: "Remember me on this device", chips: "Statuses", ok: "Active", warn: "Awaiting review", bad: "Paused",
    off: "Draft", info: "New", banners: "Banners", bannerTitle: "Request sent",
    bannerBody: "The teacher will review the new device within a day.", retry: "Try again", dangerTitle: "Could not load students",
    dangerBody: "The connection to the server dropped. Try again in a moment.", panel: "Latest requests", panelSub: "Device and sign-out requests in the last 7 days",
    menus: "Menus", actions: "Actions", rename: "Rename", remove: "Delete course", filter: "Status",
    all: "All", active: "Active", paused: "Paused", bellHead: "Notifications", markRead: "Mark all as read",
    bell1: "New device request from Sara Ahmed", bell1t: "5 minutes ago", seeAll: "See all notifications", drawer: "Menu",
    drawerBody: "The phone menu opens from the reading start.", close: "Close", people: "Avatars",
    teacher: "Teacher", assistant: "Assistant", student: "Student", loading: "Loading", toast: "Show a message",
    toastMsg: "Changes saved", states: "Empty and error states", emptyTitle: "No courses yet",
    emptyBody: "Start with one course, then add its chapters, lectures and files.", emptyAction: "Create the first course",
    academy: "Physics with Mr. Karim", assistantName: "Nour Adel",
  },
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </section>
  );
}

export default function ComponentsPage() {
  const locale = localeOf(useLocale());
  const t = text[locale];
  const format = useFormatter();
  const router = useRouter();
  const [switching, startSwitch] = useTransition();
  const [status, setStatus] = useState("all");

  return (
    <main className="mx-auto grid max-w-5xl gap-10 px-[clamp(16px,2.4vw,36px)] pt-8 pb-24">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[30px] font-extrabold">{t.title}</h1>
        <Button
          variant="light"
          size="sm"
          busy={switching}
          onClick={() => startSwitch(async () => { await setLocale(locale === "ar" ? "en" : "ar"); router.refresh(); })}
        >
          <Languages /> {t.switchTo}
        </Button>
      </header>

      <Section title={t.buttons}>
        <Button>{t.save}</Button>
        <Button variant="light">{t.cancel}</Button>
        <Button variant="ghost">{t.more}</Button>
        <Button size="sm"><Plus /> {t.small}</Button>
        <Button busy>{t.saving}</Button>
        <Button disabled>{t.disabled}</Button>
        <Button variant="icon" aria-label={t.edit}><Pencil /></Button>
        <Button variant="round" aria-label={t.notifications}>
          <Bell />
          <span className="absolute -end-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-[2.5px] border-cream bg-coral-strong px-1.5 text-[12.5px] leading-none font-bold text-white">{format.number(3)}</span>
        </Button>
        <Button variant="mint" aria-label={t.add}><Plus /></Button>
      </Section>

      <Section title={t.fields}>
        <div className="grid w-full max-w-md gap-[18px]">
          <div className="grid gap-2">
            <Label htmlFor="d-email">
              {t.email} <a href="#" className="py-[11px] text-sm font-medium text-blue">{t.forgot}</a>
            </Label>
            <Input id="d-email" type="email" dir="ltr" placeholder="name@example.com" aria-describedby="d-email-hint" />
            <p id="d-email-hint" className="text-[13.5px] text-ink-3">{t.emailHint}</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="d-code">{t.code}</Label>
            <Input id="d-code" defaultValue="AB12-CD34" dir="ltr" aria-invalid aria-describedby="d-code-err" />
            <p id="d-code-err" className="flex items-center gap-1.5 text-sm font-medium text-[#B8341A]">
              <CircleAlert className="size-4 shrink-0" /> {t.codeErr}
            </p>
          </div>
          <div className="flex items-start gap-3 py-2.5">
            <Checkbox id="d-remember" defaultChecked />
            <Label htmlFor="d-remember" className="text-[14.5px] leading-[1.55] font-normal text-ink-2">{t.remember}</Label>
          </div>
        </div>
      </Section>

      <Section title={t.chips}>
        <Badge variant="ok">{t.ok}</Badge>
        <Badge variant="warn">{t.warn}</Badge>
        <Badge variant="bad">{t.bad}</Badge>
        <Badge variant="off">{t.off}</Badge>
        <Badge variant="info">{t.info}</Badge>
      </Section>

      <Section title={t.banners}>
        <Alert>
          <Info className="text-blue" />
          <AlertTitle>{t.bannerTitle}</AlertTitle>
          <AlertDescription>{t.bannerBody}</AlertDescription>
        </Alert>
        <Alert variant="danger">
          <CircleAlert className="text-coral-strong" />
          <AlertTitle>{t.dangerTitle}</AlertTitle>
          <AlertDescription>
            <p>{t.dangerBody}</p>
            <Button size="sm" variant="light">{t.retry}</Button>
          </AlertDescription>
        </Alert>
      </Section>

      <Section title={t.card}>
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>{t.panel}</CardTitle>
            <Badge variant="warn">{t.warn}</Badge>
            <CardDescription>{t.panelSub}</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <Avatar kind="student" initial="س" />
            <span className="me-auto">{t.bell1}</span>
            <Button variant="icon" aria-label={t.more}><MoreHorizontal /></Button>
          </CardContent>
        </Card>
      </Section>

      <Section title={t.menus}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="light" size="sm">{t.actions} <ChevronDown className="size-[17px]" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem><Pencil /> {t.rename}</DropdownMenuItem>
            <DropdownMenuItem><BookOpen /> {t.more}</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="danger"><Trash2 /> {t.remove}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="light" size="sm">{t.filter} <ChevronDown className="size-[17px]" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>{t.filter}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={status} onValueChange={setStatus}>
              <DropdownMenuRadioItem value="all">{t.all}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="active">{t.active}</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="paused">{t.paused}</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="round" aria-label={t.notifications}><Bell /></Button>
          </PopoverTrigger>
          <PopoverContent>
            <div className="flex items-center justify-between gap-2.5 px-2.5 pt-2 pb-2.5">
              <b className="font-display text-[17px]">{t.bellHead}</b>
              <button className="px-1 py-1.5 text-[13.5px] font-semibold text-blue underline">{t.markRead}</button>
            </div>
            <a href="#" className="flex items-start gap-3 rounded-xl p-2.5 no-underline hover:bg-sun-tint">
              <span className="grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-blue-tint text-[#1F47B0]"><Info className="size-[18px]" /></span>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <b className="text-sm leading-[1.45] font-bold">{t.bell1}</b>
                <small className="text-[12.5px] text-ink-2">{t.bell1t}</small>
              </span>
            </a>
            <Separator className="my-1.5" />
            <a href="#" className="flex min-h-11 items-center justify-center rounded-[10px] text-[14.5px] font-semibold no-underline hover:bg-sun-tint">{t.seeAll}</a>
          </PopoverContent>
        </Popover>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="round" aria-label={t.drawer}><Menu /></Button>
          </SheetTrigger>
          <SheetContent className="gap-4 p-5">
            <SheetTitle>{t.drawer}</SheetTitle>
            <SheetDescription>{t.drawerBody}</SheetDescription>
            <SheetClose asChild>
              <Button size="sm" className="mt-auto">{t.close}</Button>
            </SheetClose>
          </SheetContent>
        </Sheet>
      </Section>

      <Section title={t.people}>
        <Avatar kind="teacher" initial="م" />
        <Avatar kind="assistant" initial="ع" />
        <Avatar kind="student" initial="س" />
        <Avatar initial={locale === "ar" ? "ن" : "N"} />
      </Section>

      <Section title={t.loading}>
        <div className="grid w-full max-w-md gap-3">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-24 w-full rounded-card" />
        </div>
        <Button variant="light" onClick={() => toast.success(t.toastMsg)}>{t.toast}</Button>
      </Section>

      <section className="grid gap-4">
        <h2 className="text-2xl font-extrabold">{t.states}</h2>
        <Card className="w-full max-w-md">
          <EmptyState icon={LibraryBig} title={t.emptyTitle} action={<Button size="sm">{t.emptyAction}</Button>}>
            {t.emptyBody}
          </EmptyState>
        </Card>
        {/* The 403 card names the signed-in assistant; inside the shell that comes from GET /me. */}
        <ShellDataProvider
          value={{
            academy: { name: t.academy, slug: "demo", logoUrl: null },
            person: { id: "00000000-0000-4000-8000-000000000002", name: t.assistantName, email: "nour@example.com", role: "assistant" },
            permissions: computePermissions(false, "assistant"),
          }}
        >
          <ErrorState kind={404} />
          <ErrorState kind={403} />
          <ErrorState kind={500} />
        </ShellDataProvider>
      </section>
    </main>
  );
}
