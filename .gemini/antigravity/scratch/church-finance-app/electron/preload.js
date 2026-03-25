const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
    // Backup: save DB to user-selected location
    backupSave: () => ipcRenderer.invoke('backup-save'),
    // Restore: load DB from user-selected file
    backupLoad: () => ipcRenderer.invoke('backup-load'),
    // List auto-backups
    backupList: () => ipcRenderer.invoke('backup-list'),
    // Restore from auto-backup by filename
    backupRestoreAuto: (fileName) => ipcRenderer.invoke('backup-restore-auto', fileName),
    // Listen for menu events
    onMenuBackupSave: (callback) => ipcRenderer.on('menu-backup-save', callback),
    onMenuBackupLoad: (callback) => ipcRenderer.on('menu-backup-load', callback),
});
