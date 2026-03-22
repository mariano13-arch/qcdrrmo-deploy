import {
  FunctionsHttpError,
  FunctionsRelayError,
  FunctionsFetchError,
} from "@supabase/supabase-js";
import { supabase } from "./supabase";

/* =========================
   USERS
========================= */

export async function getProfiles() {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function updateProfileRole(profileId, roleName) {
  const { data, error } = await supabase
    .from("profiles")
    .update({ role_name: roleName })
    .eq("id", profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProfileActive(profileId, isActive) {
  const { data, error } = await supabase
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProfileBarangay(profileId, assignedBarangay) {
  const { data, error } = await supabase
    .from("profiles")
    .update({ assigned_barangay: assignedBarangay })
    .eq("id", profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProfileRequiresMfa(profileId, requiresMfa) {
  const { data, error } = await supabase
    .from("profiles")
    .update({ requires_mfa: requiresMfa })
    .eq("id", profileId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function createManagedUser(payload) {
  const { data, error } = await supabase.functions.invoke("create-user", {
    body: payload,
  });

  if (error instanceof FunctionsHttpError) {
    const errorResponse = await error.context.json();
    console.error("EDGE FUNCTION BODY:", errorResponse);
    throw new Error(errorResponse?.error || "Edge Function HTTP error.");
  }

  if (error instanceof FunctionsRelayError) {
    throw new Error(`Relay error: ${error.message}`);
  }

  if (error instanceof FunctionsFetchError) {
    throw new Error(`Fetch error: ${error.message}`);
  }

  if (error) throw error;
  if (data?.error) throw new Error(data.error);

  return data?.user;
}

/* =========================
   ROLE PERMISSIONS
========================= */

export async function getModulePermissions() {
  const { data, error } = await supabase
    .from("module_permissions")
    .select("*")
    .order("role_name", { ascending: true })
    .order("module_key", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function updateModulePermission(permissionId, patch) {
  const { data, error } = await supabase
    .from("module_permissions")
    .update(patch)
    .eq("id", permissionId)
    .select()
    .single();

  if (error) throw error;
  return data;
}
