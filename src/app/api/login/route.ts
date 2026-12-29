import { signIn } from "@/lib/session";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) {
    return new Response(null, { status: 403 });
  }
  const form = await request.formData().catch(() => null);
  const user = form?.get("username");
  const password = form?.get("password");
  const error = typeof user === "string" && typeof password === "string"
    ? await signIn(user, password, origin.startsWith("https:"))
    : "invalid";
  return new Response(null, { status: 303, headers: {
    Location: error ? "/login?error=" + error : "/documents",
  } });
}
