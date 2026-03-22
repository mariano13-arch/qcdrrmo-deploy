import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../services/supabase";

function toQrImageSrc(qrCode) {
  if (!qrCode) return "";
  if (qrCode.startsWith("data:image")) return qrCode;
  if (qrCode.startsWith("<svg")) {
    return `data:image/svg+xml;utf8,${encodeURIComponent(qrCode)}`;
  }
  return qrCode;
}

export default function MfaGate({ currentProfile, onVerified, onSignOut }) {
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [factorId, setFactorId] = useState(null);
  const [qrCode, setQrCode] = useState("");
  const [manualSecret, setManualSecret] = useState("");
  const [setupMode, setSetupMode] = useState(false);

  const displayName = useMemo(() => {
    return currentProfile?.username || currentProfile?.full_name || "QC DRRM";
  }, [currentProfile]);

  const loadState = async () => {
    try {
      setLoading(true);
      setMessage("");

      const [aalResult, factorsResult] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);

      if (aalResult.error) throw aalResult.error;
      if (factorsResult.error) throw factorsResult.error;

      if (aalResult.data?.currentLevel === "aal2") {
        onVerified?.();
        return;
      }

      const totpFactor = factorsResult.data?.totp?.[0] || null;

      if (totpFactor) {
        setFactorId(totpFactor.id);
        setSetupMode(false);
        setQrCode("");
        setManualSecret("");
      } else {
        setFactorId(null);
        setSetupMode(true);
      }
    } catch (error) {
      console.error("Failed to load MFA state:", error);
      setMessage(error.message || "Failed to load 2FA status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadState();
  }, []);

  const handleStartSetup = async () => {
    try {
      setWorking(true);
      setMessage("");

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `${displayName} Authenticator`,
      });

      if (error) throw error;

      setFactorId(data.id);
      setQrCode(data.totp?.qr_code || "");
      setManualSecret(data.totp?.secret || "");
      setSetupMode(true);
      setMessage(
        "Scan the QR code using Google Authenticator or Microsoft Authenticator, then enter the 6-digit code below."
      );
    } catch (error) {
      console.error("Failed to start MFA setup:", error);
      setMessage(error.message || "Failed to start 2FA setup.");
    } finally {
      setWorking(false);
    }
  };

  const handleVerify = async () => {
    const cleanCode = verifyCode.replace(/\s+/g, "").trim();

    if (!factorId) {
      setMessage("No authenticator factor found for this account.");
      return;
    }

    if (!/^\d{6}$/.test(cleanCode)) {
      setMessage("Enter the 6-digit code from your authenticator app.");
      return;
    }

    try {
      setWorking(true);
      setMessage("");

      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      });

      if (error) throw error;

      setVerifyCode("");
      onVerified?.();
    } catch (error) {
      console.error("Failed to verify MFA code:", error);
      setMessage(error.message || "Invalid 2FA code.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#09090b] flex items-center justify-center px-4">
      <div className="w-full max-w-lg border border-gray-800 bg-black/90 shadow-2xl">
        <div className="border-b border-gray-800 px-6 py-4">
          <div className="text-[11px] tracking-[0.25em] text-cyan-400 font-bold">
            QC DRRM
          </div>
          <h1 className="text-white text-2xl font-bold mt-2">
            Two-Factor Verification
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Welcome{" "}
            {currentProfile?.full_name || currentProfile?.username || "User"}.
            Your account needs an authenticator app before you can enter the
            system.
          </p>
        </div>

        <div className="p-6 space-y-4">
          {loading ? (
            <div className="border border-gray-800 bg-gray-950 px-4 py-6 text-sm text-gray-400">
              Checking 2FA status...
            </div>
          ) : (
            <>
              {message && (
                <div className="border border-cyan-900 bg-cyan-900/10 px-3 py-2 text-xs text-cyan-200">
                  {message}
                </div>
              )}

              {setupMode && !qrCode ? (
                <div className="space-y-3">
                  <div className="border border-gray-800 bg-gray-950 px-4 py-4 text-sm text-gray-300">
                    This account does not have an authenticator app linked yet.
                    Start setup to generate your QR code.
                  </div>

                  <button
                    type="button"
                    onClick={handleStartSetup}
                    disabled={working}
                    className="w-full bg-cyan-900/40 hover:bg-cyan-900/60 border border-cyan-700 py-3 text-sm font-bold text-cyan-200 transition-colors disabled:opacity-50"
                  >
                    {working ? "PREPARING 2FA..." : "START 2FA SETUP"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {setupMode && qrCode && (
                    <div className="border border-gray-800 bg-gray-950 p-4">
                      <div className="text-sm font-semibold text-white mb-3">
                        Scan QR Code
                      </div>

                      <div className="flex justify-center bg-white p-4">
                        <img
                          src={toQrImageSrc(qrCode)}
                          alt="Authenticator QR code"
                          className="w-56 h-56"
                        />
                      </div>

                      <div className="mt-3 text-xs text-gray-400">
                        If the QR code does not scan, enter this secret manually
                        in your authenticator app:
                      </div>
                      <div className="mt-2 break-all border border-gray-800 bg-black px-3 py-2 text-xs text-cyan-300 font-mono">
                        {manualSecret || "No secret returned."}
                      </div>
                    </div>
                  )}

                  {!setupMode && (
                    <div className="border border-gray-800 bg-gray-950 px-4 py-4 text-sm text-gray-300">
                      Open your authenticator app and enter the current 6-digit
                      code to continue.
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] tracking-widest text-gray-500 mb-2">
                      AUTHENTICATOR CODE
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={verifyCode}
                      onChange={(e) =>
                        setVerifyCode(e.target.value.replace(/[^0-9]/g, ""))
                      }
                      placeholder="123456"
                      className="w-full bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleVerify}
                    disabled={working}
                    className="w-full bg-cyan-900/40 hover:bg-cyan-900/60 border border-cyan-700 py-3 text-sm font-bold text-cyan-200 transition-colors disabled:opacity-50"
                  >
                    {working
                      ? "VERIFYING..."
                      : setupMode
                      ? "ENABLE 2FA"
                      : "VERIFY 2FA"}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onSignOut}
                disabled={working}
                className="w-full border border-gray-800 bg-gray-950 py-3 text-sm font-bold text-gray-300 hover:border-gray-700 disabled:opacity-50"
              >
                SIGN OUT
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}