"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COLORS, type Project, type ProjectInput } from "@/lib/types";
import { Modal } from "./modal";
import { useActions } from "./use-app";

const COLOR_NAMES = ["Orange", "Gold", "Green", "Teal", "Indigo", "Purple"];

export function ProjectDialog({ project, onClose }: { project?: Project; onClose: () => void }) {
  const { saveProject, deleteProject } = useActions();
  const router = useRouter();
  const [name, setName] = useState(project?.name ?? "");
  const [color, setColor] = useState<ProjectInput["color"]>(COLORS.find((c) => c === project?.color) ?? COLORS[2]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<boolean>, after?: () => void) {
    setBusy(true);
    const ok = await action();
    setBusy(false);
    if (!ok) return;
    onClose();
    after?.();
  }

  return (
    <Modal title={project ? "Edit project" : "New project"} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => saveProject({ name, color }, project?.id));
        }}
      >
        <label className="block">
          <span className="label">Name</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
        </label>
        <fieldset>
          <legend className="label">Color</legend>
          <div className="flex gap-3">
            {COLORS.map((c, i) => (
              <input
                key={c}
                type="radio"
                name="color"
                aria-label={COLOR_NAMES[i]}
                checked={color === c}
                onChange={() => setColor(c)}
                style={{ backgroundColor: c }}
                className="size-8 cursor-pointer appearance-none rounded-full checked:ring-2 checked:ring-ink checked:ring-offset-2 checked:ring-offset-panel"
              />
            ))}
          </div>
        </fieldset>
        {confirming && project ? (
          <div className="rounded-lg border border-line p-4">
            <p className="mb-3 text-sm">Delete “{project.name}”? Its tasks will be kept, without a project.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={() => run(() => deleteProject(project.id), () => router.push("/all"))}
              >
                Delete project
              </button>
              <button type="button" className="btn" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-between gap-2">
            {project ? (
              <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
                Delete
              </button>
            ) : (
              <span />
            )}
            <button className="btn btn-primary" disabled={busy}>
              {project ? "Save" : "Create project"}
            </button>
          </div>
        )}
      </form>
    </Modal>
  );
}
