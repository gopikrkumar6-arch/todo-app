import { notFound } from "next/navigation";
import { TaskView } from "@/components/task-view";
import { VIEWS } from "@/lib/tasks";

type Props = { params: Promise<{ view: string }> };

async function getView(params: Props["params"]) {
  const { view } = await params;
  return VIEWS.find((v) => v === view) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const view = await getView(params);
  return { title: view[0]!.toUpperCase() + view.slice(1) };
}

export default async function ViewPage({ params }: Props) {
  const view = await getView(params);
  return <TaskView key={view} view={view} />;
}
