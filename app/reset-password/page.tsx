import type {Metadata} from "next";
import ResetPasswordForm from "./reset-form";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"Reset password — TKC 25 Sinau",referrer:"no-referrer",robots:{index:false,follow:false}};
export default function ResetPasswordPage(){return <ResetPasswordForm/>;}
