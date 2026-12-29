import { Trophy, Flag, NotebookPen, Rocket } from "lucide-react";

export const APP_VERSION = "1.0.0";

export const kinds = ["Note", "Release", "Achievement", "Milestone"] as const;
export const labels = [
  "Notes",
  "Release notes",
  "Achievements",
  "Milestones",
] as const;
export const icons = [NotebookPen, Rocket, Trophy, Flag] as const;

export const MAX_TITLE_LENGTH = 120;
export const MAX_BODY_LENGTH = 5000;
export const EXCERPT_LIMIT = 200;

export const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export type Entry = {
  id: string;
  title: string;
  clock: string;
  day: string;
  body: string;
  shared: number;
  kind: string;
};

export type Stat = {
  day: string;
  kind: string;
  n: number;
};

export type EntriesResponse = {
  page: number;
  pages: number;
  total: number;
  rows: Entry[];
};

export function isValidKind(kind: string): boolean {
  return kinds.includes(kind as (typeof kinds)[number]);
}

export function kindIndex(kind: string): number {
  const idx = kinds.indexOf(kind as (typeof kinds)[number]);
  return idx >= 0 ? idx : 0;
}

export function isValidEntryId(id: string): boolean {
  return typeof id === "string" && UUID_PATTERN.test(id);
}
