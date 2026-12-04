/* WS Automotive: interações da página */

const WHATSAPP_NUMBER = "5534992833232";

// Dia da semana (0 = domingo) -> [abre, fecha] em horas (18.5 = 18h30)
const OPENING_HOURS = { 1: [8, 18], 2: [8, 18.5], 3: [8, 18], 4: [8, 18], 5: [8, 18], 6: [8, 12.5] };
const DAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

initWheel();
initHeader();
initServices();
initOpenStatus();
initBookingForm();
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Roda do topo: entra rolando e acompanha a rolagem ---------- */
function initWheel() {
  const wheel = document.getElementById("wheel");
  const spin = wheel.querySelector(".wheel__spin");
  if (reduceMotion) return;

  const DURATION = 1700;
  let start = null;
  let intro = 1; // 1 = fora da tela, 0 = parada no lugar

  const draw = () => {
    const size = wheel.offsetWidth;
    const x = intro * size * 1.15 + Math.min(window.scrollY, window.innerHeight) * 0.45;
    // Giro igual ao de uma roda de verdade: distância / raio
    wheel.style.transform = `translateX(${x}px)`;
    spin.style.transform = `rotate(${x / (size / 2)}rad)`;
  };
  const tick = (now) => {
    start ??= now;
    const progress = Math.min((now - start) / DURATION, 1);
    intro = Math.pow(1 - progress, 3);
    draw();
    if (progress < 1) requestAnimationFrame(tick);
  };

  draw();
  requestAnimationFrame(tick);
  window.addEventListener("scroll", draw, { passive: true });
  window.addEventListener("resize", draw);
}

/* ---------- Cabeçalho: menu do celular e marcador da seção atual ---------- */
function initHeader() {
  const header = document.getElementById("header");
  const toggle = document.getElementById("menuToggle");
  const nav = document.getElementById("nav");
  const mark = document.getElementById("navMark");
  const links = [...nav.querySelectorAll("a")];

  const setOpen = (open) => {
    header.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  };
  toggle.addEventListener("click", () => setOpen(!header.classList.contains("is-open")));
  nav.addEventListener("click", (e) => e.target.closest("a") && setOpen(false));
  document.addEventListener("click", (e) => !header.contains(e.target) && setOpen(false));
  window.matchMedia("(min-width: 901px)").addEventListener("change", () => setOpen(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && header.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });

  // O marcador desliza até o link da seção que está na tela
  let current = null;
  const moveMark = () => {
    mark.classList.toggle("is-visible", Boolean(current));
    if (!current) return;
    mark.style.width = `${current.offsetWidth}px`;
    mark.style.transform = `translateX(${current.offsetLeft}px)`;
  };
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries.find((e) => e.isIntersecting);
      if (!entry) return;
      current = links.find((link) => link.hash === `#${entry.target.id}`) ?? null;
      links.forEach((link) => (link === current ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current")));
      moveMark();
    },
    { rootMargin: "-40% 0px -59% 0px" }
  );
  document.querySelectorAll("main > section").forEach((section) => observer.observe(section));
  window.addEventListener("resize", moveMark);
  document.fonts.ready.then(moveMark);
}

/* ---------- Serviços: lista com foto (no celular vira sanfona) ---------- */
function initServices() {
  const items = [...document.querySelectorAll(".svc")];
  const desktop = window.matchMedia("(min-width: 901px)");

  const open = (item) =>
    items.forEach((i) => {
      i.classList.toggle("is-open", i === item);
      i.querySelector(".svc__btn").setAttribute("aria-expanded", String(i === item));
    });

  items.forEach((item) => {
    item.querySelector(".svc__btn").addEventListener("click", () => {
      const closing = item.classList.contains("is-open") && !desktop.matches;
      open(closing ? null : item);
      // No celular o item anterior fecha e a página sobe: mantém o escolhido à vista
      if (!closing && !desktop.matches && item.getBoundingClientRect().top < 90) item.scrollIntoView();
    });
    item.querySelector(".svc__book").addEventListener("click", () => {
      const chip = document.querySelector(`#chips input[value="${item.dataset.service}"]`);
      chip.checked = true;
      chip.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });

  desktop.addEventListener("change", (e) => {
    if (e.matches && !items.some((i) => i.classList.contains("is-open"))) open(items[0]);
  });
}

/* ---------- Horário de funcionamento ---------- */
// 18.5 -> "18h30", 18 -> "18h"
function formatHour(h) {
  return `${Math.floor(h)}h${h % 1 ? String(Math.round((h % 1) * 60)).padStart(2, "0") : ""}`;
}

// Hora atual em Prata/MG, independente do fuso de quem acessa
function nowInBrazil() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type).value;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, hours: Number(get("hour")) + Number(get("minute")) / 60 };
}

function openStatusText(day, hours) {
  const today = OPENING_HOURS[day];
  if (today && hours >= today[0] && hours < today[1]) {
    return { open: true, text: `Aberto agora, fecha às ${formatHour(today[1])}` };
  }
  // Próximo dia de funcionamento (hoje mesmo, se ainda não abriu)
  let ahead = today && hours < today[0] ? 0 : 1;
  while (!OPENING_HOURS[(day + ahead) % 7]) ahead++;
  const next = (day + ahead) % 7;
  const when = ["hoje", "amanhã"][ahead] ?? DAY_NAMES[next];
  return { open: false, text: `Fechado agora, abre ${when} às ${formatHour(OPENING_HOURS[next][0])}` };
}

function initOpenStatus() {
  const update = () => {
    const { day, hours } = nowInBrazil();
    const { open, text } = openStatusText(day, hours);
    document.querySelectorAll("[data-open-status]").forEach((el) => {
      el.textContent = text;
      el.classList.toggle("is-open", open);
      el.hidden = false;
    });
    document.querySelectorAll("#hours [data-day]").forEach((row) =>
      row.classList.toggle("is-today", Number(row.dataset.day) === day)
    );
  };
  update();
  setInterval(update, 60000);
}

/* ---------- Formulário de agendamento -> WhatsApp ---------- */
function initBookingForm() {
  const form = document.getElementById("bookingForm");
  const nome = document.getElementById("fNome");
  const telefone = document.getElementById("fTelefone");
  const veiculo = document.getElementById("fVeiculo");
  const obs = document.getElementById("fObs");
  const error = document.getElementById("formError");
  const preview = document.getElementById("chatPreview");

  const selected = () => [...form.querySelectorAll("#chips input:checked")].map((i) => i.value);

  // Só os números, sem o +55 de quem cola o telefone completo
  const phoneDigits = () => {
    const digits = telefone.value.replace(/\D/g, "");
    return digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
  };

  // Formata enquanto digita: (34) 99999-9999 ou (34) 3431-0000
  telefone.addEventListener("input", () => {
    if (telefone.selectionStart < telefone.value.length) return; // não atrapalha correções no meio
    const d = phoneDigits().slice(0, 11);
    const split = d.length > 10 ? 7 : 6;
    if (d.length > 6) telefone.value = `(${d.slice(0, 2)}) ${d.slice(2, split)}-${d.slice(split)}`;
    else if (d.length > 2) telefone.value = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    else telefone.value = d;
  });

  const buildMessage = () => {
    let message =
      `Olá, WS Automotive! Gostaria de agendar um serviço.\n\n` +
      `*Nome:* ${nome.value.trim() || "..."}\n` +
      `*Telefone:* ${telefone.value.trim() || "..."}\n` +
      `*Carro:* ${veiculo.value.trim() || "..."}\n` +
      `*Serviços:* ${selected().join(", ") || "..."}`;
    if (obs.value.trim()) message += `\n*Observações:* ${obs.value.trim()}`;
    return message;
  };

  // Prévia da mensagem, com o negrito que o WhatsApp aplica em *texto*
  const updatePreview = () => {
    preview.replaceChildren(
      ...buildMessage().split(/(\*[^*\n]+:\*)/).map((part) => {
        if (!/^\*.+:\*$/.test(part)) return part;
        const strong = document.createElement("strong");
        strong.textContent = part.slice(1, -1);
        return strong;
      })
    );
  };
  updatePreview();

  form.addEventListener("input", (e) => {
    e.target.classList.remove("is-invalid");
    if (e.target.closest("#chips")) form.querySelectorAll("#chips input").forEach((i) => i.classList.remove("is-invalid"));
    error.hidden = true;
    updatePreview();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const missing = [];
    if (!nome.value.trim()) missing.push(["seu nome", nome]);
    if (![10, 11].includes(phoneDigits().length)) missing.push(["um telefone com DDD", telefone]);
    if (!veiculo.value.trim()) missing.push(["o carro", veiculo]);
    if (!selected().length) missing.push(["pelo menos um serviço", form.querySelector("#chips input")]);

    if (missing.length) {
      missing.forEach(([, field]) => field.classList.add("is-invalid"));
      error.textContent = `Falta informar: ${missing.map(([label]) => label).join(", ")}.`;
      error.hidden = false;
      missing[0][1].focus();
      return;
    }

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildMessage())}`, "_blank", "noopener");
  });
}
