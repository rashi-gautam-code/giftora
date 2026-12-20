// Does the user prefer less motion? (a setting on their phone/computer)
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Fairy lights ----------
function createLights() {
  const lights = document.getElementById("lights");
  const colors = ["#ff4d4d", "#f5c542", "#4dd77a", "#4db8ff", "#ff7ad9"];
  const count = Math.floor(window.innerWidth / 45);

  for (let i = 0; i < count; i++) {
    const bulb = document.createElement("span");
    bulb.className = "bulb";
    bulb.style.setProperty("--bulb-color", colors[i % colors.length]);
    bulb.style.animationDelay = (i % 3) * 0.45 + "s";
    lights.appendChild(bulb);
  }
}

// ---------- Falling snow ----------
function createSnow() {
  const snow = document.getElementById("snow");
  const count = window.innerWidth < 600 ? 25 : 50;

  for (let i = 0; i < count; i++) {
    const flake = document.createElement("span");
    flake.className = "snowflake";
    flake.textContent = "❄";

    flake.style.left = Math.random() * 100 + "vw";
    flake.style.fontSize = 8 + Math.random() * 14 + "px";
    flake.style.opacity = 0.4 + Math.random() * 0.6;
    flake.style.animationDuration = 7 + Math.random() * 8 + "s";
    flake.style.animationDelay = -Math.random() * 15 + "s";
    flake.style.setProperty("--drift", (Math.random() * 120 - 60) + "px");

    snow.appendChild(flake);
  }
}

// ---------- Screens (slideshow) ----------
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-go]").forEach((btn) => {
  btn.addEventListener("click", () => showScreen(btn.dataset.go));
});

// ---------- Talking to the backend ----------
async function api(method, url, body) {
  const options = { method, headers: { "Content-Type": "application/json" } };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(url, options);
  if (res.status === 204) return null;

  const data = await res.json();
  if (!res.ok) {
    const message = typeof data.detail === "string" ? data.detail : "Please check what you typed";
    throw new Error(message);
  }
  return data;
}

// ---------- Create a group ----------
const createForm = document.getElementById("create-form");
const createError = document.getElementById("create-error");

let createdInvite = null;
createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  createError.textContent = "";

  const form = new FormData(createForm);
  const button = createForm.querySelector("button[type=submit]");
  button.disabled = true;

  try {
    const group = await api("POST", "/api/groups", {
      name: form.get("name"),
      budget: Number(form.get("budget")),
    });

    const me = await api("POST", `/api/groups/${group.invite_code}/join`, {
      name: form.get("my_name"),
      address: form.get("address"),
    });

    localStorage.setItem("giftora-me", me.secret_code);
    localStorage.setItem("giftora-admin-" + group.invite_code, group.admin_code);
    localStorage.setItem("giftora-invite-" + group.id, group.invite_code);
    createdInvite = group.invite_code;

    document.getElementById("created-name").textContent = group.name;
    document.getElementById("invite-link").value = `${location.origin}/?join=${group.invite_code}`;
    document.getElementById("my-link").value = `${location.origin}/?me=${me.secret_code}`;
    document.getElementById("admin-code").textContent = group.admin_code;

    showScreen("screen-created");
  } catch (err) {
    createError.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

// ---------- Copy buttons ----------
document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const input = document.getElementById(btn.dataset.copy);
    await navigator.clipboard.writeText(input.value);
    btn.textContent = "Copied ✓";
    setTimeout(() => (btn.textContent = "Copy"), 1500);
  });
});

// ---------- Shared info about "me" ----------
let mySecret = null;
let myInfo = null;

function safeUrl(url) {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

// ---------- Join a group (invite link) ----------
let joinCode = null;
const joinForm = document.getElementById("join-form");
const joinError = document.getElementById("join-error");

async function openJoin(inviteCode) {
  const group = await api("GET", `/api/groups/${inviteCode}`);
  joinCode = inviteCode;

  document.getElementById("join-group-name").textContent = group.name;
  document.getElementById("join-budget").textContent = group.budget;
  document.getElementById("join-members").textContent = group.members.length
    ? group.members.map((m) => m.name).join(", ")
    : "No one yet, be the first!";

  if (group.is_drawn) {
    joinError.textContent = "Names are already drawn, so this group is closed 🔒";
    joinForm.querySelector("button").disabled = true;
  }
  showScreen("screen-join");
}

joinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  joinError.textContent = "";

  const form = new FormData(joinForm);
  const button = joinForm.querySelector("button[type=submit]");
  button.disabled = true;

  try {
    const member = await api("POST", `/api/groups/${joinCode}/join`, {
      name: form.get("name"),
      address: form.get("address"),
    });
    localStorage.setItem("giftora-me", member.secret_code);
    await openHome(member.secret_code);
  } catch (err) {
    joinError.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

// ---------- My page ----------
async function openHome(secret) {
  myInfo = await api("GET", `/api/members/${secret}`);
  mySecret = secret;
  history.replaceState(null, "", `/?me=${secret}`);

  document.getElementById("home-name").textContent = myInfo.name;
  document.getElementById("home-group").textContent = myInfo.group.name;
  document.getElementById("home-budget").textContent = myInfo.group.budget;
  document.getElementById("home-link").value = `${location.origin}/?me=${secret}`;
  wishForm.elements.price.max = myInfo.group.budget;

  const myInvite = localStorage.getItem("giftora-invite-" + myInfo.group.id);
  const adminBtn = document.getElementById("home-admin-btn");
  adminBtn.hidden = !myInvite;
  adminBtn.onclick = () => openAdmin(myInvite).catch((err) => alert(err.message));
  await loadWishes();
  renderStatus();
  showScreen("screen-home");
}

function renderStatus() {
  const status = document.getElementById("home-status");
  const spinBtn = document.getElementById("go-spin");

  if (!myInfo.group.is_drawn) {
    status.textContent = `Waiting for the admin to draw names… (${myInfo.group.members.length} joined so far)`;
    spinBtn.hidden = true;
  } else {
    status.textContent = myInfo.has_spun ? "You already know your person 🤫" : "Names are drawn! Time to spin 🎡";
    spinBtn.textContent = myInfo.has_spun ? "See my person 🎁" : "Spin the wheel 🎡";
    spinBtn.hidden = false;
  }
}

function openSaved() {
  openHome(localStorage.getItem("giftora-me")).catch((err) => alert(err.message));
}

document.getElementById("continue-btn").addEventListener("click", openSaved);
document.getElementById("created-home-btn").addEventListener("click", openSaved);

// ---------- Wishlist ----------
const wishForm = document.getElementById("wish-form");
const wishError = document.getElementById("wish-error");

function wishItem(wish, canDelete) {
  const li = document.createElement("li");
  li.className = "wish";

  const link = safeUrl(wish.link);
  const title = document.createElement(link ? "a" : "span");
  title.className = "wish-title";
  title.textContent = wish.title;
  if (link) {
    title.href = link;
    title.target = "_blank";
    title.rel = "noopener";
  }

  const price = document.createElement("span");
  price.className = "price";
  price.textContent = "₹" + wish.price;

  li.append(title, price);

  if (canDelete) {
    const del = document.createElement("button");
    del.type = "button";
    del.className = "del";
    del.textContent = "✕";
    del.setAttribute("aria-label", "Delete wish");
    del.addEventListener("click", async () => {
      await api("DELETE", `/api/members/${mySecret}/wishes/${wish.id}`);
      loadWishes();
    });
    li.append(del);
  }
  return li;
}

async function loadWishes() {
  const wishes = await api("GET", `/api/members/${mySecret}/wishes`);
  const list = document.getElementById("wish-list");
  list.innerHTML = "";
  wishes.forEach((w) => list.append(wishItem(w, true)));

  document.getElementById("wish-count").textContent = wishes.length;
  wishForm.hidden = wishes.length >= 3;
}

wishForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  wishError.textContent = "";

  const form = new FormData(wishForm);
  try {
    await api("POST", `/api/members/${mySecret}/wishes`, {
      title: form.get("title"),
      link: form.get("link") || null,
      price: Number(form.get("price")),
    });
    wishForm.reset();
    loadWishes();
  } catch (err) {
    wishError.textContent = err.message;
  }
});

// ---------- What should the page open with? ----------
async function start() {
  const params = new URLSearchParams(location.search);

  try {
    if (params.get("me")) {
      await openHome(params.get("me"));
    } else if (params.get("join")) {
      await openJoin(params.get("join"));
    } else if (params.get("admin")) {
      await openAdmin(params.get("admin"));
    } else if (localStorage.getItem("giftora-me")) {
      document.getElementById("continue-btn").hidden = false;
    }
  } catch (err) {
    alert(err.message);
  }
}
// ---------- The wheel ----------
const wheel = document.getElementById("wheel");
let wheelNames = [];

function drawWheel(names) {
  const ctx = wheel.getContext("2d");
  const center = wheel.width / 2;
  const slice = (2 * Math.PI) / names.length;
  const colors = ["#b3172f", "#f5c542", "#1f7a3e", "#fdf3e1"];

  ctx.clearRect(0, 0, wheel.width, wheel.height);

  names.forEach((name, i) => {
    const start = i * slice - Math.PI / 2;
    const color = colors[i % colors.length];

    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, center - 2, start, start + slice);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "#4a0612";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = color === "#f5c542" || color === "#fdf3e1" ? "#4a0612" : "#fdf3e1";
    ctx.font = "600 20px Poppins";
    ctx.fillText(name, center - 18, 7);
    ctx.restore();
  });
}

document.getElementById("go-spin").addEventListener("click", async () => {
  if (myInfo.has_spun) {
    const receiver = await api("POST", `/api/members/${mySecret}/spin`);
    showReveal(receiver);
  } else {
    wheelNames = myInfo.group.members.filter((m) => m.id !== myInfo.id).map((m) => m.name);
    drawWheel(wheelNames);
    showScreen("screen-wheel");
  }
});

document.getElementById("spin-btn").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;

  try {
    const receiver = await api("POST", `/api/members/${mySecret}/spin`);
    myInfo.has_spun = true;

    const sliceDeg = 360 / wheelNames.length;
    const index = wheelNames.indexOf(receiver.name);
    const centerDeg = index * sliceDeg + sliceDeg / 2;
    const wobble = (Math.random() - 0.5) * sliceDeg * 0.6;
    const turn = 360 * 6 + (360 - centerDeg) + wobble;

    wheel.style.transform = `rotate(${turn}deg)`;
    setTimeout(() => showReveal(receiver), reduceMotion ? 300 : 5300);
  } catch (err) {
    document.getElementById("spin-error").textContent = err.message;
    button.disabled = false;
  }
});

// ---------- Reveal ----------
const giftBtn = document.getElementById("gift-sent-btn");

function showReveal(receiver) {
  document.getElementById("reveal-name").textContent = receiver.name;
  document.getElementById("reveal-address").textContent =
    receiver.address || "No address added yet, so ask them quietly 🤫";

  const list = document.getElementById("reveal-wishes");
  list.innerHTML = "";
  if (receiver.wishes.length === 0) {
    const li = document.createElement("li");
    li.className = "hint";
    li.textContent = "No wishes yet. Check back later!";
    list.append(li);
  }
  receiver.wishes.forEach((w) => list.append(wishItem(w, false)));

  updateGiftButton();
  showScreen("screen-reveal");
  celebrate();
}

function updateGiftButton() {
  giftBtn.disabled = myInfo.gift_sent;
  giftBtn.textContent = myInfo.gift_sent ? "Gift sent ✓" : "I've sent the gift 🎁";
}

giftBtn.addEventListener("click", async () => {
  myInfo = await api("POST", `/api/members/${mySecret}/gift-sent`);
  updateGiftButton();
});

document.getElementById("reveal-back").addEventListener("click", () => {
  renderStatus();
  showScreen("screen-home");
});

// ---------- Confetti ----------
function celebrate() {
  if (reduceMotion) return;
  const emojis = ["🎉", "🎊", "✨", "🎁", "⭐"];

  for (let i = 0; i < 40; i++) {
    const piece = document.createElement("span");
    piece.className = "snowflake confetti";
    piece.textContent = emojis[i % emojis.length];
    piece.style.left = Math.random() * 100 + "vw";
    piece.style.fontSize = 16 + Math.random() * 18 + "px";
    piece.style.animationDuration = 2.5 + Math.random() * 2 + "s";
    piece.style.animationDelay = Math.random() * 0.8 + "s";
    piece.style.setProperty("--drift", (Math.random() * 200 - 100) + "px");
    document.body.append(piece);
    setTimeout(() => piece.remove(), 6000);
  }
}

// ---------- Admin panel ----------

let adminInvite = null;
let adminCode = null;

async function openAdmin(invite) {
  adminInvite = invite;
  adminCode = localStorage.getItem("giftora-admin-" + invite);
  history.replaceState(null, "", `/?admin=${invite}`);

  if (!adminCode) {
    showScreen("screen-admin-login");
    return;
  }
  await loadAdmin();
}

async function loadAdmin() {
  const data = await api("POST", `/api/groups/${adminInvite}/admin`, { admin_code: adminCode });

  document.getElementById("admin-group-name").textContent = data.name;
  document.getElementById("admin-budget").textContent = data.budget;
  document.getElementById("admin-invite-link").value = `${location.origin}/?join=${data.invite_code}`;
  document.getElementById("admin-count").textContent = data.members.length;

  const list = document.getElementById("admin-members");
  list.innerHTML = "";
  data.members.forEach((m) => list.append(adminRow(m, data.is_drawn)));

  const status = document.getElementById("admin-status");
  const drawBtn = document.getElementById("draw-btn");

  if (data.is_drawn) {
    const spun = data.members.filter((m) => m.has_spun).length;
    const sent = data.members.filter((m) => m.gift_sent).length;
    status.textContent = `Names are drawn 🎉 ${spun}/${data.members.length} have spun · ${sent} gifts sent`;
    drawBtn.hidden = true;
  } else if (data.members.length < 3) {
    status.textContent = `Need at least 3 members to draw (${data.members.length} joined). Share the invite link!`;
    drawBtn.hidden = false;
    drawBtn.disabled = true;
  } else {
    status.textContent = "Everyone in? Draw the names! Nobody can join after this.";
    drawBtn.hidden = false;
    drawBtn.disabled = false;
  }

  showScreen("screen-admin");
}

function adminRow(member, isDrawn) {
  const li = document.createElement("li");
  li.className = "wish";

  const name = document.createElement("span");
  name.className = "wish-title";
  name.textContent = member.name;

  const status = document.createElement("span");
  status.className = "price";
  if (!isDrawn) status.textContent = "Joined ✓";
  else if (member.gift_sent) status.textContent = "🎁 Gift sent";
  else if (member.has_spun) status.textContent = "🎡 Spun";
  else status.textContent = "⏳ Not spun yet";

  li.append(name, status);
  return li;
}

document.getElementById("admin-login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const errorEl = document.getElementById("admin-login-error");
  errorEl.textContent = "";
  adminCode = new FormData(event.target).get("code").trim();

  try {
    await loadAdmin();
    localStorage.setItem("giftora-admin-" + adminInvite, adminCode);
  } catch (err) {
    errorEl.textContent = err.message;
  }
});

document.getElementById("draw-btn").addEventListener("click", async () => {
  if (!confirm("Draw names now? Nobody can join after this.")) return;

  const errorEl = document.getElementById("admin-error");
  errorEl.textContent = "";
  try {
    await api("POST", `/api/groups/${adminInvite}/draw`, { admin_code: adminCode });
    celebrate();
    await loadAdmin();
  } catch (err) {
    errorEl.textContent = err.message;
  }
});

document.getElementById("admin-refresh").addEventListener("click", () => {
  loadAdmin().catch((err) => alert(err.message));
});

document.getElementById("created-admin-btn").addEventListener("click", () => {
  openAdmin(createdInvite).catch((err) => alert(err.message));
});


// ---------- Start everything ----------
createLights();
if (!reduceMotion) {
  createSnow();
}
start();