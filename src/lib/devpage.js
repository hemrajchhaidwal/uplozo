// DEV test copy only: the one page where the live tester may use the test hooks (status, settings, backup,
// reset, restore, reload). Everywhere else the DEV copy behaves exactly like the release, so it's safe to keep
// in an everyday Chrome profile: other sites can't see it's a test copy or send it commands.
export const DEV_TEST_PAGE = /^https:\/\/www\.w3schools\.com\/tags\/tryit\.asp(?:[?#]|$)/;

export function isDevTestPage(url) {
  return typeof url === 'string' && DEV_TEST_PAGE.test(url);
}

// Storage key holding the owner's own Uplozo data while a live test runs.
export const DEV_BACKUP_KEY = '__devBackup';
