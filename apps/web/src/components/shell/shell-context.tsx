"use client";

import { createContext, useContext } from "react";
import type { ShellData } from "@/lib/shell-data";

const ShellDataContext = createContext<ShellData | null>(null);

/** The signed-in person and academy inside the shell; null outside it (root error page, /dev). */
export const ShellDataProvider = ShellDataContext.Provider;
export const useShellData = () => useContext(ShellDataContext);
