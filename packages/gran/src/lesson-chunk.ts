/** Chunk lesson body_text into ≤5 USSD screens of ≤maxChars each. */
export function chunkLessonForUssd(bodyText: string, maxChars = 182, maxScreens = 5): string[] {
  const normalized = bodyText.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return [];
  }

  const screens: string[] = [];
  let remaining = normalized;

  while (remaining.length > 0 && screens.length < maxScreens) {
    if (remaining.length <= maxChars) {
      screens.push(remaining);
      remaining = "";
      break;
    }

    let cut = remaining.lastIndexOf(" ", maxChars);
    if (cut < Math.floor(maxChars * 0.5)) {
      cut = maxChars;
    }
    screens.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }

  if (remaining.length > 0 && screens.length > 0) {
    const last = screens[screens.length - 1]!;
    const suffix = "…";
    screens[screens.length - 1] =
      `${last.slice(0, Math.max(0, maxChars - suffix.length))}${suffix}`;
  }

  return screens;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}
