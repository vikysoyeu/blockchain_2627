import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ENV } from "../config/env";
import { SessionPayload } from "../services/auth.service";

export interface AuthedRequest extends Request {
  user?: SessionPayload;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required (Sign-In with Ethereum)" });
    return;
  }
  try {
    req.user = jwt.verify(auth.slice(7), ENV.JWT_SECRET) as SessionPayload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session token" });
  }
}

export function requireRole(...roles: Array<"admin" | "inspector" | "arbitrator">) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const allowed = roles.some((r) => {
      if (r === "admin") return req.user?.isAdmin;
      if (r === "inspector") return req.user?.isInspector;
      if (r === "arbitrator") return req.user?.isArbitrator;
      return false;
    });
    if (!allowed) {
      res.status(403).json({ error: `Forbidden: requires ${roles.join(" or ")} on-chain role` });
      return;
    }
    next();
  };
}
