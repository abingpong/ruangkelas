const routes:Record<string,string>={
  dashboard:"/",tasks:"/tasks",modules:"/modules",schedule:"/schedule",
  lecturers:"/lecturers",cover:"/cover",skem:"/skem","skem-verification":"/skem-verification","skem-monitor":"/skem-monitor",
  profile:"/profile",admin:"/admin",
};

export function classPath(page:string){return Object.hasOwn(routes,page)?routes[page]:"/";}
export function classPageFromPath(path:string){
  const normalized=path!=="/"&&path.endsWith("/")?path.slice(0,-1):path;
  return Object.entries(routes).find(([,value])=>value===normalized)?.[0]??null;
}
export function safeReturnTo(value:unknown){
  const page=typeof value==="string"?classPageFromPath(value):null;
  return page?classPath(page):"/";
}
export function authDestination(page:"/login"|"/change-password",next:unknown){
  const destination=safeReturnTo(next);
  return page+(destination==="/"?"":"?next="+encodeURIComponent(destination));
}
