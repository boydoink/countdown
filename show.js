const $ = (s) => document.querySelector(s),
  stage = $("#stage"),
  center = $("#center"),
  prints = $("#prints"),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
let audio,
  noise,
  playing = false,
  preview = false,
  trial = false,
  target,
  last,
  frame,
  barTimer,
  lock,
  queue = [],
  seen = new Set(),
  nextPrint = 0,
  slot = 0,
  particles = [],
  burst = 0,
  stars = Array.from({ length: 160 }, () => [
    Math.random(),
    Math.random() * 0.8,
  ]),
  track = new Audio(),
  current = "",
  mid = false,
  paused = false,
  historyTracks = [];
function unlock() {
  audio ??= new AudioContext();
  audio.resume();
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    let d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
}
function fx(name) {
  if (!audio || !cfg[name] || preview || guest) return;
  let s = audio.createBufferSource(),
    f = audio.createBiquadFilter(),
    g = audio.createGain(),
    t = audio.currentTime;
  let [duration, hz] = {
    fire: [0.95, 280],
    tick: [0.055, 2600],
    paper: [0.18, 1300],
    shutter: [0.1, 3500],
    print: [0.65, 700],
  }[name];
  s.buffer = noise;
  f.frequency.value = hz;
  g.gain.setValueAtTime(cfg.effects / 100, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  s.connect(f).connect(g).connect(audio.destination);
  s.start();
  s.stop(t + duration);
}
function song(force = false) {
  if (guest || preview || !playing || paused) return;
  let list = items.filter((x) => x.kind === "song" && x.url);
  if (force && cfg.midnight) list = list.filter((x) => x.id === cfg.midnight);
  else if (list.length > 1) list = list.filter((x) => x.id !== cfg.midnight);
  if (!list.length) {
    if (force) song();
    return;
  }
  let index = list.findIndex((x) => x.id === current),
    a = cfg.shuffle ? list.filter((x) => x.id !== current) : [];
  if (!force && !cfg.repeat && !cfg.shuffle && index === list.length - 1) {
    paused = true;
    return;
  }
  if (cfg.shuffle && !cfg.repeat && !force) {
    a = list.filter((x) => !historyTracks.includes(x.id));
    if (!a.length) {
      paused = true;
      return;
    }
  }
  let x = a.length
    ? a[Math.floor(Math.random() * a.length)]
    : list[(index + 1) % list.length];
  current = x.id;
  historyTracks.push(current);
  track.src = x.url;
  track.play().catch(() => notify("Tap the screen to resume music"));
}
track.onended = () => {
  if (
    current === cfg.midnight &&
    items.filter((x) => x.kind === "song").length === 1 &&
    !cfg.repeat
  ) {
    paused = true;
    return;
  }
  song();
};
function action(cmd) {
  if (cmd === "next") {
    paused = false;
    song();
  }
  if (cmd === "pause") {
    paused = !paused;
    if (paused) track.pause();
    else if (current) track.play().catch(() => {});
    else song();
  }
}
function pick() {
  let all = items.filter((a) => a.url && a.kind === "photo");
  if (cfg.order === "Year in review" && !trial && target > Date.now()) {
    let months = [...new Set(all.map((x) => x.date?.slice(5) || "13"))].sort();
    let part = Math.max(
      0,
      1 - (target - Date.now()) / Math.max(1, target - cfg.start),
    );
    let m = months[Math.floor(part * months.length)];
    all = all.filter((x) => (x.date?.slice(5) || "13") === m);
  }
  if (!all.length) return;
  let pool = all.filter((x) => !seen.has(x.id));
  if (!pool.length) {
    seen.clear();
    pool = all;
  }
  if (cfg.order === "Shuffle") pool.sort(() => Math.random() - 0.5);
  if (["Chronological", "Year in review"].includes(cfg.order))
    pool.sort((a, b) => (a.date || "z").localeCompare(b.date || "z"));
  let x = queue.shift() || pool[0];
  seen.add(x.id);
  return x;
}
function place(initial = false) {
  let notes = items.filter((a) => a.note);
  let note =
    !initial && notes.length && slot % 5 === 4
      ? notes[slot % notes.length]
      : null;
  let x = note ? null : pick();
  if (!x && !note) return;
  let tall = stage.clientWidth < stage.clientHeight;
  let points = tall
    ? [
        [17, 15],
        [83, 78],
        [50, 17],
        [18, 81],
        [83, 15],
        [50, 80],
      ]
    : [
        [13, 24],
        [86, 69],
        [15, 75],
        [87, 23],
        [16, 50],
        [84, 47],
      ];
  let i = slot++ % points.length,
    [l, t] = points[i];
  let fig = document.createElement("figure");
  fig.id = "p" + i;
  $("#p" + i)?.remove();
  fig.style.cssText =
    "left:" +
    l +
    "%;top:" +
    t +
    "%;--r:" +
    (i % 2 ? 1 : -1) * (3 + Math.random() * 8) +
    "deg";
  let date = x?.date
    ? new Date(x.date + "-15").toLocaleString("en", {
        month: "short",
        year: "numeric",
      })
    : "";
  fig.innerHTML = note
    ? "<figcaption>" +
      esc(note.note) +
      "<br>" +
      esc(note.name) +
      "</figcaption>"
    : '<img alt="" src="' +
      esc(x.url) +
      '"><figcaption>' +
      esc([x.caption, date, cfg.names && x.name].filter(Boolean).join(" · ")) +
      "</figcaption>";
  prints.append(fig);
  if (!initial) fx("paper");
}
function fire(t) {
  const w = canvas.width,
    h = canvas.height;
  let x = w * (Math.random() * 0.18 + (burst % 2 ? 0.7 : 0.12)),
    y = h * (0.12 + Math.random() * 0.34),
    color = ["#ffd998", "#fea0c6", "#a7f5df", "#d7b2ff"][burst % 4];
  for (let i = 0; i < 68; i++) {
    let a = (i * Math.PI) / 34,
      r = h * (0.1 + Math.random() * 0.09),
      u = Math.cos(a),
      v = Math.sin(a);
    if (burst % 4 === 1) {
      u = Math.sin(a) ** 3;
      v =
        -(
          13 * Math.cos(a) -
          5 * Math.cos(2 * a) -
          2 * Math.cos(3 * a) -
          Math.cos(4 * a)
        ) / 16;
      r = 0.17 * h;
    }
    if (burst % 4 === 2) r *= 0.7 + 0.3 * Math.cos(5 * a);
    particles.push({
      x,
      y,
      u: u * r,
      v: v * r,
      t,
      color,
      fall: burst % 4 === 3 ? 0.38 : 0.1,
    });
  }
  burst++;
  fx("fire");
}
let nextBurst = 0;
function sky(t) {
  let w = canvas.width,
    h = canvas.height,
    g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#141430");
  g.addColorStop(0.72, "#56407c");
  g.addColorStop(1, "#ed928b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let [x, y] of stars) {
    ctx.globalAlpha = 0.55 + 0.4 * Math.sin(t / 600 + x * 100);
    ctx.fillStyle = "white";
    ctx.fillRect(x * w, y * h, 2, 2);
  }
  ctx.globalAlpha = 1;
  if (t >= 0 && t < cfg.duration * 1000 && t >= nextBurst) {
    fire(t);
    nextBurst = t + (cfg.duration * 1000 - t < 5000 ? 210 : 950);
  }
  particles = particles.filter((p) => t - p.t < 1700);
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(2, h / 310);
  for (let p of particles) {
    let a = (t - p.t) / 1700;
    ctx.globalAlpha = 1 - a;
    ctx.strokeStyle = p.color;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      let b = Math.max(0, a - i * 0.015),
        s = 1 - (1 - b) ** 3;
      ctx.lineTo(
        p.x + p.u * s + Math.sin(i * 1.5) * 0.65,
        p.y + p.v * s + b * b * h * p.fall,
      );
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Soft cloud banks and a distant ridge
  for (let j = 0; j < 2; j++) {
    ctx.fillStyle = j ? "#c791bc44" : "#e9afc826";
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.ellipse(
        (j ? w * 0.88 : w * 0.1) + dither(i) * w * 0.12,
        h * (0.68 + 0.025 * Math.cos(i)),
        w * 0.057,
        h * 0.032,
        0,
        0,
        7,
      );
      ctx.fill();
    }
  }
  function dither(i) {
    return (i - 4) / 3;
  }
  ctx.fillStyle = "#403261";
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let i = 0; i <= w; i += 3)
    ctx.lineTo(
      i,
      h *
        (0.85 + 0.03 * Math.sin((i / w) * 16) + 0.009 * Math.sin((i / w) * 44)),
    );
  ctx.lineTo(w, h);
  ctx.fill();
  let d = Math.min(w / 14, h / 7);
  for (let i = 0; i <= w / d; i++) {
    let x = i * d,
      y = h * (0.89 + 0.037 * Math.sin(i * 47));
    ctx.fillStyle = ["#25203e", "#322750", "#211e38"][i % 3];
    ctx.fillRect(x, y, d + 1, h - y);
    if (i % 3 === 1) ctx.fillRect(x + d * 0.7, y - d * 0.33, d * 0.1, d * 0.4);
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x + d * 0.47, y - d * 0.39);
    ctx.lineTo(x + d + 2, y);
    ctx.fill();
    ctx.fillStyle = "#ffd99b";
    if (i % 2) {
      ctx.beginPath();
      ctx.arc(x + d * 0.47, y - d * 0.12, d * 0.044, 0, 7);
      ctx.fill();
    }
    for (let k = 0; k < 3; k++)
      if ((i + k) % 3) {
        let a = x + d * (0.14 + 0.28 * k);
        ctx.fillRect(a, y + d * 0.13, d * 0.13, d * 0.18);
        ctx.fillStyle = "#62374e";
        ctx.fillRect(a + d * 0.06, y + d * 0.13, d * 0.012, d * 0.18);
        ctx.fillStyle = "#ffd99b";
      }
  }
}
function tick() {
  if (!playing) return;
  let now = Date.now(),
    t = now - target,
    n = Math.max(0, Math.ceil(-t / 1000));
  if (!preview && !guest)
    track.volume =
      (cfg.volume / 100) * (n && cfg.midnight ? Math.min(1, n / 20) : 1);
  if (n !== last) {
    if (n > 10 || (preview && n > 0)) {
      let parts = [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60];
      center.style.setProperty("--scale", Math.min(1, 4.5/(String(parts[0]).length+2.5)))
      if (!center.querySelector(".time"))
        center.innerHTML =
          esc(cfg.title) +
          '<div class="time"><div></div><b>:</b><div></div><b>:</b><div></div></div>';
      center.querySelectorAll(".time div").forEach((d, i) => {
        if (d.dataset.v != parts[i]) {
          d.dataset.v = parts[i];
          d.innerHTML =
            "<span>" +
            String(parts[i]).padStart(2, "0") +
            "</span><i>" +
            ["HOURS", "MINS", "SECS"][i] +
            "</i>";
        }
      });
    } else if (n) {
      center.innerHTML = "<strong>" + n + "</strong>";
      fx("tick");
      if (guest && vibrate) navigator.vibrate?.(60);
      prints.classList.toggle("fly", n <= 5);
    } else {
      prints.innerHTML = "";
      prints.className = "";
      center.className = "final";
      center.innerHTML =
        '<div class="wish">' +
        esc(cfg.greeting) +
        '</div><div class="family">' +
        esc(cfg.family) +
        "</div><em>" +
        esc(cfg.year) +
        "</em>";
      if (cfg.midnight && !preview && !guest && t < 5000) {
        paused = false;
        song(true);
      }
      nextPrint = target + cfg.duration * 1000;
    }
    last = n;
  }
  if (t >= -3000) {
    canvas.style.translate = "0 " + Math.min(0, t / 30) + "%";
    canvas.style.opacity = Math.min(1, (t + 3000) / 3000);
    sky(t);
    if(t<0){
      const inset=Math.max(0,-t/3000)*canvas.height*.16
      ctx.strokeStyle="#ffead8";ctx.lineWidth=inset*.22+1
      ctx.strokeRect(inset,inset,canvas.width-2*inset,canvas.height-2*inset)
    }
  }
  if ((n > 5 || t >= cfg.duration * 1000) && now >= nextPrint) {
    place();
    nextPrint =
      now +
      (trial
        ? 3800
        : Math.max(
            4200,
            Math.min(
              18000,
              -t /
                Math.max(
                  1,
                  items.filter((a) => a.kind === "photo").length - seen.size,
                ),
            ),
          ));
  }
  frame = requestAnimationFrame(tick);
}
function size() {
  canvas.width = stage.clientWidth;
  canvas.height = stage.clientHeight;
}
window.addEventListener("resize", size);
function controls() {
  if (preview || guest) return;
  let bar = $("#bar");
  bar.hidden = false;
  clearTimeout(barTimer);
  barTimer = setTimeout(() => (bar.hidden = true), 4000);
  if (track.paused && !paused && current) track.play().catch(() => {});
}
function launch(mode) {
  stopShow();
  preview = mode === "preview";
  trial = mode === "trial";
  playing = true;
  target = trial ? Date.now() + 30000 : cfg.end;
  last = -1;
  slot = burst = nextBurst = 0;
  seen.clear();
  particles = [];
  queue = [];
  nextPrint = Date.now() + 5000;
  stage.hidden = false;
  stage.className = preview ? "preview" : "";
  main.hidden = !preview;
  size();
  canvas.style.opacity = 0;
  center.className = "";
  center.innerHTML = "";
  prints.innerHTML = "";
  $("#qr").innerHTML = room && !guest ? qr(link(false)) : "";
  $("#bar").hidden = true;
  stage.onclick = controls;
  $("#bar").innerHTML =
    '<button onclick="action(\'pause\')">Play / pause</button><button onclick="action(\'next\')">Next</button><button onclick="exitShow()">Exit</button>';
  for (
    let i = 0;
    i < Math.min(6, items.filter((x) => x.kind === "photo" && x.url).length);
    i++
  )
    place(true);
  if (!preview && !guest) {
    unlock();
    paused = false;
    historyTracks = [];
    song();
    navigator.wakeLock
      ?.request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    stage.requestFullscreen?.().catch(() => {});
  }
  tick();
}
function stopShow() {
  playing = false;
  cancelAnimationFrame(frame);
  stage.hidden = true;
  main.hidden = false;
  track.pause();
  current = "";
  lock?.release();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
function exitShow() {
  stopShow();
  wizard(5);
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && playing && !preview && !guest) exitShow();
});
