import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";

type AuthenticatedRequest = {
  headers: Record<string, string | string[] | undefined>;
  authContext?: { user: { id: string }; tenantContext?: unknown };
};

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

@Injectable()
export class TenantContextGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.authContext?.user.id;
    const tenantId = headerValue(request.headers["x-tenant-id"]);
    const branchId = headerValue(request.headers["x-branch-id"]);
    if (!userId || !tenantId) throw new UnauthorizedException("An authenticated tenant context is required");
    request.authContext!.tenantContext = await this.auth.resolveTenantContext(userId, tenantId, branchId);
    return true;
  }
}
