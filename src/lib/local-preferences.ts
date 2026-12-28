export type LocalPreferences={name:string;email:string;phone:string;avatar:string;timeZone:string;dateFormat:string;notifications:boolean};
export const defaultPreferences:LocalPreferences={name:"Workspace owner",email:"",phone:"",avatar:"",timeZone:"UTC",dateFormat:"DD/MM/YYYY",notifications:true};
export const preferenceKey="clientflow-preferences";
export function readPreferences():LocalPreferences {
  try {return {...defaultPreferences,...JSON.parse(localStorage.getItem(preferenceKey)||"{}")};} catch {return {...defaultPreferences};}
}
export function writePreferences(value:LocalPreferences) {
  localStorage.setItem(preferenceKey,JSON.stringify(value));
  window.dispatchEvent(new Event("clientflow-preferences"));
}
export function formatLocalDate(value:string,p:LocalPreferences) {
  if(!value) return "—";
  if(/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year,month,day]=value.split("-");
    return p.dateFormat==="YYYY-MM-DD"?value:p.dateFormat==="MM/DD/YYYY"?[month,day,year].join("/"):[day,month,year].join("/");
  }
  const d=new Date(value);
  if(Number.isNaN(d.getTime())) return value;
  let parts:Intl.DateTimeFormatPart[];
  try {parts=new Intl.DateTimeFormat("en-GB",{timeZone:p.timeZone,day:"2-digit",month:"2-digit",year:"numeric"}).formatToParts(d);}
  catch {parts=new Intl.DateTimeFormat("en-GB",{timeZone:"UTC",day:"2-digit",month:"2-digit",year:"numeric"}).formatToParts(d);}
  const part=(k:string)=>parts.find(x=>x.type===k)?.value||"";
  const day=part("day"),month=part("month"),year=part("year");
  return p.dateFormat==="YYYY-MM-DD"?[year,month,day].join("-"):p.dateFormat==="MM/DD/YYYY"?[month,day,year].join("/"):[day,month,year].join("/");
}

