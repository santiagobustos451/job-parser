#!/usr/bin/env python3
"""The Linux launcher: starts the app without a terminal and shows its log. Where the
desktop has a place for icons beside the clock, closing or minimizing its window hides it
there while the app stays on, and Quit (in the window and in the icon's menu) stops
everything; without such a place, closing the window stops everything. The app itself
stays in the browser.

Uses the Python and GTK 3 that come with Linux Mint. setup.sh adds it to the menu.
It behaves like the Windows one (Launcher.cs); change both together.
"""
import ctypes
import json
import os
import re
import signal
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.request

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")
from gi.repository import Gdk, Gio, GLib, Gtk, Pango  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP_URL = "http://localhost:5173"
API = "http://127.0.0.1:3001"
BRIDGE = re.compile(r"(127\.0\.0\.1|localhost):3099")
MAX_LINES = 2000

# The same colors as frontend/styles.css.
LIGHT = dict(chalk="#f5f6f8", panel="#ffffff", ink="#1a2233", slate="#5e6878", rule="#dce0e6",
             cobalt="#2b4bd6", cobalt_ink="#ffffff", high="#12805c", mid="#a8730f", danger="#b3261e")
DARK = dict(chalk="#12161f", panel="#181d29", ink="#e8ebf2", slate="#9aa4b5", rule="#2a3142",
            cobalt="#7d94ff", cobalt_ink="#0e1220", high="#3cc79a", mid="#e0a93d", danger="#ff8a80")
CSS = """
window, .page {{ background: {chalk}; color: {ink}; }}
.title {{ font-family: Charter, "Palatino Linotype", serif; font-size: 21pt; font-weight: 600; }}
.quiet {{ color: {slate}; }}
.name {{ font-weight: 600; }}
button {{ background: {panel}; color: {ink}; border: 1px solid {rule}; border-radius: 6px;
  padding: 7px 16px; box-shadow: none; text-shadow: none; }}
button:hover {{ opacity: 0.85; }}
button:disabled {{ opacity: 0.45; }}
button:focus {{ border-color: {ink}; }}
button.main {{ background: {cobalt}; border-color: {cobalt}; color: {cobalt_ink}; }}
button.link {{ background: transparent; border-color: transparent; color: {cobalt}; padding: 4px 10px; }}
button label {{ color: inherit; }}
.log {{ background: {panel}; border: 1px solid {rule}; border-radius: 8px; padding: 12px; }}
.log textview, .log textview text {{ background: {panel}; color: {ink}; }}
"""

WORDS = {"stopped": "Off", "starting": "Starting…", "running": "Running", "elsewhere": "Elsewhere",
         "failed": "Not running", "unneeded": "Not needed"}
DOTS = {"starting": "mid", "running": "high", "elsewhere": "high", "failed": "danger"}


def end_with_launcher():
    """In the child: end too if this program dies without stopping it."""
    ctypes.CDLL("libc.so.6").prctl(1, signal.SIGTERM)


def answers(port):
    try:
        with socket.create_connection(("127.0.0.1", port), 0.5):
            return True
    except OSError:
        return False


def get(path):
    try:
        with urllib.request.urlopen(API + path, timeout=3) as response:
            return response.read().decode()
    except OSError:
        return None


def ask(method, path, body, timeout):
    """(answer, error): what the app said, as data, or why it did not work."""
    request = urllib.request.Request(API + path, json.dumps(body).encode(), {"Content-Type": "application/json"},
                                     method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.load(response), None
    except urllib.error.HTTPError as problem:
        try:
            return None, json.load(problem)["error"]["message"]
        except (ValueError, KeyError, TypeError):
            return None, str(problem)
    except (OSError, ValueError) as problem:
        return None, str(problem)


def node():
    """The Node that came in the download (runtime/node), or the one installed on this computer."""
    own = os.path.join(ROOT, "runtime", "node")
    return own if os.path.isfile(own) else "node"


class Part:
    """One program the launcher runs."""

    def __init__(self, name, folder, script, port):
        self.name, self.folder, self.script, self.port = name, folder, script, port
        self.process = None
        self.state = "stopped"
        self.dot = self.label = None


class Launcher(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="local.jobmatches.Launcher")
        self.window = None
        self.api = Part("App", "backend", "src/server.ts", 3001)
        self.pages = Part("Pages", "frontend", "serve.js", 5173)
        self.bridge = Part("AI models", "backend", "src/cli/claude-bridge.ts", 3099)
        self.parts = [self.api, self.pages, self.bridge]
        self.on = self.searching = self.polling = self.bridge_decided = self.claude_missing = False
        # What the model drop-downs show, as the app sent it, and when to ask again.
        self.models_shown = None
        self.models_next = 0
        self.filling = self.updating = False
        self.file = None
        self.tray = self.menu = None
        self.told = False

    def do_activate(self):
        # A second copy only brings the open window to the front.
        if self.window:
            self.show_window()
            return
        try:
            self.file = open(os.path.join(ROOT, "launcher.log"), "w", encoding="utf-8", buffering=1)
        except OSError:
            pass
        self.build()
        self.build_tray()
        self.window.show_all()
        self.start()
        GLib.timeout_add(1500, self.poll)
        for number in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
            GLib.unix_signal_add(GLib.PRIORITY_DEFAULT, number, self.quit_now)

    def quit_now(self):
        self.stop()
        if self.tray:
            self.tray.set_visible(False)
        self.quit()
        return False

    # ---- the icon beside the clock ----

    def build_tray(self):
        self.tray = Gtk.StatusIcon.new_from_file(os.path.join(ROOT, "launcher", "icon.svg"))
        self.tray.set_title("Job matches")
        self.tray.set_tooltip_text("Job matches")
        self.tray.connect("activate", lambda _icon: self.show_window())
        self.tray.connect("popup-menu", self.tray_menu)

    def tray_ready(self):
        """False on desktops that show no such icons: there the window must not hide."""
        return bool(self.tray and self.tray.is_embedded())

    def tray_menu(self, icon, button, when):
        self.menu = Gtk.Menu()
        ready = self.open_button.get_sensitive()
        for label, action, enabled in (("Show", self.show_window, True), ("Open the app", self.open_page, ready),
                                       ("Restart", self.restarted, self.on), (None, None, True),
                                       ("Quit", self.leave, True)):
            item = Gtk.MenuItem(label=label) if label else Gtk.SeparatorMenuItem()
            if action:
                item.connect("activate", lambda _item, act=action: act())
            item.set_sensitive(enabled)
            self.menu.append(item)
        self.menu.show_all()
        self.menu.popup(None, None, Gtk.StatusIcon.position_menu, icon, button, when)

    def show_window(self):
        self.window.deiconify()
        self.window.present()

    def hide_to_tray(self):
        self.window.hide()
        if not self.told:
            self.told = True
            note = Gio.Notification.new("Job matches is still open")
            note.set_body("Click its icon beside the clock to see the window again. "
                          "To stop the app, right-click the icon and choose Quit.")
            self.send_notification("in-tray", note)
        return False

    def minimized(self, _window, event):
        gone = Gdk.WindowState.ICONIFIED
        if event.changed_mask & gone and event.new_window_state & gone and self.tray_ready():
            GLib.idle_add(self.hide_to_tray)
        return False

    def leave(self, *_args):
        """Stops the app and closes the launcher."""
        if not self.on or self.may_stop("Quit"):
            self.quit_now()

    # ---- start and stop ----

    def start(self):
        if not os.path.isdir(os.path.join(ROOT, "backend", "node_modules")):
            self.write("The app is not set up yet. Run ./setup.sh in the project folder, then press Start.", True)
            self.draw()
            return
        self.on = True
        self.bridge_decided = self.claude_missing = False
        self.models_next = 0
        self.bridge.state = "stopped"
        self.launch(self.api)
        self.launch(self.pages)
        self.draw()

    def launch(self, part):
        if answers(part.port):
            part.state = "elsewhere"
            self.write(f"{part.name}: already running outside this window, so it was left as it is. "
                       "Close it there to see its log here.")
            return
        try:
            process = subprocess.Popen(
                [node(), part.script], cwd=os.path.join(ROOT, part.folder), stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace",
                env={**os.environ, "NO_COLOR": "1", "NODE_NO_WARNINGS": "1"},
                start_new_session=True, preexec_fn=end_with_launcher)
        except FileNotFoundError:
            part.state = "failed"
            self.write("Node.js was not found. Install version 24 or newer, run ./setup.sh again, "
                       "then press Restart.", True)
            return
        part.process = process
        part.state = "starting"
        for stream, problem in ((process.stdout, False), (process.stderr, True)):
            threading.Thread(target=self.read, args=(part, stream, problem), daemon=True).start()
        threading.Thread(target=self.wait, args=(part, process), daemon=True).start()

    def read(self, part, stream, problem):
        for line in stream:
            line = re.sub(r"\x1b\[[0-9;]*m", "", line.rstrip())
            if line:
                GLib.idle_add(self.write, line if part is self.api else f"{part.name}: {line}", problem)

    def wait(self, part, process):
        process.wait()
        GLib.idle_add(self.ended, part, process)

    def ended(self, part, process):
        if part.process is process:
            part.process = None
            part.state = "failed"
            self.write(f"{part.name}: stopped by itself. Press Restart to try again.", True)
            self.draw()

    def stop(self):
        if not self.on:
            return
        self.on = self.searching = False
        running = [part.process for part in self.parts if part.process]
        for part in self.parts:
            part.process = None
            part.state = "stopped"
        # Each part leads its own group, so what it started (a browser, the AI) ends with it.
        for number in (signal.SIGTERM, signal.SIGKILL):
            for process in running:
                try:
                    os.killpg(process.pid, number)
                except ProcessLookupError:
                    pass
            end = time.monotonic() + 2
            while number == signal.SIGTERM and time.monotonic() < end and any(p.poll() is None for p in running):
                time.sleep(0.05)
        self.write("Stopped.")
        self.draw()

    def may_stop(self, verb):
        if not self.searching or not self.api.process:
            return True
        self.show_window()
        dialog = Gtk.MessageDialog(transient_for=self.window, modal=True, message_type=Gtk.MessageType.WARNING,
                                   text=f"{verb} the app?")
        dialog.format_secondary_text("A search is running, and what it has not saved yet will be lost.")
        dialog.add_buttons("Cancel", Gtk.ResponseType.CANCEL, verb, Gtk.ResponseType.OK)
        dialog.set_default_response(Gtk.ResponseType.CANCEL)
        answer = dialog.run()
        dialog.destroy()
        return answer == Gtk.ResponseType.OK

    # ---- watching ----

    def poll(self):
        if self.on and not self.polling:
            self.polling = True
            ask_models = self.bridge_decided and not self.updating and time.monotonic() >= self.models_next
            threading.Thread(target=self.look, args=(ask_models,), daemon=True).start()
        return True

    def look(self, ask_models):
        up = [answers(part.port) for part in self.parts]
        runs = get("/api/searches") if up[0] else None
        settings = get("/api/settings") if up[0] and not self.bridge_decided else None
        claude = get("/api/claude-code") if up[0] and up[2] else None
        offered = get("/api/claude-code/models") if up[0] and ask_models else None
        GLib.idle_add(self.seen, up, runs, settings, claude, ask_models, offered)

    def seen(self, up, runs, settings, claude, ask_models, offered):
        self.polling = False
        if not self.on:
            return
        if ask_models:
            self.models_next = time.monotonic() + 15
        if offered:
            self.show_models(json.loads(offered))
        for part, is_up in zip(self.parts, up):
            if part.state == "starting" and is_up:
                part.state = "running"
            elif part.state == "elsewhere" and not is_up:
                part.state = "failed"
                self.write(f"{part.name}: the copy outside this window was closed. Press Restart to run it here.", True)
        # The bridge answers without Claude Code, but nothing behind it would.
        if claude:
            self.claude_missing = bool(re.search(r'"found":\s*false', claude))
        self.searching = bool(runs and re.search(r'"state":\s*"running"', runs))
        if settings and not self.bridge_decided:
            # Asked again until a saved model needs it: on a new install the model is added while the app runs.
            self.bridge_decided = bool(BRIDGE.search(settings))
            if self.bridge_decided:
                self.launch(self.bridge)
            else:
                self.bridge.state = "unneeded"
        self.draw()

    # ---- which Claude models do the work ----

    def show_models(self, data):
        """The list comes from Claude Code itself, so new models show up here without a new version of the app."""
        boxes = {"everyday": self.everyday, "writing": self.writing}
        if data == self.models_shown or not data.get("models") \
                or any(box.get_property("popup-shown") for box in boxes.values()):
            return
        self.models_shown = data
        self.filling = True
        for job, box in boxes.items():
            used = data.get(job)
            box.remove_all()
            for model in data["models"]:
                box.append(model["id"], model["name"] + (" (newest)" if model["newest"] else ""))
            if not (used and used["claude"] and box.set_active_id(used["claude"])):
                # Another company's model, one Claude Code no longer lists, or none yet.
                box.prepend("", used["label"] if used else "Not chosen")
                box.set_active(0)
        self.filling = False
        self.draw()

    def choose(self, box, job, title):
        model = box.get_active_id()
        if self.filling or not model:
            return
        name = box.get_active_text()

        def done(answer, error):
            self.write(f"{title} was not changed. {error}" if error else f"{title}: {name}.", bool(error))
            self.models_shown = None  # Shows what is really saved, also after an error.
            self.models_next = 0
            if answer:
                self.show_models(answer)

        self.in_background(done, "PUT", "/api/claude-code/models", {job: model}, 30)

    def update_claude(self, _button):
        def done(answer, error):
            self.updating = False
            self.models_next = 0
            self.write(f"Claude Code was not updated. {error}" if error else f"Claude Code: {answer['message']}",
                       bool(error))
            self.draw()

        self.updating = True
        self.draw()
        self.write("Updating Claude Code. This can take a few minutes.")
        self.in_background(done, "POST", "/api/claude-code/update", {}, 330)

    @staticmethod
    def in_background(done, *request):
        """Asks the app for something, then calls `done(answer, error)` in the window."""
        threading.Thread(target=lambda: GLib.idle_add(done, *ask(*request)), daemon=True).start()

    # ---- the window ----

    def build(self):
        dark = self.prefers_dark()
        self.colors = DARK if dark else LIGHT
        Gtk.Settings.get_default().set_property("gtk-application-prefer-dark-theme", dark)
        style = Gtk.CssProvider()
        style.load_from_data(CSS.format(**self.colors).encode())
        Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), style, Gtk.STYLE_PROVIDER_PRIORITY_USER)

        self.window = Gtk.ApplicationWindow(application=self, title="Job matches")
        self.window.set_default_size(760, 540)
        self.window.set_position(Gtk.WindowPosition.CENTER)
        self.window.set_icon_from_file(os.path.join(ROOT, "launcher", "icon.svg"))
        self.window.connect("delete-event", self.closing)
        self.window.connect("window-state-event", self.minimized)

        page = self.styled(Gtk.Box(orientation=Gtk.Orientation.VERTICAL), "page")
        inner = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=16, margin=28)
        page.pack_start(inner, True, True, 0)

        head = Gtk.Box(spacing=8)
        titles = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=2)
        titles.pack_start(self.styled(Gtk.Label(label="Job matches", xalign=0), "title"), False, False, 0)
        self.status = self.styled(Gtk.Label(label="Starting…", xalign=0, wrap=True), "quiet")
        titles.pack_start(self.status, False, False, 0)
        head.pack_start(titles, True, True, 0)
        self.toggle = Gtk.Button(label="Stop", valign=Gtk.Align.CENTER)
        self.toggle.connect("clicked", self.toggled)
        self.open_button = self.styled(Gtk.Button(label="Open the app", valign=Gtk.Align.CENTER), "main")
        self.open_button.connect("clicked", lambda _b: self.open_page())
        self.restart_button = Gtk.Button(label="Restart", valign=Gtk.Align.CENTER)
        self.restart_button.connect("clicked", self.restarted)
        head.pack_start(self.restart_button, False, False, 0)
        head.pack_start(self.toggle, False, False, 0)
        head.pack_start(self.open_button, False, False, 0)
        inner.pack_start(head, False, False, 0)

        row = Gtk.Box(spacing=24)
        for part in self.parts:
            item = Gtk.Box(spacing=7)
            part.dot = Gtk.Label()
            part.label = self.styled(Gtk.Label(), "quiet")
            for label in (part.dot, self.styled(Gtk.Label(label=part.name), "name"), part.label):
                item.pack_start(label, False, False, 0)
            row.pack_start(item, False, False, 0)
        self.copy_button = self.styled(Gtk.Button(label="Copy log"), "link")
        self.copy_button.connect("clicked", self.copied)
        quit_button = self.styled(Gtk.Button(label="Quit"), "link")
        quit_button.connect("clicked", self.leave)
        row.pack_end(quit_button, False, False, 0)
        row.pack_end(self.copy_button, False, False, 0)
        clear_button = self.styled(Gtk.Button(label="Clear log"), "link")
        # Empties the window only: launcher.log keeps every line.
        clear_button.connect("clicked", lambda *_args: self.buffer.set_text(""))
        row.pack_end(clear_button, False, False, 0)
        inner.pack_start(row, False, False, 0)

        self.models = Gtk.Box(spacing=8, no_show_all=True)
        self.everyday, self.writing = Gtk.ComboBoxText(), Gtk.ComboBoxText()
        for box, job, title in ((self.everyday, "everyday", "Everyday model"),
                                (self.writing, "writing", "Writing model")):
            box.connect("changed", self.choose, job, title)
            box.get_accessible().set_name(title)
            self.models.pack_start(Gtk.Label(label=title), False, False, 0)
            self.models.pack_start(box, False, False, 0)
        self.update_button = self.styled(Gtk.Button(label="Update Claude Code"), "link")
        self.update_button.set_tooltip_text("Newer models can need a newer Claude Code. This installs it.")
        self.update_button.connect("clicked", self.update_claude)
        self.models.pack_start(self.update_button, False, False, 0)
        for child in self.models.get_children():
            child.show_all()
        inner.pack_start(self.models, False, False, 0)

        self.view = Gtk.TextView(editable=False, cursor_visible=False, wrap_mode=Gtk.WrapMode.WORD_CHAR,
                                 pixels_below_lines=5, left_margin=4, indent=-76)
        self.view.set_tabs(self.tabs(76))
        self.buffer = self.view.get_buffer()
        for name, color in (("time", "slate"), ("text", "ink"), ("problem", "danger")):
            self.buffer.create_tag(name, foreground=self.colors[color])
        scroll = Gtk.ScrolledWindow(vexpand=True)
        scroll.add(self.view)
        self.scroll = scroll.get_vadjustment()
        self.follow = True
        self.scroll.connect("value-changed", self.scrolled)
        self.view.connect("size-allocate", lambda *_a: self.follow and self.to_end())
        box = self.styled(Gtk.Box(), "log")
        box.pack_start(scroll, True, True, 0)
        inner.pack_start(box, True, True, 0)
        self.window.add(page)

    @staticmethod
    def prefers_dark():
        """Mint's dark setting, or a theme with a dark name."""
        source = Gio.SettingsSchemaSource.get_default()
        for schema in ("org.x.apps.portal", "org.gnome.desktop.interface"):
            found = source.lookup(schema, True) if source else None
            if found and found.has_key("color-scheme"):
                value = Gio.Settings.new(schema).get_string("color-scheme")
                if value in ("prefer-dark", "prefer-light"):
                    return value == "prefer-dark"
        return "dark" in (Gtk.Settings.get_default().get_property("gtk-theme-name") or "").lower()

    @staticmethod
    def styled(widget, name):
        widget.get_style_context().add_class(name)
        return widget

    @staticmethod
    def tabs(width):
        tabs = Pango.TabArray.new(1, True)
        tabs.set_tab(0, Pango.TabAlign.LEFT, width)
        return tabs

    def closing(self, *_args):
        # While the app is on, closing only hides the window; Quit really ends it.
        if self.on and self.tray_ready():
            self.hide_to_tray()
            return True
        if self.on and not self.may_stop("Close"):
            return True
        self.stop()
        return False

    def toggled(self, _button):
        if not self.on:
            self.start()
        elif self.may_stop("Stop"):
            self.stop()

    def restarted(self, *_args):
        # stop() waits until the parts have ended, so their ports are free again.
        if self.may_stop("Restart"):
            self.stop()
            self.start()

    def copied(self, _button):
        start, end = self.buffer.get_bounds()
        Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD).set_text(self.buffer.get_text(start, end, False), -1)
        self.copy_button.set_label("Copied")
        GLib.timeout_add_seconds(2, lambda: self.copy_button.set_label("Copy log"))

    def open_page(self):
        try:
            Gtk.show_uri_on_window(self.window, APP_URL, Gdk.CURRENT_TIME)
        except GLib.Error:
            self.write(f"No browser opened. Go to {APP_URL} yourself.", True)

    def draw(self):
        missing = self.claude_missing and self.bridge.state in ("running", "elsewhere")
        for part in self.parts:
            lost = missing and part is self.bridge
            color = self.colors["danger" if lost else DOTS.get(part.state, "rule")]
            part.dot.set_markup(f'<span foreground="{color}">●</span>')
            part.label.set_text("Claude Code not found" if lost else WORDS[part.state])
        main = [self.api.state, self.pages.state]
        ready = all(state in ("running", "elsewhere") for state in main)
        self.open_button.set_sensitive(ready)
        self.toggle.set_label("Stop" if self.on else "Start")
        self.restart_button.set_sensitive(self.on)
        self.models.set_visible(bool(self.on and self.bridge_decided and not self.claude_missing and self.models_shown))
        api_up = self.api.state in ("running", "elsewhere")
        self.everyday.set_sensitive(api_up and not self.updating)
        self.writing.set_sensitive(api_up and not self.updating)
        self.update_button.set_sensitive(api_up and not self.updating and not self.searching)
        self.update_button.set_label("Updating…" if self.updating else "Update Claude Code")
        tray = self.tray_ready()
        self.status.set_text(
            "The app is off." if not self.on
            else "Something did not start. The log says why." if "failed" in main
            else "Starting…" if not ready
            else "Searching for jobs. Stop or Quit would end the search." if self.searching and tray
            else "Searching for jobs. Keep this window open." if self.searching
            else "Running, but the AI models are not answering." if self.bridge.state == "failed"
            else "Running, but Claude Code was not found. Open the app, then Settings > Add a model, to say where it is."
            if missing
            else "Running. Closing this window leaves the app on, as an icon beside the clock. Quit stops it." if tray
            else "Running. Keep this window open, minimized if you like.")
        if self.tray:
            self.tray.set_tooltip_text(
                "Job matches: " + ("off" if not self.on else "something did not start" if "failed" in main
                                   else "starting" if not ready else "searching for jobs" if self.searching
                                   else "running"))

    def scrolled(self, bar):
        # Follows new lines, unless the person scrolled up to read.
        self.follow = bar.get_value() + bar.get_page_size() >= bar.get_upper() - 24

    def to_end(self):
        self.scroll.set_value(self.scroll.get_upper() - self.scroll.get_page_size())

    def write(self, text, problem=False):
        now = time.strftime("%H:%M:%S")
        if self.file:
            self.file.write(f"{now}{' ! ' if problem else '   '}{text}\n")
        new_line = "\n" if self.buffer.get_char_count() else ""
        self.buffer.insert_with_tags_by_name(self.buffer.get_end_iter(), f"{new_line}{now}\t", "time")
        self.buffer.insert_with_tags_by_name(self.buffer.get_end_iter(), text, "problem" if problem else "text")
        if self.buffer.get_line_count() > MAX_LINES:
            self.buffer.delete(self.buffer.get_start_iter(), self.buffer.get_iter_at_line(1))


if __name__ == "__main__":
    GLib.set_prgname("job-matches")
    Launcher().run()
