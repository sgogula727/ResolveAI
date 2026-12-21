const $ = (id) => document.getElementById(id);
const make = (tag, text, cls = "") => {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = cls;
  return el;
};
const link = (href, label, cls = "") => {
  const a = make("a", label, cls);
  a.href = href;
  return a;
};
const path = location.pathname,
  demo = path === "/demo",
  customer = path.startsWith("/chat/"),
  signup = path === "/signup",
  admin = path === "/admin";
const fail = (e) => ($("error").textContent = e.message);
window.addEventListener("unhandledrejection", (e) => fail(e.reason));
async function api(route, body = {}) {
  $("error").textContent = "";
  const res = await fetch("/api/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 401 && path === "/dashboard") location.replace("/login");
    throw Error(
      (await res.json().catch(() => null))?.error ||
        "Request failed. Please try again.",
    );
  }
  return res.json();
}
if (path === "/dashboard") {
  const logout = make("button", "Sign out");
  logout.onclick = async () => {
    await api("logout");
    location.replace("/");
  };
  $("nav").append(logout);
} else if (!customer)
  $("nav").append(
    link("/login", "Log in"),
    link(
      demo ? "/signup" : "/demo",
      demo ? "Sign up" : "Try Live Demo",
      "btn primary",
    ),
  );
if (path === "/") $("home").hidden = false;
else if (signup || admin || path === "/login") {
  $("auth").hidden = false;
  $("authTitle").textContent = signup
    ? "Create a workspace"
    : admin
      ? "Original workspace"
      : "Welcome back";
  $("help").textContent = signup
    ? "Save a passkey on your device to access this workspace. Keep it backed up. There is no email recovery."
    : admin
      ? "Use your existing administrator password."
      : "Choose the passkey you saved when creating your workspace.";
  $("field").hidden = !signup && !admin;
  $("label").textContent = admin ? "Password" : "Company name";
  $("identity").required = signup || admin;
  if (admin) $("identity").type = "password";
  $("continue").textContent = signup
    ? "Create with passkey"
    : admin
      ? "Log in"
      : "Log in with passkey";
  $("alternate").append(
    signup
      ? link("/login", "Already registered? Log in")
      : link("/signup", "Create a workspace"),
  );
  $("sign").onsubmit = async (e) => {
    e.preventDefault();
    $("continue").disabled = true;
    try {
      if (admin) await api("admin", { password: $("identity").value });
      else {
        const optionsJSON = await api("start", {
          register: signup,
          name: $("identity").value,
        });
        const auth = window.SimpleWebAuthnBrowser;
        const credential = await (
          signup ? auth.startRegistration : auth.startAuthentication
        )({ optionsJSON });
        await api("finish", credential);
      }
      location.replace("/dashboard");
    } catch (e) {
      fail(e);
    } finally {
      $("continue").disabled = false;
    }
  };
} else startDesk();
function startDesk() {
  let view = customer || demo ? "chat" : "agent",
    tickets = [],
    active = null,
    conversation = null,
    workspace = "",
    busy = false;
  const key = "resolveai:demo:v2";
  $("desk").hidden = false;
  $("tour").hidden = !demo;
  if (demo) document.title = "Try ResolveAI · Customer chat and agent inbox";
  if (customer) $("tabs").hidden = true;
  let intro = "";
  $("title").textContent = demo ? "Live demo" : "Loading…";
  $("chatTab").hidden = !demo;
  $("agentTab").hidden = $("kbTab").hidden = customer;
  function local(body) {
    const records = JSON.parse(localStorage.getItem(key) || "[]");
    if (body.action === "create") {
      const t = processCase(body.question, body.priority);
      records.unshift({
        id: (records[0]?.id || 0) + 1,
        question: body.question,
        priority: body.priority,
        status: t.status,
        category: t.category,
        auto: +t.resolved,
        created: Date.now(),
        answer: t.ai_response,
        source: t.resolution_summary,
        note: "",
        thread: [],
      });
    } else if (body.action) {
      const t = records.find((t) => t.id === body.id);
      if (body.action === "reply") {
        t.thread.push({
          role: view === "chat" ? "Customer" : "Agent",
          message: body.message,
        });
        if (view === "chat") t.status = "escalated";
      } else {
        t.note = body.note;
        t.status = body.action;
      }
    }
    if (body.action) localStorage.setItem(key, JSON.stringify(records));
    return { tickets: records, name: "Live demo" };
  }
  async function sync(body = {}, silent = false) {
    if (busy) return;
    busy = true;
    try {
      const data = demo
        ? local(body)
        : await api(customer ? "chat" : "desk", {
            ...body,
            workspace: path.split("/")[2],
          });
      tickets = data.tickets;
      workspace = data.workspace;
      $("title").textContent = data.name;
      $("share").hidden = demo || customer || workspace === "legacy";
      if (body.action === "create") {
        active = tickets[0].id;
        conversation = active;
        $("search").value = $("priority").value = $("filter").value = "";
      }
      if (!silent || view === "chat") render();
      return true;
    } finally {
      busy = false;
    }
  }
  $("share").onclick = async () => {
    const url = location.origin + "/chat/" + workspace;
    try {
      await navigator.clipboard.writeText(url);
      $("share").textContent = "Copied!";
      setTimeout(() => ($("share").textContent = "Copy customer link"), 1800);
    } catch {
      prompt("Share this customer link", url);
    }
  };
  $("refresh").onclick = () => sync();
  for (const tab of ["chat", "agent", "kb"])
    $(tab + "Tab").onclick = () => {
      if (view === "agent" && demo && tickets.some((t) => t.id === active))
        conversation = active;
      view = tab;
      active = tab === "agent" ? conversation : null;
      $("search").value = $("priority").value = $("filter").value = "";
      sync();
    };
  function render() {
    $("chat").hidden = view !== "chat";
    $("agent").hidden = view === "chat";
    for (const tab of ["chat", "agent", "kb"])
      $(tab + "Tab").className = tab === view ? "selected" : "";
    $("hint").hidden = demo && view === "chat";
    $("refresh").hidden = view === "chat";
    $("chat").classList.toggle("guided", demo);
    $("title").hidden = demo && view === "chat";
    $("hint").textContent = demo
      ? "Demo tickets stay in this browser. Switch between customer and agent to see both sides."
      : customer
        ? "Keep this browser to see replies. Follow-ups go to the support queue."
        : "Manage the latest 500 tickets. Replies are visible to customers. Notes stay private.";
    if (view === "chat") renderChat();
    else renderInbox();
  }
  function bubbles(t, agent) {
    const list = [
      { role: "Customer", message: t.question },
      { role: "Assistant", message: t.answer },
      ...t.thread,
    ];
    return list.map((m) => {
      const el = make(
        "div",
        m.message,
        "bubble" + ((m.role === "Customer") !== agent ? " mine" : ""),
      );
      if (agent) el.prepend(make("b", m.role + "\n"));
      else if (m.role !== "Customer")
        el.prepend(
          make(
            "small",
            m.role === "Assistant" ? "Support assistant" : "Support agent",
          ),
        );
      return el;
    });
  }
  function renderChat() {
    const t = tickets.find((t) => t.id === conversation);
    $("history").replaceChildren(
      new Option("New question", ""),
      ...tickets.map(
        (t) => new Option("#" + t.id + " " + t.question.slice(0, 35), t.id),
      ),
    );
    $("history").value = t ? t.id : "";
    $("supportName").textContent = demo
      ? "ResolveAI Support"
      : $("title").textContent;
    $("chatTitle").textContent = t
      ? "#" +
        t.id +
        " · " +
        (t.status === "resolved" ? "Resolved" : "Awaiting review")
      : "Automated assistant";
    $("history").parentElement.hidden = !tickets.length;
    const greeting = make(
      "div",
      "Hi there! What can I help you with today?",
      "bubble",
    );
    greeting.prepend(make("small", "Support assistant"));
    const messages = $("messages");
    messages.replaceChildren(greeting);
    if (t) messages.append(...bubbles(t, false));
    else if (intro)
      messages.append(
        make("div", intro, "bubble mine"),
        make(
          "div",
          "I can help with account access, invoices and billing. What’s going on?",
          "bubble",
        ),
      );
    $("question").placeholder = t
      ? "Add a follow-up for the agent…"
      : "Write a message…";
    $("chips").hidden = !!t;
    $("next").replaceChildren();
    if (t) {
      const action = make("button", "");
      if (t.status === "resolved") {
        action.textContent = "I still need help";
        action.onclick = () =>
          sync({
            action: "reply",
            id: t.id,
            message: "I still need help with this. Could someone take a look?",
          });
      } else if (demo) {
        action.textContent = "View in agent dashboard";
        action.onclick = () => $("agentTab").click();
      } else {
        action.textContent = "Check for replies";
        action.onclick = () => sync();
      }
      $("next").append(action);
    }
    $("stream").scrollTop = t ? $("stream").scrollHeight : 0;
  }
  function selectChat(id) {
    intro = "";
    conversation = id;
    $("question").value = "";
    renderChat();
    $("question").focus();
  }
  $("startOver").onclick = () => selectChat(null);
  $("history").onchange = () => selectChat(Number($("history").value));
  for (const [label, q] of [
    [
      "I forgot my password",
      "I forgot my password. How do I get back into my account?",
    ],
    ["Where’s my invoice?", "Where can I find my invoice?"],
    [
      "I was charged twice",
      "I was charged twice for the same order. Can you help?",
    ],
  ]) {
    const button = make("button", label);
    button.onclick = () => {
      $("question").value = q;
      $("send").requestSubmit();
    };
    $("chips").append(button);
  }
  $("question").onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $("send").requestSubmit();
    }
  };
  $("send").onsubmit = async (e) => {
    e.preventDefault();
    const message = $("question").value.trim();
    if (!message) return;
    if (
      !conversation &&
      /^(hi|hey|hello|good (morning|afternoon|evening))( there)?[!.? ]*$/i.test(
        message,
      )
    ) {
      intro = message;
      $("question").value = "";
      renderChat();
      return;
    }
    if (
      await sync(
        conversation
          ? { action: "reply", id: conversation, message }
          : { action: "create", question: message, priority: "normal" },
      )
    ) {
      $("question").value = "";
      $("question").focus();
    }
  };
  function renderInbox() {
    const library = view === "kb",
      n = tickets.length;
    $("stats").replaceChildren();
    for (const [k, v] of [
      ["Tickets", n],
      ["Needs review", tickets.filter((t) => t.status === "escalated").length],
      [
        "Auto-resolved",
        n
          ? Math.round((100 * tickets.filter((t) => t.auto).length) / n) + "%"
          : "—",
      ],
      ["KB articles", articles.length],
    ]) {
      const a = make("article", k);
      a.append(make("strong", v));
      $("stats").append(a);
    }
    $("priority").hidden = $("filter").hidden = $("new").hidden = library;
    const results = (library ? articles : tickets).filter(
      (t) =>
        [t.question, t.title, t.category, t.team, t.answer, t.id]
          .join(" ")
          .toLowerCase()
          .includes($("search").value.toLowerCase()) &&
        (library ||
          ((!$("filter").value || t.status === $("filter").value) &&
            (!$("priority").value || t.priority === $("priority").value))),
    );
    const id = (t) => t.id || t.title;
    const t = results.find((t) => id(t) === active) || results[0];
    $("list").replaceChildren();
    const d = $("detail");
    d.replaceChildren();
    if (!t) {
      $("list").textContent = n || library ? "No results" : "No tickets yet";
      d.textContent = demo
        ? "Ask a question in Customer chat to see it here."
        : "New conversations will appear here.";
      return;
    }
    active = id(t);
    for (const item of results) {
      const b = make("button", "", t === item ? "selected" : "");
      b.append(
        make(
          "small",
          library
            ? item.team
            : "#" +
                item.id +
                " · " +
                item.category +
                " · " +
                item.priority +
                " · " +
                item.status,
        ),
        (item.title || item.question).slice(0, 95),
      );
      b.onclick = () => {
        active = id(item);
        renderInbox();
      };
      $("list").append(b);
    }
    if (library) {
      d.append(make("small", t.team), make("h3", t.title), make("p", t.answer));
      return;
    }
    d.append(
      make("mark", t.status, t.status === "resolved" ? "" : "review"),
      make("h3", t.category + " · #" + t.id),
      make("small", new Date(t.created).toLocaleString() + " · " + t.source),
      ...bubbles(t, true),
    );
    const reply = make("textarea", "");
    reply.maxLength = 1500;
    reply.placeholder = "Write a customer reply…";
    const send = make("button", "Send reply", "primary");
    send.onclick = () => {
      if (reply.value.trim())
        sync({ id: t.id, action: "reply", message: reply.value });
    };
    const note = make("textarea", "");
    note.value = t.note;
    note.maxLength = 2000;
    note.rows = 2;
    const label = make("label", "Internal note");
    label.append(note);
    const save = make("button", "Save note"),
      toggle = make(
        "button",
        t.status === "resolved" ? "Reopen" : "Mark resolved",
      ),
      bar = make("div", "", "row");
    const update = (action) => sync({ id: t.id, action, note: note.value });
    save.onclick = () => update(t.status);
    toggle.onclick = () =>
      update(t.status === "resolved" ? "escalated" : "resolved");
    bar.append(save, toggle);
    d.append(reply, send, label, bar);
  }
  for (const id of ["priority", "filter", "search"])
    $(id).oninput = renderInbox;
  $("new").onclick = () => $("modal").showModal();
  $("close").onclick = () => $("modal").close();
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    if (
      $("q").value.trim() &&
      (await sync({
        action: "create",
        question: $("q").value.trim(),
        priority: $("level").value,
      }))
    ) {
      $("modal").close();
      $("form").reset();
    }
  };
  sync();
  if (customer)
    setInterval(() => {
      if (!document.hidden && conversation) sync({}, true);
    }, 10000);
}
