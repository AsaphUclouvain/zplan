"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Light, dark or the device's own setting, chosen in Settings.
 * next-themes puts the `dark` class on <html> before the first paint (no flash)
 * and keeps the choice in localStorage under "theme". Light is the default so
 * the app looks the way it was designed until the user picks otherwise.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
