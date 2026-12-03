import { redirect } from "next/navigation";
import { getClassUser } from "../../lib/class-auth";
import AuthForm from "./auth-form";
import {authDestination,safeReturnTo} from "../../lib/class-routes";
export const dynamic="force-dynamic";
export default async function LoginPage({searchParams}:{searchParams:Promise<{next?:string|string[]}>}){
  const next=safeReturnTo((await searchParams).next);
  const user=await getClassUser();
  if(user)redirect(user.mustChangePassword?authDestination("/change-password",next):next);
  return <AuthForm next={next}/>;
}
