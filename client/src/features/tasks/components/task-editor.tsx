"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { LinkIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** Steps and resources look the same on the new-task page and on a task's page. */
export interface EditorStep {
  key: string;
  title: string;
  done: boolean;
}

export interface EditorResource {
  key: string;
  label: string;
  url: string | null;
}

export function isWebLink(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function Section({ title, hint, children, aside }: { title: string; hint?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function StepList({
  steps,
  onToggle,
  onRemove,
  onAdd,
  disabled,
}: {
  steps: EditorStep[];
  onToggle?: (key: string, done: boolean) => void;
  onRemove: (key: string) => void;
  onAdd: (title: string) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const add = (e: FormEvent) => {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    onAdd(title);
    setDraft("");
  };

  return (
    <div className="flex flex-col gap-2">
      {steps.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border bg-white">
          {steps.map((step) => (
            <li key={step.key} className="group flex items-center gap-3 px-3 py-2">
              {onToggle ? (
                <Checkbox
                  checked={step.done}
                  onCheckedChange={(v) => onToggle(step.key, v === true)}
                  aria-label={`Done: ${step.title}`}
                  disabled={disabled}
                />
              ) : (
                <span className="size-4 rounded-[4px] border border-dashed" aria-hidden />
              )}
              <span className={cn("flex-1 text-sm", step.done && "text-muted-foreground line-through")}>{step.title}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 opacity-60 group-hover:opacity-100"
                onClick={() => onRemove(step.key)}
                aria-label={`Remove step ${step.title}`}
                disabled={disabled}
              >
                <Trash2Icon className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex gap-2">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a step" maxLength={200} aria-label="New step" />
        <Button type="submit" variant="outline" disabled={disabled || !draft.trim()}>
          <PlusIcon className="size-4" /> Add
        </Button>
      </form>
    </div>
  );
}

export function ResourceList({
  resources,
  onRemove,
  onAdd,
  disabled,
}: {
  resources: EditorResource[];
  onRemove: (key: string) => void;
  onAdd: (label: string, url: string | null) => void;
  disabled?: boolean;
}) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const badUrl = url.trim() !== "" && !isWebLink(url.trim());

  const add = (e: FormEvent) => {
    e.preventDefault();
    const name = label.trim() || url.trim();
    if (!name || badUrl) return;
    onAdd(name, url.trim() || null);
    setLabel("");
    setUrl("");
  };

  return (
    <div className="flex flex-col gap-2">
      {resources.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border bg-white">
          {resources.map((r) => (
            <li key={r.key} className="group flex items-center gap-3 px-3 py-2 text-sm">
              <LinkIcon className="size-4 shrink-0 text-muted-foreground" />
              {r.url ? (
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate text-primary hover:underline">
                  {r.label}
                </a>
              ) : (
                <span className="flex-1 truncate">{r.label}</span>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 opacity-60 group-hover:opacity-100"
                onClick={() => onRemove(r.key)}
                aria-label={`Remove resource ${r.label}`}
                disabled={disabled}
              >
                <Trash2Icon className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Name (e.g. Chapter 4)" maxLength={200} aria-label="Resource name" />
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://… (optional)"
          maxLength={2000}
          aria-label="Resource link"
          aria-invalid={badUrl}
        />
        <Button type="submit" variant="outline" disabled={disabled || badUrl || !(label.trim() || url.trim())}>
          <PlusIcon className="size-4" /> Add
        </Button>
      </form>
      {badUrl && <p className="text-xs text-destructive">A link starts with http:// or https://</p>}
    </div>
  );
}
