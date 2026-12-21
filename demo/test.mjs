import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import worker from "./dist/server/index.mjs";
const db = new DatabaseSync(":memory:");
for (const name of ["0000_cases", "0001_workspaces"])
  db.exec(readFileSync("drizzle/" + name + ".sql", "utf8"));
const DB = {
  prepare(sql) {
    const stmt = db.prepare(sql);
    return {
      bind: (...args) => ({
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
        run: () => ({ meta: stmt.run(...args) }),
      }),
    };
  },
};
const env = { DB, DESK_PASSWORD: "test-password" };
const origin = "https://desk.test";
for (const path of ["/", "/login", "/signup", "/dashboard", "/demo"]) {
  assert.equal(
    (await worker.fetch(new Request(origin + path), env)).status,
    200,
  );
}
async function api(
  route,
  data = {},
  cookie = "",
  status = 200,
  source = origin,
) {
  const r = await worker.fetch(
    new Request(origin + "/api/" + route, {
      method: "POST",
      headers: { origin: source, "content-type": "application/json", cookie },
      body: JSON.stringify(data),
    }),
    env,
  );
  assert.equal(r.status, status);
  return {
    cookie: r.headers.get("set-cookie")?.split(";")[0],
    ...(await r.json()),
  };
}
await api("desk", {}, "", 401);
await api("admin", { password: "incorrect" }, "", 401);
const legacy = (await api("admin", { password: env.DESK_PASSWORD })).cookie;
await api("chat", { workspace: "legacy" }, "", 404);
const a = crypto.randomUUID(),
  b = crypto.randomUUID();
for (const w of [a, b]) {
  db.prepare("INSERT INTO workspaces VALUES(?,?,?,?,0)").run(
    w,
    "Same name",
    w,
    "test",
  );
  db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
    w,
    w,
    Date.now() + 60000,
  );
}
const one = "__Host-desk=" + a,
  two = "__Host-desk=" + b;
const create = {
  action: "create",
  question: "Forgot my password",
  priority: "normal",
};
await api("desk", create, one, 403, "https://other.test");
const ticket = (await api("desk", create, one)).tickets[0];
assert.equal(ticket.status, "resolved");
for (const cook of [two, legacy]) {
  assert.equal((await api("desk", { workspace: a }, cook)).tickets.length, 0);
  await api(
    "desk",
    { id: ticket.id, action: "escalated", note: "blocked" },
    cook,
    404,
  );
  await api(
    "desk",
    { id: ticket.id, action: "reply", message: "blocked" },
    cook,
    404,
  );
}
const guest = await api("chat", {
  workspace: a,
  ...create,
  question: "Refund",
});
const id = guest.tickets[0].id;
assert.equal(guest.tickets[0].status, "escalated");
await api("desk", { id, action: "resolved", note: "Private" }, one);
await api(
  "chat",
  { workspace: a, id, action: "reply", message: "test" },
  "",
  404,
);
const result = await api(
  "chat",
  { workspace: a, id, action: "reply", message: "please reopen" },
  guest.cookie,
);
assert.equal(result.tickets[0].status, "escalated");
assert(!("note" in result.tickets[0]));
await api("logout", {}, one);
await api("desk", {}, one, 401);
console.log(
  "Workspace isolation, sessions, customer access and routing passed",
);
