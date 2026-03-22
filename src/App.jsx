import { useCallback, useEffect, useMemo, useState } from "react";
import MfaGate from "./components/auth/MfaGate";
import Header from "./components/layout/Header";
import LeftSidebar from "./components/layout/LeftSidebar";
import RightSidebar from "./components/layout/RightSidebar";
import BottomPanel from "./components/layout/BottomPanel";
import MapComponent from "./components/map/MapComponent";
import WindyMapView from "./components/map/WindyMapView";
import BrgyView from "./components/views/BrgyView";
import EvacView from "./components/views/EvacView";
import ReliefView from "./components/views/ReliefView";
import LogsView from "./components/views/LogsView";
import EwsView from "./components/views/EwsView";
import LoginScreen from "./components/auth/LoginScreen";
import UserManagementView from "./components/views/UserManagementView";
import AccessControlView from "./components/views/AccessControlView";
import {
  createIncident,
  getIncidents,
  updateIncidentStatus,
} from "./services/incidents";
import { supabase } from "./services/supabase";

const FIRE_STATIONS = [
  {
    id: "FIRE-001",
    name: "Quezon City Fire District (Main)",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Kalayaan Ave., Diliman",
    lat: 14.6468,
    lng: 121.0506,
  },
  {
    id: "FIRE-002",
    name: "Agham Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Agham Road, Brgy. Bagong Pag-asa",
    lat: 14.6545,
    lng: 121.0378,
  },
  {
    id: "FIRE-003",
    name: "Central Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Quezon City Hall Compound",
    lat: 14.6433,
    lng: 121.05,
  },
  {
    id: "FIRE-004",
    name: "Novaliches Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Quirino Highway, Novaliches",
    lat: 14.7073,
    lng: 121.0381,
  },
  {
    id: "FIRE-005",
    name: "Fairview Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. Fairview",
    lat: 14.6983,
    lng: 121.0664,
  },
  {
    id: "FIRE-006",
    name: "Project 6 Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Road 7 cor. Road 8, Brgy. Project 6",
    lat: 14.6657,
    lng: 121.0344,
  },
  {
    id: "FIRE-007",
    name: "San Bartolome Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. San Bartolome",
    lat: 14.7001,
    lng: 121.0267,
  },
  {
    id: "FIRE-008",
    name: "Lagro Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. Lagro",
    lat: 14.7175,
    lng: 121.0617,
  },
  {
    id: "FIRE-009",
    name: "Pinagkaisahan Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Aurora Blvd. cor. Balete Drive",
    lat: 14.6202,
    lng: 121.0408,
  },
  {
    id: "FIRE-010",
    name: "Krus na Ligas Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. Krus na Ligas",
    lat: 14.6406,
    lng: 121.0631,
  },
];

const HOSPITALS = [
  {
    id: "MED-001",
    name: "East Avenue Medical Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Government (Tertiary)",
    address: "East Avenue, Diliman",
    lat: 14.641944,
    lng: 121.048056,
  },
  {
    id: "MED-002",
    name: "St. Luke's Medical Center - QC",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Private",
    address: "279 E. Rodriguez Sr. Ave.",
    lat: 14.622778,
    lng: 121.023333,
  },
  {
    id: "MED-003",
    name: "Philippine Heart Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "East Avenue, Diliman",
    lat: 14.643889,
    lng: 121.048333,
  },
  {
    id: "MED-004",
    name: "Lung Center of the Philippines",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "Quezon Avenue",
    lat: 14.6475,
    lng: 121.045833,
  },
  {
    id: "MED-005",
    name: "National Kidney & Transplant Institute",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "East Avenue, Diliman",
    lat: 14.647222,
    lng: 121.047222,
  },
  {
    id: "MED-006",
    name: "Capitol Medical Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Private",
    address: "Quezon Ave. cor. Scout Magbanua",
    lat: 14.634306,
    lng: 121.022694,
  },
  {
    id: "MED-007",
    name: "Philippine Children's Medical Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Pediatric)",
    address: "Quezon Avenue",
    lat: 14.6475,
    lng: 121.041389,
  },
  {
    id: "MED-008",
    name: "National Children's Hospital",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Pediatric)",
    address: "E. Rodriguez Sr. Avenue",
    lat: 14.620278,
    lng: 121.020833,
  },
  {
    id: "MED-009",
    name: "Philippine Orthopedic Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "Banawe cor. Maria Clara St.",
    lat: 14.6275,
    lng: 121.003333,
  },
  {
    id: "MED-010",
    name: "Quezon City General Hospital",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "City Government",
    address: "Seminary Road, Bahay Toro",
    lat: 14.66,
    lng: 121.02,
  },
];

const MODULE_SEARCH_ITEMS = [
  {
    moduleKey: "MAP",
    title: "MAP",
    subtitle: "Main GIS map and live operations view",
    keywords: "map gis incident sensor responder route weather dashboard",
  },
  {
    moduleKey: "BRGY",
    title: "BRGY",
    subtitle: "Barangay DRRM coordination tool",
    keywords: "barangay brgy intake shelters evacuation",
  },
  {
    moduleKey: "EVAC",
    title: "EVAC",
    subtitle: "Evacuation and RFID family management",
    keywords: "evac evacuation rfid family check in check out center",
  },
  {
    moduleKey: "RELIEF",
    title: "RELIEF",
    subtitle: "Relief inventory and distribution",
    keywords: "relief inventory goods claim distribution packs water",
  },
  {
    moduleKey: "LOGS",
    title: "LOGS",
    subtitle: "Incident verification and logging",
    keywords: "logs incident verification false alarm pending resolved",
  },
  {
    moduleKey: "EWS",
    title: "EWS",
    subtitle: "Early warning system controls",
    keywords: "ews early warning flood sensor alert alarm",
  },
  {
    moduleKey: "USERS",
    title: "USERS",
    subtitle: "User management module",
    keywords: "users accounts roles staff",
  },
  {
    moduleKey: "ACCESS",
    title: "ACCESS",
    subtitle: "Access control and permissions",
    keywords: "access permissions role matrix control",
  },
];

function normalizeSearchValue(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getSearchScore(item, query) {
  const q = normalizeSearchValue(query);
  if (!q) return 0;

  const title = normalizeSearchValue(item.title);
  const subtitle = normalizeSearchValue(item.subtitle);
  const id = normalizeSearchValue(item.id || "");
  const searchText = normalizeSearchValue(item.searchText || "");
  const tokens = q.split(" ").filter(Boolean);

  let score = 0;

  if (title === q) score += 140;
  if (id === q) score += 135;
  if (title.startsWith(q)) score += 95;
  if (id.startsWith(q)) score += 90;
  if (searchText.includes(q)) score += 70;
  if (subtitle.includes(q)) score += 40;

  tokens.forEach((token) => {
    if (title.includes(token)) score += 20;
    if (id.includes(token)) score += 18;
    if (subtitle.includes(token)) score += 12;
    if (searchText.includes(token)) score += 8;
  });

  if (item.rankBoost) score += item.rankBoost;

  return score;
}

function getDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getNearestFromList(selectedIncident, responders) {
  if (!selectedIncident || !responders.length) return null;

  let nearest = null;
  let minDistance = Infinity;

  responders.forEach((responder) => {
    const distance = getDistanceKm(
      selectedIncident.lat,
      selectedIncident.lng,
      responder.lat,
      responder.lng
    );

    if (distance < minDistance) {
      minDistance = distance;
      nearest = {
        ...responder,
        distanceKm: distance,
      };
    }
  });

  return nearest;
}

const PILOT_EVAC_CENTER = {
  id: "EVAC-DMY-01",
  name: "Cong. Calalay Elementary School",
  brgy: "Damayan",
  capacity: 300,
};

const INITIAL_RELIEF_INVENTORY = [
  { id: 1, name: "FAMILY FOOD PACKS", count: 180, max: 180, unit: "PCS" },
  { id: 2, name: "BOTTLED WATER", count: 600, max: 600, unit: "BTL" },
];

function getFamilyCategory(size) {
  if (size <= 2) return "SMALL";
  if (size <= 5) return "MEDIUM";
  return "LARGE";
}

function getReliefPackageForSize(size) {
  if (size <= 2) {
    return {
      foodPacks: 1,
      bottledWater: 2,
    };
  }

  if (size <= 5) {
    return {
      foodPacks: 2,
      bottledWater: 5,
    };
  }

  return {
    foodPacks: 3,
    bottledWater: 8,
  };
}

function getTimeDisplay(value = new Date()) {
  return value.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function getDateTimeDisplay(value = new Date()) {
  return value.toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentProfile, setCurrentProfile] = useState(null);
  const [allowedModules, setAllowedModules] = useState([]);
  const [permissionMap, setPermissionMap] = useState({});

  const [activeTab, setActiveTab] = useState("MAP");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [selectedMapItem, setSelectedMapItem] = useState(null);
  const [responseType, setResponseType] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [isResolvingIncident, setIsResolvingIncident] = useState(false);

  const [showRoutes, setShowRoutes] = useState(true);
  const [showEvacCenters, setShowEvacCenters] = useState(true);
  const [showWeather, setShowWeather] = useState(false);
  const [showIncidents, setShowIncidents] = useState(true);
  const [showSensors, setShowSensors] = useState(true);
  const [showResponders, setShowResponders] = useState(true);
  const [showMask, setShowMask] = useState(true);
  const [isBottomPanelOpen, setIsBottomPanelOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [mapTheme, setMapTheme] = useState("DARK_OPS");

  const [pilotFamilies, setPilotFamilies] = useState([]);
  const [pilotReliefInventory, setPilotReliefInventory] = useState(
    INITIAL_RELIEF_INVENTORY
  );
  const [pilotReliefTransactions, setPilotReliefTransactions] = useState([]);

  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaVerified, setMfaVerified] = useState(false);

  const [headerSearchQuery, setHeaderSearchQuery] = useState("");
  const [searchSensors, setSearchSensors] = useState([]);
  const [searchEvacCenters, setSearchEvacCenters] = useState([]);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        console.error("Failed to get auth session:", error);
      }
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const reloadIncidents = useCallback(async () => {
    try {
      setIncidentsLoading(true);
      const liveIncidents = await getIncidents();
      setIncidents(liveIncidents);
    } catch (error) {
      console.error("Failed to load incidents:", error);
    } finally {
      setIncidentsLoading(false);
    }
  }, []);

  const reloadSearchCatalogs = useCallback(async () => {
    try {
      const [
        { data: sensorsData, error: sensorsError },
        { data: centersData, error: centersError },
      ] = await Promise.all([
        supabase
          .from("flood_sensors")
          .select(
            "id, sensor_code, barangay, latitude, longitude, distance_cm, rise_cm, level_percent, alert_level, is_online, updated_at"
          )
          .order("id", { ascending: true }),
        supabase
          .from("evac_centers")
          .select("id, name, brgy, capacity, is_active")
          .order("id", { ascending: true }),
      ]);

      if (sensorsError) {
        console.error("Failed to load search sensors:", sensorsError);
      } else {
        setSearchSensors(sensorsData || []);
      }

      if (centersError) {
        console.error(
          "Failed to load search evacuation centers:",
          centersError
        );
      } else {
        setSearchEvacCenters(centersData || []);
      }
    } catch (error) {
      console.error("Failed to load search catalogs:", error);
    }
  }, []);

  const loadProfileAndPermissions = useCallback(async (userId) => {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("auth_user_id", userId)
      .single();

    if (profileError) {
      console.error("Failed to load profile:", profileError);
      setCurrentProfile(null);
      setAllowedModules([]);
      setPermissionMap({});
      return null;
    }

    if (!profile?.is_active) {
      await supabase.auth.signOut();
      setCurrentProfile(null);
      setAllowedModules([]);
      setPermissionMap({});
      return null;
    }

    setCurrentProfile(profile);

    const { data: permissions, error: permissionError } = await supabase
      .from("module_permissions")
      .select("*")
      .eq("role_name", profile.role_name);

    if (permissionError) {
      console.error("Failed to load module permissions:", permissionError);
      setAllowedModules([]);
      setPermissionMap({});
      return profile;
    }

    const nextPermissionMap = {};
    const nextAllowedModules = [];

    (permissions || []).forEach((item) => {
      nextPermissionMap[item.module_key] = {
        can_view: item.can_view,
        can_create: item.can_create,
        can_update: item.can_update,
        can_delete: item.can_delete,
      };

      if (item.can_view) {
        nextAllowedModules.push(item.module_key);
      }
    });

    setPermissionMap(nextPermissionMap);
    setAllowedModules(nextAllowedModules);
    return profile;
  }, []);
  const refreshMfaStatus = useCallback(
    async (profile) => {
      if (!session || !profile?.requires_mfa) {
        setMfaVerified(false);
        setMfaLoading(false);
        return { required: false, verified: false };
      }

      try {
        setMfaLoading(true);

        const { data, error } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

        if (error) throw error;

        const verified = data?.currentLevel === "aal2";
        setMfaVerified(verified);

        return {
          required: true,
          verified,
          currentLevel: data?.currentLevel ?? null,
          nextLevel: data?.nextLevel ?? null,
        };
      } catch (error) {
        console.error("Failed to load MFA status:", error);
        setMfaVerified(false);
        return { required: true, verified: false, error };
      } finally {
        setMfaLoading(false);
      }
    },
    [session]
  );

  useEffect(() => {
    if (!session) {
      setCurrentProfile(null);
      setAllowedModules([]);
      setPermissionMap({});
      setIncidents([]);
      setSelectedIncident(null);
      setSelectedMapItem(null);
      setResponseType(null);
      setIncidentsLoading(false);
      setSearchSensors([]);
      setSearchEvacCenters([]);
      setHeaderSearchQuery("");
      setMfaVerified(false);
      setMfaLoading(false);
      return;
    }

    let cancelled = false;

    const initializeAuthorizedApp = async () => {
      const profile = await loadProfileAndPermissions(session.user.id);

      if (cancelled || !profile) return;

      const mfaState = await refreshMfaStatus(profile);

      if (cancelled) return;

      if (!mfaState.required || mfaState.verified) {
        reloadIncidents();
      } else {
        setIncidents([]);
        setSelectedIncident(null);
        setSelectedMapItem(null);
        setResponseType(null);
        setIncidentsLoading(false);
      }
    };

    initializeAuthorizedApp();

    return () => {
      cancelled = true;
    };
  }, [session, loadProfileAndPermissions, refreshMfaStatus, reloadIncidents]);

  useEffect(() => {
    if (
      !session ||
      !currentProfile ||
      (currentProfile.requires_mfa && !mfaVerified)
    ) {
      setSearchSensors([]);
      setSearchEvacCenters([]);
      return;
    }

    reloadSearchCatalogs();
    const timer = setInterval(reloadSearchCatalogs, 10000);

    return () => clearInterval(timer);
  }, [session, currentProfile, mfaVerified, reloadSearchCatalogs]);

  useEffect(() => {
    if (allowedModules.length === 0) return;

    if (!allowedModules.includes(activeTab)) {
      setActiveTab(allowedModules[0]);
    }
  }, [allowedModules, activeTab]);

  useEffect(() => {
    if (!selectedIncident) {
      setResponseType(null);
    }
  }, [selectedIncident]);

  const effectiveProfile = useMemo(() => {
    if (!currentProfile) return null;

    return {
      ...currentProfile,
      assigned_barangay: currentProfile.assigned_barangay || null,
      access_group_name: null,
    };
  }, [currentProfile]);
  const verifiedIncidents = useMemo(
    () => incidents.filter((incident) => incident.status === "VERIFIED"),
    [incidents]
  );

  const selectedResponder = useMemo(() => {
    if (!selectedIncident || !responseType) return null;

    if (responseType === "FIRE") {
      return getNearestFromList(selectedIncident, FIRE_STATIONS);
    }

    if (responseType === "MEDICAL") {
      return getNearestFromList(selectedIncident, HOSPITALS);
    }

    return null;
  }, [selectedIncident, responseType]);

  const searchableItems = useMemo(() => {
    const items = [];

    MODULE_SEARCH_ITEMS.filter((item) =>
      allowedModules.includes(item.moduleKey)
    ).forEach((item) => {
      items.push({
        key: `module-${item.moduleKey}`,
        category: "module",
        categoryLabel: "MODULE",
        moduleKey: item.moduleKey,
        id: item.moduleKey,
        title: item.title,
        subtitle: item.subtitle,
        searchText: `${item.title} ${item.subtitle} ${item.keywords}`,
        rankBoost: 30,
      });
    });

    incidents.forEach((incident) => {
      items.push({
        key: `incident-${incident.dbId ?? incident.id}`,
        category: "incident",
        categoryLabel: "INCIDENT",
        moduleKey: "MAP",
        id: incident.id,
        title: `${incident.id} • ${incident.type}`,
        subtitle: `${incident.brgy} • ${incident.status} • ${incident.severity}`,
        searchText: [
          incident.id,
          incident.type,
          incident.brgy,
          incident.status,
          incident.severity,
          incident.description,
          incident.source,
          incident.address,
        ]
          .filter(Boolean)
          .join(" "),
        payload: incident,
        rankBoost: 20,
      });
    });

    searchSensors.forEach((sensor) => {
      items.push({
        key: `sensor-${sensor.id}`,
        category: "sensor",
        categoryLabel: "SENSOR",
        moduleKey: "MAP",
        id: sensor.sensor_code,
        title: `${sensor.sensor_code} • ${
          sensor.barangay || "Unknown Barangay"
        }`,
        subtitle: `${sensor.is_online ? "ONLINE" : "OFFLINE"} • ${String(
          sensor.alert_level || "normal"
        ).toUpperCase()}`,
        searchText: [
          sensor.sensor_code,
          sensor.barangay,
          sensor.alert_level,
          sensor.distance_cm,
          sensor.rise_cm,
          sensor.level_percent,
          sensor.is_online ? "online" : "offline",
        ]
          .filter(Boolean)
          .join(" "),
        payload: {
          ...sensor,
          lat: sensor.latitude,
          lng: sensor.longitude,
        },
        rankBoost: 18,
      });
    });

    searchEvacCenters.forEach((center) => {
      items.push({
        key: `evac-${center.id}`,
        category: "evac",
        categoryLabel: "EVAC",
        moduleKey: "MAP",
        id: center.id,
        title: `${center.name}`,
        subtitle: `${center.brgy || "Unknown Barangay"} • ${
          center.is_active ? "ACTIVE" : "INACTIVE"
        } • CAP ${center.capacity ?? 0}`,
        searchText: [
          center.id,
          center.name,
          center.brgy,
          center.capacity,
          center.is_active ? "active" : "inactive",
        ]
          .filter(Boolean)
          .join(" "),
        payload: {
          ...center,
          site_id: center.id,
          barangay: center.brgy,
          location: center.name,
          kind: "evac",
        },
        rankBoost: 16,
      });
    });

    FIRE_STATIONS.forEach((station) => {
      items.push({
        key: `fire-${station.id}`,
        category: "fire",
        categoryLabel: "FIRE",
        moduleKey: "MAP",
        id: station.id,
        title: station.name,
        subtitle: `${station.address} • ${station.status}`,
        searchText: [
          station.id,
          station.name,
          station.type,
          station.address,
          station.status,
        ]
          .filter(Boolean)
          .join(" "),
        payload: station,
        rankBoost: 14,
      });
    });

    HOSPITALS.forEach((hospital) => {
      items.push({
        key: `hospital-${hospital.id}`,
        category: "hospital",
        categoryLabel: "HOSPITAL",
        moduleKey: "MAP",
        id: hospital.id,
        title: hospital.name,
        subtitle: `${hospital.address} • ${hospital.category}`,
        searchText: [
          hospital.id,
          hospital.name,
          hospital.type,
          hospital.address,
          hospital.category,
          hospital.status,
        ]
          .filter(Boolean)
          .join(" "),
        payload: hospital,
        rankBoost: 14,
      });
    });

    pilotFamilies.forEach((family) => {
      items.push({
        key: `family-${family.id}`,
        category: "evac-family",
        categoryLabel: "EVAC FAMILY",
        moduleKey: "EVAC",
        id: family.rfid_uid,
        title: `${family.rfid_uid} • ${family.status}`,
        subtitle: `${family.center_id} • FAMILY SIZE ${family.family_size}`,
        searchText: [
          family.id,
          family.rfid_uid,
          family.center_id,
          family.status,
          family.family_size,
          family.family_category,
          family.checkin_display,
          family.checkout_display,
        ]
          .filter(Boolean)
          .join(" "),
        payload: family,
        rankBoost: 12,
      });
    });

    pilotReliefInventory.forEach((item) => {
      items.push({
        key: `relief-stock-${item.id}`,
        category: "relief-stock",
        categoryLabel: "RELIEF",
        moduleKey: "RELIEF",
        id: String(item.id),
        title: item.name,
        subtitle: `STOCK ${item.count}/${item.max} ${item.unit}`,
        searchText: [item.name, item.count, item.max, item.unit]
          .filter(Boolean)
          .join(" "),
        payload: item,
        rankBoost: 10,
      });
    });

    pilotReliefTransactions.forEach((entry) => {
      items.push({
        key: `relief-claim-${entry.id}`,
        category: "relief-claim",
        categoryLabel: "RELIEF",
        moduleKey: "RELIEF",
        id: entry.id,
        title: `${entry.rfid_uid} • ${entry.distribution_cycle}`,
        subtitle: entry.goods_label,
        searchText: [
          entry.id,
          entry.rfid_uid,
          entry.distribution_cycle,
          entry.goods_label,
          entry.center_id,
          entry.family_category,
        ]
          .filter(Boolean)
          .join(" "),
        payload: entry,
        rankBoost: 10,
      });
    });

    return items;
  }, [
    allowedModules,
    incidents,
    searchSensors,
    searchEvacCenters,
    pilotFamilies,
    pilotReliefInventory,
    pilotReliefTransactions,
  ]);

  const searchResults = useMemo(() => {
    const query = headerSearchQuery.trim();
    if (!query) return [];

    return searchableItems
      .map((item) => ({
        ...item,
        score: getSearchScore(item, query),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
      .slice(0, 8);
  }, [headerSearchQuery, searchableItems]);

  const pilotCenter = PILOT_EVAC_CENTER;

  const pilotOccupancy = useMemo(
    () =>
      pilotFamilies
        .filter((family) => family.is_active && family.status === "CHECKED_IN")
        .reduce((total, family) => total + family.family_size, 0),
    [pilotFamilies]
  );

  const handlePilotCheckIn = useCallback(
    ({ rfidUid, familySize }) => {
      const normalizedUid = String(rfidUid || "")
        .trim()
        .toUpperCase();
      const numericSize = Number(familySize);

      if (!normalizedUid) {
        return { ok: false, message: "RFID UID is required." };
      }

      if (!Number.isInteger(numericSize) || numericSize <= 0) {
        return { ok: false, message: "Family size must be at least 1." };
      }

      const activeMatch = pilotFamilies.find(
        (family) => family.rfid_uid === normalizedUid && family.is_active
      );

      if (activeMatch) {
        return {
          ok: false,
          message: "RFID is already assigned to an active checked-in family.",
        };
      }

      if (pilotOccupancy + numericSize > pilotCenter.capacity) {
        return {
          ok: false,
          message: "Check-in blocked. Pilot center capacity will be exceeded.",
        };
      }

      const now = new Date();
      const nextFamily = {
        id: `FAM-${now.getTime()}`,
        rfid_uid: normalizedUid,
        center_id: pilotCenter.id,
        family_size: numericSize,
        family_category: getFamilyCategory(numericSize),
        status: "CHECKED_IN",
        is_active: true,
        checkin_time: now.toISOString(),
        checkin_display: getDateTimeDisplay(now),
      };

      setPilotFamilies((prev) => [nextFamily, ...prev]);

      return {
        ok: true,
        message: `${normalizedUid} checked in successfully. Occupancy +${numericSize}.`,
        family: nextFamily,
      };
    },
    [pilotFamilies, pilotOccupancy, pilotCenter.capacity, pilotCenter.id]
  );

  const handleSubmitBrgyIncident = useCallback(
    async ({
      type,
      severity,
      description,
      latitude,
      longitude,
      barangay,
      address,
    }) => {
      const created = await createIncident({
        type,
        severity,
        description,
        latitude,
        longitude,
        barangay,
        address,
        source: "BARANGAY",
      });

      await reloadIncidents();
      return created;
    },
    [reloadIncidents]
  );

  const handlePilotCheckout = useCallback(
    ({ rfidUid }) => {
      const normalizedUid = String(rfidUid || "")
        .trim()
        .toUpperCase();

      if (!normalizedUid) {
        return { ok: false, message: "RFID UID is required." };
      }

      const activeFamily = pilotFamilies.find(
        (family) => family.rfid_uid === normalizedUid && family.is_active
      );

      if (!activeFamily) {
        return {
          ok: false,
          message: "No active checked-in family found for this RFID.",
        };
      }

      const now = new Date();

      setPilotFamilies((prev) =>
        prev.map((family) =>
          family.rfid_uid === normalizedUid && family.is_active
            ? {
                ...family,
                status: "CHECKED_OUT",
                is_active: false,
                checkout_time: now.toISOString(),
                checkout_display: getDateTimeDisplay(now),
              }
            : family
        )
      );

      return {
        ok: true,
        message: `${normalizedUid} checked out. Occupancy -${activeFamily.family_size}.`,
      };
    },
    [pilotFamilies]
  );

  const handlePilotReliefClaim = useCallback(
    ({ rfidUid, distributionCycle }) => {
      const normalizedUid = String(rfidUid || "")
        .trim()
        .toUpperCase();
      const normalizedCycle = String(distributionCycle || "")
        .trim()
        .toUpperCase();

      if (!normalizedUid) {
        return { ok: false, message: "RFID UID is required." };
      }

      if (!normalizedCycle) {
        return { ok: false, message: "Distribution cycle is required." };
      }

      const activeFamily = pilotFamilies.find(
        (family) => family.rfid_uid === normalizedUid && family.is_active
      );

      if (!activeFamily) {
        return {
          ok: false,
          message: "RFID is not active in the pilot evacuation center.",
        };
      }

      const alreadyClaimed = pilotReliefTransactions.find(
        (entry) =>
          entry.rfid_uid === normalizedUid &&
          entry.distribution_cycle === normalizedCycle
      );

      if (alreadyClaimed) {
        return {
          ok: false,
          message: `This RFID already claimed relief for cycle ${normalizedCycle}.`,
        };
      }

      const packageRule = getReliefPackageForSize(activeFamily.family_size);
      const stockByName = Object.fromEntries(
        pilotReliefInventory.map((item) => [item.name, item])
      );

      if (
        (stockByName["FAMILY FOOD PACKS"]?.count ?? 0) <
          packageRule.foodPacks ||
        (stockByName["BOTTLED WATER"]?.count ?? 0) < packageRule.bottledWater
      ) {
        return {
          ok: false,
          message: "Insufficient inventory to release this relief package.",
        };
      }

      setPilotReliefInventory((prev) =>
        prev.map((item) => {
          if (item.name === "FAMILY FOOD PACKS") {
            return { ...item, count: item.count - packageRule.foodPacks };
          }

          if (item.name === "BOTTLED WATER") {
            return { ...item, count: item.count - packageRule.bottledWater };
          }

          return item;
        })
      );

      const now = new Date();
      const transaction = {
        id: `REL-${now.getTime()}`,
        rfid_uid: normalizedUid,
        center_id: activeFamily.center_id,
        family_size: activeFamily.family_size,
        family_category: activeFamily.family_category,
        quantity_released: {
          foodPacks: packageRule.foodPacks,
          bottledWater: packageRule.bottledWater,
        },
        goods_label: `${packageRule.foodPacks} FOOD PACK(S), ${packageRule.bottledWater} WATER`,
        distribution_cycle: normalizedCycle,
        released_at: now.toISOString(),
        released_display: getTimeDisplay(now),
      };

      setPilotReliefTransactions((prev) => [transaction, ...prev]);

      return {
        ok: true,
        message: `Released ${transaction.goods_label} to ${normalizedUid}.`,
        transaction,
      };
    },
    [pilotFamilies, pilotReliefInventory, pilotReliefTransactions]
  );

  const handlePilotInventoryAdjust = useCallback((itemId, delta) => {
    setPilotReliefInventory((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              count: Math.max(0, Math.min(item.max, item.count + delta)),
            }
          : item
      )
    );
  }, []);

  const displayName =
    effectiveProfile?.full_name ||
    effectiveProfile?.username ||
    session?.user?.email;

  const verifyActor =
    effectiveProfile?.full_name ||
    effectiveProfile?.username ||
    "System Operator";

  const canView = (moduleKey) => !!permissionMap[moduleKey]?.can_view;
  const canCreate = (moduleKey) => !!permissionMap[moduleKey]?.can_create;
  const canUpdate = (moduleKey) => !!permissionMap[moduleKey]?.can_update;
  const canDelete = (moduleKey) => !!permissionMap[moduleKey]?.can_delete;

  const handleVerifyIncident = useCallback(
    async (dbId) => {
      await updateIncidentStatus(dbId, "VERIFIED", {
        verified_by: verifyActor,
        verified_at: new Date().toISOString(),
      });
      await reloadIncidents();
    },
    [reloadIncidents, verifyActor]
  );

  const handleFalseAlarmIncident = useCallback(
    async (dbId) => {
      await updateIncidentStatus(dbId, "FALSE_ALARM", {
        verified_by: verifyActor,
        verified_at: new Date().toISOString(),
      });
      await reloadIncidents();
    },
    [reloadIncidents, verifyActor]
  );

  const handleResolveIncident = useCallback(
    async (dbId) => {
      try {
        setIsResolvingIncident(true);
        await updateIncidentStatus(dbId, "RESOLVED", {
          resolved_by: verifyActor,
          resolved_at: new Date().toISOString(),
        });
        setSelectedIncident(null);
        setSelectedMapItem(null);
        setResponseType(null);
        await reloadIncidents();
      } catch (error) {
        console.error("Failed to resolve incident:", error);
      } finally {
        setIsResolvingIncident(false);
      }
    },
    [reloadIncidents, verifyActor]
  );

  const handleSearchSelect = useCallback((item) => {
    setHeaderSearchQuery(item.title || item.id || "");
    setIsLeftSidebarOpen(true);

    if (item.category === "module") {
      setSelectedIncident(null);
      setSelectedMapItem(null);
      setResponseType(null);
      setActiveTab(item.moduleKey);
      return;
    }

    if (item.category === "evac-family") {
      setSelectedIncident(null);
      setSelectedMapItem(null);
      setResponseType(null);
      setActiveTab("EVAC");
      return;
    }

    if (item.category === "relief-stock" || item.category === "relief-claim") {
      setSelectedIncident(null);
      setSelectedMapItem(null);
      setResponseType(null);
      setActiveTab("RELIEF");
      return;
    }

    setShowWeather(false);
    setActiveTab("MAP");
    setIsRightSidebarOpen(true);

    if (item.category === "incident") {
      const incidentType = String(item.payload?.type || "").toUpperCase();

      setShowIncidents(true);
      setSelectedIncident(item.payload);
      setSelectedMapItem({
        ...item.payload,
        kind: "incident",
      });

      if (incidentType.includes("FIRE")) {
        setResponseType("FIRE");
      } else if (incidentType.includes("MEDICAL")) {
        setResponseType("MEDICAL");
      } else {
        setResponseType(null);
      }

      return;
    }

    if (item.category === "sensor") {
      setShowSensors(true);
      setSelectedIncident(null);
      setResponseType(null);
      setSelectedMapItem({
        ...item.payload,
        kind: "sensor",
      });
      return;
    }

    if (item.category === "evac") {
      setShowEvacCenters(true);
      setSelectedIncident(null);
      setResponseType(null);
      setSelectedMapItem({
        ...item.payload,
        kind: "evac",
      });
      return;
    }

    if (item.category === "fire") {
      setShowResponders(true);
      setSelectedIncident(null);
      setResponseType("FIRE");
      setSelectedMapItem({
        ...item.payload,
        kind: "fire",
      });
      return;
    }

    if (item.category === "hospital") {
      setShowResponders(true);
      setSelectedIncident(null);
      setResponseType("MEDICAL");
      setSelectedMapItem({
        ...item.payload,
        kind: "hospital",
      });
    }
  }, []);

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Failed to sign out:", error);
    }
  };

  if (authLoading || mfaLoading) {
    return (
      <div className="min-h-screen w-full bg-[#09090b] flex items-center justify-center">
        <div className="text-center">
          <div className="text-cyan-400 text-sm font-mono tracking-widest">
            INITIALIZING AUTH SESSION
          </div>
          <div className="text-gray-600 text-xs mt-2">
            Loading DRRM system...
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  if (currentProfile?.requires_mfa && !mfaVerified) {
    return (
      <MfaGate
        currentProfile={effectiveProfile}
        onVerified={async () => {
          setMfaVerified(true);
          await refreshMfaStatus(currentProfile);
          await reloadIncidents();
          await reloadSearchCatalogs();
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <div className="flex h-screen w-full text-gray-300 overflow-hidden relative flex-col bg-[#09090b]">
      <Header
        showRoutes={showRoutes}
        setShowRoutes={setShowRoutes}
        showEvacCenters={showEvacCenters}
        setShowEvacCenters={setShowEvacCenters}
        showWeather={showWeather}
        setShowWeather={setShowWeather}
        showIncidents={showIncidents}
        setShowIncidents={setShowIncidents}
        showSensors={showSensors}
        setShowSensors={setShowSensors}
        showResponders={showResponders}
        setShowResponders={setShowResponders}
        showMask={showMask}
        setShowMask={setShowMask}
        isBottomPanelOpen={isBottomPanelOpen}
        setIsBottomPanelOpen={setIsBottomPanelOpen}
        isRightSidebarOpen={isRightSidebarOpen}
        setIsRightSidebarOpen={setIsRightSidebarOpen}
        isLeftSidebarOpen={isLeftSidebarOpen}
        setIsLeftSidebarOpen={setIsLeftSidebarOpen}
        mapTheme={mapTheme}
        setMapTheme={setMapTheme}
        searchQuery={headerSearchQuery}
        setSearchQuery={setHeaderSearchQuery}
        searchResults={searchResults}
        onSearchSelect={handleSearchSelect}
      />

      <div className="absolute top-3 right-4 z-[2000] flex items-center gap-2">
        <div className="hidden md:flex items-center gap-2 border border-gray-800 bg-black/85 px-3 py-2 text-[10px] font-mono">
          <span className="text-gray-500">SIGNED IN AS</span>
          <span className="text-cyan-400">{displayName}</span>
          {effectiveProfile?.role_name && (
            <span className="text-yellow-400">
              | {effectiveProfile.role_name}
            </span>
          )}
        </div>
        <button
          onClick={handleSignOut}
          className="border border-red-800 bg-red-900/30 hover:bg-red-900/50 px-3 py-2 text-[10px] font-bold text-red-300 transition-colors"
        >
          LOGOUT
        </button>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden relative">
        <div className="flex-1 relative flex overflow-hidden">
          {showWeather ? (
            <WindyMapView />
          ) : (
            <MapComponent
              incidents={verifiedIncidents}
              incidentsLoading={incidentsLoading}
              setSelectedIncident={setSelectedIncident}
              setSelectedMapItem={setSelectedMapItem}
              selectedIncident={selectedIncident}
              selectedResponder={selectedResponder}
              showRoutes={showRoutes}
              showEvacCenters={showEvacCenters}
              showWeather={false}
              showIncidents={showIncidents}
              showSensors={showSensors}
              showResponders={showResponders}
              showMask={showMask}
              mapTheme={mapTheme}
            />
          )}

          <div className="absolute inset-0 z-10 flex pointer-events-none">
            <div
              className={`pointer-events-auto h-full overflow-hidden transition-all duration-300 ease-in-out ${
                isLeftSidebarOpen
                  ? "w-[88px] opacity-100 translate-x-0"
                  : "w-0 opacity-0 -translate-x-4 pointer-events-none"
              }`}
            >
              <div className="w-[88px] h-full">
                <LeftSidebar
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  allowedModules={allowedModules}
                />
              </div>
            </div>

            <div className="flex-1 relative flex flex-col justify-end pointer-events-none min-w-0">
              {activeTab !== "MAP" && (
                <div className="absolute inset-4 bg-black/90 border border-gray-700 backdrop-blur-sm pointer-events-auto flex flex-col shadow-2xl z-50 overflow-hidden">
                  {activeTab === "BRGY" && canView("BRGY") && (
                    <BrgyView
                      onSubmitIncident={handleSubmitBrgyIncident}
                      currentProfile={effectiveProfile}
                      incidents={incidents}
                      canCreate={canCreate("BRGY")}
                      canUpdate={canUpdate("BRGY")}
                    />
                  )}

                  {activeTab === "EVAC" && canView("EVAC") && (
                    <EvacView
                      canCreate={canCreate("EVAC")}
                      canUpdate={canUpdate("EVAC")}
                      canDelete={canDelete("EVAC")}
                    />
                  )}

                  {activeTab === "RELIEF" && canView("RELIEF") && (
                    <ReliefView
                      center={pilotCenter}
                      families={pilotFamilies}
                      inventory={pilotReliefInventory}
                      transactions={pilotReliefTransactions}
                      onClaim={handlePilotReliefClaim}
                      onAdjustInventory={handlePilotInventoryAdjust}
                      canCreate={canCreate("RELIEF")}
                      canUpdate={canUpdate("RELIEF")}
                      canDelete={canDelete("RELIEF")}
                    />
                  )}

                  {activeTab === "LOGS" && canView("LOGS") && (
                    <LogsView
                      incidents={incidents}
                      onVerifyIncident={handleVerifyIncident}
                      onFalseAlarmIncident={handleFalseAlarmIncident}
                      canUpdate={canUpdate("LOGS")}
                    />
                  )}

                  {activeTab === "EWS" && canView("EWS") && (
                    <EwsView
                      currentProfile={effectiveProfile}
                      canCreate={canCreate("EWS")}
                      canUpdate={canUpdate("EWS")}
                      canDelete={canDelete("EWS")}
                    />
                  )}

                  {activeTab === "USERS" && canView("USERS") && (
                    <UserManagementView
                      currentProfile={effectiveProfile}
                      canCreate={canCreate("USERS")}
                      canUpdate={canUpdate("USERS")}
                    />
                  )}

                  {activeTab === "ACCESS" && canView("ACCESS") && (
                    <AccessControlView
                      canCreate={canCreate("ACCESS")}
                      canUpdate={canUpdate("ACCESS")}
                    />
                  )}
                </div>
              )}
            </div>

            {isRightSidebarOpen && (
              <div className="pointer-events-auto h-[calc(100vh-20rem)]">
                <RightSidebar
                  selectedIncident={selectedIncident}
                  selectedMapItem={selectedMapItem}
                  responseType={responseType}
                  setResponseType={setResponseType}
                  selectedResponder={selectedResponder}
                  onResolveIncident={handleResolveIncident}
                  isResolvingIncident={isResolvingIncident}
                  canResolve={canUpdate("LOGS")}
                />
              </div>
            )}
          </div>
        </div>

        {isBottomPanelOpen && <BottomPanel incidents={incidents} />}
      </div>
    </div>
  );
}
