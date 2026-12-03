// Client-safe: imported by the public login page, so it must never import the class roster.
// The roster check for reset targets lives server-side in password-recovery-service.ts.
export const RECOVERY_ADMIN_NRP="3225600080";
export const RECOVERY_ADMIN_NAME="Muhammad Nabil Syah Putra";
export type RecoveryUser={userId:string;nrp:string;role:string;mustChangePassword:number};
export const canIssuePasswordReset=(user:RecoveryUser|null)=>Boolean(user&&user.nrp===RECOVERY_ADMIN_NRP&&user.role==="admin"&&!user.mustChangePassword);
