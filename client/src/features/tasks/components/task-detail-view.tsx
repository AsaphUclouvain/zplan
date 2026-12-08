"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeftIcon, CalendarIcon, ClockIcon, Trash2Icon } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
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
        className="h-auto border-transparent px-1 text-2xl font-semibold shadow-none hover:border-input focus-visible:border-input md:text-2xl"
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarIcon className="size-4" /> {formatShortDay(task.date)}
        </span>
        <label className="inline-flex items-center gap-1.5">
          <ClockIcon className="size-4" />
          <Input
            aria-label="Time needed in minutes"
            type="number"
            min={1}
            max={1440}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            onBlur={saveMinutes}
            className="h-7 w-20"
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

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !task) {
    return (
      <p className="text-sm text-muted-foreground">
        This task doesn&apos;t exist anymore. <Link className="text-primary hover:underline" href={paths.backlog.getHref()}>Back to the backlog</Link>
      </p>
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href={paths.backlog.getHref()} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" /> Backlog
        </Link>
        <Button variant="ghost" size="sm" onClick={remove} disabled={deleteTask.isPending} className="text-muted-foreground hover:text-destructive">
          <Trash2Icon className="size-4" /> Delete
        </Button>
      </div>

      <Card>
        <CardHeader>
          {/* Keyed by the saved values: a change from the server resets the fields. */}
          <TaskFields key={`${task.title}|${task.description ?? ""}|${task.min_duration}`} task={task} />
        </CardHeader>
        <CardContent className="flex flex-col gap-8">
          <Section
            title="Steps"
            hint="Tick them off as you go."
            aside={
              task.steps.length > 0 && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {done}/{task.steps.length} · {formatMinutes(task.min_duration)} planned
                </span>
              )
            }
          >
            {task.steps.length > 0 && <Progress value={pct} className="h-1.5" />}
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
        </CardContent>
      </Card>
    </div>
  );
}
