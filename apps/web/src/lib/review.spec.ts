import { describe, expect, it } from "vitest";
import {
  filePreviewKind,
  formatTimecode,
  frameTimestamps,
  isDownloadOnlyMime,
  lastMinuteStart,
  mimeLabel,
  parsePageInput,
  stepZoom,
} from "./review";

describe("review helpers", () => {
  it("classifies file preview kinds and download-only mime types", () => {
    expect(filePreviewKind("application/pdf")).toBe("pdf");
    expect(filePreviewKind("image/png")).toBe("image");
    expect(filePreviewKind("image/webp")).toBe("image");
    expect(filePreviewKind("application/vnd.openxmlformats-officedocument.presentationml.presentation")).toBe("slides");
    expect(filePreviewKind("application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe("doc");

    expect(isDownloadOnlyMime("application/pdf")).toBe(false);
    expect(isDownloadOnlyMime("image/jpeg")).toBe(false);
    expect(isDownloadOnlyMime("application/vnd.openxmlformats-officedocument.presentationml.presentation")).toBe(true);
    expect(isDownloadOnlyMime("application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe(true);
  });

  it("formats readable mime labels", () => {
    expect(mimeLabel("application/pdf")).toBe("PDF");
    expect(mimeLabel("image/png")).toBe("PNG");
    expect(mimeLabel("video/mp4")).toBe("MP4");
    expect(mimeLabel("application/vnd.openxmlformats-officedocument.presentationml.presentation")).toBe("PowerPoint");
    expect(mimeLabel("application/vnd.openxmlformats-officedocument.wordprocessingml.document")).toBe("Word");
  });

  it("formats mm:ss and h:mm:ss timecodes cleanly", () => {
    expect(formatTimecode(0)).toBe("00:00");
    expect(formatTimecode(65)).toBe("01:05");
    expect(formatTimecode(3134)).toBe("52:14");
    expect(formatTimecode(3661)).toBe("1:01:01");
    expect(formatTimecode(-5)).toBe("00:00");
  });

  it("computes last minute and 5 frame jump timestamps", () => {
    expect(lastMinuteStart(3134)).toBe(3074);
    expect(lastMinuteStart(40)).toBe(0);
    expect(frameTimestamps(3134)).toEqual([0, 783, 1567, 2350, 3074]);
    expect(frameTimestamps(10)).toEqual([0, 2, 5, 7, 9]);
  });

  it("parses page numbers including Arabic-Indic digits and clamps to range", () => {
    expect(parsePageInput("٣", 6, 1)).toBe(3);
    expect(parsePageInput("99", 6, 1)).toBe(6);
    expect(parsePageInput("0", 6, 2)).toBe(1);
    expect(parsePageInput("abc", 6, 4)).toBe(4);
  });

  it("steps zoom within allowed presets and resets on 0", () => {
    expect(stepZoom(100, 1)).toBe(125);
    expect(stepZoom(200, 1)).toBe(200);
    expect(stepZoom(50, -1)).toBe(50);
    expect(stepZoom(150, 0)).toBe(100);
  });
});
