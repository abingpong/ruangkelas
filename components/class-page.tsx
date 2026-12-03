import {redirect} from "next/navigation";
import ClassApp from "../app/ui";
import {getClassUser,isGuestVisitor} from "../lib/class-auth";
import {authDestination,classPath} from "../lib/class-routes";

export default async function ClassPage({page="dashboard"}:{page?:string}){
  const user=await getClassUser(),path=classPath(page);
  if(!user){
    if(!await isGuestVisitor())redirect(authDestination("/login",path));
    // Guests get every page, but the client runs it on fictional data (lib/guest-demo.ts).
    return <ClassApp initialPage={page} guest/>;
  }
  if(user.mustChangePassword)redirect(authDestination("/change-password",path));
  if(page==="admin"&&user.role!=="admin")redirect("/");
  return <ClassApp initialPage={page}/>;
}
