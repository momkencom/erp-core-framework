import { Controller, Get, Post, Body, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { SessionAuthGuard } from "./session-auth.guard";
import { TenantContextGuard } from "./tenant-context.guard";

const COOKIE_NAME = "momken_session";
const COOKIE_MAX_AGE = 12 * 60 * 60 * 1000;

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("login")
  async login(@Body() body: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const clientKey = request.ip ?? "unknown";
    const result = await this.auth.login(body.username, body.password, clientKey, request.get("user-agent"));
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    response.setHeader("Set-Cookie", `${COOKIE_NAME}=${encodeURIComponent(result.token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${COOKIE_MAX_AGE / 1000}${secure}`);
    return { expiresAt: result.expiresAt, user: result.user };
  }

  @Post("logout")
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = this.readCookie(request);
    if (token) await this.auth.logout(token);
    response.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    return { success: true };
  }

  @Get("me")
  @UseGuards(SessionAuthGuard)
  me(@Req() request: Request & { authContext?: unknown }) {
    return request.authContext;
  }

  @Post("context")
  @UseGuards(SessionAuthGuard, TenantContextGuard)
  context(@Req() request: Request & { authContext?: { tenantContext?: unknown } }) {
    return request.authContext?.tenantContext;
  }

  private readCookie(request: Request): string | undefined {
    const raw = request.headers.cookie ?? "";
    const value = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
    return value ? decodeURIComponent(value) : undefined;
  }
}
