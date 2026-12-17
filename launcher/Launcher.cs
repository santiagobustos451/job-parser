// The Windows launcher: starts the app without a terminal and shows its log. Closing or
// minimizing its window hides it as an icon beside the clock while the app stays on; Quit
// (in the window and in the icon's menu) stops everything. The app itself stays in the browser.
// Built by build.ps1 with the C# compiler that comes with Windows (C# 5 syntax only).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Shapes;
using System.Windows.Threading;
using Forms = System.Windows.Forms;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: System.Reflection.AssemblyTitle("Job matches")]

enum State { Stopped, Starting, Running, Elsewhere, Failed, NotNeeded }

/** One program the launcher runs. */
class Part {
  public string Name, Folder, Args;
  public int Port;
  public Process Process;
  public State State = State.Stopped;
  public Ellipse Dot;
  public TextBlock Label;
}

static class Program {
  const string Id = "JobMatchesLauncher";

  [STAThread]
  static void Main() {
    bool first;
    using (var mutex = new Mutex(true, Id, out first))
    using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, Id + ".Show")) {
      // A second copy only brings the open window to the front.
      if (!first) { show.Set(); return; }
      var app = new Application();
      var launcher = new Launcher();
      ThreadPool.RegisterWaitForSingleObject(show, delegate {
        app.Dispatcher.BeginInvoke(new Action(launcher.BringToFront));
      }, null, -1, false);
      app.Run(launcher.Window);
    }
  }
}

class Launcher {
  const string AppUrl = "http://localhost:5173";
  const string Api = "http://127.0.0.1:3001";
  const string BridgeAddress = "127.0.0.1:3099";
  const int MaxLines = 2000;

  public readonly Window Window;
  readonly string root = AppDomain.CurrentDomain.BaseDirectory;

  /** The Node that came in the download (runtime\node.exe), or the one installed on this computer. */
  string Node() {
    var own = System.IO.Path.Combine(root, "runtime", "node.exe");
    return File.Exists(own) ? own : "node";
  }
  readonly Part api = new Part { Name = "App", Folder = "backend", Args = "src/server.ts", Port = 3001 };
  readonly Part pages = new Part { Name = "Pages", Folder = "frontend", Args = "serve.js", Port = 5173 };
  readonly Part bridge = new Part { Name = "AI models", Folder = "backend", Args = "src/cli/claude-bridge.ts", Port = 3099 };
  readonly Part[] parts;
  readonly Dictionary<string, Brush> colors = new Dictionary<string, Brush>();
  readonly TextBlock status;
  readonly Button open, toggle, restart, copy, clear, quit;
  readonly RichTextBox log;
  StreamWriter file;
  IntPtr job = IntPtr.Zero;
  bool on, searching, polling, bridgeDecided, claudeMissing, restarting, quitting, told;
  Forms.NotifyIcon tray;

  public Launcher() {
    parts = new[] { api, pages, bridge };
    bool dark = IsDark();
    Window = (Window)XamlReader.Parse(Colored(Layout, dark));
    foreach (var name in new[] { "Ink", "Slate", "Rule", "Cobalt", "High", "Mid", "Danger" })
      colors[name] = (Brush)Window.Resources[name];
    status = (TextBlock)Window.FindName("Status");
    open = (Button)Window.FindName("Open");
    toggle = (Button)Window.FindName("Toggle");
    restart = (Button)Window.FindName("Restart");
    copy = (Button)Window.FindName("Copy");
    clear = (Button)Window.FindName("Clear");
    quit = (Button)Window.FindName("Quit");
    log = (RichTextBox)Window.FindName("Log");
    var row = (Panel)Window.FindName("Parts");
    foreach (var part in parts) AddPart(row, part);

    open.Click += delegate { OpenPage(AppUrl); };
    toggle.Click += delegate {
      if (!on) Start();
      else if (MayStop("Stop")) Stop();
    };
    restart.Click += delegate { if (MayStop("Restart")) Restart(); };
    copy.Click += delegate {
      var text = new TextRange(log.Document.ContentStart, log.Document.ContentEnd).Text;
      try { Clipboard.SetText(text); copy.Content = "Copied"; } catch (ExternalException) { copy.Content = "Try again"; }
      var back = new DispatcherTimer { Interval = TimeSpan.FromSeconds(2) };
      back.Tick += delegate { back.Stop(); copy.Content = "Copy log"; };
      back.Start();
    };
    // Empties the window only: launcher.log keeps every line.
    clear.Click += delegate { log.Document.Blocks.Clear(); };
    Window.SourceInitialized += delegate { MatchTitleBar(dark); };
    Window.Loaded += delegate { Start(); };
    quit.Click += delegate { Quit(); };
    Window.StateChanged += delegate { if (Window.WindowState == WindowState.Minimized) HideToTray(); };
    Window.Closing += delegate(object sender, System.ComponentModel.CancelEventArgs e) {
      // While the app is on, closing only hides the window; Quit really ends it.
      if (on && !quitting) { e.Cancel = true; HideToTray(); return; }
      Stop();
      tray.Dispose();
    };
    AddTray();

    try { file = new StreamWriter(System.IO.Path.Combine(root, "launcher.log"), false, new UTF8Encoding(false)) { AutoFlush = true }; }
    catch (IOException) { } catch (UnauthorizedAccessException) { }
    var timer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1.5) };
    timer.Tick += delegate { Poll(); };
    timer.Start();
  }

  public void BringToFront() {
    Window.Show();
    if (Window.WindowState == WindowState.Minimized) Window.WindowState = WindowState.Normal;
    Window.Activate();
  }

  // ---- the icon beside the clock ----

  void AddTray() {
    tray = new Forms.NotifyIcon { Text = "Job matches", Visible = true };
    // The same icon as the program's, which build.ps1 also puts inside it under this name.
    using (var stream = typeof(Launcher).Assembly.GetManifestResourceStream("app.ico"))
      tray.Icon = new System.Drawing.Icon(stream, Forms.SystemInformation.SmallIconSize);
    var show = new Forms.MenuItem("Show", delegate { BringToFront(); }) { DefaultItem = true };
    var openItem = new Forms.MenuItem("Open the app", delegate { OpenPage(AppUrl); });
    var restartItem = new Forms.MenuItem("Restart", delegate { if (MayStop("Restart")) Restart(); });
    var quitItem = new Forms.MenuItem("Quit", delegate { Quit(); });
    var menu = new Forms.ContextMenu(new[] { show, openItem, restartItem, new Forms.MenuItem("-"), quitItem });
    menu.Popup += delegate { openItem.Enabled = open.IsEnabled; restartItem.Enabled = restart.IsEnabled; };
    tray.ContextMenu = menu;
    tray.MouseClick += delegate(object sender, Forms.MouseEventArgs e) {
      if (e.Button == Forms.MouseButtons.Left) BringToFront();
    };
    tray.BalloonTipClicked += delegate { BringToFront(); };
  }

  void HideToTray() {
    Window.Hide();
    if (told) return;
    told = true;
    tray.ShowBalloonTip(8000, "Job matches is still open",
      "Click this icon to see the window again. To stop the app, right-click the icon and choose Quit.", Forms.ToolTipIcon.None);
  }

  /** Stops the app and closes the launcher. */
  void Quit() {
    if (on && !MayStop("Quit")) return;
    quitting = true;
    Window.Close();
  }

  // ---- start and stop ----

  void Start() {
    if (!Directory.Exists(System.IO.Path.Combine(root, "backend"))) {
      Write("This program must stay in the job-parser folder, next to \"backend\" and \"frontend\".", true);
      Draw();
      return;
    }
    if (!Directory.Exists(System.IO.Path.Combine(root, "backend", "node_modules"))) {
      Write(File.Exists(System.IO.Path.Combine(root, "setup.ps1"))
        ? "The app is not set up yet. Right-click setup.ps1 and choose \"Run with PowerShell\", then press Start."
        : "Part of the app is missing. Unpack the whole download again, into an empty folder, then open this program from there.", true);
      Draw();
      return;
    }
    on = true;
    bridgeDecided = claudeMissing = false;
    bridge.State = State.Stopped;
    job = NewJob();
    Launch(api);
    Launch(pages);
    Draw();
  }

  void Launch(Part part) {
    if (Answers(part.Port)) {
      part.State = State.Elsewhere;
      Write(part.Name + ": already running outside this window, so it was left as it is. Close it there to see its log here.", false);
      return;
    }
    var info = new ProcessStartInfo(Node(), part.Args) {
      WorkingDirectory = System.IO.Path.Combine(root, part.Folder),
      UseShellExecute = false,
      CreateNoWindow = true,
      RedirectStandardOutput = true,
      RedirectStandardError = true,
      StandardOutputEncoding = Encoding.UTF8,
      StandardErrorEncoding = Encoding.UTF8,
    };
    info.EnvironmentVariables["NO_COLOR"] = "1";
    info.EnvironmentVariables["NODE_NO_WARNINGS"] = "1";
    var process = new Process { StartInfo = info, EnableRaisingEvents = true };
    process.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) { Receive(part, e.Data, false); };
    process.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) { Receive(part, e.Data, true); };
    process.Exited += delegate { Window.Dispatcher.BeginInvoke(new Action(delegate { Ended(part, process); })); };
    part.Process = process;
    part.State = State.Starting;
    try {
      process.Start();
    } catch (System.ComponentModel.Win32Exception) {
      part.Process = null;
      part.State = State.Failed;
      Write("Node.js was not found. Install version 24 or newer from https://nodejs.org, then press Restart.", true);
      return;
    }
    // Everything the part starts (a browser, the AI) ends with it, even if this window crashes.
    AssignProcessToJobObject(job, process.Handle);
    process.BeginOutputReadLine();
    process.BeginErrorReadLine();
  }

  void Ended(Part part, Process process) {
    if (part.Process != process) return;
    part.Process = null;
    part.State = State.Failed;
    Write(part.Name + ": stopped by itself. Press Restart to try again.", true);
    Draw();
  }

  void Stop() {
    if (!on) return;
    on = false;
    searching = false;
    foreach (var part in parts) { part.Process = null; part.State = State.Stopped; }
    if (job != IntPtr.Zero) { TerminateJobObject(job, 0); CloseHandle(job); job = IntPtr.Zero; }
    Write("Stopped.", false);
    Draw();
  }

  /** Stops everything, waits until its ports are free, and starts again. */
  void Restart() {
    var ports = new List<int>();
    foreach (var part in parts) if (part.Process != null) ports.Add(part.Port);
    Stop();
    restarting = true;
    Draw();
    ThreadPool.QueueUserWorkItem(delegate {
      // A part that just ended can hold its port for a moment; starting too soon would find it "already running".
      var until = DateTime.UtcNow.AddSeconds(8);
      while (DateTime.UtcNow < until && ports.Exists(Answers)) Thread.Sleep(150);
      Window.Dispatcher.BeginInvoke(new Action(delegate {
        restarting = false;
        Start();
        Draw();
      }));
    });
  }

  bool MayStop(string verb) {
    if (!searching || api.Process == null) return true;
    BringToFront();
    return MessageBox.Show(Window, "A search is running, and what it has not saved yet will be lost.", verb + " the app?",
      MessageBoxButton.OKCancel, MessageBoxImage.Warning, MessageBoxResult.Cancel) == MessageBoxResult.OK;
  }

  // ---- watching ----

  void Poll() {
    if (!on || polling) return;
    polling = true;
    ThreadPool.QueueUserWorkItem(delegate {
      bool apiUp = Answers(api.Port), pagesUp = Answers(pages.Port), bridgeUp = Answers(bridge.Port);
      string runs = apiUp ? Get(Api + "/api/searches") : null;
      string models = apiUp && !bridgeDecided ? Get(Api + "/api/settings") : null;
      string claude = apiUp && bridgeUp ? Get(Api + "/api/claude-code") : null;
      Window.Dispatcher.BeginInvoke(new Action(delegate {
        polling = false;
        if (!on) return;
        Seen(api, apiUp);
        Seen(pages, pagesUp);
        Seen(bridge, bridgeUp);
        // The bridge answers without Claude Code, but nothing behind it would.
        if (claude != null) claudeMissing = Regex.IsMatch(claude, "\"found\":\\s*false");
        searching = runs != null && Regex.IsMatch(runs, "\"state\":\\s*\"running\"");
        if (models != null && !bridgeDecided) {
          // Asked again until a saved model needs it: on a new install the model is added while the app runs.
          bridgeDecided = models.Contains(BridgeAddress) || models.Contains("localhost:3099");
          if (bridgeDecided) Launch(bridge);
          else bridge.State = State.NotNeeded;
        }
        Draw();
      }));
    });
  }

  void Seen(Part part, bool up) {
    if (part.State == State.Starting && up) part.State = State.Running;
    else if (part.State == State.Elsewhere && !up) {
      part.State = State.Failed;
      Write(part.Name + ": the copy outside this window was closed. Press Restart to run it here.", true);
    }
  }

  static bool Answers(int port) {
    using (var client = new TcpClient()) {
      try { return client.ConnectAsync(IPAddress.Loopback, port).Wait(500); }
      catch (AggregateException) { return false; }
    }
  }

  static string Get(string url) {
    try {
      var request = (HttpWebRequest)WebRequest.Create(url);
      request.Timeout = 3000;
      request.Proxy = null;
      using (var response = request.GetResponse())
      using (var reader = new StreamReader(response.GetResponseStream(), Encoding.UTF8)) return reader.ReadToEnd();
    } catch (WebException) { return null; } catch (IOException) { return null; }
  }

  // ---- what the window shows ----

  void Draw() {
    foreach (var part in parts) {
      bool missing = part == bridge && claudeMissing && Up(bridge);
      part.Dot.Fill = colors[missing ? "Danger" : part.State == State.Running || part.State == State.Elsewhere ? "High"
        : part.State == State.Starting ? "Mid" : part.State == State.Failed ? "Danger" : "Rule"];
      part.Label.Text = missing ? "Claude Code not found" : part.State == State.Running ? "Running" : part.State == State.Elsewhere ? "Elsewhere"
        : part.State == State.Starting ? "Starting…" : part.State == State.Failed ? "Not running"
        : part.State == State.NotNeeded ? "Not needed" : "Off";
    }
    bool ready = Up(api) && Up(pages);
    bool failed = api.State == State.Failed || pages.State == State.Failed;
    bool noModels = bridge.State == State.Failed;
    open.IsEnabled = ready;
    toggle.Content = on ? "Stop" : "Start";
    toggle.IsEnabled = !restarting;
    restart.IsEnabled = on && !restarting;
    status.Text = restarting ? "Restarting…" : !on ? "The app is off." : failed ? "Something did not start. The log says why."
      : !ready ? "Starting…" : searching ? "Searching for jobs. Stop or Quit would end the search."
      : noModels ? "Running, but the AI models are not answering."
      : claudeMissing && Up(bridge) ? "Running, but Claude Code was not found. Open the app, then Settings > Add a model, to say where it is."
      : "Running. Closing this window leaves the app on, as an icon beside the clock. Quit stops it.";
    tray.Text = "Job matches: " + (restarting ? "restarting" : !on ? "off" : failed ? "something did not start"
      : !ready ? "starting" : searching ? "searching for jobs" : "running");
  }

  static bool Up(Part part) { return part.State == State.Running || part.State == State.Elsewhere; }

  void AddPart(Panel row, Part part) {
    part.Dot = new Ellipse { Width = 8, Height = 8, Margin = new Thickness(0, 1, 8, 0), VerticalAlignment = VerticalAlignment.Center };
    part.Label = new TextBlock { Foreground = colors["Slate"], Margin = new Thickness(6, 0, 28, 0) };
    var item = new StackPanel { Orientation = Orientation.Horizontal };
    item.Children.Add(part.Dot);
    item.Children.Add(new TextBlock { Text = part.Name, FontWeight = FontWeights.SemiBold });
    item.Children.Add(part.Label);
    row.Children.Add(item);
  }

  void Receive(Part part, string line, bool problem) {
    if (string.IsNullOrWhiteSpace(line)) return;
    line = Regex.Replace(line, "\x1b\\[[0-9;]*m", "");
    Window.Dispatcher.BeginInvoke(new Action(delegate {
      Write(part == api ? line : part.Name + ": " + line, problem);
    }));
  }

  void Write(string text, bool problem) {
    var time = DateTime.Now.ToString("HH:mm:ss");
    if (file != null) file.WriteLine(time + (problem ? " ! " : "   ") + text);
    // Follows new lines, unless the person scrolled up to read.
    bool atEnd = log.VerticalOffset + log.ViewportHeight >= log.ExtentHeight - 24;
    var line = new Paragraph { Margin = new Thickness(72, 0, 0, 5), TextIndent = -72 };
    line.Inlines.Add(new Run(time + "\t") { Foreground = colors["Slate"] });
    line.Inlines.Add(new Run(text) { Foreground = colors[problem ? "Danger" : "Ink"] });
    var blocks = log.Document.Blocks;
    blocks.Add(line);
    if (blocks.Count > MaxLines) blocks.Remove(blocks.FirstBlock);
    if (atEnd) log.ScrollToEnd();
  }

  void OpenPage(string url) {
    try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
    catch (System.ComponentModel.Win32Exception) { Write("No browser opened. Go to " + url + " yourself.", true); }
  }

  // ---- looks: the same colors as frontend/styles.css ----

  static bool IsDark() {
    var value = Microsoft.Win32.Registry.GetValue(
      @"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1);
    return value is int && (int)value == 0;
  }

  static string Colored(string xaml, bool dark) {
    var names = new[] { "Chalk", "Panel", "Ink", "Slate", "Rule", "Cobalt", "CobaltInk", "High", "Mid", "Danger", "Wash" };
    var light = new[] { "#f5f6f8", "#ffffff", "#1a2233", "#5e6878", "#dce0e6", "#2b4bd6", "#ffffff", "#12805c", "#a8730f", "#b3261e", "#eceef2" };
    var night = new[] { "#12161f", "#181d29", "#e8ebf2", "#9aa4b5", "#2a3142", "#7d94ff", "#0e1220", "#3cc79a", "#e0a93d", "#ff8a80", "#1f2535" };
    var brushes = new StringBuilder();
    for (int i = 0; i < names.Length; i++)
      brushes.AppendFormat("<SolidColorBrush x:Key=\"{0}\" Color=\"{1}\"/>", names[i], (dark ? night : light)[i]);
    return xaml.Replace("<!--colors-->", brushes.ToString());
  }

  void MatchTitleBar(bool dark) {
    var handle = new WindowInteropHelper(Window).Handle;
    int on = dark ? 1 : 0, caption = dark ? 0x1f1612 : 0xf8f6f5; // BGR
    DwmSetWindowAttribute(handle, 20, ref on, 4);
    DwmSetWindowAttribute(handle, 35, ref caption, 4); // Windows 11 only; ignored before it
  }

  const string Layout = @"
<Window xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml'
  Title='Job matches' Width='760' Height='540' MinWidth='560' MinHeight='360' WindowStartupLocation='CenterScreen'
  FontFamily='Segoe UI' FontSize='14' UseLayoutRounding='True' Background='{DynamicResource Chalk}' Foreground='{DynamicResource Ink}'>
  <Window.Resources>
    <!--colors-->
    <Style TargetType='Button'>
      <Setter Property='Background' Value='{DynamicResource Panel}'/>
      <Setter Property='Foreground' Value='{DynamicResource Ink}'/>
      <Setter Property='BorderBrush' Value='{DynamicResource Rule}'/>
      <Setter Property='Padding' Value='16,8'/>
      <Setter Property='Cursor' Value='Hand'/>
      <Setter Property='FocusVisualStyle' Value='{x:Null}'/>
      <Setter Property='Template'><Setter.Value>
        <ControlTemplate TargetType='Button'>
          <Border x:Name='Box' Background='{TemplateBinding Background}' BorderBrush='{TemplateBinding BorderBrush}' BorderThickness='1' CornerRadius='6' Padding='{TemplateBinding Padding}'>
            <ContentPresenter HorizontalAlignment='Center' VerticalAlignment='Center'/>
          </Border>
          <ControlTemplate.Triggers>
            <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='Box' Property='Opacity' Value='0.85'/></Trigger>
            <Trigger Property='IsKeyboardFocused' Value='True'><Setter TargetName='Box' Property='BorderBrush' Value='{DynamicResource Ink}'/></Trigger>
            <Trigger Property='IsEnabled' Value='False'><Setter TargetName='Box' Property='Opacity' Value='0.45'/></Trigger>
          </ControlTemplate.Triggers>
        </ControlTemplate>
      </Setter.Value></Setter>
    </Style>
  </Window.Resources>
  <Grid Margin='28,16,28,28'>
    <Grid.RowDefinitions><RowDefinition Height='Auto'/><RowDefinition Height='Auto'/><RowDefinition Height='*'/></Grid.RowDefinitions>
    <DockPanel>
      <StackPanel DockPanel.Dock='Right' Orientation='Horizontal' VerticalAlignment='Center'>
        <Button x:Name='Restart' Content='Restart' Margin='0,0,8,0'/>
        <Button x:Name='Toggle' Content='Stop' MinWidth='72' Margin='0,0,8,0'/>
        <Button x:Name='Open' Content='Open the app' IsEnabled='False' Background='{DynamicResource Cobalt}' BorderBrush='{DynamicResource Cobalt}' Foreground='{DynamicResource CobaltInk}'/>
      </StackPanel>
      <StackPanel>
        <TextBlock Text='Job matches' FontFamily='Palatino Linotype, Georgia' FontWeight='SemiBold' FontSize='27'/>
        <TextBlock x:Name='Status' Text='Starting…' TextWrapping='Wrap' Margin='0,2,16,0' Foreground='{DynamicResource Slate}' AutomationProperties.LiveSetting='Polite'/>
      </StackPanel>
    </DockPanel>
    <DockPanel Grid.Row='1' Margin='0,20,0,12'>
      <Button x:Name='Quit' DockPanel.Dock='Right' Content='Quit' Padding='10,4' FontSize='13' Background='Transparent' BorderBrush='Transparent' Foreground='{DynamicResource Cobalt}'/>
      <Button x:Name='Copy' DockPanel.Dock='Right' Content='Copy log' Padding='10,4' FontSize='13' Background='Transparent' BorderBrush='Transparent' Foreground='{DynamicResource Cobalt}'/>
      <Button x:Name='Clear' DockPanel.Dock='Right' Content='Clear log' Padding='10,4' FontSize='13' Background='Transparent' BorderBrush='Transparent' Foreground='{DynamicResource Cobalt}'/>
      <WrapPanel x:Name='Parts' VerticalAlignment='Center'/>
    </DockPanel>
    <Border Grid.Row='2' Background='{DynamicResource Panel}' BorderBrush='{DynamicResource Rule}' BorderThickness='1' CornerRadius='8'>
      <RichTextBox x:Name='Log' IsReadOnly='True' IsUndoEnabled='False' BorderThickness='0' Background='Transparent' Foreground='{DynamicResource Ink}'
        Padding='12,12,8,12' FontSize='13' VerticalScrollBarVisibility='Auto' AutomationProperties.Name='Log'><FlowDocument/></RichTextBox>
    </Border>
  </Grid>
</Window>";

  // ---- Windows calls ----

  static IntPtr NewJob() {
    var handle = CreateJobObject(IntPtr.Zero, null);
    var limits = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
    limits.Basic.LimitFlags = 0x2000; // end the processes when this program ends
    SetInformationJobObject(handle, 9, ref limits, Marshal.SizeOf(limits));
    return handle;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct JOBOBJECT_BASIC_LIMIT_INFORMATION {
    public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
    public uint LimitFlags;
    public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize;
    public uint ActiveProcessLimit;
    public UIntPtr Affinity;
    public uint PriorityClass, SchedulingClass;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
    public JOBOBJECT_BASIC_LIMIT_INFORMATION Basic;
    public ulong Io1, Io2, Io3, Io4, Io5, Io6;
    public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
  }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr security, string name);
  [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int kind, ref JOBOBJECT_EXTENDED_LIMIT_INFORMATION info, int size);
  [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll")] static extern bool TerminateJobObject(IntPtr job, uint code);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);
}
