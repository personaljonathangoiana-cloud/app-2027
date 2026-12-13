import { Tabs } from "@/components/ui";
export default function TreinosTabs({ active }: { active: "fichas" | "exercicios" }) {
  return <Tabs active={active} items={[{ key: "fichas", label: "Fichas dos alunos", href: "/admin/treinos" }, { key: "exercicios", label: "Biblioteca de exercícios", href: "/admin/treinos/exercicios" }]} />;
}
