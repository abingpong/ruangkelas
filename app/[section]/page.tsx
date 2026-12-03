import {notFound} from "next/navigation";
import ClassPage from "../../components/class-page";
import {classPageFromPath} from "../../lib/class-routes";
export const dynamic="force-dynamic";

export default async function SectionPage({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  const page=classPageFromPath("/"+section);
  if(!page)notFound();
  return <ClassPage page={page}/>;
}
