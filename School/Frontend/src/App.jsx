import "./App.css";
import "./styles/app-shell.css";
import "./styles/app-account.css";
import "./styles/app-mobile.css";
import "./styles/liquid.css";
import "./styles/scrollbar.css";
import "./styles/slide.css";
import "./styles/dark.css";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { Helmet } from "react-helmet-async";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { SITE_URL } from "./utils/seo";
import { idbPersister, preloadAll, queryClient } from "./utils/queryClient";
import ErrorBoundary from "./components/ErrorBoundary";
import BootDone from "./components/BootDone";
import TopProgress from "./components/TopProgress";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import OfflineBanner from "./components/OfflineBanner";
import { warmupBackend } from "./utils/warmup";
import { useAppSettings } from "./utils/settings";
import { getLastDoubtsPath } from "./utils/doubtsStore";
import { isAppPath } from "./utils/appShell";
import { isApp } from "./native";

const SchoolHomepage = lazy(() => import("./pages/SchoolHomepage"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Courses = lazy(() => import("./pages/Courses"));
const Login = lazy(() => import("./pages/Login"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Signup = lazy(() => import("./pages/Signup"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const Lists = lazy(() => import("./pages/Lists"));
const SummaryPage = lazy(() => import("./pages/SummaryPage"));
const VideoPage = lazy(() => import("./pages/VideoPage"));
const Doubts = lazy(() => import("./pages/Doubts"));
const SubscriptionPage = lazy(() => import("./pages/SubscriptionPage"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const PageLoader = lazy(() => import("./pages/PageLoader"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Legal = lazy(() => import("./pages/Legal"));
const Performance = lazy(() => import("./pages/Performance"));
const PracticeStudio = lazy(() => import("./pages/PracticeStudio"));
const McqPractice = lazy(() => import("./pages/McqPractice"));
const FlashcardPractice = lazy(() => import("./pages/FlashcardPractice"));
const VivaPractice = lazy(() => import("./pages/VivaPractice"));
const BoardQuestions = lazy(() => import("./pages/BoardQuestions"));

const hasAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolToken") && localStorage.getItem("kanthastSchoolUser"));

function RequireAuth({ children }) {
  return hasAuth() ? children : <Navigate to="/login" replace />;
}

// The old Assistant address. Keeps ?sessionId=… so links into a chat still work.
function ChatbotRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/doubts/ask${search}`} replace />;
}

function DoubtsIndexRedirect() {
  return <Navigate to={getLastDoubtsPath()} replace />;
}

function GuestOnly({ children }) {
  return hasAuth() ? <Navigate to="/dashboard" replace /> : children;
}

const hasAdminAuth = () =>
  Boolean(localStorage.getItem("kanthastSchoolAdminToken") && localStorage.getItem("kanthastSchoolAdminUser"));

function RequireAdmin({ children }) {
  return hasAdminAuth() ? children : <Navigate to="/adminlogin" replace />;
}

function AdminGuestOnly({ children }) {
  return hasAdminAuth() ? <Navigate to="/admin" replace /> : children;
}


// One hairline overlay thumb for whatever is scrolling: the page, or an inner scroller such as the
// signed-in content area. It sits flush on that scroller's right edge, shows while scrolling and
// goes shortly after (scrollbar.css). Elements marked .no-scrollbar keep none.
function GlobalScrollbar() {
  const thumbRef = useRef(null);

  useEffect(() => {
    let hideTimer;
    const onScroll = ({ target }) => {
      const thumb = thumbRef.current;
      const page = target === document;
      const el = page ? document.documentElement : target;
      if (!thumb || !(el instanceof Element) || el.classList.contains("no-scrollbar")) return;
      const view = page ? window.innerHeight : el.clientHeight;
      const range = el.scrollHeight - view;
      if (range <= 1) return; // sideways scrolling only
      const box = page ? { top: 0, right: window.innerWidth, height: view } : el.getBoundingClientRect();
      const height = Math.max((view / el.scrollHeight) * box.height, 32);
      const top = box.top + ((page ? window.scrollY : el.scrollTop) / range) * (box.height - height);
      // Never past the window edge, so the thumb stays visible on a scroller that bleeds off screen.
      const left = Math.min(box.right, document.documentElement.clientWidth) - thumb.offsetWidth;
      Object.assign(thumb.style, { height: `${height}px`, transform: `translate(${left}px, ${top}px)` });
      thumb.classList.add("is-on");
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => thumb.classList.remove("is-on"), 900);
    };
    // Capture, because scroll events from inner elements do not bubble.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      clearTimeout(hideTimer);
    };
  }, []);

  return (
    <div ref={thumbRef} aria-hidden="true" className="scroll-flow" />
  );
}


// Default head tags for every route: canonical and og:url follow the current
// path; pages with their own <Seo>/<Helmet> override title and description.
const DEFAULT_TITLE = 'Kanthast School | Animated lessons with AI help for Classes VIII to X';
const DEFAULT_DESCRIPTION = 'Kanthast School teaches one idea at a time through short animated lessons for the new NCERT books, Classes VIII to X, with AI help.';
const SHARE_IMAGE = `${SITE_URL}/Banner.png`;

function DefaultSeo() {
  const { pathname } = useLocation();
  const url = `${SITE_URL}${pathname === "/" ? "/" : pathname.replace(/\/+$/, "")}`;
  return (
    <Helmet>
      <title>{DEFAULT_TITLE}</title>
      <meta name="description" content={DEFAULT_DESCRIPTION} />
      <link rel="canonical" href={url} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Kanthast" />
      <meta property="og:locale" content="en_IN" />
      <meta property="og:title" content={DEFAULT_TITLE} />
      <meta property="og:description" content={DEFAULT_DESCRIPTION} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={SHARE_IMAGE} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={DEFAULT_TITLE} />
      <meta name="twitter:description" content={DEFAULT_DESCRIPTION} />
      <meta name="twitter:image" content={SHARE_IMAGE} />
    </Helmet>
  );
}

function LibrarySeo() {
  const title = 'Lesson Library | Kanthast School';
  const description = 'Browse Kanthast School lessons for Classes VIII to X by subject and chapter, following the new NCERT books.';
  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
    </Helmet>
  );
}

// Account, player and admin pages are for signed-in users, not search results.
const NOINDEX_PATH = /^\/(login|forgot-password|reset-password|signup|dashboard|profile|settings|performance|video|summary|images|chatbot|doubts|practice|subscription|admin|adminlogin)(\/|$)/;

function RouteRobots() {
  const { pathname } = useLocation();
  if (!NOINDEX_PATH.test(pathname)) return null;
  return (
    <Helmet>
      <meta name="robots" content="noindex, follow" />
    </Helmet>
  );
}

// Queries marked meta.persist === false (classmates on the leaderboard) are never written to the device.
const persistOptions = {
  persister: idbPersister,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) => query.state.status === "success" && query.meta?.persist !== false,
  },
};

// The apps open straight into learning: no marketing pages, and nothing is sold inside them.
function AppHome() {
  return <Navigate to={hasAuth() ? "/dashboard" : "/login"} replace />;
}
const webOnly = (page, instead = <AppHome />) => (isApp ? instead : page);

function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");
  // Every Kanthast School page runs on the sky gradient; admin keeps its own look.
  const isSkyTheme = !isAdminRoute;
  const settings = useAppSettings();

  // Wake the backend while the page loads (free-tier hosts sleep when idle).
  useEffect(() => {
    warmupBackend().finally(preloadAll);
  }, []);

  useLayoutEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      // On laptops the signed-in pages scroll inside <main>, not the window.
      document.getElementById("main-content")?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      return;
    }

    // The target section can be behind a lazy-loaded page chunk (Suspense),
    // so it may not exist in the DOM yet on the render this effect runs in
    // — a plain `scrollIntoView` here silently no-ops and the page is left
    // at the top. Poll briefly for the element instead of assuming it's
    // already mounted, and offset for the fixed navbar so the section
    // isn't left hidden underneath it.
    const id = location.hash.slice(1);
    let attempts = 0;
    let raf;
    const tryScroll = () => {
      const el = document.getElementById(id);
      if (el) {
        const main = document.getElementById("main-content");
        if (main && getComputedStyle(main).overflowY === "auto") {
          el.scrollIntoView({ behavior: "smooth" });
          return;
        }
        const navbarH = parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--navbar-h")
        ) || 64;
        const top = el.getBoundingClientRect().top + window.scrollY - navbarH - 16;
        window.scrollTo({ top, left: 0, behavior: "smooth" });
        return;
      }
      attempts += 1;
      if (attempts < 60) raf = requestAnimationFrame(tryScroll);
    };
    tryScroll();

    return () => cancelAnimationFrame(raf);
  }, [location.pathname, location.search, location.hash]);

  // Move focus to the main landmark on navigation so screen readers announce
  // the new page and keyboard tabbing restarts from the content, not the URL
  // bar. Skipped on first paint so initial load isn't stolen from the browser.
  const didMountRef = useRef(false);
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [location.pathname]);


  useEffect(() => {
    const root = document.documentElement;
    const theme = settings.appearance.toLowerCase(); // "system" | "light" | "dark"
    root.dataset.theme = theme;
    root.dataset.compact = settings.compactLayout ? "true" : "false";
    root.dataset.reduceMotion = settings.reduceMotion ? "true" : "false";
    root.style.colorScheme = theme === "system" ? "light dark" : theme;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const syncDarkClass = () => {
      const isDark = theme === "dark" || (theme === "system" && mq.matches);
      root.classList.toggle("dark", isDark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#080d1d" : "#F7F9FD");
    };
    syncDarkClass();
    mq.addEventListener("change", syncDarkClass);
    return () => mq.removeEventListener("change", syncDarkClass);
  }, [settings.appearance, settings.compactLayout, settings.reduceMotion]);

  // Signed-in pages are fetched ahead once the first one has settled, so moving between them (and its slide) is immediate.
  useEffect(() => {
    if (!hasAuth()) return undefined;
    const timer = setTimeout(() => {
      [import("./pages/Dashboard"), import("./pages/Lists"), import("./pages/Doubts"), import("./pages/PracticeStudio"),
        import("./pages/Performance"), import("./pages/Settings"), import("./pages/Profile")].forEach((page) => page.catch(() => {}));
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
    <MotionConfig reducedMotion={settings.reduceMotion ? "always" : "user"}>
      <div className={`min-h-[100dvh] w-full bg-surface-sunken text-ink${isSkyTheme ? " kb-sky" : ""}${hasAuth() && isAppPath(location.pathname) ? " kb-app" : ""}`}>
        {isSkyTheme && <div aria-hidden="true" className="kb-sky-bg" />}
        {/* Keyboard users reach content without tabbing the whole navbar. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[10001]
                     focus:rounded-control focus:bg-brand focus:px-5 focus:py-3
                     focus:font-semibold focus:text-brand-fg focus:shadow-e3"
        >
          Skip to main content
        </a>
        <GlobalScrollbar />
        <DefaultSeo />
        <RouteRobots />
        <OfflineBanner />
        <TopProgress routeFallback={false} />

        {!isAdminRoute && <Navbar />}

        {/* Content shifts with the navbar — padding-top tracks --navbar-h CSS var */}
        {/* Bottom-dock clearance sits inside the footer wrapper when the footer shows,
            so it takes the footer colour instead of a pale strip below it. */}
        <main
          id="main-content"
          tabIndex={-1}
          style={{
            paddingTop: isAdminRoute ? 0 : "var(--navbar-h, 4rem)",
            transition: "padding-top 250ms cubic-bezier(0.22,1,0.36,1)",
          }}
          className={`focus:outline-none ${
            !isAdminRoute ? (hasAuth() ? "pb-16 md:pb-0" : "") : ""
          }`}
        >
          <Suspense fallback={<TopProgress />}>
            <BootDone />

            <ErrorBoundary>
              <Routes>
                <Route path="/" element={webOnly(<SchoolHomepage />)} />
                <Route path="/school" element={<Navigate to="/" replace />} />
                <Route path="/about" element={webOnly(<About />)} />
                <Route path="/contact" element={webOnly(<Contact />)} />
                <Route path="/terms" element={<Legal doc="terms" />} />
                <Route path="/privacy" element={<Legal doc="privacy" />} />
                <Route path="/refunds" element={<Legal doc="refunds" />} />
                <Route path="/courses" element={webOnly(<Courses />)} />
                <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
                  <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
                  <Route path="/reset-password/:token" element={<ResetPassword />} />
                <Route path="/signup" element={<GuestOnly><Signup /></GuestOnly>} />
                <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
                <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
                <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
                <Route path="/performance" element={<RequireAuth><Performance /></RequireAuth>} />
                <Route path="/library" element={<><LibrarySeo /><Lists /></>} />
                <Route path="/lists" element={<Navigate to="/library" replace />} />
                <Route path="/summary" element={<RequireAuth><SummaryPage /></RequireAuth>} />
                <Route path="/video" element={<RequireAuth><VideoPage /></RequireAuth>} />
                <Route path="/chatbot" element={<ChatbotRedirect />} />
                {/* Doubts remembers the student's active sub-module across top-level
                    navigation switches instead of resetting back to the feed. */}
                <Route path="/doubts" element={<DoubtsIndexRedirect />} />
                <Route path="/doubts/ask" element={<RequireAuth><Doubts section="ask" /></RequireAuth>} />
                <Route path="/doubts/explain" element={<RequireAuth><Doubts section="explain" /></RequireAuth>} />
                <Route path="/doubts/class" element={<RequireAuth><Doubts section="class" /></RequireAuth>} />
                <Route path="/doubts/mine" element={<RequireAuth><Doubts section="mine" /></RequireAuth>} />
                <Route path="/doubts/:id" element={<RequireAuth><Doubts /></RequireAuth>} />
                <Route path="/practice" element={<RequireAuth><PracticeStudio /></RequireAuth>} />
                <Route path="/practice/mcq" element={<RequireAuth><McqPractice /></RequireAuth>} />
                <Route path="/practice/flashcards" element={<RequireAuth><FlashcardPractice /></RequireAuth>} />
                <Route path="/practice/voice" element={<RequireAuth><VivaPractice /></RequireAuth>} />
                <Route path="/practice/viva" element={<RequireAuth><VivaPractice /></RequireAuth>} />
                <Route path="/practice/questions" element={<RequireAuth><BoardQuestions /></RequireAuth>} />
                <Route path="/subscription" element={webOnly(<RequireAuth><SubscriptionPage /></RequireAuth>, <Navigate to="/profile" replace />)} />
                <Route path="/adminlogin" element={<AdminGuestOnly><AdminLogin /></AdminGuestOnly>} />
                <Route path="/admin" element={<RequireAdmin><AdminPanel /></RequireAdmin>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </ErrorBoundary>
          </Suspense>

          {/* Footer: logged-out pages only. Signed-in pages are the app itself;
              the navbar (and the bottom dock on phones) carries the links.
              hasAuth() reads localStorage synchronously, so a signed-in user
              never sees it flash in. */}
          {!isAdminRoute && !hasAuth() && !isApp && (
            <div className="footer-wrap">
              <Footer />
            </div>
          )}
        </main>
      </div>
    </MotionConfig>
    </PersistQueryClientProvider>
  );
}

export default App;
