import { z } from "zod";

import { teamingPartners as demoPartners, teamingPursuits as demoPursuits } from "@/data/demo";
import { hasSupabaseConfig, hasSupabaseServiceRole } from "@/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import type {
  TeamingPartner,
  TeamingPartnerInput,
  TeamingPursuit,
  TeamingPursuitInput
} from "./types";

const partnerSchema = z.object({
  name: z.string().trim().min(2, "Partner name is required."),
  focusArea: z.string().trim().optional(),
  socioStatus: z.string().trim().optional(),
  region: z.string().trim().optional(),
  notes: z.string().trim().max(1000, "Notes are too long.").optional()
});

const pursuitSchema = z.object({
  title: z.string().trim().min(3, "Pursuit title is required."),
  customerName: z.string().trim().optional(),
  stage: z.string().trim().min(2, "Pursuit stage is required.").optional(),
  dueDate: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), "Due date must be valid.")
});

type DbPartnerRow = {
  id: string;
  name: string;
  focus_area: string | null;
  socio_status: string | null;
  region: string | null;
  notes: string | null;
  created_at: string | null;
};

type DbPursuitRow = {
  id: string;
  title: string;
  customer_name: string | null;
  stage: string;
  due_date: string | null;
  created_at: string | null;
};

export type TeamingPartnerListResult = {
  partners: TeamingPartner[];
  source: "supabase" | "demo";
};

export type TeamingPursuitListResult = {
  pursuits: TeamingPursuit[];
  source: "supabase" | "demo";
};

function mapDbPartner(row: DbPartnerRow): TeamingPartner {
  return {
    id: row.id,
    name: row.name,
    focusArea: row.focus_area,
    socioStatus: row.socio_status,
    region: row.region,
    notes: row.notes,
    createdAt: row.created_at
  };
}

function getDemoPartners(): TeamingPartner[] {
  return demoPartners.map((partner) => ({
    id: partner.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"),
    name: partner.name,
    focusArea: partner.focus,
    socioStatus: partner.socioStatus,
    region: partner.region,
    notes: null,
    createdAt: null
  }));
}

function mapDbPursuit(row: DbPursuitRow): TeamingPursuit {
  return {
    id: row.id,
    title: row.title,
    customerName: row.customer_name,
    stage: row.stage,
    dueDate: row.due_date,
    createdAt: row.created_at
  };
}

function getDemoPursuits(): TeamingPursuit[] {
  return demoPursuits.map((pursuit) => ({
    id: pursuit.title.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"),
    title: pursuit.title,
    customerName: pursuit.customerName,
    stage: pursuit.stage,
    dueDate: pursuit.dueDate,
    createdAt: null
  }));
}

export async function listTeamingPartners(): Promise<TeamingPartnerListResult> {
  if (!hasSupabaseConfig()) {
    return {
      partners: getDemoPartners(),
      source: "demo"
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("teaming_partners")
      .select("id, name, focus_area, socio_status, region, notes, created_at")
      .order("name", { ascending: true });

    if (error) {
      throw error;
    }

    return {
      partners: (data ?? []).map((row) => mapDbPartner(row as DbPartnerRow)),
      source: "supabase"
    };
  } catch {
    return {
      partners: getDemoPartners(),
      source: "demo"
    };
  }
}

export async function listTeamingPursuits(): Promise<TeamingPursuitListResult> {
  if (!hasSupabaseConfig()) {
    return {
      pursuits: getDemoPursuits(),
      source: "demo"
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("teaming_pursuits")
      .select("id, title, customer_name, stage, due_date, created_at")
      .order("due_date", { ascending: true, nullsFirst: false });

    if (error) {
      throw error;
    }

    return {
      pursuits: (data ?? []).map((row) => mapDbPursuit(row as DbPursuitRow)),
      source: "supabase"
    };
  } catch {
    return {
      pursuits: getDemoPursuits(),
      source: "demo"
    };
  }
}

export function validateTeamingPartnerInput(input: TeamingPartnerInput) {
  return partnerSchema.safeParse(input);
}

export function validateTeamingPursuitInput(input: TeamingPursuitInput) {
  return pursuitSchema.safeParse(input);
}

export async function createTeamingPartner(input: TeamingPartnerInput) {
  const parsed = validateTeamingPartnerInput(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Please review the form values."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving Teaming DB records."
    };
  }

  const supabase = createSupabaseAdminClient();
  const payload = {
    name: parsed.data.name,
    focus_area: parsed.data.focusArea || null,
    socio_status: parsed.data.socioStatus || null,
    region: parsed.data.region || null,
    notes: parsed.data.notes || null
  };

  const { error } = await supabase.from("teaming_partners").insert(payload);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Saved ${parsed.data.name} to the Teaming DB.`
  };
}

export async function createTeamingPursuit(input: TeamingPursuitInput) {
  const parsed = validateTeamingPursuitInput(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "Please review the pursuit values."
    };
  }

  if (!hasSupabaseConfig() || !hasSupabaseServiceRole()) {
    return {
      ok: false as const,
      message: "Supabase service role credentials are required before saving pursuits."
    };
  }

  const supabase = createSupabaseAdminClient();
  const payload = {
    title: parsed.data.title,
    customer_name: parsed.data.customerName || null,
    stage: parsed.data.stage || "pipeline",
    due_date: parsed.data.dueDate || null
  };

  const { error } = await supabase.from("teaming_pursuits").insert(payload);

  if (error) {
    return {
      ok: false as const,
      message: error.message
    };
  }

  return {
    ok: true as const,
    message: `Saved pursuit ${parsed.data.title}.`
  };
}
