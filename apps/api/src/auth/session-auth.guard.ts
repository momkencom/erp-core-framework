import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; authContext?: unknown }>();
    const cookie = request.headers.cookie ?? "";
    const token = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("momken_session="))?.slice("momken_session=".length);
    if (!token) throw new UnauthorizedException("Authentication required");
    request.authContext = await this.auth.authenticate(decodeURIComponent(token));
    return true;
  }
}
