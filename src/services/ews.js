import { supabase } from "./supabase";

const CONFIG_ID = 1;
const SENSOR_CODES = ["FS-01", "FS-02", "FS-03", "FS-04", "FS-05"];

const DEFAULT_RUNTIME_CONFIG = {
  id: CONFIG_ID,
  smart_trigger_armed: true,
  active_warning_node: "FS-03",
};

const DEFAULT_SENSOR_CONTROLS = [
  {
    sensor_code: "FS-01",
    monitor_enabled: true,
    warning_enabled: false,
    is_active_node: false,
  },
  {
    sensor_code: "FS-02",
    monitor_enabled: true,
    warning_enabled: false,
    is_active_node: false,
  },
  {
    sensor_code: "FS-03",
    monitor_enabled: true,
    warning_enabled: true,
    is_active_node: true,
  },
  {
    sensor_code: "FS-04",
    monitor_enabled: true,
    warning_enabled: false,
    is_active_node: false,
  },
  {
    sensor_code: "FS-05",
    monitor_enabled: true,
    warning_enabled: false,
    is_active_node: false,
  },
];

export async function fetchLiveFloodSensors() {
  const { data, error } = await supabase
    .from("flood_sensors")
    .select(
      "id, sensor_code, barangay, latitude, longitude, distance_cm, rise_cm, level_percent, alert_level, is_online, updated_at"
    )
    .order("sensor_code", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function bootstrapEwsDefaults(actor = "System") {
  const { data: runtimeConfig, error: runtimeError } = await supabase
    .from("ews_runtime_config")
    .select("*")
    .eq("id", CONFIG_ID)
    .maybeSingle();

  if (runtimeError) throw runtimeError;

  if (!runtimeConfig) {
    const { error: insertRuntimeError } = await supabase
      .from("ews_runtime_config")
      .insert({
        ...DEFAULT_RUNTIME_CONFIG,
        updated_by: actor,
        updated_at: new Date().toISOString(),
      });

    if (insertRuntimeError) throw insertRuntimeError;
  }

  const { data: currentControls, error: controlsError } = await supabase
    .from("ews_sensor_controls")
    .select("sensor_code");

  if (controlsError) throw controlsError;

  const existingCodes = new Set(
    (currentControls || []).map((item) => item.sensor_code)
  );

  const missingControls = DEFAULT_SENSOR_CONTROLS.filter(
    (item) => !existingCodes.has(item.sensor_code)
  ).map((item) => ({
    ...item,
    updated_by: actor,
    updated_at: new Date().toISOString(),
  }));

  if (missingControls.length > 0) {
    const { error: insertControlsError } = await supabase
      .from("ews_sensor_controls")
      .insert(missingControls);

    if (insertControlsError) throw insertControlsError;
  }
}

export async function fetchEwsRuntimeConfig() {
  const { data, error } = await supabase
    .from("ews_runtime_config")
    .select("*")
    .eq("id", CONFIG_ID)
    .maybeSingle();

  if (error) throw error;
  return data || DEFAULT_RUNTIME_CONFIG;
}

export async function saveEwsRuntimeConfig(patch, actor = "System") {
  const { data: existing, error: existingError } = await supabase
    .from("ews_runtime_config")
    .select("*")
    .eq("id", CONFIG_ID)
    .maybeSingle();

  if (existingError) throw existingError;

  if (!existing) {
    const row = {
      ...DEFAULT_RUNTIME_CONFIG,
      ...patch,
      updated_by: actor,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("ews_runtime_config")
      .insert(row)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("ews_runtime_config")
    .update({
      ...patch,
      updated_by: actor,
      updated_at: new Date().toISOString(),
    })
    .eq("id", CONFIG_ID)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fetchEwsSensorControls() {
  const { data, error } = await supabase
    .from("ews_sensor_controls")
    .select("*")
    .order("sensor_code", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function saveEwsSensorControl(
  sensorCode,
  patch,
  actor = "System"
) {
  const fallback = DEFAULT_SENSOR_CONTROLS.find(
    (item) => item.sensor_code === sensorCode
  ) || {
    sensor_code: sensorCode,
    monitor_enabled: true,
    warning_enabled: false,
    is_active_node: false,
  };

  const { data: existing, error: existingError } = await supabase
    .from("ews_sensor_controls")
    .select("*")
    .eq("sensor_code", sensorCode)
    .maybeSingle();

  if (existingError) throw existingError;

  if (!existing) {
    const row = {
      ...fallback,
      ...patch,
      sensor_code: sensorCode,
      updated_by: actor,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("ews_sensor_controls")
      .insert(row)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from("ews_sensor_controls")
    .update({
      ...patch,
      updated_by: actor,
      updated_at: new Date().toISOString(),
    })
    .eq("sensor_code", sensorCode)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function queueEwsCommand({
  targetSensorCode,
  commandType,
  createdBy = "System",
  notes = "",
}) {
  const { data, error } = await supabase
    .from("ews_commands")
    .insert({
      target_sensor_code: targetSensorCode,
      command_type: commandType,
      created_by: createdBy,
      notes,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function queueAdvisoryRequest({
  advisoryType,
  targetScope = "QUEZON_CITY",
  messageTemplate = "",
  requestedBy = "System",
  notes = "",
}) {
  const { data, error } = await supabase
    .from("ews_advisory_requests")
    .insert({
      advisory_type: advisoryType,
      target_scope: targetScope,
      message_template: messageTemplate,
      requested_by: requestedBy,
      notes,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fetchLatestAdvisoryRequest() {
  const { data, error } = await supabase
    .from("ews_advisory_requests")
    .select("*")
    .order("requested_at", { ascending: false })
    .limit(1);

  if (error) throw error;
  return data?.[0] || null;
}

export async function logEwsEvent({
  source = "EWS_UI",
  sensorCode = null,
  eventType,
  details,
  createdBy = "System",
}) {
  const { data, error } = await supabase
    .from("ews_event_logs")
    .insert({
      source,
      sensor_code: sensorCode,
      event_type: eventType,
      details,
      created_by: createdBy,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fetchRecentEwsLogs(limit = 10) {
  const { data, error } = await supabase
    .from("ews_event_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}
