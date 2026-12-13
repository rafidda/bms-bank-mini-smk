import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

export default async function HomePage() {
  const { user } = await getSessionUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/keamanan");
  if (user.role === "ADMIN") redirect("/admin/dashboard");
  if (user.role === "GURU_PEMBINA") redirect("/guru/dashboard");
  redirect("/teller/dashboard");
}
