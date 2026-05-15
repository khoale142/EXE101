import { Request, Response, NextFunction } from "express";

export function strictRoleGuard(allowedRoles: string[]) {
  const allowed = new Set(allowedRoles);

  return (req: Request, res: Response, next: NextFunction) => {
    const roles = req.user?.roles || [];
    const ok = roles.some((role) => allowed.has(role));

    if (!ok) {
      return res.status(403).json({ message: "Forbidden (role)" });
    }

    next();
  };
}