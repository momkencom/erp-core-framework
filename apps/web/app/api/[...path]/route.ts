"import type { NextRequest } from "next/server";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const FORWARDED_HEADERS = [
  "accept",
  "content-type",
  "cookie",
  "user-agent",
  "x-tenant-id",
  "x-branch-id",
] as const;

async function proxy(request: NextRequest, context: RouteContext): Promise<Response> {
  const { path } = await context.params;
  if (!path.length || path.some((segment) => !segment || segment === "." || segment === "..")) {
    return Response.json({ statusCode: 400, message: "Invalid API path" }, { status: 400 });
  }

  const configuredBase = process.env.API_INTERNAL_URL ?? "http://localhost:3001";
  let target: URL;
  try {
    target = new URL(configuredBase);
    if (target.protocol !== "http:" && target.protocol !== "https:") throw new Error("Unsupported protocol");
  } catch {
    return Response.json({ statusCode: 500, message: "API proxy is not configured" }, { status: 500 });
  }

  const basePath = target.pathname.replace(/\/+$/, "");
  target.pathname = `${basePath}/api/${path.map((segment) => encodeURIComponent(segment)).join("/")}`;
  target.search = new URL(request.url).search;

  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();

  try {
    const upstream = await fetch(target, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
    });
    const responseHeaders = new Headers();
    for (const name of ["content-type", "cache-control", "set-cookie", "location"] as const) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json({ statusCode: 502, message: "API service is unavailable" }, { status: 502 });
  }
}

export const GET = proxy;
export const HEAD = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
