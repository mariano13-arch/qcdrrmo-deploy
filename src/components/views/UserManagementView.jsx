import { useEffect, useState } from "react";
import {
  createManagedUser,
  getProfiles,
  updateProfileActive,
  updateProfileBarangay,
  updateProfileRequiresMfa,
  updateProfileRole,
} from "../../services/admin";

const ROLE_OPTIONS = ["Super Admin", "Admin", "Operator", "Brgy Staff"];

const BARANGAY_OPTIONS = [
  { value: "", label: "SELECT BARANGAY" },
  { value: "Bagong Silangan", label: "Bagong Silangan" },
  { value: "Batasan Hills", label: "Batasan Hills" },
  { value: "Damayan", label: "Damayan" },
];

export default function UserManagementView({
  currentProfile,
  canCreate = false,
  canUpdate = false,
}) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createLoading, setCreateLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState("Operator");
  const [assignedBarangay, setAssignedBarangay] = useState("");

  const isCreateBrgyStaff = roleName === "Brgy Staff";

  const loadAll = async () => {
    try {
      setLoading(true);
      const profileRows = await getProfiles();
      setProfiles(profileRows);
    } catch (error) {
      console.error("Failed to load user management data:", error);
      setMessage(error.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!isCreateBrgyStaff) {
      setAssignedBarangay("");
    }
  }, [isCreateBrgyStaff]);

  const handleRoleChange = async (user, nextRole) => {
    if (!canUpdate) return;

    try {
      await updateProfileRole(user.id, nextRole);

      if (nextRole !== "Brgy Staff" && user.assigned_barangay !== null) {
        await updateProfileBarangay(user.id, null);
      }

      setMessage("User role updated successfully.");
      await loadAll();
    } catch (error) {
      console.error("Failed to update role:", error);
      setMessage(error.message || "Failed to update role.");
    }
  };

  const handleBarangayChange = async (user, nextBarangay) => {
    if (!canUpdate || user.role_name !== "Brgy Staff") return;

    try {
      await updateProfileBarangay(user.id, nextBarangay || null);
      setMessage("Barangay access updated successfully.");
      await loadAll();
    } catch (error) {
      console.error("Failed to update assigned barangay:", error);
      setMessage(error.message || "Failed to update barangay access.");
    }
  };

  const handleToggleActive = async (profileId, isActive) => {
    if (!canUpdate) return;

    try {
      await updateProfileActive(profileId, isActive);
      setMessage("User status updated successfully.");
      await loadAll();
    } catch (error) {
      console.error("Failed to update active state:", error);
      setMessage(error.message || "Failed to update user status.");
    }
  };

  const handleToggleRequiresMfa = async (profileId, requiresMfa) => {
    if (!canUpdate) return;

    try {
      await updateProfileRequiresMfa(profileId, requiresMfa);
      setMessage(
        `2FA ${requiresMfa ? "required" : "optional"} updated successfully.`
      );
      await loadAll();
    } catch (error) {
      console.error("Failed to update 2FA requirement:", error);
      setMessage(error.message || "Failed to update 2FA requirement.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!canCreate) {
      setMessage("Your role is not allowed to create users.");
      return;
    }

    if (!username || !fullName || !password || !roleName) {
      setMessage("Please complete all account fields.");
      return;
    }

    if (roleName === "Brgy Staff" && !assignedBarangay) {
      setMessage("Barangay Staff must have an assigned barangay.");
      return;
    }

    try {
      setCreateLoading(true);

      await createManagedUser({
        username,
        full_name: fullName,
        password,
        role_name: roleName,
        assigned_barangay: roleName === "Brgy Staff" ? assignedBarangay : null,
      });

      setUsername("");
      setFullName("");
      setPassword("");
      setRoleName("Operator");
      setAssignedBarangay("");
      setMessage("User account created successfully.");

      await loadAll();
    } catch (error) {
      console.error("Failed to create managed user:", error);
      setMessage(error.message || "Failed to create user.");
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div className="w-full h-full p-6 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4 border-b border-gray-800 pb-2">
        <div>
          <h2 className="text-xl font-bold text-gray-300">USER MANAGEMENT</h2>
          <div className="text-xs text-gray-500 mt-1">
            Create accounts and manage users by role and barangay scope only
          </div>
        </div>
        <div className="text-[11px] text-cyan-400 font-mono">
          CURRENT ADMIN:{" "}
          {currentProfile?.full_name || currentProfile?.username || "N/A"}
        </div>
      </div>

      {!canCreate && !canUpdate && (
        <div className="mb-4 text-[11px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2">
          Your role can view users but cannot create or modify them.
        </div>
      )}

      <div className="border border-gray-800 bg-black/60 p-4 mb-4">
        <div className="text-sm font-bold text-cyan-400 mb-3">
          CREATE NEW ACCOUNT
        </div>

        <form
          onSubmit={handleCreateUser}
          className="grid grid-cols-1 md:grid-cols-5 gap-3"
        >
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            placeholder="Username"
            disabled={!canCreate || createLoading}
            className="bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-40"
          />

          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            disabled={!canCreate || createLoading}
            className="bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-40"
          />

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            disabled={!canCreate || createLoading}
            className="bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-40"
          />

          <select
            value={roleName}
            onChange={(e) => setRoleName(e.target.value)}
            disabled={!canCreate || createLoading}
            className="bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-40"
          >
            {ROLE_OPTIONS.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>

          <select
            value={isCreateBrgyStaff ? assignedBarangay : ""}
            onChange={(e) => setAssignedBarangay(e.target.value)}
            disabled={!canCreate || createLoading || !isCreateBrgyStaff}
            className="bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-40"
          >
            {isCreateBrgyStaff ? (
              BARANGAY_OPTIONS.map((item) => (
                <option key={item.value || "SELECT"} value={item.value}>
                  {item.label}
                </option>
              ))
            ) : (
              <option value="">ALL BARANGAYS (AUTO)</option>
            )}
          </select>

          <div className="md:col-span-5">
            <button
              type="submit"
              disabled={!canCreate || createLoading}
              className="px-4 py-3 bg-cyan-700 hover:bg-cyan-600 text-white text-sm font-bold disabled:opacity-40"
            >
              {createLoading ? "CREATING..." : "CREATE USER"}
            </button>
          </div>
        </form>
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
                USER
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                USERNAME
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                ROLE
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                BARANGAY
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                2FA
              </th>
              <th className="text-left px-3 py-3 border-b border-gray-800">
                STATUS
              </th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan="6"
                  className="px-3 py-6 text-center text-gray-500 border-b border-gray-900"
                >
                  Loading users...
                </td>
              </tr>
            ) : profiles.length === 0 ? (
              <tr>
                <td
                  colSpan="6"
                  className="px-3 py-6 text-center text-gray-500 border-b border-gray-900"
                >
                  No users found.
                </td>
              </tr>
            ) : (
              profiles.map((user) => {
                const isBrgyStaff = user.role_name === "Brgy Staff";

                return (
                  <tr key={user.id} className="border-b border-gray-900">
                    <td className="px-3 py-3 text-white">
                      <div className="font-semibold">{user.full_name}</div>
                      <div className="text-[11px] text-gray-500">
                        {user.internal_email || "No internal email"}
                      </div>
                    </td>

                    <td className="px-3 py-3 text-gray-300">{user.username}</td>

                    <td className="px-3 py-3">
                      <select
                        value={user.role_name || "Operator"}
                        onChange={(e) => handleRoleChange(user, e.target.value)}
                        disabled={!canUpdate}
                        className="bg-gray-950 border border-gray-800 px-3 py-2 text-xs text-white outline-none disabled:opacity-40"
                      >
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-3 py-3">
                      <select
                        value={isBrgyStaff ? user.assigned_barangay || "" : ""}
                        onChange={(e) =>
                          handleBarangayChange(user, e.target.value)
                        }
                        disabled={!canUpdate || !isBrgyStaff}
                        className="bg-gray-950 border border-gray-800 px-3 py-2 text-xs text-white outline-none disabled:opacity-40"
                      >
                        {isBrgyStaff ? (
                          BARANGAY_OPTIONS.map((item) => (
                            <option
                              key={item.value || "SELECT"}
                              value={item.value}
                            >
                              {item.label}
                            </option>
                          ))
                        ) : (
                          <option value="">ALL BARANGAYS</option>
                        )}
                      </select>
                    </td>

                    <td className="px-3 py-3">
                      <button
                        onClick={() =>
                          handleToggleRequiresMfa(user.id, !user.requires_mfa)
                        }
                        disabled={!canUpdate}
                        className={`px-3 py-2 text-[11px] font-bold border disabled:opacity-40 ${
                          user.requires_mfa
                            ? "border-cyan-800 bg-cyan-900/20 text-cyan-300"
                            : "border-gray-700 bg-gray-900/50 text-gray-400"
                        }`}
                      >
                        {user.requires_mfa ? "REQUIRED" : "OPTIONAL"}
                      </button>
                    </td>

                    <td className="px-3 py-3">
                      <button
                        onClick={() =>
                          handleToggleActive(user.id, !user.is_active)
                        }
                        disabled={!canUpdate}
                        className={`px-3 py-2 text-[11px] font-bold border disabled:opacity-40 ${
                          user.is_active
                            ? "border-green-800 bg-green-900/20 text-green-400"
                            : "border-red-800 bg-red-900/20 text-red-400"
                        }`}
                      >
                        {user.is_active ? "ACTIVE" : "INACTIVE"}
                      </button>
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
