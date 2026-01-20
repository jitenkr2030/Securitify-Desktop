export default {
  appId: 'com.securitify.localhub',
  productName: 'Securitify LocalHub',
  directories: {
    output: 'dist-electron',
    buildResources: 'resources'
  },
  files: [
    'dist',
    'dist-electron'
  ],
  mac: {
    category: 'public.app-category.business',
    icon: 'resources/icon.icns',
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: 'resources/entitlements.plist',
    entitlementsInherit: 'resources/entitlements.plist',
    extendInfo: {
      CFBundleDisplayName: 'Securitify LocalHub',
      CFBundleName: 'Securitify LocalHub',
      CFBundleShortVersionString: '1.0.0',
      CFBundleVersion: '1',
      NSHumanReadableCopyright: 'Copyright © 2024 Securitify. All rights reserved.'
    }
  },
  win: {
    icon: 'resources/icon.ico',
    target: 'nsis',
    publish: [
      {
        provider: 'github',
        owner: 'securitify',
        repo: 'localhub'
      }
    ],
    verifyUpdateCodeSignature: false,
    signingHashAlgorithms: ['sha256'],
    certificateFile: './cert.pfx',
    certificatePassword: process.env.CERTIFICATE_PASSWORD || ''
  },
  linux: {
    icon: 'resources/icon.png',
    category: 'Office',
    target: 'AppImage',
    desktop: {
      Name: 'Securitify LocalHub',
      Exec: 'securitify-localhub',
      Terminal: 'false',
      Type: 'Application'
    }
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    installerIcon: 'resources/install-icon.ico',
    uninstallerIcon: 'resources/uninstall-icon.ico',
    installerSidebar: 'resources/sidebar.bmp',
    uninstallerSidebar: 'resources/sidebar.bmp',
    license: 'resources/license.txt',
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutsFolder: 'resources'
  },
  afterSign: {
    provider: 'azure',
    tenantId: process.env.AZURE_TENANT_ID,
    clientId: process.env.AZURE_CLIENT_ID,
    keyId: process.env.AZURE_KEY_ID,
    keySecret: process.env.AZURE_KEY_SECRET
  },
  compression: 'maximum',
  nodeGypRebuild: false,
  buildDependenciesFromSource: false,
  npmRebuild: false
};
