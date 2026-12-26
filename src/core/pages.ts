/**
 * Every page of the demo, in the order Home and the sidebar list them. Both read this list, so a page added
 * here shows up in both places.
 */

/** One page: label, Lucide icon name, route and a one-line description for Home. */
export interface DemoPage {
  name: string
  icon: string
  route: string
  desc: string
}

export const homePage: DemoPage = { name: 'Home', icon: 'House', route: '/', desc: 'Overview' }

export const pages: DemoPage[] = [
  {
    name: 'Web APIs',
    icon: 'Layers',
    route: '/web-apis',
    desc: 'Dialogs, files, camera, location & more',
  },
  {
    name: 'Platform',
    icon: 'Cpu',
    route: '/platform',
    desc: 'Permissions, held events, lifecycle & languages',
  },
  {
    name: 'Embedded sites',
    icon: 'AppWindowMac',
    route: '/embedded',
    desc: 'Iframes and web windows that talk to the app',
  },
  { name: 'App', icon: 'AppWindow', route: '/app', desc: 'Lifecycle, deep links & back button' },
  { name: 'Scanner', icon: 'ScanLine', route: '/scanner', desc: 'QR & barcode scanning' },
  {
    name: 'Background',
    icon: 'Timer',
    route: '/background',
    desc: 'Jobs that run while the app is closed',
  },
  {
    name: 'Notifications',
    icon: 'Bell',
    route: '/notifications',
    desc: 'Show, schedule, buttons & taps',
  },
  { name: 'Push', icon: 'BellRing', route: '/push', desc: 'Messages from your server' },
  { name: 'Biometric', icon: 'Fingerprint', route: '/biometric', desc: 'Auth & fingerprint' },
  { name: 'Browser', icon: 'Globe', route: '/browser', desc: 'In-app web browser' },
  { name: 'Clipboard', icon: 'Copy', route: '/clipboard', desc: 'Clipboard read & write' },
  { name: 'Device', icon: 'Smartphone', route: '/device', desc: 'Hardware telemetry & UUID' },
  { name: 'Dialog', icon: 'MessageSquare', route: '/dialog', desc: 'Native dialogs' },
  { name: 'FlashLight', icon: 'Flashlight', route: '/flashlight', desc: 'Torch control' },
  { name: 'Haptics', icon: 'Vibrate', route: '/haptics', desc: 'Haptic feedback' },
  { name: 'Network', icon: 'Wifi', route: '/network', desc: 'Connectivity & events' },
  { name: 'Screen', icon: 'Monitor', route: '/screen', desc: 'Brightness & orientation' },
  {
    name: 'Secure Storage',
    icon: 'ShieldCheck',
    route: '/secure-storage',
    desc: 'Encrypted key-value',
  },
  { name: 'Storage', icon: 'Database', route: '/storage', desc: 'Unencrypted key-value + JSON' },
  { name: 'Share', icon: 'Share2', route: '/share', desc: 'Native share sheet' },
  {
    name: 'Error Test',
    icon: 'Bug',
    route: '/error-test',
    desc: 'Native errors, held events & lifecycle log',
  },
  {
    name: 'Test Lab',
    icon: 'FlaskConical',
    route: '/test-lab',
    desc: 'Community plugin features, checked on device',
  },
  {
    name: 'Backend API',
    icon: 'Server',
    route: '/backend',
    desc: 'Test API, OAuth sign-in & deep links',
  },
  {
    name: 'Dev Tools',
    icon: 'Wrench',
    route: '/dev-tools',
    desc: 'Bridge inspector & error testing',
  },
  { name: 'About', icon: 'Info', route: '/about', desc: 'About Wefter and this demo' },
  { name: 'Links', icon: 'Link', route: '/links', desc: 'Docs, repositories & community' },
]
