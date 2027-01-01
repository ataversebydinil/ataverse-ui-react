export type RemotePlatformId = 'macos' | 'android' | 'ios' | 'linux';

export interface RemoteReleaseEntry {
  id: RemotePlatformId;
  platform: string;
  title: string;
  badge: string;
  subtitle: string;
  repository: string;
  releaseTag: string;
  version: string;
  versionCode?: number;
  filename: string;
  downloadUrl: string;
  fallbackDownloadUrl?: string;
  fallbackFilename?: string;
  archiveDownloadUrl?: string;
  releasePageUrl: string;
  manifestUrl: string;
  sha256: string;
  archiveSha256?: string;
  publishedAt: string;
  cliCommand?: string;
  steps: string[];
}

export const DESKTOP_RELEASES_REPO = 'dinilsdesktopapps/apps';
export const MOBILE_RELEASES_REPO = 'dinilsmobileapps/apps';

export const DESKTOP_RELEASES_URL = `https://github.com/${DESKTOP_RELEASES_REPO}/releases`;
export const MOBILE_PORTAL_URL = `https://github.com/${MOBILE_RELEASES_REPO}`;
export const MOBILE_RELEASES_URL = `https://github.com/${MOBILE_RELEASES_REPO}/releases`;

export const LINUX_RELEASE_TAG = 'linux-v2.0.0';
export const LINUX_INSTALL_SCRIPT_URL = `https://github.com/${DESKTOP_RELEASES_REPO}/releases/download/${LINUX_RELEASE_TAG}/install-atax-remote.sh`;
export const LINUX_ARCHIVE_URL = `https://github.com/${DESKTOP_RELEASES_REPO}/releases/download/${LINUX_RELEASE_TAG}/atax-remote-linux.tar.gz`;
export const DEFAULT_LINUX_INSTALL_COMMAND = `curl -fsSL ${LINUX_INSTALL_SCRIPT_URL} | bash`;

export const MACOS_RELEASE_TAG = 'macos-v1.3.0';
export const MACOS_DOWNLOAD_URL = `https://github.com/${DESKTOP_RELEASES_REPO}/releases/download/${MACOS_RELEASE_TAG}/ATAX-Remote-macOS-universal.zip`;

export const ANDROID_RELEASE_TAG = 'v1.4.0';
export const ANDROID_DOWNLOAD_URL = `https://github.com/${MOBILE_RELEASES_REPO}/releases/download/${ANDROID_RELEASE_TAG}/atax-remote-android-v1.4.0.apk`;
export const ANDROID_LEGACY_DOWNLOAD_URL = `https://github.com/${MOBILE_RELEASES_REPO}/releases/download/v1.3.9-legacy/atax-remote-android-legacy-v1.3.9-legacy.apk`;

export const IOS_RELEASE_TAG = 'ios-v1.0.26-b26';
export const IOS_DOWNLOAD_URL = `https://github.com/${MOBILE_RELEASES_REPO}/releases/download/${IOS_RELEASE_TAG}/AtaxRemoteiOS-1.0.26-b26-unsigned.ipa`;

export const REMOTE_RELEASES_LATEST_LABEL = LINUX_RELEASE_TAG;
export const REMOTE_RELEASES_PUBLISHED_AT = '2026-12-27T09:38:21Z';

export const REMOTE_RELEASES: readonly RemoteReleaseEntry[] = [
  {
    id: 'macos',
    platform: 'macOS',
    title: 'macOS Desktop App',
    badge: 'v1.3.0 · Universal (Intel + Apple Silicon)',
    subtitle: 'Native macOS menu bar app with full desktop automation parity',
    repository: DESKTOP_RELEASES_REPO,
    releaseTag: MACOS_RELEASE_TAG,
    version: '1.3.0',
    versionCode: 13,
    filename: 'ATAX-Remote-macOS-universal.zip',
    downloadUrl: MACOS_DOWNLOAD_URL,
    fallbackDownloadUrl: LINUX_INSTALL_SCRIPT_URL,
    fallbackFilename: 'install-atax-remote.sh',
    releasePageUrl: `${DESKTOP_RELEASES_URL}/tag/${MACOS_RELEASE_TAG}`,
    manifestUrl: `https://raw.githubusercontent.com/${DESKTOP_RELEASES_REPO}/main/macos-latest.json`,
    sha256: '154e39c49a9134ac5f2b8650eb0b9df6d344c3fbc63cc8af8cd7ee1eb2646baf',
    publishedAt: '2026-12-27T09:26:23Z',
    cliCommand: DEFAULT_LINUX_INSTALL_COMMAND,
    steps: [
      'Download ATAX-Remote-macOS-universal.zip and extract ATAVERSE Remote.app into /Applications.',
      'Launch ATAVERSE Remote from /Applications to pair your Mac from the menu bar.',
    ],
  },
  {
    id: 'android',
    platform: 'Android',
    title: 'Android App (APK)',
    badge: 'v1.4.0 · Android 8.0+ (Legacy 5.0+ available)',
    subtitle: `Public mobile release channel hosted in ${MOBILE_RELEASES_REPO}`,
    repository: MOBILE_RELEASES_REPO,
    releaseTag: ANDROID_RELEASE_TAG,
    version: '1.4.0',
    versionCode: 11,
    filename: 'atax-remote-android-v1.4.0.apk',
    downloadUrl: ANDROID_DOWNLOAD_URL,
    fallbackDownloadUrl: ANDROID_LEGACY_DOWNLOAD_URL,
    fallbackFilename: 'atax-remote-android-legacy-v1.3.9-legacy.apk',
    releasePageUrl: `${MOBILE_RELEASES_URL}/tag/${ANDROID_RELEASE_TAG}`,
    manifestUrl: `https://raw.githubusercontent.com/${MOBILE_RELEASES_REPO}/main/android-latest.json`,
    sha256: '2f33d901c33089fd5760885d6997cee9eaa500a4af11ded80a128e04873c161a',
    publishedAt: '2026-12-27T09:16:04Z',
    steps: [
      `Download the signed APK directly (or from ${MOBILE_RELEASES_REPO} Releases).`,
      'Open the APK on your Android device to install (enable Install unknown apps if prompted).',
      'Launch ATAVERSE Remote and pair with your ATAVERSE server.',
    ],
  },
  {
    id: 'ios',
    platform: 'iOS',
    title: 'iOS App (IPA)',
    badge: 'v1.0.26 (build 26) · iOS 17.0+',
    subtitle: `Unsigned IPA build hosted in ${MOBILE_RELEASES_REPO}`,
    repository: MOBILE_RELEASES_REPO,
    releaseTag: IOS_RELEASE_TAG,
    version: '1.0.26',
    versionCode: 26,
    filename: 'AtaxRemoteiOS-1.0.26-b26-unsigned.ipa',
    downloadUrl: IOS_DOWNLOAD_URL,
    releasePageUrl: `${MOBILE_RELEASES_URL}/tag/${IOS_RELEASE_TAG}`,
    manifestUrl: `https://raw.githubusercontent.com/${MOBILE_RELEASES_REPO}/main/ios-latest.json`,
    sha256: '654508ca03fef4bcd5dd201dd239069864968f8a21edabca94737e8e155f4699',
    publishedAt: '2026-12-27T08:55:05Z',
    steps: [
      `Download the .ipa from ${MOBILE_RELEASES_REPO} Releases and sideload/sign for your device.`,
      'Launch ATAVERSE Remote and pair with your ATAVERSE server.',
    ],
  },
  {
    id: 'linux',
    platform: 'Linux / CLI',
    title: 'Linux & Headless CLI Installer',
    badge: 'v2.0.0 · Bash / systemd / x86_64 & arm64',
    subtitle: 'One-command installer for Linux servers, Raspberry Pi, or headless macOS',
    repository: DESKTOP_RELEASES_REPO,
    releaseTag: LINUX_RELEASE_TAG,
    version: '2.0.0',
    versionCode: 11,
    filename: 'install-atax-remote.sh',
    downloadUrl: LINUX_INSTALL_SCRIPT_URL,
    archiveDownloadUrl: LINUX_ARCHIVE_URL,
    releasePageUrl: `${DESKTOP_RELEASES_URL}/tag/${LINUX_RELEASE_TAG}`,
    manifestUrl: `https://raw.githubusercontent.com/${DESKTOP_RELEASES_REPO}/main/linux-latest.json`,
    sha256: '860ff4bc775bc9f3416667e0c47ccf22b7ed5ec5516963b9b48751a531308858',
    archiveSha256: 'd2c57848981906d3b347717bbc02337789ed7e17275c8d06d407153ecb1dace8',
    publishedAt: '2026-12-27T09:38:21Z',
    cliCommand: DEFAULT_LINUX_INSTALL_COMMAND,
    steps: [
      'Run the one-line installer in your terminal or download the script.',
      'Approve the pairing link in your browser when prompted.',
    ],
  },
] as const;

export function getRemoteDownloadUrls(): Record<RemotePlatformId, string> {
  return {
    macos: MACOS_DOWNLOAD_URL,
    android: ANDROID_DOWNLOAD_URL,
    ios: IOS_DOWNLOAD_URL,
    linux: LINUX_INSTALL_SCRIPT_URL,
  };
}
