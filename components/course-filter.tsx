"use client";

type Course={id:string;title:string};
type Props={courses:Course[];value:string;onChange:(value:string)=>void};

export default function CourseFilter({courses,value,onChange}:Props){
  const options=[{id:"",title:"Semua mata kuliah"},...courses.toSorted((a,b)=>a.title.localeCompare(b.title,"id"))];
  return <div className="course-filters" role="group" aria-label="Filter mata kuliah">
    {options.map(option=><button type="button" key={option.id} className="course-filter-button" aria-pressed={value===option.id} onClick={event=>{
      onChange(option.id);
      const strip=event.currentTarget.parentElement;
      if(strip&&strip.scrollWidth>strip.clientWidth){
        const button=event.currentTarget;
        const left=button.offsetLeft-(strip.clientWidth-button.offsetWidth)/2;
        strip.scrollTo({left,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      }
    }}>{option.title}</button>)}
  </div>;
}
