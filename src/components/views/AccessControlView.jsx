import { useEffect, useMemo, useState } from "react";
import {
  getModulePermissions,
  updateModulePermission,
} from "../../services/admin";

const MODULE_KEYS = [
  "MAP",
  "BRGY",
  "EVAC",
  "RELIEF",
  "LOGS",
  "EWS",
  "USERS",
  "ACCESS",
];

const ROLE_OPTIONS = ["Super Admin", "Admin", "Operator", "Brgy Staff"];

export default function AccessControlView({
  canCreate = false,
  canUpdate = false,
}) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState("Super Admin");
  const [message, setMessage] = useState("");

  const loadAll = async () => {
    try {
      setLoading(true);
      const rows = await getModulePermissions();
      setPermissions(rows);
    } catch (error) {
      console.error("Failed to load role permissions:", error);
      setMessage(error.message || "Failed to load role permissions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const roleOptions = useMemo(() => {
    const found = [
      ...new Set(permissions.map((row) => row.role_name).filter(Boolean)),
    ];
    return found.length > 0
      ? [...new Set([...ROLE_OPTIONS, ...found])]
      : ROLE_OPTIONS;
  }, [permissions]);

  const selectedRows = useMemo(() => {
    return MODULE_KEYS.map((moduleKey) => {
      return (
        permissions.find(
          (row) =>
            row.role_name === selectedRole && row.module_key === moduleKey
        ) || null
      );
    });
  }, [permissions, selectedRole]);

  const handleTogglePermission = async (row, field) => {
    if (!canUpdate || !row) return;

    try {
      await updateModulePermission(row.id, {
        [field]: !row[field],
      });

      setMessage("Role permission updated successfully.");
      await loadAll();
    } catch (error) {
      console.error("Failed to update role permission:", error);
      setMessage(error.message || "Failed to update role permission.");
    }
  };

  const renderPermissionButton = (row, field) => {
    if (!row) {
      return (
        <span className="inline-block px-3 py-2 text-[11px] border border-gray-800 text-gray-500">
          N/A
        </span>
      );
    }

    const enabled = !!row[field];

    return (
      <button
        onClick={() => handleTogglePermission(row, field)}
        disabled={!canUpdate}
        className={`px-3 py-2 text-[11px] font-bold border disabled:opacity-40 ${
          enabled
            ? "border-cyan-700 bg-cyan-900/20 text-cyan-300"
            : "border-gray-800 bg-gray-950 text-gray-500"
        }`}
      >
        {enabled ? "YES" : "NO"}
      </button>
    );
  };

  return (
    <div className="w-full h-full p-6 flex flex-col overflow-hidden">
      <div className="mb-4 border-b border-gray-800 pb-2">
        <h2 className="text-xl font-bold text-gray-300">ROLE ACCESS CONTROL</h2>
        <div className="text-xs text-gray-500 mt-1">
          Manage module permissions by role only
        </div>
      </div>

      {!canCreate && !canUpdate && (
        <div className="mb-4 text-[11px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2">
          Your role can view permissions but cannot modify them.
        </div>
      )}

      <div className="mb-4 flex items-center gap-3">
        <label className="text-xs text-gray-400 font-bold">SELECT ROLE</label>
        <select
          value={selectedRole}
          onChange={(e) => setSelectedRole(e.target.value)}
          className="bg-gray-950 border border-gray-800 px-3 py-2 text-sm text-white outline-none"
        >
          {roleOptions.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
      </div>

      {message && (
        <div className="mb-4 text-[11px] text-cyan-300 border border-cyan-900 bg-cyan-900/10 px-3 py-2">
          {message}
        </div>
      )}

      <div className="flex-1 border border-gray-800 bg-black/60 overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-950 text-gray-400 sticky top-0">
            <tr>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                MODULE
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                VIEW
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                CREATE
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                UPDATE
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                DELETE
              </th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan="5"
                  className="px-3 py-6 text-center text-gray-500 border-b border-gray-900"
                >
                  Loading role permissions...
                </td>
              </tr>
            ) : (
              selectedRows.map((row, index) => {
                const moduleKey = MODULE_KEYS[index];

                return (
                  <tr key={moduleKey} className="border-b border-gray-900">
                    <td className="px-3 py-3 font-semibold text-white">
                      {moduleKey}
                    </td>
                    <td className="px-3 py-3">
                      {renderPermissionButton(row, "can_view")}
                    </td>
                    <td className="px-3 py-3">
                      {renderPermissionButton(row, "can_create")}
                    </td>
                    <td className="px-3 py-3">
                      {renderPermissionButton(row, "can_update")}
                    </td>
                    <td className="px-3 py-3">
                      {renderPermissionButton(row, "can_delete")}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
