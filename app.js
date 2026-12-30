const main = $("main"),
  base = location.href.split("#")[0],
  uid = () => crypto.randomUUID(),
  params = new URLSearchParams(location.hash.slice(1));
let room = params.get("r"),
  key = params.get("k"),
  guest = !!room && !key,
  vibrate = false,
  items = [],
  step = 0,
  screen = "",
  online = true,
  busy = false,
  lastCmd = "",
  toastTimer;
let device = localStorage.device || (localStorage.device = uid());
let zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  year = new Date().getFullYear() + 1;
let cfg = {
  title: "New Year’s Eve",
  family: "",
  greeting: "Happy New Year!",
  year,
  zone,
  date: year + "-01-01T00:00",
  end: +new Date(year, 0, 1),
  start: Date.now(),
  duration: 60,
  order: "Shuffle",
  volume: 65,
  effects: 35,
  repeat: true,
  shuffle: false,
  fire: true,
  print: true,
  paper: true,
  shutter: true,
  tick: true,
  days: 7,
  album: true,
  names: true,
  photos: 20,
  songs: 3,
};
function notify(s) {
  $("#toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").textContent = ""), 4000);
}
window.addEventListener("unhandledrejection", (e) =>
  notify(e.reason.message || "Please try again"),
);
function link(host) {
  return base + "#r=" + room + (host ? "&k=" + key : "");
}
function qr(v) {
  let q = qrcode(0, "M");
  q.addData(v);
  q.make();
  return q.createImgTag(5, 20);
}
function btn(t, fn, c = "") {
  return (
    '<button class="' + c + '" onclick="' + fn + '">' + esc(t) + "</button>"
  );
}
function view(name, html) {
  screen = name;
  main.className = name;
  main.innerHTML = html;
  window.scrollTo(0, 0);
}
function home() {
  view(
    "home",
    '<div class="hero"><svg viewBox="0 0 180 130" aria-hidden="true"><path d="M28 32H44L53 13H116L129 32H152Q170 32 170 50V105Q170 121 152 121H28Q10 121 10 105V50Q10 32 28 32" fill="#ff709f" stroke="#fff4e7" stroke-width="8"/><path fill="#ffb6cc" d="M14 70H166V103Q166 117 152 117H28Q14 117 14 103Z"/><circle cx="90" cy="75" r="37" fill="#392744" stroke="#fff3dd" stroke-width="8"/><circle cx="81" cy="67" r="11" fill="#a795e8"/><circle cx="142" cy="50" r="8" fill="#ffe19d"/></svg>Countdown</div><nav>' +
      btn("Create a Celebration", "wizard(0)", "hot") +
      '<div class="row">' +
      btn("Join a Celebration", "join(false)", "mint") +
      btn("View Memories", "join(true)", "blue") +
      "</div>" +
      btn("▷  Try the 30-second demo", "demo()", "flat") +
      (localStorage.host && endpoint
        ? btn("Resume celebration", "go(localStorage.host)", "flat")
        : "") +
      "</nav>",
  );
}
function go(url) {
  let u = new URL(url);
  if (
    u.origin !== location.origin ||
    u.pathname !== location.pathname ||
    !u.hash.includes("r=")
  )
    return notify("Paste a celebration link");
  location.hash = u.hash;
  location.reload();
}
function join(album) {
  let v = prompt("Paste the invitation link");
  if (v) go(v.trim() + (album ? "&album=1" : ""));
}
function demo() {
  items =
    "1529156069898-49953e39b3ac 1476514525535-07fb3b4ae5f1 1513151233558-d860c5398176 1500530855697-b586d89ba3ee 1517849845537-4d257902454a 1502680390469-be75c86b636f"
      .split(" ")
      .map((id, i) => ({
        id,
        kind: "photo",
        date: year - 1 + "-0" + (i + 1),
        sample: true,
        url: "assets/" + id + ".jpg",
      }));
  cfg.family = "The Garcia Family";
  launch("trial");
}
function field(k, label, type = "text", opts = []) {
  let attr = ' data-key="' + k + '"',
    v = cfg[k];
  return (
    "<label>" +
    label +
    (opts.length
      ? "<select" +
        attr +
        ">" +
        opts
          .map(
            (o) =>
              "<option " +
              (o == v ? "selected" : "") +
              ">" +
              esc(o) +
              "</option>",
          )
          .join("") +
        "</select>"
      : type === "checkbox"
        ? '<input type="checkbox" ' + attr + (v ? " checked" : "") + ">"
        : '<input maxlength="60" type="' +
          type +
          '"' +
          attr +
          ' value="' +
          esc(v) +
          '" ' +
          (type === "number" ? 'min="1" max="999"' : "") +
          ">") +
    "</label>"
  );
}
function read() {
  document.querySelectorAll("[data-key]").forEach((d) => {
    let k = d.dataset.key;
    cfg[k] =
      d.type === "checkbox"
        ? d.checked
        : ["range", "number"].includes(d.type) || k === "days"
          ? +d.value
          : d.value;
  });
}
function localTime(date, z) {
  let n = Date.parse(date + "Z"),
    v = n;
  let f = new Intl.DateTimeFormat("sv-SE", {
    timeZone: z,
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  });
  for (let i = 0; i < 3; i++)
    v += n - Date.parse(f.format(v).replace(" ", "T") + "Z");
  if (f.format(v).replace(" ", "T") !== date)
    throw Error("Choose a valid local time");
  return v;
}
const steps = [
  "Your Celebration",
  "Your Memories",
  "Your Soundtrack",
  "Celebration Style",
  "Invite Guests",
  "Preview & Launch",
];
function uploader(photo = true) {
  return (
    '<input id="files" type="file" multiple accept="' +
    (photo ? "image/*" : "audio/*") +
    '" onchange="loadFiles(this.files)">' +
    (photo ? '<div id="drafts"></div>' : "") +
    '<p id="progress"></p>'
  );
}
function wizard(i) {
  stopShow();
  document.body.append(stage);
  step = i;
  let f = field,
    b = "";
  if (!i)
    b =
      f("title", "Countdown name") +
      f("family", "Family or group name") +
      f("greeting", "Celebration greeting") +
      f("year", "Year or closing line") +
      f("date", "Countdown ends", "datetime-local") +
      f(
        "zone",
        "Time zone",
        "",
        Array.from(new Set([cfg.zone, ...Intl.supportedValuesOf("timeZone")])),
      );
  if (i === 1)
    b =
      f("order", "Photo order", "", [
        "Shuffle",
        "Chronological",
        "Upload order",
        "Year in review",
      ]) +
      f("names", "Show contributors ", "checkbox") +
      uploader() +
      '<div id="list"></div>';
  if (i === 2)
    b =
      uploader(false) +
      '<div id="list"></div><label>Midnight song<select id="mid" data-key="midnight"></select></label>' +
      f("shuffle", "Shuffle ", "checkbox") +
      f("repeat", "Repeat playlist ", "checkbox") +
      f("volume", "Music volume", "range");
  if (i === 3)
    b =
      f("duration", "Fireworks duration in seconds", "number") +
      f("effects", "Effects volume", "range") +
      ["fire", "tick", "shutter", "print", "paper"]
        .map((k, i) =>
          f(
            k,
            [
              "Fireworks",
              "Final ticks",
              "Camera shutter",
              "Printing",
              "Paper landing",
            ][i] + " ",
            "checkbox",
          ),
        )
        .join("");
  if (i === 4)
    b =
      '<div class="row">' +
      f("photos", "Photos per guest", "number") +
      f("songs", "Songs per guest", "number") +
      "</div>" +
      f("days", "Delete after this many days", "", "1 2 7 30".split(" ")) +
      f("album", "Share photo album after countdown ", "checkbox") +
      (room
        ? invite()
        : endpoint
          ? btn("Create shared room", "createRoom()", "mint")
          : "<p>Local mode · Photos and music stay in this tab. Connect Supabase in config.js to enable QR invitations, albums and remote controls.</p>");
  if (i === 5)
    b =
      '<div id="preview"></div><p id="status"></p><div class="row">' +
      btn("Rehearse 30s", "launch('trial')", "mint") +
      btn("Launch show", "launch('live')", "hot") +
      "</div><p>Tap the show for controls. Rotate your phone for the TV.</p>" +
      (room ? btn("Remote & album", "remote()") : "") +
      btn("Edit settings", "wizard(0)", "flat");
  view(
    "setup",
    '<div class="row">' +
      btn("‹ Home", "location.href=base;location.reload()", "flat") +
      "<small>STEP " +
      (i + 1) +
      " OF 6</small></div><h1>" +
      steps[i] +
      '</h1><div class="panel">' +
      b +
      '</div><div class="row">' +
      (i ? btn("Back", "move(-1)") : "") +
      (i < 5 ? btn("Continue", "move(1)", "hot") : "") +
      "</div>",
  );
  refresh();
  if (i === 5) {
    $("#preview").append(stage);
    launch("preview");
  }
}
async function move(dir) {
  if (busy) return notify("Wait for uploads to finish");
  if (drafts.length && step === 1)
    return notify("Add or discard the previewed photos first");
  read();
  if (!step) {
    cfg.start = Date.now();
    cfg.end = localTime(cfg.date, cfg.zone);
    if (!cfg.title || !cfg.greeting) return notify("Add a title and greeting");
  }
  if (
    [cfg.duration, cfg.photos, cfg.songs].some(
      (n) => n < 1 || n > 999 || !Number.isInteger(n),
    )
  )
    return notify("Choose whole numbers from 1 to 999");
  if (room) await api("save", { cfg });
  wizard(step + dir);
}
function refresh() {
  let l = $("#list"),
    mid = $("#mid");
  if (l)
    l.innerHTML = items
      .filter(
        (x) => screen !== "setup" || x.kind === (step === 1 ? "photo" : "song"),
      )
      .map(
        (x) =>
          '<div class="item">' +
          (x.kind === "photo" && x.url
            ? '<img src="' + esc(x.url) + '">'
            : "") +
          "<span>" +
          esc(x.caption || x.note || x.kind) +
          " " +
          esc(x.name) +
          "</span>" +
          (x.kind === "photo" && screen === "album" && x.url
            ? '<a class="btn" href="' +
              esc(x.url) +
              '" download="' +
              x.id +
              '.jpg">Save</a>'
            : "") +
          (!guest && screen !== "album"
            ? btn("×", "removeItem('" + x.id + "')")
            : "") +
          "</div>",
      )
      .join("");
  if (mid) {
    let v = mid.value || cfg.midnight;
    mid.innerHTML =
      '<option value="">Keep playlist playing</option>' +
      items
        .filter((x) => x.kind === "song")
        .map(
          (x) =>
            '<option value="' +
            x.id +
            '" ' +
            (v === x.id ? "selected" : "") +
            ">" +
            esc(x.caption) +
            "</option>",
        )
        .join("");
  }
  if ($("#status"))
    $("#status").textContent =
      (room ? (online ? "Connected" : "Offline · retrying") : "Local mode") +
      " · " +
      items.length +
      " items · " +
      (items.reduce((s, x) => s + (x.bytes || 0), 0) / 1048576).toFixed(1) +
      " MB" +
      (room ? " / 100 MB" : "");
}
async function removeItem(id) {
  if (room) await api("remove", { id });
  items = items.filter((x) => x.id !== id);
  queue = queue.filter((x) => x.id !== id);
  if (current === id) {
    track.pause();
    current = "";
    song();
  }
  if (cfg.midnight === id) cfg.midnight = "";
  refresh();
}
function dataURL(file) {
  return new Promise((ok, no) => {
    let r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = no;
    r.readAsDataURL(file);
  });
}
let drafts = [];
async function loadFiles(files) {
  if (busy) return;
  busy = true;
  try {
    for (let file of Array.from(files)) {
      let x = {
        id: uid(),
        name: $("#who")?.value || "",
        kind: "song",
        caption: file.name.slice(0, 65),
        bytes: file.size,
      };
      if (file.type.startsWith("image/")) {
        let date = (
          await exifr.parse(file, ["DateTimeOriginal"]).catch(() => null)
        )?.DateTimeOriginal;
        let img = new Image();
        img.src = URL.createObjectURL(file);
        await img.decode().catch(() => {
          throw Error("Use a browser-readable JPEG or PNG");
        });
        URL.revokeObjectURL(img.src);
        let c = document.createElement("canvas"),
          r = Math.min(1, 1920 / Math.max(img.width, img.height));
        c.width = img.width * r;
        c.height = img.height * r;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        x.url = c.toDataURL("image/jpeg", 0.86);
        x.bytes = Math.ceil(x.url.length * 0.75);
        x.kind = "photo";
        x.caption = "";
        x.date =
          date instanceof Date
            ? date.getFullYear() +
              "-" +
              String(date.getMonth() + 1).padStart(2, "0")
            : "";
        drafts.push(x);
        continue;
      }
      if (!file.type.startsWith("audio/") || file.size > 10 * 1024 * 1024)
        throw Error("Choose audio up to 10 MB");
      x.url = await dataURL(file);
      await submit(x);
    }
  } finally {
    busy = false;
    showDrafts();
    refresh();
    if ($("#files")) $("#files").value = "";
  }
}
function showDrafts() {
  if (!$("#drafts")) return;
  $("#drafts").innerHTML =
    drafts
      .map(
        (x, i) =>
          '<div class="panel" style="background:#fffaf3;color:#281234"><img width="100%" style="max-height:240px;object-fit:contain" src="' +
          x.url +
          '"><input placeholder="Optional caption" maxlength="55" value="' +
          esc(x.caption) +
          '" oninput="drafts[' +
          i +
          '].caption=this.value"><input type="month" value="' +
          esc(x.date) +
          '" onchange="drafts[' +
          i +
          '].date=this.value">' +
          btn("Discard", "drafts.splice(" + i + ",1);showDrafts()") +
          "</div>",
      )
      .join("") +
    (drafts.length ? btn("Add photos", "addDrafts()", "mint") : "");
}
async function addDrafts() {
  if (busy) return;
  busy = true;
  try {
    while (drafts.length) {
      await submit(drafts[0]);
      drafts.shift();
    }
  } finally {
    busy = false;
    showDrafts();
    refresh();
  }
}
async function submit(x) {
  if ($("#who")) x.name = $("#who").value;
  if (room) await api("add", { ...x, device });
  if (!guest && !items.some((a) => a.id === x.id)) items.push(x);
  notify(room ? "Shared with the celebration" : "Added to the show");
}
function invite() {
  return (
    '<div class="code">' +
    qr(link(false)) +
    '</div><label>Guest link<input readonly onclick="this.select()" value="' +
    link(false) +
    '"></label><label>Private host link · save securely<input readonly onclick="this.select()" value="' +
    link(true) +
    '"></label>'
  );
}
async function api(op, data = {}) {
  let res = await fetch(endpoint + "/rest/v1/rpc/party", {
    method: "POST",
    headers: { apikey: publicKey, "Content-Type": "application/json" },
    body: JSON.stringify({ op, r: room, k: key || "", p: data }),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).message || "Connection failed",
    );
  return res.json();
}
async function createRoom() {
  read();
  let code = prompt("Room creation password");
  if (!code) return;
  room = uid();
  key = uid();
  cfg.start = Date.now();
  unlock();
  fx("shutter");
  try {
    await api("create", { code, cfg });
  } catch (e) {
    room = key = null;
    throw e;
  }
  localStorage.host = link(true);
  history.replaceState(null, "", link(true));
  items = items.filter((x) => !x.sample);
  busy = true;
  try {
    for (let x of items) await api("add", { ...x, device });
  } finally {
    busy = false;
    wizard(4);
    fx("print");
    poll();
  }
}
function guestView() {
  view(
    "guest",
    "<h1>" +
      esc(cfg.title) +
      '</h1><h2 id="remaining"></h2><label><input type="checkbox" onchange="vibrate=this.checked"> Vibrate for final seconds if supported</label><label>Your name (optional)<input maxlength="32" id="who"></label><div class="panel"><h2>Share a photo</h2><label>Take a photo<input type="file" accept="image/*" capture="environment" onchange="loadFiles(this.files)"></label>' +
      uploader() +
      "<h2>Share music</h2>" +
      uploader(false) +
      '<label>Leave a note<input maxlength="100" id="note"></label>' +
      btn("Send note", "sendNote()", "mint") +
      "</div><p>Uploads appear automatically. Shared photos may be downloaded by guests if the host opens the album.</p>",
  );
}
async function sendNote() {
  let note = $("#note");
  if (note.value.trim()) {
    await submit({ kind: "note", id: uid(), note: note.value.trim() });
    note.value = "";
  }
}
function remote() {
  stopShow();
  view(
    "remote",
    '<h1>Host controls</h1><p id="status"></p><div class="row">' +
      btn("Play / pause", "api('command',{cmd:'pause'})", "hot") +
      btn("Skip", "api('command',{cmd:'next'})", "mint") +
      "</div>" +
      field("volume", "Music volume", "range") +
      btn("Apply volume", "read();api('save',{cfg})") +
      btn("Settings", "wizard(0)", "flat") +
      '<div class="panel">' +
      invite() +
      "</div>" +
      btn("Open album", "album()") +
      btn("Show preview", "wizard(5)", "flat") +
      '<div id="list"></div>',
  );
  refresh();
}
function album() {
  stopShow();
  view(
    "album",
    "<h1>Memories</h1><p>Available until " +
      new Date(cfg.end + cfg.days * 86400000).toLocaleString() +
      "</p>" +
      (!guest
        ? btn("Download ZIP", "downloadAll()", "mint") +
          btn("Back", "remote()", "flat")
        : "") +
      '<div id="list"></div>',
  );
  refresh();
}
async function downloadAll() {
  let z = new JSZip(),
    photos = items.filter((x) => x.kind === "photo");
  for (let x of photos) {
    if (!x.url) return notify("Still downloading photos");
    z.file(x.id + ".jpg", x.url.split(",")[1], { base64: true });
  }
  z.file("captions.json", JSON.stringify(photos.map(({ url, ...x }) => x)));
  let a = document.createElement("a");
  a.download = "Memories.zip";
  a.href = URL.createObjectURL(await z.generateAsync({ type: "blob" }));
  a.click();
}
async function poll() {
  try {
    let d = await api("read");
    online = true;
    if (!d) {
      stopShow();
      view("expired", "<h1>Link unavailable or expired</h1>");
      items = [];
      return;
    }
    if (screen !== "setup" || step === 5) {
      cfg = d.cfg;
      if (playing && !trial && target !== cfg.end) {
        target = cfg.end;
        last = -1;
        canvas.style.opacity = 0;
        center.className = "";
        prints.className = "";
      }
    }
    if (!screen) {
      if (guest) guestView();
      else remote();
    }
    if (
      d.command &&
      lastCmd &&
      lastCmd !== d.command.id &&
      playing &&
      !preview &&
      !trial
    )
      action(d.command.cmd);
    lastCmd = d.command?.id || "initial";
    if (!busy) {
      let ids = new Set(d.items.map((x) => x.id));
      items = items.filter((x) => ids.has(x.id));
      queue = queue.filter((x) => ids.has(x.id));
      if (current && !ids.has(current)) {
        track.pause();
        current = "";
        song();
      }
      for (let x of d.items) {
        if (items.some((a) => a.id === x.id)) continue;
        if (x.kind !== "note") x.url = await api("media", { id: x.id });
        if (items.some((a) => a.id === x.id)) continue;
        items.push(x);
        if (x.kind === "photo" && playing && x.url) queue.push(x);
        if (playing && !preview && !guest && !current && x.kind === "song")
          song();
      }
    }
    refresh();
  } catch (e) {
    online = false;
    if (!screen) main.textContent = "Unable to connect. Retrying…";
    refresh();
  }
  setTimeout(poll, 4500);
}
setInterval(() => {
  if (!guest || !screen || screen === "expired") return;
  let n = Math.ceil((cfg.end - Date.now()) / 1000);
  if ($("#remaining"))
    $("#remaining").textContent = [
      Math.floor(n / 3600),
      Math.floor(n / 60) % 60,
      n % 60,
    ]
      .map((x) => String(Math.max(0, x)).padStart(2, "0"))
      .join(" : ");
  if (screen === "guest" && n <= 10 && n > -cfg.duration && !playing)
    launch("guest");
  if (n <= -cfg.duration || (n <= 0 && params.has("album"))) {
    if (cfg.album && screen !== "album") album();
    if (!cfg.album && screen === "album") guestView();
    if (!cfg.album && playing && $("#bar").hidden) {
      $("#bar").innerHTML = btn("Return to uploads", "stopShow();guestView()");
      $("#bar").hidden = false;
    }
  }
}, 250);
if (room && endpoint) poll();
else home();
window.addEventListener("hashchange", () => location.reload());
