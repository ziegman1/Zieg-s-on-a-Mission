export type JournalEntryView = {
  id: string;
  devotionId: string;
  plaintext: string;
  revision: number;
  updatedAt: string; // ISO
  createdAt: string;
  simulated: boolean;
};

export type JournalSaveResult =
  | { ok: true; entry: JournalEntryView }
  | {
      ok: false;
      error: string;
      status: number;
      code?:
        | "conflict"
        | "unauthorized"
        | "forbidden"
        | "disabled"
        | "invalid"
        | "unavailable"
        | "journal_consent_required";
      current?: JournalEntryView | null;
    };

export type JournalDeleteResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      status: number;
      code?: "unauthorized" | "forbidden" | "disabled" | "not_found" | "unavailable";
    };
