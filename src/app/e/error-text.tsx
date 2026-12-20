"use client";

import { createContext, useContext, type ReactNode } from "react";

/** The guest error page's words in each guest language, read from the URL by `src/app/e/error.tsx`. */
export type ErrorTexts = Record<string, { title: string; body: string; retry: string }>;

const Ctx = createContext<ErrorTexts>({});

// The guest layout must stay static (no cookies), so it hands the error page all three languages' few words up front.
export function ErrorTextProvider({ texts, children }: { texts: ErrorTexts; children: ReactNode }) {
  return <Ctx.Provider value={texts}>{children}</Ctx.Provider>;
}

export const useErrorTexts = () => useContext(Ctx);
