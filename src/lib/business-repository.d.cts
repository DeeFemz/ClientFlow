import type { BusinessSettings } from "./business-settings";

type Snapshot = { version: number; records: unknown[] };
declare const repository: {
  read(): Promise<Snapshot>;
  change(method: string, type: string, id: string, input: Record<string, unknown>): Promise<Snapshot>;
  getSettings(): Promise<BusinessSettings>;
  saveSettings(input: Record<string, unknown>): Promise<BusinessSettings>;
};
export = repository;
