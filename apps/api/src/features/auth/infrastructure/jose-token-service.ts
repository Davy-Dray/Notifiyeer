import { UserRoleSchema } from "@notifyeer/shared";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { UnauthorizedError } from "../../../shared/errors.js";
import type { AuthUserContext, TokenService } from "../domain/auth-types.js";

const JwtClaimsSchema = z.object({
  sub: z.string().uuid(),
  role: UserRoleSchema,
  email: z.string().email(),
});

export class JoseTokenService implements TokenService {
  private readonly secretKey: Uint8Array;

  constructor(
    jwtSecret: string,
    private readonly expiresIn: string,
  ) {
    this.secretKey = new TextEncoder().encode(jwtSecret);
  }

  async sign(payload: AuthUserContext): Promise<string> {
    return new SignJWT({ role: payload.role, email: payload.email })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(payload.id)
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(this.secretKey);
  }

  async verify(token: string): Promise<AuthUserContext> {
    try {
      const { payload } = await jwtVerify(token, this.secretKey, {
        algorithms: ["HS256"],
      });
      const parsed = JwtClaimsSchema.safeParse(payload);
      if (!parsed.success) {
        throw new UnauthorizedError("Invalid authentication token");
      }
      return {
        id: parsed.data.sub,
        role: parsed.data.role,
        email: parsed.data.email,
      };
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        throw err;
      }
      throw new UnauthorizedError("Invalid or expired authentication token");
    }
  }
}
