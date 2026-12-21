import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
const random = () => crypto.randomUUID();
const lifetime = 7 * 86400;
const clean = (value, max) =>
  typeof value === "string" && value.trim().length <= max ? value.trim() : "";
export default {
  async fetch(request, env) {
    const { pathname: path, origin, hostname: rpID } = new URL(request.url);
    const headers = {
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "content-security-policy":
        "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    };
    const send = (data, status = 200, extra = {}) =>
      Response.json(data, { status, headers: { ...headers, ...extra } });
    const fail = (message = "Invalid request", status = 400) =>
      send({ error: message }, status);
    const sql = (q, ...args) => env.DB.prepare(q).bind(...args);
    const cookie = (name) =>
      request.headers
        .get("cookie")
        ?.split("; ")
        .find((c) => c.startsWith(name + "="))
        ?.slice(name.length + 1) || "";
    const set = (name, id, age) => ({
      "set-cookie":
        name +
        "=" +
        id +
        "; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=" +
        age,
    });
    const sid = cookie("__Host-desk"),
      now = Date.now();
    async function session(workspace) {
      const id = random();
      await sql(
        "INSERT INTO sessions VALUES(?,?,?)",
        id,
        workspace,
        now + lifetime * 1000,
      ).run();
      return send({ ok: true }, 200, set("__Host-desk", id, lifetime));
    }
    if (request.method === "GET") {
      if (Object.hasOwn(assets, path))
        return new Response(assets[path], {
          headers: {
            ...headers,
            "content-type": path.endsWith("css")
              ? "text/css"
              : "text/javascript; charset=utf-8",
          },
        });
      if (
        ["/", "/demo", "/dashboard", "/signup", "/login", "/admin"].includes(
          path,
        ) ||
        /^\/chat\/[a-f0-9-]{36}$/.test(path)
      )
        return new Response(page, {
          headers: { ...headers, "content-type": "text/html; charset=utf-8" },
        });
      return fail("Not found", 404);
    }
    if (
      request.method !== "POST" ||
      request.headers.get("origin") !== origin ||
      request.headers.get("content-type") !== "application/json"
    )
      return fail("Forbidden", 403);
    if (Number(request.headers.get("content-length")) > 32768) return fail();
    const b = await request.json().catch(() => null);
    if (!b || typeof b !== "object") return fail();
    if (path === "/api/logout") {
      await sql("DELETE FROM sessions WHERE id=?", sid).run();
      return send({}, 200, set("__Host-desk", "", 0));
    }
    if (path === "/api/admin") {
      if (!env.DESK_PASSWORD || b.password !== env.DESK_PASSWORD)
        return fail("Incorrect password", 401);
      return session("legacy");
    }
    if (path === "/api/start") {
      const name = clean(b.name, 64);
      if (b.register && !name) return fail("Enter a workspace name.");
      const options = b.register
        ? await generateRegistrationOptions({
            rpName: "ResolveAI",
            rpID,
            userName: name + " · " + random().slice(0, 6),
            userDisplayName: name,
            authenticatorSelection: {
              residentKey: "required",
              userVerification: "required",
            },
          })
        : await generateAuthenticationOptions({
            rpID,
            userVerification: "required",
          });
      const id = random();
      await env.DB.batch([
        sql("DELETE FROM challenges WHERE expires<?", now),
        sql("DELETE FROM sessions WHERE expires<?", now),
        sql(
          "INSERT INTO challenges VALUES(?,?,?,?)",
          id,
          options.challenge,
          b.register ? name : null,
          now + 300000,
        ),
      ]);
      return send(options, 200, set("__Host-attempt", id, 300));
    }
    if (path === "/api/finish") {
      const attempt = await sql(
        "DELETE FROM challenges WHERE id=? AND expires>? RETURNING *",
        cookie("__Host-attempt"),
        now,
      ).first();
      if (!attempt) return fail("Please start sign-in again.");
      const opts = {
        response: b,
        expectedChallenge: attempt.value,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      };
      if (attempt.name) {
        const reg = await verifyRegistrationResponse(opts).catch(() => null);
        if (!reg?.verified) return fail("Passkey registration failed.", 401);
        const { credential: c } = reg.registrationInfo,
          id = random();
        await sql(
          "INSERT INTO workspaces VALUES(?,?,?,?,?)",
          id,
          attempt.name,
          c.id,
          isoBase64URL.fromBuffer(c.publicKey),
          c.counter,
        ).run();
        return session(id);
      }
      const w = await sql(
        "SELECT * FROM workspaces WHERE credential=?",
        clean(b.id, 2048),
      ).first();
      if (!w) return fail("Unknown passkey.", 401);
      const auth = await verifyAuthenticationResponse({
        ...opts,
        credential: {
          id: w.credential,
          publicKey: isoBase64URL.toBuffer(w.public_key),
          counter: w.counter,
        },
      }).catch(() => null);
      if (!auth?.verified) return fail("Passkey verification failed.", 401);
      await sql(
        "UPDATE workspaces SET counter=? WHERE id=?",
        auth.authenticationInfo.newCounter,
        w.id,
      ).run();
      return session(w.id);
    }
    const customer = path === "/api/chat";
    const ws = customer
      ? clean(b.workspace, 36)
      : (
          await sql(
            "SELECT workspace FROM sessions WHERE id=? AND expires>?",
            sid,
            now,
          ).first()
        )?.workspace;
    if (!ws) return fail("Sign in to view your workspace.", 401);
    const company =
      ws === "legacy" && !customer
        ? { name: "Original workspace" }
        : await sql("SELECT name FROM workspaces WHERE id=?", ws).first();
    if (!company) return fail("Workspace not found.", 404);
    const visitor = cookie("__Host-visitor") || random();
    const extra = customer ? set("__Host-visitor", visitor, 2592000) : {};
    if (path !== "/api/desk" && !customer) return fail("Not found", 404);
    if (b.action === "create") {
      const q = clean(b.question, 1500),
        priority = customer ? "normal" : b.priority;
      if (!q || !["normal", "high", "urgent"].includes(priority)) return fail();
      const t = processCase(q, priority);
      await sql(
        "INSERT INTO cases(question,priority,category,status,answer,source,auto,created,workspace,visitor) VALUES(?,?,?,?,?,?,?,?,?,?)",
        q,
        priority,
        t.category,
        t.status,
        t.ai_response,
        t.resolution_summary,
        +t.resolved,
        now,
        ws,
        customer ? visitor : null,
      ).run();
    } else if (b.action === "reply") {
      const message = clean(b.message, 1500);
      if (!message || !Number.isInteger(b.id)) return fail();
      const entry = JSON.stringify({
        role: customer ? "Customer" : "Agent",
        message,
      });
      const update = customer
        ? sql(
            "UPDATE cases SET thread=json_insert(thread,'$[#]',json(?)),status='escalated' WHERE id=? AND workspace=? AND visitor=?",
            entry,
            b.id,
            ws,
            visitor,
          )
        : sql(
            "UPDATE cases SET thread=json_insert(thread,'$[#]',json(?)) WHERE id=? AND workspace=?",
            entry,
            b.id,
            ws,
          );
      if (!(await update.run()).meta.changes)
        return fail("Conversation unavailable", 404);
    } else if (
      !customer &&
      ["resolved", "escalated"].includes(b.action) &&
      Number.isInteger(b.id) &&
      typeof b.note === "string" &&
      b.note.length <= 2000
    ) {
      if (
        !(
          await sql(
            "UPDATE cases SET status=?,note=? WHERE workspace=? AND id=?",
            b.action,
            b.note,
            ws,
            b.id,
          ).run()
        ).meta.changes
      )
        return fail("Ticket unavailable", 404);
    } else if (b.action) return fail();
    const { results } = await (
      customer
        ? sql(
            "SELECT id,question,answer,status,thread FROM cases WHERE workspace=? AND visitor=? ORDER BY id DESC LIMIT 50",
            ws,
            visitor,
          )
        : sql(
            "SELECT id,question,answer,priority,status,category,auto,note,created,source,thread FROM cases WHERE workspace=? ORDER BY id DESC LIMIT 500",
            ws,
          )
    ).all();
    return send(
      {
        name: company.name,
        workspace: ws,
        tickets: results.map((t) => ({ ...t, thread: JSON.parse(t.thread) })),
      },
      200,
      extra,
    );
  },
};
