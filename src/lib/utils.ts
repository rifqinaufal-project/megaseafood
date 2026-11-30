import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind classes for the UI primitives and their consumers. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
