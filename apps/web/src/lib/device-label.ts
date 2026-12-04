// "Chrome on Android" from a user-agent string (requests.html shows devices and sessions this way).
// shortcut: covers the common browsers and systems only; anything else is "unknown". Use a UA library if staff need more.

const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/Android/, "Android"],
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "Mac"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

const first = (ua: string, list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1] ?? null;

/** { browser, os } names, each null when the user agent doesn't say. */
export function deviceParts(userAgent: string | null | undefined) {
  const ua = userAgent ?? "";
  return { browser: first(ua, BROWSERS), os: first(ua, SYSTEMS) };
}
