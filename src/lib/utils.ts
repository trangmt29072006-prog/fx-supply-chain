import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Gộp các class Tailwind CSS một cách an toàn, tránh xung đột class.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
