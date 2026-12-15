import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Smartphone,
  RefreshCw,
  PhoneCall,
  LockKeyhole,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { authService } from "../services/authService";

const RESEND_SECONDS = 30;

function getLoginError(error) {
  const message = (
    error?.data?.message ||
    error?.message ||
    ""
  ).toLowerCase();

  const attemptsLeft =
    error?.data?.attemptsLeft ??
    error?.data?.attempts_remaining;

  if (
    message.includes("too many") ||
    message.includes("rate limit") ||
    message.includes("15 minutes") ||
    error?.status === 429
  ) {
    return "Too many attempts. Please try again after 15 minutes.";
  }

  if (
    message.includes("expired") ||
    message.includes("expiry")
  ) {
    return "Your OTP has expired. Please request a new OTP.";
  }

  if (
    message.includes("invalid otp") ||
    message.includes("wrong otp") ||
    message.includes("incorrect otp") ||
    message.includes("verification failed")
  ) {
    return attemptsLeft !== undefined
      ? `Incorrect OTP. ${attemptsLeft} attempt(s) remaining.`
      : "Incorrect OTP. Please check the code and try again.";
  }

  return error?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again.";
}

function getDestination(data, requestedPath) {
  // If the API explicitly returns dashboard assignments,
  // use the first assigned dashboard.
  const dashboards =
    data?.dashboards ??
    data?.admin?.dashboards ??
    data?.user?.dashboards;

  if (Array.isArray(dashboards) && dashboards.length === 0) {
    return { noDashboards: true };
  }

  if (Array.isArray(dashboards) && dashboards.length > 0) {
    const first = dashboards[0];

    const path =
      first?.path ||
      first?.route ||
      first?.url;

    if (
      typeof path === "string" &&
      path.startsWith("/") &&
      !path.startsWith("//")
    ) {
      return { path };
    }
  }

  if (
    requestedPath &&
    requestedPath.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    requestedPath !== "/login"
  ) {
    return { path: requestedPath };
  }

  // Default Master Admin landing page.
  return { path: "/dashboard" };
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const otpRef = useRef(null);
  const verifyingRef = useRef(false);

  const [step, setStep] = useState("mobile");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");

  const [loading, setLoading] = useState(false);
  const [deliveryChannel, setDeliveryChannel] = useState("sms");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(
    location.state?.message || ""
  );

  const [countdown, setCountdown] = useState(0);
  const [noDashboards, setNoDashboards] = useState(false);

  const requestedPath =
    location.state?.from?.pathname ||
    location.state?.from ||
    null;

  const validMobile = /^[6-9]\d{9}$/.test(mobile);

  // Countdown
  useEffect(() => {
    if (step !== "otp" || countdown <= 0) return;

    const timer = window.setTimeout(() => {
      setCountdown((current) => current - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [step, countdown]);

  // Focus OTP input when OTP screen appears
  useEffect(() => {
    if (step === "otp") {
      const timer = window.setTimeout(() => {
        otpRef.current?.focus();
      }, 150);

      return () => window.clearTimeout(timer);
    }
  }, [step]);

  // Send OTP using SMS or voice channel
  const sendOTP = async (channel = "sms", isResend = false) => {
    if (!validMobile || loading) return;

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await authService.sendOTP(mobile, channel);

      setDeliveryChannel(channel);
      setOtp("");
      setCountdown(RESEND_SECONDS);
      setStep("otp");

      setSuccess(
        channel === "voice"
          ? "Your OTP call has been requested."
          : isResend
            ? "A new OTP has been sent to your mobile."
            : "OTP sent successfully to your mobile."
      );
    } catch (err) {
      setError(getLoginError(err));
    } finally {
      setLoading(false);
    }
  };

  // Mobile submission
  const handleMobileSubmit = async (event) => {
    event.preventDefault();

    if (!validMobile) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    await sendOTP("sms");
  };

  // Verify OTP
  const verifyOTP = useCallback(async (code) => {
    if (
      code.length !== 6 ||
      verifyingRef.current ||
      loading
    ) {
      return;
    }

    verifyingRef.current = true;
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const data = await authService.verifyOTP(mobile, code);

      setSuccess("Authentication successful!");

      const destination = getDestination(
        data,
        requestedPath
      );

      if (destination.noDashboards) {
        setNoDashboards(true);
        return;
      }

      navigate(destination.path, { replace: true });
    } catch (err) {
      setOtp("");
      setError(getLoginError(err));

      window.setTimeout(() => {
        otpRef.current?.focus();
      }, 100);
    } finally {
      verifyingRef.current = false;
      setLoading(false);
    }
  }, [mobile, loading, navigate, requestedPath]);

  // Update OTP and submit automatically at six digits
  const handleOTPChange = (event) => {
    const value = event.target.value
      .replace(/\D/g, "")
      .slice(0, 6);

    setOtp(value);
    setError("");
    setSuccess("");

    if (value.length === 6) {
      verifyOTP(value);
    }
  };

  // Change number
  const changeNumber = () => {
    setStep("mobile");
    setOtp("");
    setError("");
    setSuccess("");
    setCountdown(0);
    setNoDashboards(false);
    verifyingRef.current = false;
  };

  // No assigned dashboard
  if (noDashboards) {
    return (
      <div className="min-h-screen bg-[#f3f6fc] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-xl p-9 text-center">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
            <ShieldCheck size={32} />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mt-6">
            Dil Se Trader
          </h1>

          <p className="text-gray-600 mt-4 leading-7">
            No dashboards assigned yet. Please contact your admin.
          </p>

          <button
            onClick={async () => {
              try {
                await authService.logout();
              } finally {
                navigate("/login", { replace: true });
              }
            }}
            className="mt-7 w-full bg-blue-600 text-white rounded-xl py-3 font-semibold"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f6fc] flex items-center justify-center p-4 md:p-8">

      <div className="w-full max-w-6xl min-h-[650px] bg-white rounded-3xl shadow-2xl overflow-hidden grid md:grid-cols-2">

        {/* LEFT BRAND PANEL */}
        <section className="relative bg-[#101b36] text-white p-8 md:p-12 flex flex-col justify-between overflow-hidden">

          <div className="absolute w-80 h-80 bg-blue-600/20 rounded-full blur-3xl -top-28 -right-24" />
          <div className="absolute w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl bottom-0 -left-24" />

          <div className="relative z-10">

            {/* COMPANY BRANDING */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg">
                <ShieldCheck size={27} />
              </div>

              <div>
                <h2 className="font-bold text-xl tracking-tight">
                  Dil Se Trader
                </h2>
                <p className="text-blue-200 text-[10px] tracking-[2px] uppercase mt-1">
                  Master Administration
                </p>
              </div>
            </div>

            <div className="mt-20">
              <p className="text-blue-300 font-semibold text-xs uppercase tracking-[3px]">
                {step === "mobile"
                  ? "Centralized Management"
                  : "Secure Authentication"}
              </p>

              <h1 className="text-4xl md:text-5xl font-bold leading-tight mt-5">
                {step === "mobile"
                  ? "One Platform."
                  : "Secure Access."}

                <span className="block text-blue-400 mt-2">
                  {step === "mobile"
                    ? "Complete Control."
                    : "Verified Identity."}
                </span>
              </h1>

              <p className="text-gray-300 mt-6 leading-7 text-sm md:text-base max-w-md">
                {step === "mobile"
                  ? "Access your business applications and manage your organization's operations from one centralized workspace."
                  : "Verify your registered mobile number to securely access the Dil Se Trader management platform."}
              </p>
            </div>
          </div>

          <div className="relative z-10">
            <div className="grid grid-cols-3 gap-3">
              {[
                ["01", "Centralized"],
                ["02", "Connected"],
                ["03", "Secure"],
              ].map(([number, label]) => (
                <div
                  key={number}
                  className="border border-white/10 bg-white/5 rounded-xl p-3"
                >
                  <p className="text-blue-400 text-xs font-bold">
                    {number}
                  </p>
                  <p className="text-xs mt-2 text-gray-200">
                    {label}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-gray-500 text-xs mt-8">
              © {new Date().getFullYear()} Dil Se Trader. All rights reserved.
            </p>
          </div>
        </section>

        {/* RIGHT LOGIN PANEL */}
        <section className="p-8 md:p-12 flex flex-col justify-center">

          {step === "mobile" ? (
            <>
              <div className="mb-9">
                <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-2 rounded-full text-xs font-semibold">
                  <LockKeyhole size={15} />
                  SECURE LOGIN
                </div>

                <h2 className="text-3xl font-bold text-gray-900 mt-6">
                  Welcome back
                </h2>

                <p className="text-gray-500 mt-3 text-sm leading-6">
                  Enter your registered mobile number to receive a one-time password.
                </p>
              </div>

              <form onSubmit={handleMobileSubmit}>
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  Mobile Number
                </label>

                <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100">
                  <div className="px-4 py-4 bg-gray-50 border-r border-gray-200 font-semibold text-gray-700 text-sm">
                    +91
                  </div>

                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={mobile}
                    onChange={(event) => {
                      setMobile(
                        event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10)
                      );
                      setError("");
                    }}
                    placeholder="Enter 10-digit number"
                    maxLength={10}
                    className="w-full px-4 py-4 outline-none text-gray-900"
                    required
                  />
                </div>

                <p className="text-xs text-gray-400 mt-2">
                  Enter your 10-digit Indian mobile number.
                </p>

                {error && (
                  <div role="alert" className="mt-4 flex gap-2 text-red-600 text-sm bg-red-50 p-3 rounded-xl">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                  </div>
                )}

                {success && (
                  <div role="status" className="mt-4 text-green-700 text-sm bg-green-50 p-3 rounded-xl">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!validMobile || loading}
                  className="w-full mt-7 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-xl transition flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      Sending OTP...
                    </>
                  ) : (
                    <>
                      Get OTP
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="mb-8">
                <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-3 py-2 rounded-full text-xs font-semibold">
                  <ShieldCheck size={15} />
                  OTP VERIFICATION
                </div>

                <h2 className="text-3xl font-bold text-gray-900 mt-6">
                  Verify your identity
                </h2>

                <p className="text-gray-500 mt-3 text-sm leading-6">
                  Enter the six-digit verification code sent to:
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <Smartphone size={17} className="text-blue-600" />
                  <span className="font-semibold text-gray-800">
                    +91 {mobile}
                  </span>

                  <button
                    type="button"
                    onClick={changeNumber}
                    className="ml-2 text-blue-600 text-xs font-semibold hover:underline"
                  >
                    Change number
                  </button>
                </div>
              </div>

              <form onSubmit={(event) => {
                event.preventDefault();
                verifyOTP(otp);
              }}>
                <label className="block text-sm font-semibold text-gray-700 mb-4">
                  Enter 6-digit OTP
                </label>

                {/* Six visual boxes + one real autofill input */}
                <div
                  className="relative grid grid-cols-6 gap-2"
                  onClick={() => otpRef.current?.focus()}
                >
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div
                      key={index}
                      className={`h-14 md:h-16 rounded-xl border flex items-center justify-center text-2xl font-bold text-gray-900 transition ${otp.length === index
                          ? "border-blue-500 ring-2 ring-blue-100"
                          : otp[index]
                            ? "border-blue-300 bg-blue-50"
                            : "border-gray-200 bg-gray-50"
                        }`}
                    >
                      {otp[index] || ""}
                    </div>
                  ))}

                  <input
                    ref={otpRef}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={otp}
                    onChange={handleOTPChange}
                    aria-label="Six-digit OTP"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-text"
                    disabled={loading}
                  />
                </div>

                <p className="text-xs text-gray-400 mt-3">
                  You can paste the complete OTP or autofill it.
                </p>

                {error && (
                  <div role="alert" className="mt-4 flex gap-2 text-red-600 text-sm bg-red-50 p-3 rounded-xl">
                    <AlertCircle size={18} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div role="status" className="mt-4 flex gap-2 text-green-700 text-sm bg-green-50 p-3 rounded-xl">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full mt-7 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white font-semibold py-4 rounded-xl transition flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      Verify & Continue
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>

              {/* RESEND AND VOICE OPTIONS */}
              <div className="mt-6 space-y-4 text-center">
                {countdown > 0 ? (
                  <p className="text-sm text-gray-500">
                    Resend OTP in{" "}
                    <span className="font-bold text-blue-600">
                      {String(Math.floor(countdown / 60)).padStart(2, "0")}:
                      {String(countdown % 60).padStart(2, "0")}
                    </span>
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row justify-center gap-4">
                    <button
                      type="button"
                      onClick={() => sendOTP("sms", true)}
                      disabled={loading}
                      className="text-blue-600 text-sm font-semibold hover:underline disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <RefreshCw size={15} />
                      Resend OTP
                    </button>

                    {/* <button
                      type="button"
                      onClick={() => sendOTP("voice", true)}
                      disabled={loading}
                      className="text-blue-600 text-sm font-semibold hover:underline disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <PhoneCall size={15} />
                      Get OTP by Call
                    </button> */}
                  </div>
                )}

                {/* <button
                  type="button"
                  onClick={changeNumber}
                  className="text-gray-500 text-xs hover:text-blue-600"
                >
                  <ArrowLeft size={13} className="inline mr-1" />
                  Use a different mobile number
                </button> */}

                {deliveryChannel === "voice" && (
                  <p className="text-xs text-gray-400">
                    Check your phone for the automated OTP call.
                  </p>
                )}
              </div>
            </>
          )}

          {/* FOOTER */}
          <div className="mt-9 pt-6 border-t border-gray-100">
            <div className="flex items-center justify-center gap-2 text-gray-400">
              <ShieldCheck size={15} />
              <span className="text-xs">
                Secure authentication
              </span>
            </div>

            <p className="text-center text-xs text-gray-400 mt-3">
              Dil Se Trader · Authorized access only
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
