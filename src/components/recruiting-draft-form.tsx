"use client";

import type { FormHTMLAttributes, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { RecruitingDraftRecord, RecruitingDraftStatus, RecruitingDraftValue } from "@/features/recruiting/types";
import { cn } from "@/lib/utils";

type FormAction =
  | string
  | ((formData: FormData) => void | Promise<void>);

type RecruitingDraftFormProps = {
  action: FormAction;
  children: ReactNode;
  className?: string;
  draftKey: string;
  successParam?: string;
  formProps?: Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "className" | "children">;
};

function storageKeyFor(draftKey: string) {
  return `recruiting:draft:${draftKey}`;
}

function submittedKeyFor(draftKey: string) {
  return `recruiting:draft:submitted:${draftKey}`;
}

function normalizeDraftValue(value: FormDataEntryValue[]) {
  const normalized = value.map((entry) => String(entry));
  return normalized.length <= 1 ? normalized[0] ?? "" : normalized;
}

function serializeForm(form: HTMLFormElement) {
  const formData = new FormData(form);
  const grouped = new Map<string, FormDataEntryValue[]>();

  for (const [key, value] of formData.entries()) {
    const existing = grouped.get(key) ?? [];
    existing.push(value);
    grouped.set(key, existing);
  }

  return [...grouped.entries()].reduce<Record<string, RecruitingDraftValue>>((result, [key, values]) => {
    result[key] = normalizeDraftValue(values);
    return result;
  }, {});
}

function resolveNamedElements(form: HTMLFormElement, fieldName: string) {
  const namedItem = form.elements.namedItem(fieldName);

  if (!namedItem) {
    return [];
  }

  if (typeof RadioNodeList !== "undefined" && namedItem instanceof RadioNodeList) {
    const controls: Array<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement> = [];

    for (let index = 0; index < namedItem.length; index += 1) {
      const element = namedItem.item(index) as Element | null;

      if (
        element instanceof HTMLInputElement
        || element instanceof HTMLTextAreaElement
        || element instanceof HTMLSelectElement
      ) {
        controls.push(element);
      }
    }

    return controls;
  }

  if (
    namedItem instanceof HTMLInputElement
    || namedItem instanceof HTMLTextAreaElement
    || namedItem instanceof HTMLSelectElement
  ) {
    return [namedItem];
  }

  return [];
}

function applyDraft(form: HTMLFormElement, values: Record<string, RecruitingDraftValue>) {
  for (const [fieldName, storedValue] of Object.entries(values)) {
    const elements = resolveNamedElements(form, fieldName);

    if (elements.length === 0) {
      continue;
    }

    const valuesArray = Array.isArray(storedValue) ? storedValue : [storedValue];

    for (const element of elements) {
      const input = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

      if (input instanceof HTMLInputElement && (input.type === "checkbox" || input.type === "radio")) {
        input.checked = valuesArray.includes(input.value);
      } else if ("value" in input) {
        input.value = valuesArray[0] ?? "";
      }
    }
  }
}

function discardStoredDraft(draftKey: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(storageKeyFor(draftKey));
  window.sessionStorage.removeItem(submittedKeyFor(draftKey));
}

export function RecruitingDraftForm({
  action,
  children,
  className,
  draftKey,
  successParam = "status",
  formProps
}: RecruitingDraftFormProps) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const saveTimeout = useRef<number | null>(null);
  const [draftStatus, setDraftStatus] = useState<RecruitingDraftStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [recovered, setRecovered] = useState(false);
  const hasBrowserStorage = useMemo(
    () => typeof window !== "undefined" && "localStorage" in window,
    []
  );

  useEffect(() => {
    if (!hasBrowserStorage || !formRef.current) {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const status = params.get(successParam);
    const submittedKey = submittedKeyFor(draftKey);

    if (status === "success" && window.sessionStorage.getItem(submittedKey) === "1") {
      discardStoredDraft(draftKey);
      setDraftStatus("idle");
      setRecovered(false);
      setLastSavedAt(null);
      return;
    }

    if (status === "error") {
      window.sessionStorage.removeItem(submittedKey);
    }

    const raw = window.localStorage.getItem(storageKeyFor(draftKey));

    if (!raw) {
      return;
    }

    try {
      const record = JSON.parse(raw) as RecruitingDraftRecord;
      applyDraft(formRef.current, record.values);
      setLastSavedAt(record.updatedAt);
      setRecovered(true);
      setDraftStatus("recovered");
    } catch {
      discardStoredDraft(draftKey);
    }
  }, [draftKey, hasBrowserStorage, successParam]);

  useEffect(() => {
    if (!hasBrowserStorage || !formRef.current) {
      return;
    }

    const form = formRef.current;

    const saveDraft = () => {
      const record: RecruitingDraftRecord = {
        key: draftKey,
        values: serializeForm(form),
        updatedAt: new Date().toISOString()
      };

      window.localStorage.setItem(storageKeyFor(draftKey), JSON.stringify(record));
      setLastSavedAt(record.updatedAt);
      setRecovered(false);
      setDraftStatus("saved");
    };

    const scheduleSave = () => {
      setDraftStatus("dirty");

      if (saveTimeout.current !== null) {
        window.clearTimeout(saveTimeout.current);
      }

      setDraftStatus("saving");
      saveTimeout.current = window.setTimeout(saveDraft, 450);
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (draftStatus === "saving" || draftStatus === "dirty") {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (draftStatus !== "saving" && draftStatus !== "dirty") {
        return;
      }

      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }

      const link = target.closest("a[href]");

      if (!link || link.getAttribute("href")?.startsWith("#")) {
        return;
      }

      const confirmed = window.confirm(
        "You have unsaved changes that are still being saved locally. Leave this page?"
      );

      if (!confirmed) {
        event.preventDefault();
      }
    };

    form.addEventListener("input", scheduleSave);
    form.addEventListener("change", scheduleSave);
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleDocumentClick, true);

    return () => {
      form.removeEventListener("input", scheduleSave);
      form.removeEventListener("change", scheduleSave);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleDocumentClick, true);

      if (saveTimeout.current !== null) {
        window.clearTimeout(saveTimeout.current);
      }
    };
  }, [draftKey, draftStatus, hasBrowserStorage]);

  const handleSubmitCapture = () => {
    if (!hasBrowserStorage) {
      return;
    }

    window.sessionStorage.setItem(submittedKeyFor(draftKey), "1");
    setDraftStatus("saved");
  };

  return (
    <form
      ref={formRef}
      action={action}
      className={cn("stack-form", className)}
      onSubmitCapture={handleSubmitCapture}
      {...formProps}
    >
      <div className="draft-status-banner">
        <div>
          <strong>Draft state:</strong>{" "}
          {draftStatus === "recovered"
            ? "Recovered from local draft"
            : draftStatus === "saving"
              ? "Saving locally"
              : draftStatus === "saved"
                ? "Draft saved"
                : draftStatus === "dirty"
                  ? "Unsaved edits"
                  : "No local draft yet"}
        </div>
        <div className="draft-status-actions">
          <span>{lastSavedAt ? `Last saved ${new Date(lastSavedAt).toLocaleString()}` : "Autosave ready"}</span>
          <button
            type="button"
            className="button-secondary"
            onClick={() => {
              discardStoredDraft(draftKey);
              setDraftStatus("idle");
              setRecovered(false);
              setLastSavedAt(null);
              formRef.current?.reset();
            }}
          >
            {recovered ? "Discard Recovered Draft" : "Clear Draft"}
          </button>
        </div>
      </div>
      {children}
    </form>
  );
}
