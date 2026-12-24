"use client";

import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { positionAt } from "@/lib/tasks";
import { STATUS_LABELS, STATUSES, type Project, type Status, type Task } from "@/lib/types";
import { TaskItem } from "./task-item";
import { useActions } from "./use-app";

type Props = { tasks: Task[]; projects: Project[]; onOpen: (task: Task) => void; draggable: boolean };

function useDragSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
}

function Items({ tasks, projects, onOpen, draggable }: Props) {
  return (
    <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
      <ul className="space-y-2">
        {tasks.map((t) => (
          <TaskItem key={t.id} task={t} project={projects.find((p) => p.id === t.projectId)} onOpen={onOpen} draggable={draggable} />
        ))}
      </ul>
    </SortableContext>
  );
}

export function TaskList(props: Props) {
  const { updateTask } = useActions();
  const sensors = useDragSensors();
  function onDragEnd({ active, over }: DragEndEvent) {
    const task = props.tasks.find((t) => t.id === active.id);
    const index = props.tasks.findIndex((t) => t.id === over?.id);
    if (!task || index < 0 || active.id === over?.id) return;
    void updateTask(task, { position: positionAt(props.tasks, task.id, index) });
  }
  return (
    <DndContext id="list" sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
      <Items {...props} />
    </DndContext>
  );
}

function Column({ status, ...props }: Props & { status: Status }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`column-${status}`}
      className={`min-h-48 rounded-xl border p-3 ${isOver ? "border-accent" : "border-line"}`}
    >
      <h2 id={`column-${status}`} className="mb-3 flex justify-between text-sm font-semibold">
        {STATUS_LABELS[status]}
        <span className="font-normal text-muted tabular-nums">{props.tasks.length}</span>
      </h2>
      <Items {...props} />
    </section>
  );
}

export function Board(props: Props) {
  const { updateTask } = useActions();
  const sensors = useDragSensors();
  const column = (status: Status) => props.tasks.filter((t) => t.status === status);

  function onDragEnd({ active, over }: DragEndEvent) {
    const task = props.tasks.find((t) => t.id === active.id);
    if (!task || !over || over.id === active.id) return;
    const target = props.tasks.find((t) => t.id === over.id);
    const status = target?.status ?? STATUSES.find((s) => s === over.id);
    if (!status) return;
    const list = column(status);
    const index = target ? list.indexOf(target) : list.length;
    void updateTask(task, {
      ...(props.draggable && { position: positionAt(list, task.id, index) }),
      ...(status !== task.status && { status }),
    });
  }

  return (
    <DndContext id="board" sensors={sensors} collisionDetection={closestCorners} onDragEnd={onDragEnd}>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {STATUSES.map((s) => (
          <Column key={s} {...props} status={s} tasks={column(s)} />
        ))}
      </div>
    </DndContext>
  );
}
