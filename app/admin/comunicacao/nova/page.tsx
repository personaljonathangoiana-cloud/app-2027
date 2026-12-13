import { redirect } from "next/navigation";
import { isUuid } from "@/lib/forms";

export default async function StartConversation({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const { aluno } = await searchParams;
  redirect(isUuid(aluno) ? `/admin/comunicacao/${aluno}` : "/admin/comunicacao");
}
