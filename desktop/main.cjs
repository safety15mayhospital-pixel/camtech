const { app, BrowserWindow, shell, dialog } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

function configureAutoUpdates() {
  if (!app.isPackaged) return;

  autoUpdater.on("error", (error) => {
    console.error("CamTech update error:", error);
  });

  autoUpdater.on("update-downloaded", async () => {
    const result = await dialog.showMessageBox({
      type: "info",
      buttons: ["إعادة التشغيل والتحديث", "لاحقاً"],
      defaultId: 0,
      cancelId: 1,
      title: "تحديث CamTech جاهز",
      message: "تم تنزيل تحديث جديد لبرنامج CamTech. هل تريد تثبيته الآن؟",
      detail: "يمكنك اختيار لاحقاً، وسيتم تثبيت التحديث عند إغلاق البرنامج."
    });
    if (result.response === 0) autoUpdater.quitAndInstall();
  });

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((error) => {
      console.error("CamTech update check failed:", error);
    });
  }, 8000);
}

function createWindow() {
  const appEntry = app.isPackaged
    ? path.join(process.resourcesPath, "app", "index.html")
    : path.join(__dirname, "app", "index.html");

  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    title: "CamTech",
    backgroundColor: "#0E1622",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  win.loadFile(appEntry);
}

app.whenReady().then(() => {
  createWindow();
  configureAutoUpdates();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
