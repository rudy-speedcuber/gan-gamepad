using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net.Sockets;
using System.ServiceProcess;
using System.Threading;
using Microsoft.Win32;
using System.Windows.Forms;

// Launcher: installs the driver (once), hides the console, starts the server and opens the app window.
static class Launcher
{
    const string Title = "GAN Cube Gamepad";
    const int Port = 8765;
    static readonly string Dir = AppDomain.CurrentDomain.BaseDirectory;

    [STAThread]
    static int Main()
    {
        bool first;
        using (var mtx = new Mutex(true, "Local\\GanCubeGamepad.Single", out first))
        {
            if (!first) { OpenWindow(false); return 0; } // already running: just open the window
            try { return Run(); }
            catch (Exception e) { Msg("Startup error:\n" + e.Message, MessageBoxIcon.Error); return 1; }
        }
    }

    static int Run()
    {
        if (!DriverInstalled())
        {
            Msg("A virtual gamepad driver (ViGEmBus) is required.\n\nIts installer will open now: approve the administrator prompt and click Install. This is a one-time step.", MessageBoxIcon.Information);
            try
            {
                var p = Process.Start(new ProcessStartInfo(Path.Combine(Dir, "ViGEmBus_Setup.exe")) { UseShellExecute = true, Verb = "runas" });
                p.WaitForExit();
            }
            catch (Win32Exception) { Msg("Driver installation was cancelled. The virtual gamepad cannot work without it.", MessageBoxIcon.Warning); return 1; }
            if (!DriverInstalled()) { Msg("The driver was not installed. Run the program again.", MessageBoxIcon.Warning); return 1; }
        }

        QuietGameBar();

        string node = Path.Combine(Dir, "runtime", "node.exe");
        KillStale(node);
        var srv = Process.Start(new ProcessStartInfo(node, "server.js --autoexit")
        {
            WorkingDirectory = Dir, UseShellExecute = false, CreateNoWindow = true
        });
        if (!WaitPort(srv))
        {
            try { if (!srv.HasExited) srv.Kill(); } catch { }
            Msg("Could not start the internal server (is port " + Port + " used by another program?).\nDetails: log.txt next to the program.", MessageBoxIcon.Error);
            return 1;
        }
        if (!OpenWindow(true)) { try { srv.Kill(); } catch { } return 1; }
        srv.WaitForExit(); // the server exits by itself when the window is closed
        return 0;
    }

    // Creating a virtual Xbox controller makes Windows try to open the "ms-gamebar:" / "ms-gamingoverlay:" links.
    // If Xbox Game Bar is not installed, that shows a "Get an app to open this link" dialog.
    // Register a harmless handler for those links (current user only) when Game Bar is missing.
    static void QuietGameBar()
    {
        try
        {
            const string repo = @"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";
            foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
            {
                string sub = hive == Registry.LocalMachine ? @"SOFTWARE\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages" : repo;
                using (var k = hive.OpenSubKey(sub))
                    if (k != null) foreach (var n in k.GetSubKeyNames())
                        if (n.StartsWith("Microsoft.XboxGamingOverlay_", StringComparison.OrdinalIgnoreCase)) return; // Game Bar is installed
            }
            string noop = Path.Combine(Environment.SystemDirectory, "systray.exe");
            foreach (var proto in new[] { "ms-gamebar", "ms-gamingoverlay" })
            {
                string path = @"Software\Classes\" + proto;
                using (var cmd = Registry.CurrentUser.OpenSubKey(path + @"\shell\open\command")) if (cmd != null) continue; // already set
                using (var k = Registry.CurrentUser.CreateSubKey(path))
                {
                    k.SetValue("", "URL:" + proto);
                    k.SetValue("URL Protocol", "");
                }
                using (var c = Registry.CurrentUser.CreateSubKey(path + @"\shell\open\command")) c.SetValue("", "\"" + noop + "\"");
            }
        }
        catch { }
    }
    static bool DriverInstalled()
    {
        try { using (var sc = new ServiceController("ViGEmBus")) { var s = sc.Status; return true; } }
        catch { return false; }
    }

    static void KillStale(string node)
    {
        foreach (var p in Process.GetProcessesByName("node"))
        {
            try
            {
                if (string.Equals(p.MainModule.FileName, node, StringComparison.OrdinalIgnoreCase)) { p.Kill(); p.WaitForExit(3000); }
            }
            catch { }
        }
    }

    static bool WaitPort(Process srv)
    {
        for (int i = 0; i < 100; i++)
        {
            if (srv.HasExited) return false;
            try { using (var c = new TcpClient()) { c.Connect("127.0.0.1", Port); return true; } }
            catch { Thread.Sleep(100); }
        }
        return false;
    }

    static bool OpenWindow(bool report)
    {
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? pf;
        string la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] candidates = {
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(la, @"Google\Chrome\Application\chrome.exe"),
        };
        string browser = null;
        foreach (var c in candidates) if (File.Exists(c)) { browser = c; break; }
        if (browser == null)
        {
            if (report) Msg("Microsoft Edge or Google Chrome is required (Edge is built into Windows 10/11).", MessageBoxIcon.Error);
            return false;
        }
        string profile = Path.Combine(la, "gan-gamepad-profile");
        string args = "--app=http://localhost:" + Port + " --user-data-dir=\"" + profile + "\" --window-size=1000,920"
            + " --no-first-run --no-default-browser-check --enable-experimental-web-platform-features"
            + " --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows"
            + " --disable-features=CalculateNativeWinOcclusion";
        Process.Start(new ProcessStartInfo(browser, args) { UseShellExecute = false });
        return true;
    }

    static void Msg(string text, MessageBoxIcon icon)
    {
        MessageBox.Show(text, Title, MessageBoxButtons.OK, icon);
    }
}
