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
      <div className="min-h-screen flex items-center justify-center p-5">
        <div className="w-full max-w-md card card-padded text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl stat-icon-brand flex items-center justify-center">
            <ShieldCheck size={32} />
          </div>

          <h1 className="text-h2 mt-6">No Access Assigned</h1>

          <p className="text-secondary mt-4 leading-7">
            No dashboards assigned yet. Please contact your administrator.
          </p>

          <button
            onClick={async () => {
              try {
                await authService.logout();
              } finally {
                navigate("/login", { replace: true });
              }
            }}
            className="btn btn-primary btn-full mt-7"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">

      <div className="w-full max-w-6xl min-h-[650px] card overflow-hidden grid md:grid-cols-2">

        {/* LEFT BRAND PANEL */}
        <section className="relative bg-[var(--color-bg-elevated)] border-r border-[var(--color-border-subtle)] p-8 md:p-12 flex flex-col justify-between overflow-hidden">

          <div className="relative z-10">

            {/* COMPANY BRANDING */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 stat-icon-brand rounded-full flex items-center justify-center">
                <img src="/dilsetrader_logo.jpg" alt="Dil Se Trader Logo" className="rounded-full border border-[var(--color-border)]                                                                " />
              </div>

              <div>
                <h2 className="text-h4 tracking-tight font-bold italic">Dil Se Trader</h2>
                <p className="text-caption text-brand mt-1">Master Administration</p>
              </div>
            </div>

            <div className="mt-20">
              <p className="text-caption text-brand">
                {step === "mobile"
                  ? "Centralized Management"
                  : "Secure Authentication"}
              </p>

              <h1 className="text-display mt-5">
                {step === "mobile"
                  ? "One Platform."
                  : "Secure Access."}

                <span className="block text-brand mt-2">
                  {step === "mobile"
                    ? "Complete Control."
                    : "Verified Identity."}
                </span>
              </h1>

              <p className="text-secondary mt-6 leading-7 text-sm md:text-base max-w-md">
                {step === "mobile"
                  ? "Access your business applications and manage your organization's operations from one centralized workspace."
                  : "Verify your registered mobile number to securely access the Dil Se Trader management platform."}
              </p>
            </div>
          </div>

          <div className="relative z-10">
            <p className="text-muted text-xs">
              © {new Date().getFullYear()} Dil Se Trader. All rights reserved.
            </p>
          </div>
        </section>

        {/* RIGHT LOGIN PANEL */}
        <section className="p-8 md:p-12 flex flex-col justify-center">

          {step === "mobile" ? (
            <>
              <div className="mb-9">
                <h2 className="text-h1">Welcome back</h2>

                <p className="text-secondary mt-3 text-sm leading-6">
                  Enter your registered mobile number to receive a one-time password.
                </p>
              </div>

              <form onSubmit={handleMobileSubmit}>
                <div className="field">
                  <label className="field-label required">Mobile Number</label>

                  <div className="flex items-center border border-[var(--color-border-default)] rounded-lg overflow-hidden focus-within:border-brand focus-within:ring-4 focus-within:ring-[var(--color-brand-muted)] bg-[var(--color-bg-input)]">
                    <div className="px-4 py-3 border-r border-[var(--color-border-default)] font-semibold text-secondary text-sm">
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
                      className="w-full px-4 py-3 outline-none text-primary bg-transparent"
                      required
                    />
                  </div>

                  <p className="field-hint">Enter your 10-digit Indian mobile number.</p>
                </div>

                {error && (
                  <div role="alert" className="mt-4 flex gap-2 text-sm badge badge-danger bg-[var(--color-danger-muted)] border-[var(--color-danger-muted)] p-3">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                  </div>
                )}

                {success && (
                  <div role="status" className="mt-4 flex gap-2 text-sm badge badge-success bg-[var(--color-success-muted)] border-[var(--color-success-muted)] p-3">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!validMobile || loading}
                  className="btn btn-primary btn-full btn-lg mt-7"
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
                <h2 className="text-h1">Verify your identity</h2>

                <p className="text-secondary mt-3 text-sm leading-6">
                  Enter the six-digit verification code sent to:
                </p>

                <div className="mt-4 flex items-center gap-2">
                  <Smartphone size={17} className="text-brand" />
                  <span className="font-semibold text-primary">
                    +91 {mobile}
                  </span>

                  <button
                    type="button"
                    onClick={changeNumber}
                    className="ml-2 text-brand text-xs font-semibold hover:underline"
                  >
                    Change number
                  </button>
                </div>
              </div>

              <form onSubmit={(event) => {
                event.preventDefault();
                verifyOTP(otp);
              }}>
                <div className="field">
                  <label className="field-label required">Enter 6-digit OTP</label>

                  {/* Six visual boxes + one real autofill input */}
                  <div
                    className="relative grid grid-cols-6 gap-2"
                    onClick={() => otpRef.current?.focus()}
                  >
                    {Array.from({ length: 6 }).map((_, index) => (
                      <div
                        key={index}
                        className={`h-14 md:h-16 rounded-xl border flex items-center justify-center text-2xl font-bold text-primary transition ${
                          otp.length === index
                            ? "border-brand ring-2 ring-[var(--color-brand-muted)]"
                            : otp[index]
                              ? "border-brand/30 bg-[var(--color-brand-muted)]"
                              : "border-[var(--color-border-default)] bg-[var(--color-bg-input)]"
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

                  <p className="field-hint">You can paste the complete OTP or autofill it.</p>
                </div>

                {error && (
                  <div role="alert" className="mt-4 flex gap-2 text-sm badge badge-danger bg-[var(--color-danger-muted)] border-[var(--color-danger-muted)] p-3">
                    <AlertCircle size={18} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div role="status" className="mt-4 flex gap-2 text-sm badge badge-success bg-[var(--color-success-muted)] border-[var(--color-success-muted)] p-3">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="btn btn-primary btn-full btn-lg mt-7"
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
                  <p className="text-sm text-secondary">
                    Resend OTP in{" "}
                    <span className="font-bold text-brand">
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
                      className="btn btn-ghost text-sm"
                    >
                      <RefreshCw size={15} />
                      Resend OTP
                    </button>

                    {/* Voice OTP option commented out
                    <button
                      type="button"
                      onClick={() => sendOTP("voice", true)}
                      disabled={loading}
                      className="btn btn-ghost text-sm"
                    >
                      <PhoneCall size={15} />
                      Get OTP by Call
                    </button>
                    */}
                  </div>
                )}

                {deliveryChannel === "voice" && (
                  <p className="text-xs text-muted">
                    Check your phone for the automated OTP call.
                  </p>
                )}
              </div>
            </>
          )}

          {/* FOOTER */}
          <div className="mt-9 pt-6 border-t border-[var(--color-border-subtle)]">
            <div className="flex items-center justify-center gap-2 text-muted">
              <ShieldCheck size={15} />
              <span className="text-xs">Secure authentication</span>
            </div>

            <p className="text-center text-xs text-muted mt-3">
              Dil Se Trader · Authorized access only
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}