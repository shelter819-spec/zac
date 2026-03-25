/**
 * Post-build script: Copy standalone node_modules to the built app's resources
 * electron-builder excludes node_modules from extraResources by default,
 * so we need to copy them manually after the build.
 */
const fs = require('fs');
const path = require('path');

const srcNodeModules = path.join(__dirname, '..', '.next', 'standalone', 'node_modules');
const destNodeModules = path.join(__dirname, '..', 'dist', 'win-unpacked', 'resources', 'server-build', 'node_modules');
const rootNodeModules = path.join(__dirname, '..', 'node_modules');

function copyDirSync(src, dest) {
    if (!fs.existsSync(src)) {
        console.error('Source directory does not exist:', src);
        return;
    }

    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);

        if (entry.isDirectory()) {
            copyDirSync(srcPath, destPath);
        } else if (entry.isSymbolicLink()) {
            const target = fs.readlinkSync(srcPath);
            try {
                fs.symlinkSync(target, destPath);
            } catch {
                const realPath = fs.realpathSync(srcPath);
                if (fs.statSync(realPath).isDirectory()) {
                    copyDirSync(realPath, destPath);
                } else {
                    fs.copyFileSync(realPath, destPath);
                }
            }
        } else {
            fs.copyFileSync(srcPath, destPath);
        }
    }
}

console.log('Copying standalone node_modules to build output...');
copyDirSync(srcNodeModules, destNodeModules);

console.log('Rebuilding native modules for Electron inside server-build...');
const { execSync } = require('child_process');

try {
    // Run electron-rebuild in the root but specifying the module path, or rebuild the copied module directly.
    // However, it is easier to rebuild the server-build native modules using npm standard tools.
    // The safest way is to rebuild better-sqlite3 in place.
    const buildCmd = `npx electron-rebuild -f -w better-sqlite3 -m "${path.join(destNodeModules, '..')}"`;
    console.log(`Executing: ${buildCmd}`);
    execSync(buildCmd, { stdio: 'inherit', cwd: path.join(__dirname, '..') });
    console.log('Done! node_modules copied and rebuilt successfully.');
} catch (err) {
    console.error('Failed to rebuild native modules for Electron:', err);
    process.exit(1);
}
