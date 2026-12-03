import type {ReactNode} from "react";
export default function PublicInformation({title,description,children}:{title:string;description:string;children:ReactNode}){
  return <main className="public-information"><header><a className="public-information-brand" href="/about">TKC 25 Sinau<small>D4 Teknik Komputer C</small></a><a className="secondary button" href="/login">Masuk kelas</a></header><article><h1>{title}</h1><p className="public-information-description">{description}</p>{children}</article><footer><nav aria-label="Informasi aplikasi"><a href="/about">Tentang</a><a href="/privacy">Privasi</a><a href="/terms">Penggunaan</a></nav><span>D4 Teknik Komputer C</span></footer></main>;
}
