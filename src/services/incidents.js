import { supabase } from "./supabase";

function detectIncidentSource(item) {
  const explicit =
    item.source ||
    item.report_source ||
    item.reported_via ||
    item.channel ||
    "";

  const normalizedExplicit = String(explicit).trim().toUpperCase();

  if (
    normalizedExplicit.includes("BRGY") ||
    normalizedExplicit.includes("BARANGAY")
  ) {
    return "BARANGAY";
  }

  if (normalizedExplicit.includes("MOBILE")) {
    return "MOBILE_APP";
  }

  const rawDescription = String(item.description || "")
    .trim()
    .toUpperCase();

  if (rawDescription.startsWith("[BRGY]")) {
    return "BARANGAY";
  }

  return "MOBILE_APP";
}

function cleanIncidentDescription(description) {
  return String(description || "")
    .replace(/^\[(BRGY|MOBILE)\]\s*/i, "")
    .trim();
}

function normalizeIncident(item) {
  const lat = Number(item.latitude ?? item.lat);
  const lng = Number(item.longitude ?? item.lng);
  const source = detectIncidentSource(item);
  const rawDescription = String(
    item.description || item.title || "No description"
  );

  return {
    id: item.incident_code || `INC-${item.id}`,
    dbId: item.id,
    rawId: item.id,
    title:
      item.title ||
      item.type ||
      item.incident_type ||
      item.category ||
      "Unknown Incident",
    type:
      item.type ||
      item.incident_type ||
      item.category ||
      item.title ||
      "UNKNOWN",
    brgy: item.barangay || item.brgy || "Unknown",
    severity: item.severity || "MEDIUM",
    description: cleanIncidentDescription(rawDescription),
    rawDescription,
    source,
    status: item.status || "PENDING_VERIFICATION",
    lat,
    lng,
    reported_at: item.reported_at || item.created_at || null,
  };
}

export async function getIncidents() {
  const { data, error } = await supabase
    .from("incidents")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return (data || [])
    .filter((item) => {
      const lat = Number(item.latitude ?? item.lat);
      const lng = Number(item.longitude ?? item.lng);
      return !Number.isNaN(lat) && !Number.isNaN(lng);
    })
    .map(normalizeIncident);
}

export async function createIncident({
  type,
  severity,
  description,
  latitude,
  longitude,
  barangay,
  address,
  source = "MOBILE_APP",
}) {
  const normalizedSource = String(source || "MOBILE_APP")
    .trim()
    .toUpperCase();
  const sourcePrefix =
    normalizedSource === "BARANGAY" ? "[BRGY] " : "[MOBILE] ";

  const baseDescription = String(description || "").trim();
  const finalDescription = address
    ? `${sourcePrefix}${baseDescription}\nAddress: ${String(address).trim()}`
    : `${sourcePrefix}${baseDescription}`;

  const payload = {
    type: String(type || "UNKNOWN")
      .trim()
      .toUpperCase(),
    severity: String(severity || "MEDIUM")
      .trim()
      .toUpperCase(),
    description: finalDescription,
    latitude: Number(latitude),
    longitude: Number(longitude),
    barangay: String(barangay || "").trim(),
    status: "PENDING_VERIFICATION",
  };

  const { data, error } = await supabase
    .from("incidents")
    .insert(payload)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return normalizeIncident(data);
}

export async function updateIncidentStatus(dbId, status, extraFields = {}) {
  const { data, error } = await supabase
    .from("incidents")
    .update({
      status,
      ...extraFields,
    })
    .eq("id", dbId)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return normalizeIncident(data);
}
