export type BrasilInstallPlatform = "ios" | "android" | "desktop";
export type BrasilInstallPrompt = {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function brasilInstallPlatform(userAgent: string, platform: string, maxTouchPoints: number): BrasilInstallPlatform {
  if (/iPad|iPhone|iPod/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1)) return "ios";
  return /Android/i.test(userAgent) ? "android" : "desktop";
}

export async function requestBrasilInstall(platform: BrasilInstallPlatform, pending: { current: BrasilInstallPrompt | null }) {
  if (platform === "ios" || !pending.current) return "instructions" as const;
  const prompt = pending.current;
  pending.current = null;
  try {
    // Invoke synchronously from the click, before any await, to retain user activation.
    await prompt.prompt();
    return (await prompt.userChoice).outcome;
  } catch {
    return "unavailable" as const;
  }
}
