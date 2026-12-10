"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ChevronRightIcon } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { errorDetail } from "@/lib/errors";
import { toDateKey } from "@/lib/dates";
import { paths } from "@/config/local-paths";
import { useCreateTask } from "../api/use-task";
import { ResourceList, Section, StepList, type EditorResource, type EditorStep } from "./task-editor";

let nextKey = 0;
const key = () => `new-${nextKey++}`;

export function NewTaskForm() {
  const router = useRouter();
  const params = useSearchParams();
  const today = toDateKey(new Date());
  const asked = params.get("date");
  const create = useCreateTask();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(asked && asked >= today ? asked : today);
  const [minutes, setMinutes] = useState("30");
  const [steps, setSteps] = useState<EditorStep[]>([]);
  const [resources, setResources] = useState<EditorResource[]>([]);

  const duration = Number(minutes);
  const validDuration = Number.isInteger(duration) && duration >= 1 && duration <= 1440;
  const canSave = title.trim() !== "" && date >= today && validDuration && !create.isPending;

  const save = () => {
    create.mutate(
      {
        title: title.trim(),
        description: description.trim() || null,
        date,
        min_duration: duration,
        steps: steps.map((s) => ({ title: s.title })),
        resources: resources.map((r) => ({ label: r.label, url: r.url })),
      },
      {
        onSuccess: (task) => {
          toast.success("Task added to your backlog");
          router.push(paths.tasks.detail.getHref(task.id));
        },
        onError: (e) => toast.error(errorDetail(e, "Could not add the task")),
      }
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <nav className="flex items-center gap-1 text-[13px] text-muted-foreground">
        <Link href={paths.backlog.getHref()} className="hover:text-foreground">Backlog</Link>
        <ChevronRightIcon className="size-3.5" />
        <span className="text-foreground">New task</span>
      </nav>
      <Card className="shadow-[0_8px_30px_-12px_oklch(0.2_0.01_260/0.12)]">
        <CardHeader>
          <CardTitle className="text-lg">New task</CardTitle>
          <CardDescription>A one-off piece of work. It goes to your backlog on the day you pick, and you book it on the calendar when you want.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="task-title">Title</Label>
              <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What do you need to do?" maxLength={200} autoFocus />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="task-description">Description</Label>
              <Textarea
                id="task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Context, what done looks like…"
                maxLength={1000}
                rows={3}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="task-date">Backlog day</Label>
                <Input id="task-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="task-minutes">Time needed (minutes)</Label>
                <Input id="task-minutes" type="number" min={1} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} aria-invalid={!validDuration} />
              </div>
            </div>
          </div>

          <Section title="Steps" hint="Break it into things you can tick off.">
            <StepList
              steps={steps}
              onAdd={(t) => setSteps((s) => [...s, { key: key(), title: t, done: false }])}
              onRemove={(k) => setSteps((s) => s.filter((x) => x.key !== k))}
            />
          </Section>

          <Section title="Resources" hint="Links, chapters, files you'll need.">
            <ResourceList
              resources={resources}
              onAdd={(label, url) => setResources((r) => [...r, { key: key(), label, url }])}
              onRemove={(k) => setResources((r) => r.filter((x) => x.key !== k))}
            />
          </Section>
        </CardContent>
        <CardFooter className="justify-end gap-2 border-t bg-muted/30 pt-4">
          <Button variant="ghost" asChild>
            <Link href={paths.backlog.getHref()}>Cancel</Link>
          </Button>
          <Button onClick={save} disabled={!canSave}>
            {create.isPending ? "Adding…" : "Add task"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
