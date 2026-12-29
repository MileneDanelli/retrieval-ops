import { redirect } from "next/navigation";
import { signedIn } from "@/lib/session";
import { AskView } from "@/components/ask-view";

export default async function AskPage() {
  if (!await signedIn()) redirect("/login");
  return <AskView />;
}
