export const submissionMethods = [
  {value:"",label:"Belum ditentukan"},
  {value:"pj",label:"Melalui PJ"},
  {value:"lecturer",label:"Langsung ke dosen"},
  {value:"online",label:"Secara online"},
  {value:"other",label:"Lainnya (lihat keterangan)"},
];
export const submissionFormats = [
  {value:"",label:"Belum ditentukan"},
  {value:"softfile",label:"Softfile"},
  {value:"hardfile",label:"Hardfile"},
  {value:"both",label:"Softfile dan hardfile"},
];
export type TaskSubmission = {submissionMethod?:string;submissionFormat?:string};

export function submissionSummary(task:TaskSubmission):string {
  return [
    submissionMethods.find(option=>option.value===task.submissionMethod&&option.value)?.label,
    submissionFormats.find(option=>option.value===task.submissionFormat&&option.value)?.label,
  ].filter(Boolean).join(" · ");
}

export function validTaskSubmission(task:TaskSubmission):boolean {
  return (task.submissionMethod===undefined||submissionMethods.some(option=>option.value===task.submissionMethod))
    &&(task.submissionFormat===undefined||submissionFormats.some(option=>option.value===task.submissionFormat));
}
