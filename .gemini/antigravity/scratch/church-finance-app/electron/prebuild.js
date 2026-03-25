/**
 * Pre-build script: Rebuild native modules for Electron
 * This runs BEFORE electron-builder so the correct binaries
 * are included in the NSIS installer.
 */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const standaloneDir = path.join(__dirname, '..', '.next', 'standalone');
const standaloneNodeModules = path.join(standaloneDir, 'node_modules');

if (!fs.existsSync(standaloneNodeModules)) {
    console.error('Standalone node_modules not found. Did the Next.js build succeed?');
    process.exit(1);
}

console.log('Rebuilding native modules for Electron in standalone build...');

try {
    const electronVersion = require('electron/package.json').version;
    console.log(`Electron version: ${electronVersion}`);

    // Rebuild better-sqlite3 for the Electron runtime
    const buildCmd = `npx electron-rebuild -f -w better-sqlite3 -m "${standaloneDir}" --version ${electronVersion}`;
    console.log(`Executing: ${buildCmd}`);
    execSync(buildCmd, { stdio: 'inherit', cwd: path.join(__dirname, '..') });

    console.log('Done! Native modules rebuilt for Electron successfully.');
} catch (err) {
    console.error('Failed to rebuild native modules for Electron:', err);
    process.exit(1);
}
