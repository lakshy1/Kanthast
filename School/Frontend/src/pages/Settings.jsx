import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useDelayedLoading from "../hooks/useDelayedLoading";
import { FiBell, FiLock, FiMonitor, FiMoon, FiShield, FiSliders, FiSmartphone, FiSun, FiUser, FiCheck } from "react-icons/fi";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  changePassword as changePasswordApi,
  deleteAccount as deleteAccountApi,
  getActiveSessions as getActiveSessionsApi,
  getProfile,
  getSettings as getSettingsApi,
  logoutOtherSessions as logoutOtherSessionsApi,
  logoutSession as logoutSessionApi,
  sendOtp,
  updateProfile,
  updateSettings as updateSettingsApi,
} from "../utils/authApi";
import { defaultSettings, readStoredSettings, trackAnalyticsEvent, writeStoredSettings } from "../utils/settings";
import { Button, Field, LiveRegion, Modal, Select, Toggle } from "../components/ui";
import ParentApproval from "../components/doubts/ParentApproval";
import PageHeader from "../components/app/PageHeader";
import Segmented from "../components/app/Segmented";
import Seo from "../components/Seo";

const emptyAccountForm = {
  firstName: "",
  lastName: "",
  email: "",
  contactNumber: "",
};

const emptyPasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmNewPassword: "",
};

function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SECTIONS = [
  { id: "account", label: "Account", hint: "Name, email, phone", icon: FiUser },
  { id: "learning", label: "Learning", hint: "Look and playback", icon: FiSliders },
  { id: "notifications", label: "Notifications", hint: "What reaches you", icon: FiBell },
  { id: "security", label: "Security", hint: "Password, devices", icon: FiLock },
  { id: "privacy", label: "Privacy", hint: "Who sees what", icon: FiShield },
];

const VISIBILITY = {
  public: "Your email and phone are shown in full on your profile page.",
  enrolled: "Your email and phone are partly hidden on your profile page.",
  private: "Your email and phone are partly hidden, and you never appear on the leaderboard.",
};

const NOTIFICATIONS = [
  ["emailUpdates", "Email updates", "General announcements and platform updates."],
  ["learningReminders", "Learning reminders", "Nudges to keep your study streak going."],
  ["courseAnnouncements", "Course announcements", "When lessons change or new ones arrive."],
  ["subscriptionReminders", "Subscription reminders", "When your access is close to ending."],
  ["productTips", "Product tips", "Occasional tips about features and shortcuts."],
];

function Panel({ title, description, children, danger = false }) {
  return (
    <section className={`kb-card set-panel${danger ? " is-danger" : ""}`}>
      <header>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** One line of a settings list: what it is on the left, the control on the right. */
function Choice({ label, description, children }) {
  return (
    <div className="set-choice">
      <div>
        <p>{label}</p>
        {description ? <small>{description}</small> : null}
      </div>
      {children}
    </div>
  );
}

function SessionRow({ session, onLogout, revokingSessionId }) {
  const phone = /android|ios|iphone|ipad/i.test(session.osName || "");
  return (
    <li className={session.isActive ? "" : "is-off"}>
      <i aria-hidden="true">{phone ? <FiSmartphone /> : <FiMonitor />}</i>
      <div>
        <p>
          {session.deviceName}
          {session.isCurrent ? <b>This device</b> : null}
          {!session.isActive ? <b className="is-off">Signed out</b> : null}
        </p>
        <small>{session.browserName} on {session.osName} · {session.locationLabel || "Unknown location"} · IP {session.ipAddress || "-"}</small>
        <small>Signed in {formatDateTime(session.startedAt)} · last seen {formatDateTime(session.lastSeenAt)}</small>
      </div>
      {!session.isCurrent && session.isActive ? (
        <Button variant="secondary" onClick={() => onLogout(session.sessionId)} loading={revokingSessionId === session.sessionId} loadingText="Signing out...">
          Sign out
        </Button>
      ) : null}
    </li>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const token = localStorage.getItem("kanthastSchoolToken");
  const rawUser = localStorage.getItem("kanthastSchoolUser");

  // Seed value only. This must NOT be a dependency of the load effect:
  // saveAccount writes kanthastUser back to localStorage, which changes
  // `rawUser`, which would re-create this object and re-fire the load —
  // re-fetching everything and overwriting any field the user had edited but
  // not yet saved. Captured once on mount via useRef instead.
  const localUser = useMemo(() => {
    try {
      return rawUser ? JSON.parse(rawUser) : null;
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [savingAccount, setSavingAccount] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [revokingOtherSessions, setRevokingOtherSessions] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState("");
  const [params, setParams] = useSearchParams();
  const activeTab = SECTIONS.some((x) => x.id === params.get("section")) ? params.get("section") : "account";
  const setActiveTab = (id) => setParams(id === "account" ? {} : { section: id }, { replace: true });
  const [saveState, setSaveState] = useState(""); // "", "saving" or "saved"
  const [showSignedOut, setShowSignedOut] = useState(false);
  const saveQueue = useRef(Promise.resolve());
  const [user, setUser] = useState(localUser);
  const [profile, setProfile] = useState(null);
  const [accountForm, setAccountForm] = useState(emptyAccountForm);
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [preferences, setPreferences] = useState(readStoredSettings());
  const [deleteConfirm, setDeleteConfirm] = useState("");
  // Inline field errors, so validation is not toast-only (announced + painted).
  const [passwordErrors, setPasswordErrors] = useState({});
  const [deleteError, setDeleteError] = useState("");
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const { data: settingsBundle, isLoading: rawLoading, error: loadError } = useQuery({
    queryKey: ["schoolSettingsBundle", token],
    queryFn: async () => {
      const [profileData, settingsData, sessionsData] = await Promise.all([
        getProfile(token),
        getSettingsApi(token).catch(() => null),
        getActiveSessionsApi(token).catch(() => null),
      ]);
      return { profileData, settingsData, sessionsData };
    },
    enabled: Boolean(token),
    // Always read fresh: a cached copy would undo a change made moments ago, and sessions hold IP addresses.
    gcTime: 0,
    meta: { persist: false },
  });

  const loading = useDelayedLoading(Boolean(token) && rawLoading, 200);

  useEffect(() => {
    if (!token) {
      navigate("/login", { replace: true });
    }
  }, [token, navigate]);

  useEffect(() => {
    if (loadError) {
      toast.error(loadError.message || "Failed to load settings");
    }
  }, [loadError]);

  useEffect(() => {
    if (!settingsBundle) return;
    const { profileData, settingsData, sessionsData } = settingsBundle;
    const nextUser = profileData?.user || localUser;
    const nextProfile = profileData?.profile || null;
    const nextSettings = settingsData?.settings || nextUser?.settings || readStoredSettings();

    setUser(nextUser);
    setProfile(nextProfile);
    setPreferences(nextSettings);
    writeStoredSettings(nextSettings);
    setSessions(sessionsData?.sessions || []);
    setAccountForm({
      firstName: nextUser?.firstName || "",
      lastName: nextUser?.lastName || "",
      email: nextUser?.email || "",
      contactNumber: nextUser?.contactNumber || nextProfile?.contactNumber || "",
    });
  }, [settingsBundle, localUser]);

  const hasAccountChanges = useMemo(() => {
    const nextFirst = user?.firstName || "";
    const nextLast = user?.lastName || "";
    const nextEmail = user?.email || "";
    const nextContact = user?.contactNumber || profile?.contactNumber || "";
    return (
      accountForm.firstName !== nextFirst ||
      accountForm.lastName !== nextLast ||
      accountForm.email !== nextEmail ||
      accountForm.contactNumber !== nextContact
    );
  }, [accountForm, user, profile]);

  const subscriptionPurchased = Boolean(user?.subscriptionPurchased);
  // Guard both sides: if the profile failed to load, `user?.email` is "" and a
  // blank confirm field would compare equal to it, ENABLING the destructive
  // button with nothing typed. Require a known email AND an exact match.
  const accountEmail = (user?.email || "").trim().toLowerCase();
  const deleteDisabled =
    !accountEmail || deleteConfirm.trim().toLowerCase() !== accountEmail;
  const emailChanged = Boolean(user?.email) && accountForm.email.trim().toLowerCase() !== user.email;

  const sendEmailCode = async () => {
    try {
      await sendOtp(accountForm.email);
      toast.success("Code sent to your new email");
    } catch (error) {
      toast.error(error.message || "Failed to send the code");
    }
  };

  const saveAccount = async (e) => {
    e.preventDefault();
    if (!token) return;

    setSavingAccount(true);
    try {
      const data = await updateProfile(token, {
        firstName: accountForm.firstName,
        lastName: accountForm.lastName,
        email: accountForm.email,
        contactNumber: accountForm.contactNumber,
        ...(emailChanged && { currentPassword: accountForm.currentPassword, otp: accountForm.otp }),
      });

      const nextUser = data.user || user;
      const nextProfile = data.profile || profile;
      setUser(nextUser);
      setProfile(nextProfile);
      setAccountForm((prev) => ({ ...prev, currentPassword: "", otp: "" }));
      localStorage.setItem("kanthastSchoolUser", JSON.stringify(nextUser));
      trackAnalyticsEvent("account_profile_updated", { userId: nextUser?._id });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      window.dispatchEvent(new Event("kanthast-session")); // the sidebar shows the new name
      toast.success("Account details updated");
    } catch (error) {
      toast.error(error.message || "Failed to update account");
    } finally {
      setSavingAccount(false);
    }
  };

  // Each change applies at once and saves on its own; saves run in order so the last choice wins.
  const setPreference = (key, value) => {
    const before = preferences[key];
    const apply = (next) => {
      setPreferences((prev) => ({ ...prev, [key]: next }));
      writeStoredSettings({ ...readStoredSettings(), [key]: next });
    };
    apply(value);
    setSaveState("saving");
    saveQueue.current = saveQueue.current.then(async () => {
      try {
        await updateSettingsApi(token, { [key]: value });
        setSaveState("saved");
        trackAnalyticsEvent("settings_updated", { settings: { [key]: value } });
      } catch (error) {
        apply(before);
        setSaveState("");
        toast.error(error.message || "That didn’t save. Try again.");
      }
    });
  };

  const refreshSessions = async () => {
    if (!token) return;
    setLoadingSessions(true);
    try {
      const data = await getActiveSessionsApi(token);
      setSessions(data.sessions || []);
    } catch (error) {
      toast.error(error.message || "Failed to load sessions");
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleLogoutOtherSessions = async () => {
    if (!token) return;
    setRevokingOtherSessions(true);
    try {
      await logoutOtherSessionsApi(token);
      toast.success("Other sessions logged out");
      await refreshSessions();
    } catch (error) {
      toast.error(error.message || "Failed to log out other sessions");
    } finally {
      setRevokingOtherSessions(false);
    }
  };

  const handleLogoutSession = async (sessionId) => {
    if (!token || !sessionId) return;
    setRevokingSessionId(sessionId);
    try {
      await logoutSessionApi(token, sessionId);
      toast.success("Session logged out");
      await refreshSessions();
    } catch (error) {
      toast.error(error.message || "Failed to log out session");
    } finally {
      setRevokingSessionId("");
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (!token) return;

    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmNewPassword) {
      setPasswordErrors({
        currentPassword: passwordForm.currentPassword ? "" : "Required",
        newPassword: passwordForm.newPassword ? "" : "Required",
        confirmNewPassword: passwordForm.confirmNewPassword ? "" : "Required",
      });
      setStatusMessage("Fill in all password fields");
      toast.error("Fill in all password fields");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      setPasswordErrors({ confirmNewPassword: "New passwords do not match" });
      setStatusMessage("New passwords do not match");
      toast.error("New passwords do not match");
      return;
    }

    setPasswordErrors({});
    setChangingPassword(true);
    try {
      await changePasswordApi(token, passwordForm);
      setPasswordForm(emptyPasswordForm);
      setStatusMessage("Password changed successfully");
      toast.success("Password changed successfully");
    } catch (error) {
      setPasswordErrors({ currentPassword: error.message || "Failed to change password" });
      setStatusMessage(error.message || "Failed to change password");
      toast.error(error.message || "Failed to change password");
    } finally {
      setChangingPassword(false);
    }
  };

  // Opens the confirmation dialog; the destructive work happens on confirm.
  const handleDeleteAccount = () => {
    if (!token) return;
    if (deleteDisabled) {
      setDeleteError("Type your email to confirm deletion");
      setStatusMessage("Type your email to confirm deletion");
      toast.error("Type your email to confirm deletion");
      return;
    }
    setDeleteError("");
    setDeleteModalOpen(true);
  };

  const confirmDeleteAccount = async () => {
    if (!token || deleteDisabled) return;

    setDeleteModalOpen(false);
    setDeletingAccount(true);
    try {
      await deleteAccountApi(token);
      [
        "kanthastSchoolToken",
        "kanthastSchoolUser",
        "kanthastSchoolWatched",
        "kanthastSchoolStreak",
        "kanthastSchoolStudyLog",
        "kanthastSchoolVisited",
        "kanthastSchoolContentCache",
      ].forEach((key) => localStorage.removeItem(key));
      writeStoredSettings(defaultSettings);
      sessionStorage.removeItem("kanthastSchoolSkipNextLoader");
      toast.success("Account deleted");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error.message || "Failed to delete account");
    } finally {
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="dash set" role="status">
        <span className="sr-only">Loading settings</span>
        <div className="kb-card perf-skeleton" />
      </div>
    );
  }

  const signedOut = sessions.filter((x) => !x.isActive).length;
  const shownSessions = sessions
    .filter((x) => showSignedOut || x.isActive)
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || Number(b.isActive) - Number(a.isActive));
  const toggle = (key, label, description, extra) => (
    <Toggle key={key} label={label} description={description} checked={Boolean(preferences[key])} onChange={(value) => setPreference(key, value)} {...extra} />
  );
  const isPrivate = preferences.profileVisibility === "private";

  return (
    <div className="dash set">
      <Seo title="Settings | Kanthast School" description="Your account, learning, notification, security and privacy settings." path="/settings" noindex />
      <LiveRegion message={statusMessage} />
      <PageHeader title="Your" accent="Settings." subtitle="Changes to switches and choices save by themselves.">
        <p className="set-saved" role="status">
          {saveState === "saving" ? "Saving…" : saveState === "saved" ? <><FiCheck aria-hidden="true" /> Saved</> : ""}
        </p>
        <Link to="/profile" className="kb-btn"><FiUser aria-hidden="true" /> My profile</Link>
      </PageHeader>

      <div className="set-layout">
        <nav className="kb-card set-nav" aria-label="Settings sections" data-liquid="" data-panel=".set-body">
          {SECTIONS.map(({ id, label, hint, icon }) => (
            <button key={id} type="button" aria-current={activeTab === id ? "page" : undefined} onClick={() => setActiveTab(id)}>
              <i aria-hidden="true">{createElement(icon)}</i>
              <span>{label}<small>{hint}</small></span>
            </button>
          ))}
        </nav>

        <div className="set-body">
          {activeTab === "account" && (
            <Panel title="Account" description="The details you sign in with. Bio, gender and date of birth are on your profile.">
              <form onSubmit={saveAccount} className="set-form">
                <Field label="First name" value={accountForm.firstName} onChange={(e) => setAccountForm((prev) => ({ ...prev, firstName: e.target.value }))} autoComplete="given-name" />
                <Field label="Last name" value={accountForm.lastName} onChange={(e) => setAccountForm((prev) => ({ ...prev, lastName: e.target.value }))} autoComplete="family-name" />
                <Field label="Email address" type="email" value={accountForm.email} onChange={(e) => setAccountForm((prev) => ({ ...prev, email: e.target.value }))} autoComplete="email" />
                <Field label="Contact number" type="tel" inputMode="tel" value={accountForm.contactNumber} onChange={(e) => setAccountForm((prev) => ({ ...prev, contactNumber: e.target.value }))} autoComplete="tel" />
                {emailChanged && (
                  <>
                    <Field label="Current password" type="password" value={accountForm.currentPassword || ""} onChange={(e) => setAccountForm((prev) => ({ ...prev, currentPassword: e.target.value }))} autoComplete="current-password" />
                    <div className="set-code">
                      <Field label="Code sent to your new email" inputMode="numeric" value={accountForm.otp || ""} onChange={(e) => setAccountForm((prev) => ({ ...prev, otp: e.target.value }))} autoComplete="one-time-code" />
                      <Button type="button" variant="secondary" onClick={sendEmailCode}>Send code</Button>
                    </div>
                  </>
                )}
                <footer>
                  <p>{hasAccountChanges ? "You have changes to save." : subscriptionPurchased ? `Pro until ${formatDate(user?.subscriptionValidTill)}` : `Joined ${formatDate(user?.joinedAt || user?.createdAt)}`}</p>
                  <Button type="submit" disabled={!hasAccountChanges || savingAccount} loading={savingAccount} loadingText="Saving...">Save account</Button>
                </footer>
              </form>
            </Panel>
          )}

          {activeTab === "learning" && (
            <>
              <Panel title="Appearance">
                <div className="set-themes" role="group" aria-label="Appearance" data-liquid="">
                  {[["System", FiMonitor], ["Light", FiSun], ["Dark", FiMoon]].map(([value, icon]) => (
                    <button key={value} type="button" aria-pressed={preferences.appearance === value} onClick={() => setPreference("appearance", value)} className={`is-${value.toLowerCase()}`}>
                      <i aria-hidden="true"><s /><s /><s /></i>
                      <span>{createElement(icon, { "aria-hidden": true })} {value}</span>
                    </button>
                  ))}
                </div>
                <div className="set-list">
                  {toggle("compactLayout", "Compact layout", "Denser cards and tighter spacing.")}
                  {toggle("reduceMotion", "Reduce motion", "Fewer animated transitions.")}
                </div>
              </Panel>
              <Panel title="Lessons">
                <div className="set-list">
                  <Choice label="Default playback speed" description="Used when a lesson starts.">
                    <Segmented label="Default playback speed" options={["1x", "1.25x", "1.5x", "2x"].map((v) => [v, v])} value={preferences.defaultPlaybackSpeed} onChange={(v) => setPreference("defaultPlaybackSpeed", v)} />
                  </Choice>
                  {toggle("autoplayNextLecture", "Play the next lesson", "Open the next lesson when one ends.")}
                  {toggle("showProgressPercent", "Show progress percentages", "On lesson and chapter progress.")}
                  <Choice label="Language">
                    <div className="set-select">
                      <Select label="Language" value={preferences.language} onChange={(v) => setPreference("language", v)} options={["English", "Hindi", "Spanish"]} />
                    </div>
                  </Choice>
                </div>
              </Panel>
            </>
          )}

          {activeTab === "notifications" && (
            <Panel title="Notifications" description="Choose what you would like to hear about.">
              <div className="set-list">{NOTIFICATIONS.map(([key, label, description]) => toggle(key, label, description))}</div>
            </Panel>
          )}

          {activeTab === "security" && (
            <>
              <Panel title="Password">
                <form onSubmit={changePassword} className="set-form is-three">
                  {[["currentPassword", "Current password", "current-password"], ["newPassword", "New password", "new-password"], ["confirmNewPassword", "Confirm new password", "new-password"]].map(([key, label, autoComplete]) => (
                    <Field key={key} label={label} type="password" autoComplete={autoComplete} error={passwordErrors[key]} value={passwordForm[key]} onChange={(e) => setPasswordForm((prev) => ({ ...prev, [key]: e.target.value }))} />
                  ))}
                  <footer>
                    <p>Use a password you don’t use anywhere else.</p>
                    <Button type="submit" disabled={changingPassword} loading={changingPassword} loadingText="Updating...">Change password</Button>
                  </footer>
                </form>
              </Panel>
              <Panel title="Where you’re signed in" description="Sign out any device you don’t recognise. Location uses GPS when allowed, otherwise your IP address.">
                {loadingSessions ? <p className="perf-empty" role="status">Loading sessions...</p> : null}
                <ul className="set-sessions">
                  {shownSessions.map((session) => (
                    <SessionRow key={session.sessionId} session={session} onLogout={handleLogoutSession} revokingSessionId={revokingSessionId} />
                  ))}
                </ul>
                {!sessions.length && !loadingSessions ? <p className="perf-empty">No session details yet.</p> : null}
                <div className="set-actions">
                  {signedOut ? (
                    <Button variant="ghost" onClick={() => setShowSignedOut((v) => !v)} aria-expanded={showSignedOut}>
                      {showSignedOut ? "Hide signed-out sessions" : `Show ${signedOut} signed out`}
                    </Button>
                  ) : null}
                  <Button variant="ghost" onClick={refreshSessions} loading={loadingSessions} loadingText="Refreshing...">Refresh</Button>
                  <Button variant="secondary" onClick={handleLogoutOtherSessions} loading={revokingOtherSessions} loadingText="Signing out...">Sign out other devices</Button>
                </div>
              </Panel>
            </>
          )}

          {activeTab === "privacy" && (
            <>
              <Panel title="Who sees you">
                <div className="set-list">
                  <Choice label="Profile visibility" description={VISIBILITY[preferences.profileVisibility]}>
                    <Segmented label="Profile visibility" options={[["public", "Public"], ["enrolled", "Learners"], ["private", "Private"]]} value={preferences.profileVisibility} onChange={(v) => setPreference("profileVisibility", v)} />
                  </Choice>
                  {toggle(
                    "leaderboardVisible",
                    "Show me on the class leaderboard",
                    isPrivate
                      ? "Not available while your profile is private."
                      : "Classmates see your first name, points, streak and activity totals. A parent’s approval is also needed.",
                    { disabled: isPrivate, checked: !isPrivate && Boolean(preferences.leaderboardVisible) }
                  )}
                  {toggle("analyticsSharing", "Usage analytics", "Allow anonymous usage analytics to improve Kanthast.")}
                </div>
              </Panel>
              <Panel title="Parent approval" description="Needed for the class feed in Doubts and for the class leaderboard.">
                <ParentApproval compact />
              </Panel>
              <Panel title="Delete account" description="Permanently removes your account, login, profile and access. It cannot be undone." danger>
                <div className="set-delete">
                  <Field
                    label="Type your email to confirm"
                    type="email"
                    value={deleteConfirm}
                    onChange={(e) => {
                      setDeleteConfirm(e.target.value);
                      if (deleteError) setDeleteError("");
                    }}
                    placeholder={user?.email || ""}
                    autoComplete="off"
                    error={deleteError}
                  />
                  <Button variant="danger" onClick={handleDeleteAccount} disabled={deletingAccount || deleteDisabled} loading={deletingAccount} loadingText="Deleting...">
                    Delete account
                  </Button>
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete your account?"
        description="This will permanently delete your account, profile, and login access. This action cannot be undone."
        size="sm"
        footer={
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDeleteAccount} disabled={deletingAccount}>
              Delete account
            </Button>
          </div>
        }
      >
        <p className="text-sm text-ink-muted">
          Everything tied to {user?.email || "this account"} will be removed, including your profile,
          saved progress, and subscription access.
        </p>
      </Modal>
    </div>
  );
}
