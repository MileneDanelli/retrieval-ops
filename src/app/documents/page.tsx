import { redirect } from "next/navigation";
import { signedIn } from "@/lib/session";
import { DocumentsView } from "@/components/documents-view";

export default async function DocumentsPage() {
  if (!await signedIn()) redirect("/login");
  return <DocumentsView />;
}
