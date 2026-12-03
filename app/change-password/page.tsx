import { redirect } from "next/navigation";
import { getClassUser } from "../../lib/class-auth";
import PasswordForm from "./password-form";
import {authDestination,safeReturnTo} from "../../lib/class-routes";
export const dynamic="force-dynamic";
export default async function ChangePasswordPage({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){
  const next=safeReturnTo((await searchParams).next);
  const user=await getClassUser();if(!user)redirect(authDestination("/login",next));
  if(!user.mustChangePassword)redirect(next);
  return <PasswordForm next={next}/>;
}
