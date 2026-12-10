"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarIcon, ChevronRightIcon, ClockIcon, ListChecksIcon, Trash2Icon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ProgressRing } from "@/components/progress-ring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorDetail } from "@/lib/errors";
import { formatMinutes, formatShortDay } from "@/lib/dates";
import { paths } from "@/config/local-paths";
import {
  useAddResource, useAddStep, useDeleteResource, useDeleteStep, useDeleteTask,
  useTask, useUpdateStep, useUpdateTask, type TaskDetail,
} from "../api/use-task";
import { ResourceList, Section, StepList } from "./task-editor";

const fail = (what: string) => (e: Error) => toast.error(errorDetail(e, `Could not ${what}`));

/** Title and description save when the field loses focus, like a document. */
function TaskFields({ task }: { task: TaskDetail }) {
  const update = useUpdateTask(task.id);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [minutes, setMinutes] = useState(String(task.min_duration));


  const saveTitle = () => {
    const t = title.trim();
    if (!t) return setTitle(task.title);
    if (t !== task.title) update.mutate({ title: t }, { onError: fail("rename the task") });
  };
  const saveDescription = () => {
    const d = description.trim();
    if (d !== (task.description ?? "")) update.mutate({ description: d || null }, { onError: fail("save the description") });
  };
  const saveMinutes = () => {
    const m = Number(minutes);
    if (!Number.isInteger(m) || m < 1 || m > 1440) return setMinutes(String(task.min_duration));
    if (m !== task.min_duration) {
      update.mutate(
        { min_duration: m },
        {
          onError: (e) => {
            setMinutes(String(task.min_duration));
            fail("change the time needed")(e);
          },
        }
      );
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Input
        aria-label="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={saveTitle}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        maxLength={200}
        className="h-auto border-transparent px-1 py-1 text-2xl font-semibold tracking-tight shadow-none hover:border-input focus-visible:border-input md:text-2xl"
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[13px] text-muted-foreground">
        <label className="inline-flex items-center gap-1.5">
          <ClockIcon className="size-3.5" />
          <Input
            aria-label="Time needed in minutes"
            type="number"
            min={1}
            max={1440}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            onBlur={saveMinutes}
            className="tabular h-7 w-20"
          />
          min needed
        </label>
      </div>
      <Textarea
        aria-label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        onBlur={saveDescription}
        placeholder="Add a description…"
        maxLength={1000}
        rows={3}
        className="resize-none border-transparent px-1 shadow-none hover:border-input focus-visible:border-input"
      />
    </div>
  );
}

export function TaskDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { data: task, isLoading, isError } = useTask(id);
  const addStep = useAddStep(id);
  const updateStep = useUpdateStep(id);
  const deleteStep = useDeleteStep(id);
  const addResource = useAddResource(id);
  const deleteResource = useDeleteResource(id);
  const deleteTask = useDeleteTask();

  if (isLoading) return <div className="flex flex-col gap-4"><div className="h-12 w-2/3 animate-pulse rounded-lg bg-muted" /><div className="h-48 animate-pulse rounded-xl bg-muted" /></div>;
  if (isError || !task) {
    return (
      <EmptyState
        icon={ListChecksIcon}
        title="This task doesn't exist anymore"
        action={<Link className="text-[13px] font-medium text-primary hover:underline" href={paths.backlog.getHref()}>Back to the backlog</Link>}
        className="py-20"
      />
    );
  }

  const done = task.steps.filter((s) => s.done).length;
  const pct = task.steps.length ? Math.round((100 * done) / task.steps.length) : 0;

  const remove = () => {
    if (!window.confirm(`Delete "${task.title}" with its steps and resources?`)) return;
    deleteTask.mutate(task.id, {
      onSuccess: () => {
        toast.success("Task deleted");
        router.push(paths.backlog.getHref());
      },
      onError: fail("delete the task"),
    });
  };

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <nav className="flex min-w-0 items-center gap-1 text-[13px] text-muted-foreground">
          <Link href={paths.backlog.getHref()} className="shrink-0 hover:text-foreground">Backlog</Link>
          <ChevronRightIcon className="size-3.5 shrink-0" />
          <span className="truncate text-foreground">{task.title}</span>
        </nav>
        <Button variant="ghost" size="sm" onClick={remove} disabled={deleteTask.isPending} className="hover:text-destructive">
          <Trash2Icon /> Delete
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-w-0 flex-col gap-8">
          {/* Keyed by the saved values: a change from the server resets the fields. */}
          <TaskFields key={`${task.title}|${task.description ?? ""}|${task.min_duration}`} task={task} />

          <Section
            title="Steps"
            hint="Tick them off as you go."
            aside={
              task.steps.length > 0 && (
                <span className="tabular text-xs text-muted-foreground">
                  {done} of {task.steps.length}
                </span>
              )
            }
          >
            <StepList
              steps={task.steps.map((s) => ({ key: s.id, title: s.title, done: s.done }))}
              onToggle={(stepId, value) => updateStep.mutate({ stepId, done: value }, { onError: fail("update the step") })}
              onRemove={(stepId) => deleteStep.mutate(stepId, { onError: fail("remove the step") })}
              onAdd={(title) => addStep.mutate(title, { onError: fail("add the step") })}
            />
          </Section>

          <Section title="Resources" hint="What you need at hand for this task.">
            <ResourceList
              resources={task.resources.map((r) => ({ key: r.id, label: r.label, url: r.url }))}
              onRemove={(resourceId) => deleteResource.mutate(resourceId, { onError: fail("remove the resource") })}
              onAdd={(label, url) => addResource.mutate({ label, url }, { onError: fail("add the resource") })}
            />
          </Section>
        </div>

        <aside className="flex flex-col gap-4">
          <div className="rounded-xl border bg-white p-4">
            <div className="flex items-center gap-3">
              <ProgressRing value={pct} size={44} stroke={4} showLabel />
              <div>
                <p className="text-[13px] font-medium">{task.steps.length === 0 ? "No steps yet" : pct === 100 ? "All steps done" : "In progress"}</p>
                <p className="tabular text-xs text-muted-foreground">
                  {task.steps.length ? `${done} of ${task.steps.length} steps` : "Split it into small steps"}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-col border-t pt-3 text-[13px]">
              <div className="flex items-center gap-3 py-1.5">
                <span className="flex w-20 items-center gap-2 text-muted-foreground"><CalendarIcon className="size-3.5" /> Date</span>
                <span className="tabular">{formatShortDay(task.date)}</span>
              </div>
              <div className="flex items-center gap-3 py-1.5">
                <span className="flex w-20 items-center gap-2 text-muted-foreground"><ClockIcon className="size-3.5" /> Planned</span>
                <span className="tabular">{formatMinutes(task.min_duration)}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
