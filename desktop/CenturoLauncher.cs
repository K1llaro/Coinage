using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Cache;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography.X509Certificates;
using System.Threading;
using System.Windows.Forms;

internal static class Program
{
    private const string AppName = "Centuro";
    private const string LegacyAppName = "Coinage";
    private const string Port = "3210";
    private const int RelayPort = 3443;
    internal const string AppUrl = "http://127.0.0.1:3210";
    private static readonly string BaseDir = AppDomain.CurrentDomain.BaseDirectory;
    internal static readonly string DataRoot = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        AppName);
    private static readonly string DataDir = Path.Combine(DataRoot, "data");
    private static readonly string TlsDir = Path.Combine(DataRoot, "tls");
    private static readonly string LogDir = Path.Combine(DataRoot, "logs");
    private static readonly string LogFile = Path.Combine(LogDir, "server.log");
    private static readonly object LogLock = new object();

    private static Process serverProcess;
    private static Process relayProcess;
    private static bool ownsServer;
    private static NotifyIcon trayIcon;
    private static Mutex singleInstance;
    private static CenturoWindow mainWindow;

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr FindWindow(string className, string windowTitle);

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr window, int command);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr window);

    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        bool created;
        singleInstance = new Mutex(true, "Centuro.Local.Windows", out created);

        if (!created)
        {
            ActivateExistingWindow();
            return;
        }

        try
        {
            MigrateLegacyData();
            Directory.CreateDirectory(DataDir);
            Directory.CreateDirectory(LogDir);

            if (PortIsOccupied(3210))
            {
                if (!ServerResponds())
                {
                    throw new Exception(
                        "Port 3210 is already in use by another program. " +
                        "Close that program, then start Centuro again.");
                }
            }
            else
            {
                StartServer();
                WaitForServer();
            }

            StartRelay();
            WaitForRelay();

            CreateDesktopShortcut();
            ShowTray();
            Application.ApplicationExit += delegate
            {
                StopServer();
                DisposeTray();
            };

            mainWindow = new CenturoWindow(AppUrl);
            Application.Run(mainWindow);
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "Centuro could not start.\n\n" + ex.Message +
                "\n\nLog file:\n" + LogFile,
                AppName,
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            StopServer();
            DisposeTray();
        }
    }

    private static void MigrateLegacyData()
    {
        string localAppData = Environment.GetFolderPath(
            Environment.SpecialFolder.LocalApplicationData);
        string legacyRoot = Path.Combine(localAppData, LegacyAppName);

        if (!Directory.Exists(legacyRoot) || Directory.Exists(DataRoot))
        {
            return;
        }

        try
        {
            Directory.Move(legacyRoot, DataRoot);
        }
        catch (Exception ex)
        {
            throw new Exception(
                "Centuro could not move the existing Coinage data. " +
                "Close any running Coinage window and start Centuro again.",
                ex);
        }
    }

    private static void ShowTray()
    {
        trayIcon = new NotifyIcon();
        try
        {
            string iconPath = Path.Combine(BaseDir, "Centuro.ico");
            trayIcon.Icon = File.Exists(iconPath)
                ? new Icon(iconPath)
                : SystemIcons.Application;
        }
        catch
        {
            trayIcon.Icon = SystemIcons.Application;
        }

        trayIcon.Text = "Centuro - local app";
        trayIcon.Visible = true;

        ContextMenuStrip menu = new ContextMenuStrip();
        menu.Items.Add("Open Centuro", null, delegate { ShowMainWindow(); });
        menu.Items.Add("Bank setup", null, delegate { ShowMainWindow("/setup"); });
        menu.Items.Add("Open data folder", null, delegate { OpenFolder(DataRoot); });
        menu.Items.Add("View server log", null, delegate { OpenFile(LogFile); });
        menu.Items.Add("Open quick guide", null, delegate { OpenFile(Path.Combine(BaseDir, "README.txt")); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Exit", null, delegate { ExitApp(); });
        trayIcon.ContextMenuStrip = menu;
        trayIcon.DoubleClick += delegate { ShowMainWindow(); };
    }

    private static void ExitApp()
    {
        DisposeTray();
        StopServer();
        Application.Exit();
    }

    private static void ShowMainWindow()
    {
        if (mainWindow == null || mainWindow.IsDisposed)
        {
            return;
        }

        mainWindow.ShowWindow();
    }

    private static void ShowMainWindow(string path)
    {
        if (mainWindow == null || mainWindow.IsDisposed)
        {
            return;
        }

        mainWindow.OpenPath(path);
    }

    private static void ActivateExistingWindow()
    {
        IntPtr handle = FindWindow(null, "Centuro");
        if (handle != IntPtr.Zero)
        {
            ShowWindow(handle, 9);
            SetForegroundWindow(handle);
            return;
        }

        MessageBox.Show(
            "Centuro is already running. Use the Centuro icon in the system tray to open it.",
            AppName,
            MessageBoxButtons.OK,
            MessageBoxIcon.Information);
    }

    private static void DisposeTray()
    {
        if (trayIcon == null)
        {
            return;
        }

        trayIcon.Visible = false;
        trayIcon.Dispose();
        trayIcon = null;
    }

    private static void StartServer()
    {
        string appDir = Path.Combine(BaseDir, "app");
        string nodePath = Path.Combine(BaseDir, "node", "node.exe");
        string serverPath = Path.Combine(appDir, "server.js");

        if (!File.Exists(nodePath))
        {
            throw new FileNotFoundException(
                "The bundled Node runtime is missing. Re-download Centuro.",
                nodePath);
        }

        if (!File.Exists(serverPath))
        {
            throw new FileNotFoundException(
                "The Centuro server files are missing. Re-download Centuro.",
                serverPath);
        }

        try
        {
            File.WriteAllText(
                LogFile,
                DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " Starting Centuro" +
                Environment.NewLine);
        }
        catch
        {
        }

        ProcessStartInfo info = new ProcessStartInfo();
        info.FileName = nodePath;
        info.Arguments = "\"" + serverPath + "\"";
        info.WorkingDirectory = appDir;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.RedirectStandardOutput = true;
        info.RedirectStandardError = true;
        info.EnvironmentVariables["PORT"] = Port;
        info.EnvironmentVariables["HOSTNAME"] = "127.0.0.1";
        info.EnvironmentVariables["CENTURO_DATA_DIR"] = DataDir;
        info.EnvironmentVariables["NODE_ENV"] = "production";
        // Force the local mode even if the user has hosted settings in their
        // environment. Local Centuro has no login screen.
        info.EnvironmentVariables["FREEBUFF_CLIENT_ID"] = "";
        info.EnvironmentVariables["FREEBUFF_ISSUER"] = "";
        info.EnvironmentVariables["APP_ORIGIN"] = "";

        serverProcess = new Process();
        serverProcess.StartInfo = info;
        serverProcess.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            AppendLog(e.Data);
        };
        serverProcess.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            AppendLog(e.Data);
        };

        serverProcess.Start();
        ownsServer = true;
        serverProcess.BeginOutputReadLine();
        serverProcess.BeginErrorReadLine();
    }

    private static void WaitForServer()
    {
        for (int i = 0; i < 60; i++)
        {
            if (serverProcess != null && serverProcess.HasExited)
            {
                throw new Exception(
                    "The Centuro server stopped while starting. See the log for details.");
            }

            if (ServerResponds())
            {
                return;
            }

            Thread.Sleep(500);
        }

        throw new Exception("The Centuro server did not start within 30 seconds.");
    }

    private static void StartRelay()
    {
        string appDir = Path.Combine(BaseDir, "app");
        string nodePath = Path.Combine(BaseDir, "node", "node.exe");
        string relayPath = Path.Combine(appDir, "callback-relay.js");

        if (!File.Exists(relayPath))
        {
            throw new FileNotFoundException(
                "The local HTTPS callback helper is missing. Re-download Centuro.",
                relayPath);
        }

        if (PortIsOccupied(RelayPort))
        {
            throw new Exception(
                "Port 3443 is already in use. Close the other program, then start Centuro again.");
        }

        string password = EnsureLocalCertificate();
        string pfxPath = Path.Combine(TlsDir, "localhost.pfx");

        ProcessStartInfo info = new ProcessStartInfo();
        info.FileName = nodePath;
        info.Arguments = "\"" + relayPath + "\"";
        info.WorkingDirectory = appDir;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.RedirectStandardOutput = true;
        info.RedirectStandardError = true;
        info.EnvironmentVariables["CENTURO_RELAY_PORT"] = RelayPort.ToString();
        info.EnvironmentVariables["CENTURO_APP_PORT"] = Port;
        info.EnvironmentVariables["CENTURO_TLS_PFX"] = pfxPath;
        info.EnvironmentVariables["CENTURO_TLS_PFX_PASSWORD"] = password;

        relayProcess = new Process();
        relayProcess.StartInfo = info;
        relayProcess.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            AppendLog(e.Data);
        };
        relayProcess.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            AppendLog(e.Data);
        };

        relayProcess.Start();
        relayProcess.BeginOutputReadLine();
        relayProcess.BeginErrorReadLine();
    }

    private static void WaitForRelay()
    {
        for (int i = 0; i < 40; i++)
        {
            if (relayProcess != null && relayProcess.HasExited)
            {
                throw new Exception(
                    "The local HTTPS callback stopped while starting. See the log for details.");
            }

            if (RelayResponds())
            {
                return;
            }

            Thread.Sleep(250);
        }

        throw new Exception(
            "The local HTTPS callback did not start within 10 seconds.");
    }

    private static bool RelayResponds()
    {
        try
        {
            using (TcpClient client = new TcpClient())
            {
                IAsyncResult result = client.BeginConnect(
                    "127.0.0.1",
                    RelayPort,
                    null,
                    null);
                if (!result.AsyncWaitHandle.WaitOne(500))
                {
                    return false;
                }

                client.EndConnect(result);
                return client.Connected;
            }
        }
        catch
        {
            return false;
        }
    }

    private static string EnsureLocalCertificate()
    {
        Directory.CreateDirectory(TlsDir);
        string pfxPath = Path.Combine(TlsDir, "localhost.pfx");
        string passwordPath = Path.Combine(TlsDir, "cert.pass");

        if (File.Exists(pfxPath) && File.Exists(passwordPath))
        {
            string saved = File.ReadAllText(passwordPath).Trim();
            if (saved.Length > 0 && CertificateIsValid(pfxPath, saved))
            {
                return saved;
            }
        }

        string password = Guid.NewGuid().ToString("N");
        string scriptPath = Path.Combine(BaseDir, "ensure-local-cert.ps1");
        if (!File.Exists(scriptPath))
        {
            throw new FileNotFoundException(
                "The local certificate helper is missing. Re-download Centuro.",
                scriptPath);
        }

        ProcessStartInfo info = new ProcessStartInfo();
        info.FileName = "powershell.exe";
        info.Arguments = "-NoProfile -ExecutionPolicy Bypass -File \"" + scriptPath + "\"";
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.RedirectStandardOutput = true;
        info.RedirectStandardError = true;
        info.EnvironmentVariables["CENTURO_TLS_DIR"] = TlsDir;
        info.EnvironmentVariables["CENTURO_TLS_PASSWORD"] = password;

        string output;
        string error;
        using (Process process = new Process())
        {
            process.StartInfo = info;
            process.Start();
            output = process.StandardOutput.ReadToEnd();
            error = process.StandardError.ReadToEnd();
            if (!process.WaitForExit(30000))
            {
                try
                {
                    process.Kill();
                }
                catch
                {
                }

                throw new Exception(
                    "Creating the local HTTPS certificate timed out.");
            }

            if (process.ExitCode != 0)
            {
                throw new Exception(
                    "Could not create the local HTTPS certificate. " +
                    (String.IsNullOrWhiteSpace(error) ? output : error).Trim());
            }
        }

        if (!File.Exists(pfxPath))
        {
            throw new Exception("The local HTTPS certificate was not created.");
        }

        File.WriteAllText(passwordPath, password);
        AppendLog((output ?? "").Trim());
        return password;
    }

    private static bool CertificateIsValid(string path, string password)
    {
        try
        {
            using (X509Certificate2 certificate = new X509Certificate2(
                path,
                password,
                X509KeyStorageFlags.UserKeySet))
            {
                return certificate.HasPrivateKey &&
                    certificate.NotAfter > DateTime.Now.AddDays(30);
            }
        }
        catch
        {
            return false;
        }
    }

    private static bool ServerResponds()
    {
        try
        {
            HttpWebRequest request = (HttpWebRequest)WebRequest.Create(AppUrl + "/api/status");
            request.Method = "GET";
            request.Timeout = 800;
            request.ReadWriteTimeout = 800;
            request.Proxy = null;
            request.CachePolicy = new HttpRequestCachePolicy(HttpRequestCacheLevel.BypassCache);

            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            using (StreamReader reader = new StreamReader(response.GetResponseStream()))
            {
                string body = reader.ReadToEnd();
                return body.IndexOf("\"configured\"", StringComparison.OrdinalIgnoreCase) >= 0;
            }
        }
        catch (WebException ex)
        {
            HttpWebResponse response = ex.Response as HttpWebResponse;
            if (response != null)
            {
                try
                {
                    using (StreamReader reader = new StreamReader(response.GetResponseStream()))
                    {
                        string body = reader.ReadToEnd();
                        return body.IndexOf("\"configured\"", StringComparison.OrdinalIgnoreCase) >= 0;
                    }
                }
                catch
                {
                }
                finally
                {
                    response.Close();
                }
            }

            return false;
        }
        catch
        {
            return false;
        }
    }

    private static void StopServer()
    {
        StopRelay();

        if (!ownsServer || serverProcess == null)
        {
            return;
        }

        try
        {
            if (!serverProcess.HasExited)
            {
                serverProcess.Kill();
                serverProcess.WaitForExit(5000);
            }
        }
        catch
        {
        }
        finally
        {
            try
            {
                serverProcess.Dispose();
            }
            catch
            {
            }

            serverProcess = null;
            ownsServer = false;
        }
    }

    private static void AppendLog(string line)
    {
        if (line == null)
        {
            return;
        }

        try
        {
            lock (LogLock)
            {
                File.AppendAllText(
                    LogFile,
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + line +
                    Environment.NewLine);
            }
        }
        catch
        {
        }
    }

    private static void OpenAppWindow()
    {
        string edge = FindEdge();
        if (edge != null)
        {
            try
            {
                ProcessStartInfo info = new ProcessStartInfo();
                info.FileName = edge;
                info.Arguments = "--app=" + AppUrl + " --window-size=1280,900";
                info.UseShellExecute = false;
                Process.Start(info);
                return;
            }
            catch
            {
            }
        }

        OpenUrl(AppUrl);
    }

    private static string FindEdge()
    {
        string[] roots = new string[]
        {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)
        };

        foreach (string root in roots)
        {
            if (string.IsNullOrEmpty(root))
            {
                continue;
            }

            string candidate = Path.Combine(
                root, "Microsoft", "Edge", "Application", "msedge.exe");
            if (File.Exists(candidate))
            {
                return candidate;
            }
        }

        return null;
    }

    private static void OpenUrl(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch
        {
        }
    }

    private static void OpenFolder(string path)
    {
        try
        {
            Process.Start(new ProcessStartInfo("explorer.exe", "\"" + path + "\""));
        }
        catch
        {
        }
    }

    private static void OpenFile(string path)
    {
        try
        {
            if (File.Exists(path))
            {
                Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
            }
            else
            {
                string folder = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(folder))
                {
                    OpenFolder(folder);
                }
            }
        }
        catch
        {
        }
    }

    private static void StopRelay()
    {
        if (relayProcess == null)
        {
            return;
        }

        try
        {
            if (!relayProcess.HasExited)
            {
                relayProcess.Kill();
                relayProcess.WaitForExit(3000);
            }
        }
        catch
        {
        }
        finally
        {
            try
            {
                relayProcess.Dispose();
            }
            catch
            {
            }

            relayProcess = null;
        }
    }

    private static bool PortIsOccupied(int port)
    {
        try
        {
            IPGlobalProperties properties = IPGlobalProperties.GetIPGlobalProperties();
            IPEndPoint[] listeners = properties.GetActiveTcpListeners();
            foreach (IPEndPoint endpoint in listeners)
            {
                if (endpoint.Port == port)
                {
                    return true;
                }
            }
        }
        catch
        {
        }

        return false;
    }

    private static void CreateDesktopShortcut()
    {
        try
        {
            string desktop = Environment.GetFolderPath(
                Environment.SpecialFolder.DesktopDirectory);
            string link = Path.Combine(desktop, "Centuro.lnk");

            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null)
            {
                return;
            }

            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember(
                "CreateShortcut",
                BindingFlags.InvokeMethod,
                null,
                shell,
                new object[] { link });
            Type shortcutType = shortcut.GetType();
            shortcutType.InvokeMember(
                "TargetPath",
                BindingFlags.SetProperty,
                null,
                shortcut,
                new object[] { Application.ExecutablePath });
            shortcutType.InvokeMember(
                "WorkingDirectory",
                BindingFlags.SetProperty,
                null,
                shortcut,
                new object[] { BaseDir });
            shortcutType.InvokeMember(
                "IconLocation",
                BindingFlags.SetProperty,
                null,
                shortcut,
                new object[] { Application.ExecutablePath + ",0" });
            shortcutType.InvokeMember(
                "Description",
                BindingFlags.SetProperty,
                null,
                shortcut,
                new object[] { "Centuro - local personal finance" });
            shortcutType.InvokeMember(
                "Save",
                BindingFlags.InvokeMethod,
                null,
                shortcut,
                null);

            try
            {
                string legacyLink = Path.Combine(desktop, LegacyAppName + ".lnk");
                if (File.Exists(legacyLink))
                {
                    File.Delete(legacyLink);
                }
            }
            catch
            {
            }
        }
        catch
        {
        }
    }
}
