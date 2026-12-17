import "server-only";
import * as admin from "./procs/admin";
import * as assessments from "./procs/assessments";
import * as closing from "./procs/closing";
import * as projects from "./procs/projects";

/** Semua endpoint /api/rpc/<nama>. */
export const router = {
  ...admin,
  ...assessments,
  ...projects,
  ...closing,
};
