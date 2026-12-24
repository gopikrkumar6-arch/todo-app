import { TaskView } from "@/components/task-view";

export const metadata = { title: "Project" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TaskView key={id} view="project" projectId={id} />;
}
