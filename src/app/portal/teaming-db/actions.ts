"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createTeamingPartner, createTeamingPursuit } from "@/features/teaming-db/data";

export async function createTeamingPartnerAction(formData: FormData) {
  const result = await createTeamingPartner({
    name: String(formData.get("name") ?? ""),
    focusArea: String(formData.get("focusArea") ?? ""),
    socioStatus: String(formData.get("socioStatus") ?? ""),
    region: String(formData.get("region") ?? ""),
    notes: String(formData.get("notes") ?? "")
  });

  const params = new URLSearchParams({
    status: result.ok ? "success" : "error",
    message: result.message
  });

  if (result.ok) {
    revalidatePath("/portal/teaming-db");
  }

  redirect(`/portal/teaming-db?${params.toString()}`);
}

export async function createTeamingPursuitAction(formData: FormData) {
  const result = await createTeamingPursuit({
    title: String(formData.get("title") ?? ""),
    customerName: String(formData.get("customerName") ?? ""),
    stage: String(formData.get("stage") ?? ""),
    dueDate: String(formData.get("dueDate") ?? "")
  });

  const params = new URLSearchParams({
    status: result.ok ? "success" : "error",
    message: result.message
  });

  if (result.ok) {
    revalidatePath("/portal/teaming-db");
  }

  redirect(`/portal/teaming-db?${params.toString()}`);
}
