"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { BookmarkIcon, Link2Icon, PlusIcon, Trash2Icon } from "lucide-react";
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

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function Section({ title, hint, children, aside }: { title: string; hint?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-semibold">{title}</h2>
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
    <div className="overflow-hidden rounded-xl border bg-white">
      {steps.length > 0 && (
        <ul className="flex flex-col divide-y">
          {steps.map((step) => (
            <li key={step.key} className="group flex items-center gap-3 px-3 py-2 transition-colors hover:bg-muted/40">
              {onToggle ? (
                <Checkbox
                  checked={step.done}
                  onCheckedChange={(v) => onToggle(step.key, v === true)}
                  aria-label={`Done: ${step.title}`}
                  disabled={disabled}
                  className="size-[18px] rounded-full border-border-strong"
                />
              ) : (
                <span className="size-[18px] rounded-full border-[1.5px] border-dashed border-border-strong" aria-hidden />
              )}
              <span className={cn("flex-1 text-[13px] transition-colors", step.done && "text-subtle-foreground line-through decoration-border-strong")}>{step.title}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-60"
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
      <form onSubmit={add} className={cn("flex items-center gap-2 px-3 py-1.5", steps.length > 0 && "border-t")}>
        <PlusIcon className="size-[18px] shrink-0 text-subtle-foreground" />
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a step"
          maxLength={200}
          aria-label="New step"
          className="h-8 border-transparent px-0 shadow-none focus-visible:border-transparent focus-visible:ring-0"
        />
        <Button type="submit" size="xs" variant={draft.trim() ? "primary" : "ghost"} disabled={disabled || !draft.trim()}>
          Add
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
        <ul className="grid gap-2 sm:grid-cols-2">
          {resources.map((r) => (
            <li key={r.key} className="group flex items-center gap-3 rounded-xl border bg-white px-3 py-2.5 text-[13px] transition-colors hover:border-border-strong">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                {r.url ? <Link2Icon className="size-4" /> : <BookmarkIcon className="size-4" />}
              </span>
              {r.url ? (
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 hover:underline">
                  <span className="block truncate font-medium">{r.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{hostOf(r.url)}</span>
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
              )}
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-7 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-60"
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
          <PlusIcon /> Add
        </Button>
      </form>
      {badUrl && <p className="text-xs text-destructive">A link starts with http:// or https://</p>}
    </div>
  );
}
