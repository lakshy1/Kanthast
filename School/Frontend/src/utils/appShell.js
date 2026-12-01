// Signed-in pages that get the sidebar shell. Marketing and auth pages keep the top navbar.
const APP_PATH = /^\/(dashboard|library|doubts|practice|performance|settings|profile|subscription|video|summary)(\/|$)/;
export const isAppPath = (pathname) => APP_PATH.test(pathname);
