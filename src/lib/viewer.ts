import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Member } from "./types";

export interface Viewer {
  userId: string;
  email: string;
  member: Member | null;
  isAdmin: boolean;
  displayName: string;
}

/** Loads the signed-in user, their member record and admin flag. Redirects to /login if signed out. */
export const getViewer = cache(async (): Promise<Viewer> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.rpc("claim_membership");
  const [{ data: member }, { data: roles }] = await Promise.all([
    supabase.from("members").select("*").eq("user_id", user.id).maybeSingle<Member>(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
  ]);
  const isAdmin = (roles ?? []).some((r) => r.role === "admin");
  return {
    userId: user.id,
    email: user.email ?? "",
    member: member ?? null,
    isAdmin,
    displayName: member?.full_name ?? user.email ?? "Member",
  };
});

export async function requireAdmin() {
  const viewer = await getViewer();
  if (!viewer.isAdmin) redirect("/dashboard");
  return viewer;
}
